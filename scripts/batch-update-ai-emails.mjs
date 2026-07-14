#!/usr/bin/env node
/**
 * 批量把 AI 用户旧邮箱（纯数字 @gmail.com 等）换成多样化假邮箱。
 *
 * 用法（在项目根目录）：
 *   node scripts/batch-update-ai-emails.mjs           # 执行更新
 *   node scripts/batch-update-ai-emails.mjs --dry-run # 仅预览
 *
 * 连接方式（按优先级）：
 * 1. DATABASE_URL=postgresql://...
 * 2. 本地 Docker：docker compose exec postgres psql ...
 */
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { generateFakeEmail } from '../extensions/directus-extension-comment-system/src/lib/mask-email.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DRY_RUN = process.argv.includes('--dry-run');
const REGENERATE_ALL = process.argv.includes('--all');
const OLD_EMAIL_PATTERN =
  /^(\d{11,14}@gmail\.com|ai-reviewer.*@|.*@lynkvape\.local)$/i;

function psqlViaDocker(sql) {
  return execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'postgres',
      'psql',
      '-U',
      'postgres',
      '-d',
      'comment_system',
      '-t',
      '-A',
      '-c',
      sql,
    ],
    { cwd: ROOT, encoding: 'utf8' },
  ).trim();
}

async function queryWithPg(sql, params = []) {
  const { default: pg } = await import('pg');
  const url =
    process.env.DATABASE_URL ||
    `postgresql://${process.env.POSTGRES_USER || 'postgres'}:${process.env.POSTGRES_PASSWORD || 'postgres'}@${process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PORT || '5432'}/${process.env.POSTGRES_DB || 'comment_system'}`;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const result = await client.query(sql, params);
  await client.end();
  return result;
}

async function fetchUsers() {
  if (process.env.DATABASE_URL) {
    const { rows } = await queryWithPg(
      `SELECT id, email FROM comment_users WHERE is_ai_user = true ORDER BY date_created`,
    );
    return rows;
  }

  const raw = psqlViaDocker(
    `COPY (SELECT id::text, email FROM comment_users WHERE is_ai_user = true ORDER BY date_created) TO STDOUT WITH (FORMAT csv, DELIMITER E'\\t', NULL '');`,
  );
  if (!raw) return [];
  return raw
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [id, email] = line.split('\t');
      return { id, email };
    });
}

async function updateEmail(id, email) {
  if (process.env.DATABASE_URL) {
    await queryWithPg(`UPDATE comment_users SET email = $1 WHERE id = $2`, [
      email,
      id,
    ]);
    return;
  }
  const safe = email.replace(/'/g, "''");
  psqlViaDocker(`UPDATE comment_users SET email = '${safe}' WHERE id = '${id}';`);
}

async function main() {
  let rows;
  try {
    rows = await fetchUsers();
  } catch (err) {
    console.error(
      '无法连接数据库。请启动 Docker（npm start）或设置 DATABASE_URL。',
    );
    console.error(err.message);
    process.exit(1);
  }

  const targets = REGENERATE_ALL
    ? rows
    : rows.filter((r) => OLD_EMAIL_PATTERN.test(r.email));
  console.log(
    `AI 用户共 ${rows.length} 个，需更新 ${targets.length} 个${REGENERATE_ALL ? '（--all 全量重生成）' : ''}`,
  );

  if (!targets.length) {
    console.log('没有匹配的旧邮箱，跳过。');
    return;
  }

  const used = new Set(rows.map((r) => r.email.toLowerCase()));
  let updated = 0;

  for (const row of targets) {
    let next = generateFakeEmail();
    let attempts = 0;
    while (used.has(next.toLowerCase()) && attempts < 50) {
      next = generateFakeEmail();
      attempts += 1;
    }
    used.add(next.toLowerCase());

    console.log(`${DRY_RUN ? '[dry-run] ' : ''}${row.email} -> ${next}`);
    if (!DRY_RUN) {
      await updateEmail(row.id, next);
      updated += 1;
    }
  }

  console.log(DRY_RUN ? '预览完成（未写入）' : `已更新 ${updated} 个邮箱`);
}

main().catch((err) => {
  console.error('批量更新失败:', err.message);
  process.exit(1);
});
