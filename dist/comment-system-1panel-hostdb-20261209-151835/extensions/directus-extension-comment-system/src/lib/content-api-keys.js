import crypto from 'node:crypto';

export function hashApiKey(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

export function generateApiKey() {
  const body = crypto.randomBytes(32).toString('base64url');
  const key = `ck_live_${body}`;
  return { key, prefix: key.slice(0, 12), hash: hashApiKey(key) };
}

export async function findApiKey(database, raw) {
  if (!raw) return null;
  const row = await database('content_api_keys')
    .where({ key_hash: hashApiKey(raw), enabled: true })
    .first();
  return row || null;
}

export function apiKeyCan(row, { siteKey, scope, typeKey }) {
  if (!row || row.site_key !== siteKey) return false;
  const scopes = Array.isArray(row.scopes) ? row.scopes : [];
  if (scope && !scopes.includes(scope) && !scopes.includes('content:admin')) return false;
  const types = Array.isArray(row.type_keys) ? row.type_keys : [];
  if (scope === 'content:write' || scope === 'content:review') {
    // 写类 Key 必须显式选类型白名单；空数组 = 不允许写
    if (!typeKey || !types.includes(typeKey)) return false;
  }
  // products:sample / content:read：不要求类型白名单
  return true;
}

export const API_KEY_SCOPES = [
  'content:read',
  'content:write',
  'content:review',
  'products:sample',
  'content:admin',
];

export async function touchApiKey(database, id) {
  await database('content_api_keys').where({ id }).update({ last_used_at: database.fn.now() });
}
