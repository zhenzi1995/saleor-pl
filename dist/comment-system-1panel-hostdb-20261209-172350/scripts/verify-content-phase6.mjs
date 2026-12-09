#!/usr/bin/env node
/**
 * Phase 6 验收烟测（只读 + 管理员 bootstrap/migrate dry-run）。
 *
 * 用法：
 *   node scripts/verify-content-phase6.mjs
 *   DIRECTUS_URL=http://localhost:8055 node scripts/verify-content-phase6.mjs
 */

const BASE = process.env.DIRECTUS_URL || 'http://localhost:8055';
const EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const PASSWORD = process.env.ADMIN_PASSWORD || 'admin123456';
const SITE = process.env.SITE_KEY || '24kvape';

function ok(label, pass, detail = '') {
  const mark = pass ? 'PASS' : 'FAIL';
  console.log(`[${mark}] ${label}${detail ? ` — ${detail}` : ''}`);
  return pass;
}

async function login() {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.errors?.[0]?.message || '登录失败');
  return data.data.access_token;
}

async function api(path, { method = 'GET', token, body, apiKey } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (apiKey) headers['X-API-Key'] = apiKey;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 200) };
  }
  return { status: res.status, data };
}

async function main() {
  let failed = 0;
  const fail = (...args) => {
    if (!ok(...args)) failed += 1;
  };

  console.log(`验收目标 ${BASE} site=${SITE}`);
  const token = await login();

  // 运维：bootstrap（幂等）
  const boot = await api('/public-api/content/admin/bootstrap', {
    method: 'POST',
    token,
  });
  fail('bootstrap', boot.status === 200 && boot.data.ok, `HTTP ${boot.status}`);

  // 全局类型：同 key 只有一份 site_key=null
  const types = await api(
    `/items/content_types?filter[key][_eq]=product_review&fields=id,key,site_key,settings&limit=-1`,
    { token },
  );
  const reviewTypes = types.data?.data || [];
  fail(
    'product_review 全局唯一',
    reviewTypes.length === 1 && reviewTypes[0]?.site_key == null,
    `count=${reviewTypes.length} site_key=${reviewTypes[0]?.site_key}`,
  );

  const allRows = await api(`/items/content_types?fields=id,key,site_key&limit=-1`, { token });
  const rows = allRows.data?.data || [];
  const byKey = new Map();
  for (const row of rows) {
    byKey.set(row.key, (byKey.get(row.key) || 0) + 1);
  }
  const dupes = [...byKey.entries()].filter(([, n]) => n > 1);
  fail('内容类型无重复 key', dupes.length === 0, dupes.map(([k]) => k).join(',') || 'ok');
  fail(
    '全部类型 site_key 为空',
    rows.every((row) => row.site_key == null),
    `null=${rows.filter((r) => r.site_key == null).length}/${rows.length}`,
  );

  // 字段能力：read_login_required 列存在
  const fields = await api(
    `/items/content_fields?filter[type_id][_eq]=${reviewTypes[0]?.id || 'x'}&fields=id,key,read_login_required,login_required,read_enabled&limit=-1`,
    { token },
  );
  fail(
    'content_fields.read_login_required 可查询',
    fields.status === 200 && Array.isArray(fields.data?.data),
    `HTTP ${fields.status}`,
  );

  // 公开读：匿名
  const anon = await api(
    `/public-api/content/product_review?site=${encodeURIComponent(SITE)}&page=1&pageSize=5`,
  );
  fail('匿名可读 product_review', anon.status === 200, `HTTP ${anon.status}`);
  const anonFields = anon.data?.fields || [];
  const leaked = anonFields.filter((f) => f.readLoginRequired === true);
  fail('匿名 fields 不含 readLoginRequired=true', leaked.length === 0, leaked.map((f) => f.key).join(','));

  // 临时打开 content.read_login_required，验证匿名 fields 剥离后再还原
  const contentField = (fields.data?.data || []).find((f) => f.key === 'content');
  if (contentField?.id) {
    await api(`/items/content_fields/${contentField.id}`, {
      method: 'PATCH',
      token,
      body: { read_login_required: true },
    });
    const anon2 = await api(
      `/public-api/content/product_review?site=${encodeURIComponent(SITE)}&page=1&pageSize=1`,
    );
    const stillVisible = (anon2.data?.fields || []).some((f) => f.key === 'content');
    fail('匿名脱敏：content 设为登录读后不可见', !stillVisible, `visible=${stillVisible}`);
    await api(`/items/content_fields/${contentField.id}`, {
      method: 'PATCH',
      token,
      body: { read_login_required: false },
    });
  } else {
    fail('找到 content 字段做脱敏抽检', false, 'missing content field');
  }

  // 跨站：字段定义一致（全局类型）
  const sites = await api(`/items/sites?fields=key,enabled&limit=-1`, { token });
  const siteKeys = (sites.data?.data || []).filter((s) => s.enabled !== false).map((s) => s.key);
  if (siteKeys.length >= 1) {
    const payloads = [];
    for (const siteKey of siteKeys.slice(0, 3)) {
      const res = await api(
        `/public-api/content/product_review?site=${encodeURIComponent(siteKey)}&page=1&pageSize=1`,
      );
      if (res.status === 200) {
        payloads.push({
          siteKey,
          keys: (res.data.fields || []).map((f) => f.key).sort().join(','),
        });
      }
    }
    const unique = new Set(payloads.map((p) => p.keys));
    fail(
      '改字段跨站一致（字段 key 集合相同）',
      unique.size <= 1 && payloads.length > 0,
      payloads.map((p) => `${p.siteKey}:{${p.keys}}`).join(' | '),
    );
  }

  // 条目按站隔离：用另一个假站点应 404 或空
  const other = await api(`/public-api/content/product_review?site=__no_such_site__`);
  fail(
    '未知站点拒绝',
    other.status === 404 || other.status === 400,
    `HTTP ${other.status}`,
  );

  // 回填 dry-run
  const migrate = await api('/public-api/content/admin/migrate-reviews', {
    method: 'POST',
    token,
    body: { site: SITE, dryRun: true, switchSource: false },
  });
  fail(
    'migrate-reviews dry-run',
    migrate.status === 200 && migrate.data.ok,
    `HTTP ${migrate.status} inserted=${migrate.data?.inserted} skipped=${migrate.data?.skipped}`,
  );

  // AI 工作流列表（不强制有任务）
  const jobs = await api(
    `/public-api/content/admin/ai-jobs?site=${encodeURIComponent(SITE)}`,
    { token },
  );
  fail('ai-jobs 列表', jobs.status === 200 && Array.isArray(jobs.data?.items), `HTTP ${jobs.status}`);

  console.log(`\n合计：${failed ? `${failed} 项失败` : '全部通过'}`);
  if (failed) process.exit(1);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
