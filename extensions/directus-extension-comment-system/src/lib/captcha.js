import { cleanString } from './content-schema.js';
import { getAppSettings } from './settings.js';


function normalizeClientIp(raw) {
  let ip = cleanString(raw, 128);
  if (!ip) return '';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip.includes(':')) ip = ip.split('%')[0];
  return ip;
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === '::1' || ip === '0:0:0:0:0:0:0:1') return true;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(ip)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  if (/^f[cd][0-9a-f]{2}:/i.test(ip)) return true;
  if (/^fe[89ab][0-9a-f]:/i.test(ip)) return true;
  return false;
}

/**
 * 取真实客户端 IP 供 Turnstile siteverify 的 remoteip 使用。
 * BFF/反向代理会带上 x-forwarded-for / cf-connecting-ip；若拿到的只是内网地址则不带，
 * 避免因为远程 IP 不匹配导致真实 token 校验失败。
 */
export function getCaptchaClientIp(req) {
  const forwarded = String(req?.headers?.['x-forwarded-for'] || '').split(',')[0];
  const candidates = [
    req?.headers?.['cf-connecting-ip'],
    req?.headers?.['x-real-ip'],
    forwarded,
    req?.ip,
  ];
  for (const candidate of candidates) {
    const ip = normalizeClientIp(candidate);
    if (ip && !isPrivateIp(ip)) return ip;
  }
  return undefined;
}

/**
 * Cloudflare Turnstile 服务端校验。
 * 未配置 secret（app_settings.captcha_secret_key / env CONTENT_TURNSTILE_SECRET）时跳过校验，
 * 便于本地开发；生产必须配置。
 */

export async function verifyTurnstile(secret, token, remoteIp) {
  if (!secret) return { ok: true, skipped: true };
  if (!token) return { ok: false, error: '缺少验证码' };
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set('remoteip', remoteIp);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data = await res.json();
    return data?.success
      ? { ok: true }
      : { ok: false, error: '验证码校验失败' };
  } catch {
    return { ok: false, error: '验证码服务不可用，请稍后再试' };
  }
}


/** 统一入口：按后台配置校验验证码；未配置 secret 时跳过（本地开发） */
export async function verifyRequestCaptcha(database, env, req) {
  const settings = await getAppSettings(database);
  const secret = cleanString(settings.captcha_secret_key || env.CONTENT_TURNSTILE_SECRET || '', 255);
  if (!secret) return { ok: true, skipped: true };
  const body = req.body || {};
  const token = cleanString(
    body['captcha-token'] || body.captchaToken || req.headers['x-captcha-token'] || '',
    2048,
  );
  return verifyTurnstile(secret, token, getCaptchaClientIp(req));
}
