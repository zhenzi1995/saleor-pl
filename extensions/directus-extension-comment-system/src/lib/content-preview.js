import crypto from 'node:crypto';

// 只用显式配置的预览密钥；不再回退主密钥（签名密钥不应等于主密钥）
function secret(env) {
  return String(env.CONTENT_PREVIEW_SECRET || '').trim();
}

function b64url(value) {
  return Buffer.from(value).toString('base64url');
}

export function canSignPreview(env) {
  return Boolean(secret(env));
}

/** 只签 entry id / type id / site，避免把整条内容放进 URL */
export function signPreviewToken(env, { entryId, typeId, siteKey }, ttlSeconds = 3600) {
  const key = secret(env);
  if (!key) throw new Error('CONTENT_PREVIEW_SECRET 未配置');
  const payload = b64url(
    JSON.stringify({
      e: entryId,
      t: typeId,
      s: siteKey,
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    }),
  );
  const sig = crypto.createHmac('sha256', key).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyPreviewToken(env, token) {
  const key = secret(env);
  if (!key) return null;
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', key).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.e || !data?.t || !data?.s) return null;
    if (Number(data.exp) < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}
