#!/usr/bin/env node
/**
 * 把 Directus 本地媒体（directus_files.storage = 'local'）迁移到腾讯云 COS / S3。
 *
 * 前置：
 *   cd scripts && npm install        # 需要 @aws-sdk/client-s3
 *   .env 里配好 STORAGE_S3_*（或 export 到环境变量）
 *
 * 用法（项目根目录）：
 *   node scripts/migrate-media-to-s3.mjs --dry-run
 *   node scripts/migrate-media-to-s3.mjs
 *   node scripts/migrate-media-to-s3.mjs --limit=20
 *
 * 说明：
 *   - 通过 docker exec 进 postgres 容器查询/更新 directus_files
 *   - 文件从 ./uploads 读；生产可把 uploads 卷挂到本机或设 UPLOADS_DIR
 *   - 上传后校验 HEAD，再更新 storage='s3'
 *   - 本地文件不删除，保留 7 天回滚
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  const text = readFileSync(path, 'utf8');
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile(join(ROOT, '.env'));

const DRY_RUN = process.argv.includes('--dry-run');
const limitArg = process.argv.find((arg) => arg.startsWith('--limit='));
const LIMIT = limitArg ? Math.max(Number(limitArg.split('=')[1]) || 0, 0) : 0;
const CONCURRENCY = Math.max(Number(process.env.MIGRATE_CONCURRENCY) || 4, 1);

const PG_CONTAINER = process.env.PG_CONTAINER || 'comment-system-postgres';
const PG_USER = process.env.POSTGRES_USER || 'postgres';
const PG_DB = process.env.POSTGRES_DB || 'comment_system';
const UPLOADS_DIR = process.env.UPLOADS_DIR || join(ROOT, 'uploads');

const BUCKET = process.env.STORAGE_S3_BUCKET || '';
const REGION = process.env.STORAGE_S3_REGION || '';
const ENDPOINT = process.env.STORAGE_S3_ENDPOINT || '';
const ACCESS_KEY = process.env.STORAGE_S3_KEY || '';
const SECRET_KEY = process.env.STORAGE_S3_SECRET || '';
const ROOT_PREFIX = (process.env.STORAGE_S3_ROOT || 'media').replace(/^\/+|\/+$/g, '');
const ACL = process.env.STORAGE_S3_ACL || 'public-read';
const TARGET_STORAGE = process.env.MEDIA_STORAGE || 's3';

function psql(sql) {
  return execFileSync(
    'docker',
    ['exec', '-i', PG_CONTAINER, 'psql', '-U', PG_USER, '-d', PG_DB, '-t', '-A', '-c', sql],
    { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 },
  );
}

function listLocalFiles() {
  const sql = `COPY (
    SELECT id, filename_disk
      FROM directus_files
     WHERE storage = 'local'
       AND filename_disk IS NOT NULL
     ORDER BY date_created ASC
  ) TO STDOUT WITH (FORMAT csv, DELIMITER E'\\t', HEADER false);`;
  const raw = psql(sql).trim();
  if (!raw) return [];
  const rows = raw
    .split('\n')
    .map((line) => line.split('\t'))
    .filter((parts) => parts.length >= 2)
    .map(([id, filename]) => ({
      id: id.replace(/^"|"$/g, ''),
      filename: filename.replace(/^"|"$/g, ''),
    }));
  return LIMIT ? rows.slice(0, LIMIT) : rows;
}

function contentTypeFor(filename) {
  const ext = extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.avif') return 'image/avif';
  if (ext === '.mp4') return 'video/mp4';
  return 'application/octet-stream';
}

function objectKey(filename) {
  return ROOT_PREFIX ? `${ROOT_PREFIX}/${filename}` : filename;
}

function markMigrated(id) {
  psql(`UPDATE directus_files SET storage = '${TARGET_STORAGE}' WHERE id = '${id.replace(/'/g, "''")}';`);
}

async function mapLimit(items, limit, worker) {
  let index = 0;
  const results = [];
  async function run() {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function main() {
  if (!BUCKET || !REGION) {
    throw new Error('缺少 STORAGE_S3_BUCKET / STORAGE_S3_REGION，请先配置 .env');
  }
  if (!existsSync(UPLOADS_DIR)) {
    throw new Error(`uploads 目录不存在: ${UPLOADS_DIR}`);
  }

  const files = listLocalFiles();
  console.log(
    `${DRY_RUN ? '[dry-run] ' : ''}待迁移 ${files.length} 个文件 → s3://${BUCKET}/${ROOT_PREFIX || ''}`,
  );

  const client = new S3Client({
    region: REGION,
    endpoint: ENDPOINT || undefined,
    forcePathStyle: String(process.env.STORAGE_S3_FORCE_PATH_STYLE || 'true') !== 'false',
    credentials:
      ACCESS_KEY && SECRET_KEY
        ? { accessKeyId: ACCESS_KEY, secretAccessKey: SECRET_KEY }
        : undefined,
  });

  let ok = 0;
  let skipped = 0;
  const failed = [];

  await mapLimit(files, CONCURRENCY, async (file) => {
    const localPath = join(UPLOADS_DIR, file.filename);
    if (!existsSync(localPath)) {
      skipped += 1;
      console.warn(`跳过（本地缺失）: ${file.filename}`);
      return;
    }
    if (DRY_RUN) {
      console.log(`[dry-run] ${file.filename} → ${objectKey(file.filename)}`);
      ok += 1;
      return;
    }

    try {
      const body = readFileSync(localPath);
      const key = objectKey(file.filename);
      await client.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          Body: body,
          ContentType: contentTypeFor(file.filename),
          CacheControl: 'public, max-age=31536000, immutable',
          ACL,
        }),
      );
      await client.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
      markMigrated(file.id);
      ok += 1;
      console.log(`✓ ${file.filename}`);
    } catch (error) {
      failed.push({ file: file.filename, error: error.message });
      console.error(`✗ ${file.filename}: ${error.message}`);
    }
  });

  console.log(`\n完成：成功 ${ok}，跳过 ${skipped}，失败 ${failed.length}`);
  if (failed.length) {
    console.log('失败清单：');
    for (const item of failed) console.log(`  - ${item.file}: ${item.error}`);
    process.exitCode = 1;
  }
  console.log('本地 uploads 文件保留未删；确认线上正常后可手动清理。');
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
