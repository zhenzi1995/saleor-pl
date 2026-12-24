import crypto from 'node:crypto';

/**
 * 扩展自建表的敏感字段加密（AES-256-GCM）。
 * 密钥从 DIRECTUS_KEY（或 SECRET）派生；Directus 字段级加密不覆盖自建表，
 * 这里提供等价能力。
 *
 * 格式：v1:<iv b64>:<tag b64>:<cipher b64>
 * 旧明文值透传（保存时自动加密）；密钥轮换后旧密文解密失败按未配置处理。
 */

function deriveKey(env) {
  const raw = String(env.KEY || env.SECRET || '');
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptSecret(env, plain) {
  const text = String(plain ?? '').trim();
  if (!text) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(env), iv);
  const enc = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}
