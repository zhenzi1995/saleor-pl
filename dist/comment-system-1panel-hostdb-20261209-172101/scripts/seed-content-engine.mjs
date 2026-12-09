#!/usr/bin/env node
/**
 * 初始化内容引擎默认数据：
 * - 站点 24kvape（可用 DEFAULT_SITE_KEY / DEFAULT_SITE_NAME 覆盖）
 * - 所有现有渠道映射到该站点
 * - product_review 内容类型 + 字段 + 产品页内容位
 *
 * 正常启动时扩展会自动执行同一套 bootstrap；这个脚本用于手工补跑/验证。
 *
 * 用法（项目根目录）：
 *   node scripts/seed-content-engine.mjs
 *   DIRECTUS_URL=https://comment.example.com node scripts/seed-content-engine.mjs
 */

const BASE = process.env.DIRECTUS_URL || 'http://localhost:8055';
const EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const PASSWORD = process.env.ADMIN_PASSWORD || 'admin123456';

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

  const res = await fetch(`${BASE}/public-api/content/admin/bootstrap`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`HTTP ${res.status} 响应不是 JSON:\n${text.slice(0, 300)}`);
  }

  if (!res.ok || !data.ok) {
    throw new Error(data.error || `初始化失败: HTTP ${res.status}`);
  }

  console.log(`完成：site=${data.siteKey} typeId=${data.typeId}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
