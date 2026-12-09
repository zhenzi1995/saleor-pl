import { createRemoteJWKSet, jwtVerify } from 'jose';
import { getAppSettings } from './settings.js';

let jwksCache = null;
let jwksUrlCache = '';

async function getJwks(jwksUrl) {
  if (!jwksUrl) throw new Error('OIDC JWKS URL 未配置');
  if (jwksUrl !== jwksUrlCache) {
    jwksCache = createRemoteJWKSet(new URL(jwksUrl));
    jwksUrlCache = jwksUrl;
  }
  return jwksCache;
}

export async function resolveUserFromToken(database, env, token) {
  const settings = await getAppSettings(database);
  const jwksUrl = settings.oidc_jwks_url || env.OIDC_JWKS_URL || '';
  const userInfoUrl = settings.oidc_userinfo_url || env.OIDC_USERINFO_URL || '';
  const issuer = settings.oidc_issuer || env.OIDC_ISSUER || undefined;

  const jwks = await getJwks(jwksUrl);
  const { payload } = await jwtVerify(token, jwks, { issuer });

  let email = payload.email;
  let sub = payload.sub;

  if (userInfoUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch(userInfoUrl, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (res.ok) {
          const info = await res.json();
          email = info.email ?? email;
          sub = info.sub ?? sub;
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // userinfo 失败/超时：沿用 token 声明
    }
  }

  if (!email) throw new Error('无法从 Token 获取用户邮箱');

  let user = await database('comment_users').where({ email }).first();
  if (!user && sub) {
    user = await database('comment_users').where({ oidc_sub: sub }).first();
  }
  if (!user) {
    const [created] = await database('comment_users')
      .insert({ email, oidc_sub: sub ?? null, is_ai_user: false })
      .returning('*');
    user = created;
  } else if (sub && !user.oidc_sub) {
    await database('comment_users').where({ id: user.id }).update({ oidc_sub: sub });
    user.oidc_sub = sub;
  }

  return user;
}

export function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  const [type, token] = header.split(' ');
  if (type?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}
