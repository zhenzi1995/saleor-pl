#!/usr/bin/env node
/**
 * 补足 AI 用户池至目标数量（默认 250），邮箱为多样化假地址。
 *
 * 用法：
 *   node scripts/seed-ai-users.mjs
 *   node scripts/seed-ai-users.mjs --target 250
 *   node scripts/seed-ai-users.mjs --dry-run
 *
 * 服务器（无本地 node 时可用 docker 跑 setup 镜像里的 node，或装 node 后执行）：
 *   cd /opt/comment-system
 *   node scripts/seed-ai-users.mjs
 */
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { generateFakeEmail } from '../extensions/directus-extension-comment-system/src/lib/mask-email.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DRY_RUN = process.argv.includes('--dry-run');
const targetArg = process.argv.find((a) => a.startsWith('--target='));
const TARGET = targetArg
  ? Math.max(Number(targetArg.split('=')[1]) || 250, 1)
  : 250;

const PG_CONTAINER = process.env.PG_CONTAINER || 'comment-system-postgres';

function psql(sql) {
  if (process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL 模式请改用 pg 客户端');
  }
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      PG_CONTAINER,
      'psql',
      '-U',
      process.env.POSTGRES_USER || 'postgres',
      '-d',
      process.env.POSTGRES_DB || 'comment_system',
      '-t',
      '-A',
      '-c',
      sql,
    ],
    { encoding: 'utf8' },
  ).trim();
}

function fetchCount() {
  return Number(psql('SELECT COUNT(*) FROM comment_users WHERE is_ai_user = true;') || 0);
}

function fetchEmails() {
  const raw = psql(
    `COPY (SELECT email FROM comment_users WHERE is_ai_user = true) TO STDOUT WITH (FORMAT csv, DELIMITER E'\\t', NULL '');`,
  );
  if (!raw) return new Set();
  return new Set(
    raw
      .split('\n')
      .filter(Boolean)
      .map((e) => e.toLowerCase()),
  );
}

function insertEmail(email) {
  const safe = email.replace(/'/g, "''");
  psql(
    `INSERT INTO comment_users (email, is_ai_user) VALUES ('${safe}', true) ON CONFLICT (email) DO NOTHING;`,
  );
}

async function main() {
  const current = fetchCount();
  const need = Math.max(TARGET - current, 0);
  console.log(`AI 用户当前 ${current} 个，目标 ${TARGET}，需新增 ${need} 个`);

  if (!need) {
    console.log('已达目标，跳过。');
    return;
  }

  const used = fetchEmails();
  let created = 0;
  let attempts = 0;
  const maxAttempts = need * 5;

  while (created < need && attempts < maxAttempts) {
    attempts += 1;
    const email = generateFakeEmail();
    if (used.has(email.toLowerCase())) continue;

    used.add(email.toLowerCase());
    console.log(`${DRY_RUN ? '[dry-run] ' : ''}+ ${email}`);
    if (!DRY_RUN) {
      insertEmail(email);
      created += 1;
    } else {
      created += 1;
    }
  }

  if (!DRY_RUN) {
    const after = fetchCount();
    console.log(`完成，当前 AI 用户 ${after} 个`);
  } else {
    console.log(`预览完成（将新增 ${created} 个）`);
  }
}

main().catch((err) => {
  console.error('seed 失败:', err.message);
  console.error('提示：需能执行 docker exec', PG_CONTAINER);
  process.exit(1);
});
