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

/**
 * 验签 Logto token 并取用户信息。
 * clientId 配置后（OIDC_CLIENT_ID / app_settings.oidc_client_id）校验 client_id/aud，
 * 仅在显式不匹配时拒绝（某些 token 不带该 claim 时放行，保证不误伤）。
 */
async function verifyLogtoToken(database, env, token) {
  const settings = await getAppSettings(database);
  const jwksUrl = settings.oidc_jwks_url || env.OIDC_JWKS_URL || '';
  const userInfoUrl = settings.oidc_userinfo_url || env.OIDC_USERINFO_URL || '';
  const issuer = settings.oidc_issuer || env.OIDC_ISSUER || undefined;
  const clientId = (settings.oidc_client_id || env.OIDC_CLIENT_ID || '').trim();

  const jwks = await getJwks(jwksUrl);
  const { payload } = await jwtVerify(token, jwks, { issuer });

  if (clientId) {
    const tokenClient = payload.client_id || payload.aud;
    if (tokenClient && tokenClient !== clientId) {
      throw new Error('Token 不属于本站应用');
    }
  }

  let email = payload.email;
  let sub = payload.sub;
  let username = payload.username || payload.preferred_username || '';
  let name = payload.name || '';
  let avatar = payload.picture || '';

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
          username = info.username ?? info.preferred_username ?? username;
          name = info.name ?? name;
          avatar = info.picture ?? avatar;
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // userinfo 失败/超时：沿用 token 声明
    }
  }

  return { email, sub, username, name, avatar };
}

export async function resolveUserFromToken(database, env, token) {
  const { email, sub } = await verifyLogtoToken(database, env, token);

  if (!email) throw new Error('无法从 Token 获取用户邮箱');

  let user = await database('comment_users').where({ email }).first();
  if (!user && sub) {
    user = await database('comment_users').where({ oidc_sub: sub }).first();
  }
  if (!user) {
    const [created] = await database('comment_users')
      .insert({
        email,
        oidc_sub: sub ?? null,
        user_account: String(email || sub || '').trim() || null,
        is_ai_user: false,
      })
      .returning('*');
    user = created;
  } else if (sub && !user.oidc_sub) {
    await database('comment_users').where({ id: user.id }).update({ oidc_sub: sub });
    user.oidc_sub = sub;
  }

  return user;
}


/** 用户模块账号变更时，同步内容条目 account 字段，保持内容与用户账号的匹配关系。 */
async function syncContentEntryAccounts(database, previousAccount, nextAccount) {
  if (!previousAccount || !nextAccount || previousAccount === nextAccount) return;
  try {
    await database.raw(
      `UPDATE content_entries
          SET data = jsonb_set(data, '{account}', to_jsonb(?::text), true)
        WHERE data->>'account' = ?`,
      [nextAccount, previousAccount],
    );
  } catch (error) {
    console.warn('同步内容条目 account 字段失败', error?.message || error);
  }
}

/** 用户档案：统一用做评论系统的 comment_users（= 后台「用户管理」），不再单独建 content_users */
export async function resolveContentUserFromToken(database, env, token) {
  const { email, sub, username, name, avatar } = await verifyLogtoToken(database, env, token);

  if (!sub) throw new Error('无法从 Token 获取用户标识');
  const userAccount = String(username || email || sub || '').trim();
  if (!userAccount) throw new Error('无法从 Token 获取用户账号');

  let user = await database('comment_users').where({ oidc_sub: sub }).first();
  if (!user && email) {
    user = await database('comment_users').where({ email }).first();
  }

  if (user) {
    const previousAccount = user.user_account;
    const patch = {};
    if (sub && user.oidc_sub !== sub) patch.oidc_sub = sub;
    if (userAccount !== user.user_account) patch.user_account = userAccount;
    if (email && !user.email) patch.email = email;
    if (name && !user.name) patch.name = name;
    if (avatar && !user.avatar) patch.avatar = avatar;
    if (Object.keys(patch).length) {
      await database('comment_users').where({ id: user.id }).update(patch);
      user = { ...user, ...patch };
    }
    if (previousAccount !== userAccount) {
      await syncContentEntryAccounts(database, previousAccount, userAccount);
    }
    return user;
  }

  const [created] = await database('comment_users')
    .insert({
      email: email || `${sub}@local`,
      oidc_sub: sub,
      user_account: userAccount,
      name: name || null,
      avatar: avatar || null,
      is_ai_user: false,
    })
    .returning('*');
  return created;
}

export function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  const [type, token] = header.split(' ');
  if (type?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}
