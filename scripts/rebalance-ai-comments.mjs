#!/usr/bin/env node
/**
 * 将各 SKU 评论数调整到 2～25 的稳定随机目标，解决「全部一样」的平分问题。
 *
 * 用法（在项目根目录）：
 *   node scripts/rebalance-ai-comments.mjs
 *   DIRECTUS_URL=https://comment-admin.lynkvape.com node scripts/rebalance-ai-comments.mjs
 *
 * 环境变量：
 *   DIRECTUS_URL   默认 http://localhost:8055
 *   ADMIN_EMAIL    默认 .env 中 admin@example.com
 *   ADMIN_PASSWORD 默认 .env 中 admin123456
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

async function parseResponse(res) {
  const text = await res.text();
  try {
    return { data: JSON.parse(text), text };
  } catch {
    throw new Error(
      `HTTP ${res.status}，响应不是 JSON（可能是 nginx/1Panel 错误页）:\n${text.slice(0, 300)}`,
    );
  }
}

async function main() {
  console.log(`登录 ${BASE} …`);
  const token = await login();

  console.log('执行评论数 rebalance（各 SKU 目标 2～25，可能需 10～30 分钟）…');
  const res = await fetch(`${BASE}/public-api/admin/rebalance-ai-comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  const { data } = await parseResponse(res);
  if (!res.ok || !data.ok) {
    console.error('失败:', data.reason || data.error || data);
    process.exit(1);
  }

  console.log(`完成：新增 ${data.added} 条，删除 ${data.removed} 条，共 ${data.products} 个 SKU`);
  if (Array.isArray(data.details) && data.details.length) {
    const sample = data.details.slice(0, 8);
    for (const row of sample) {
      console.log(`  ${row.slug} / ${row.sku}: ${row.before} → ${row.after} (目标 ${row.target})`);
    }
    if (data.details.length > sample.length) {
      console.log(`  … 另有 ${data.details.length - sample.length} 个 SKU`);
    }
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
