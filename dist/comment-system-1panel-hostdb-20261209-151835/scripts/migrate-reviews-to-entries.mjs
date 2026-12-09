#!/usr/bin/env node
/**
 * Phase 6c：把 comments_{channel} 回填进 content_entries（product_review）。
 * 幂等：data.legacy_comment_id 去重。默认回填后切 settings.source=entries。
 *
 * 用法：
 *   node scripts/migrate-reviews-to-entries.mjs
 *   DRY_RUN=1 node scripts/migrate-reviews-to-entries.mjs
 *   SITE_KEY=24kvape SWITCH_SOURCE=0 node scripts/migrate-reviews-to-entries.mjs
 */

const BASE = process.env.DIRECTUS_URL || 'http://localhost:8055';
const EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const PASSWORD = process.env.ADMIN_PASSWORD || 'admin123456';
const DRY_RUN = process.env.DRY_RUN === '1';
const SITE_KEY = (process.env.SITE_KEY || '').trim() || null;
const SWITCH_SOURCE = process.env.SWITCH_SOURCE !== '0';

async function login() {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.errors?.[0]?.message || '登录 Directus 失败');
  }
  return data.data.access_token;
}

async function main() {
  console.log(`登录 ${BASE} …`);
  const token = await login();

  const res = await fetch(`${BASE}/public-api/content/admin/migrate-reviews`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      site: SITE_KEY,
      dryRun: DRY_RUN,
      switchSource: SWITCH_SOURCE,
    }),
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`HTTP ${res.status} 响应不是 JSON:\n${text.slice(0, 300)}`);
  }
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `迁移失败: HTTP ${res.status}`);
  }

  console.log(
    `${DRY_RUN ? '[DRY_RUN] ' : ''}插入 ${data.inserted}，跳过 ${data.skipped}，source=${data.source}`,
  );
  if (data.tables?.length) console.log(`表：${data.tables.join(', ')}`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
