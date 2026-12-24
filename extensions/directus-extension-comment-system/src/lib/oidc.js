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

function isCompactJwt(token) {
  return typeof token === 'string' && token.split('.').length === 3;
}

async function fetchOidcUserInfo(userInfoUrl, token) {
  if (!userInfoUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(userInfoUrl, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn('[oidc] UserInfo 校验失败，status=', res.status, 'url=', userInfoUrl);
      return null;
    }
    const info = await res.json();
    return info && typeof info === 'object' ? info : null;
  } catch (error) {
    console.warn('[oidc] UserInfo 请求失败，url=', userInfoUrl, 'error=', error?.message || String(error));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function sameOrigin(a, b) {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

/**
 * 选择 UserInfo 地址。OIDC 配置里可能残留 .env 示例占位符（your-tenant.logto.app），
 * 这时优先使用真实 issuer 推出的 Logto 标准地址 `${issuer}/me`，避免校验 opaque token 时打到假域名。
 */
function resolveUserInfoUrl(settings, env, issuer) {
  const configured = [settings.oidc_userinfo_url, env.OIDC_USERINFO_URL]
    .map((value) => String(value || '').trim())
    .filter(Boolean);
  const derived = issuer ? `${issuer.replace(/\/+$/, '')}/me` : '';
  if (!issuer) return configured[0] || '';
  const matching = configured.find((url) => sameOrigin(url, issuer));
  return matching || derived || configured[0] || '';
}

/**
 * 验签 Logto token 并取用户信息。
 *
 * Logto 在没带 resource 时发的 access token 是 opaque token，不能拿 JWKS 做 JWT 验签；
 * 这类 token 使用 OIDC UserInfo 端点校验并取用户资料。带三段式 JWT 的 token 仍走 JWKS，
 * clientId 配置后（OIDC_CLIENT_ID / app_settings.oidc_client_id）校验 client_id/aud。
 */
async function verifyLogtoToken(database, env, token) {
  const settings = await getAppSettings(database);
  const jwksUrl = settings.oidc_jwks_url || env.OIDC_JWKS_URL || '';
  const issuer = settings.oidc_issuer || env.OIDC_ISSUER || undefined;
  const userInfoUrl = resolveUserInfoUrl(settings, env, issuer);
  const clientId = (settings.oidc_client_id || env.OIDC_CLIENT_ID || '').trim();
  const compactJwt = isCompactJwt(token);

  let claims = null;
  if (compactJwt) {
    const jwks = await getJwks(jwksUrl);
    const { payload } = await jwtVerify(token, jwks, { issuer });

    if (clientId) {
      const tokenClient = payload.client_id || payload.aud;
      if (tokenClient && tokenClient !== clientId) {
        throw new Error('Token 不属于本站应用');
      }
    }

    claims = {
      email: payload.email,
      sub: payload.sub,
      username: payload.username || payload.preferred_username || '',
      name: payload.name || '',
      avatar: payload.picture || '',
    };
  } else if (!userInfoUrl) {
    throw new Error('登录凭证需要 OIDC UserInfo URL 才能校验');
  }

  const info = await fetchOidcUserInfo(userInfoUrl, token);

  if (!compactJwt) {
    if (!info) throw new Error('登录状态无效');
    if (!info.sub) throw new Error('UserInfo 未返回用户标识');
    return {
      email: info.email,
      sub: info.sub,
      username: info.username || info.preferred_username || '',
      name: info.name || '',
      avatar: info.picture || '',
    };
  }

  return {
    email: info?.email ?? claims.email,
    sub: info?.sub ?? claims.sub,
    username: info?.username ?? info?.preferred_username ?? claims.username,
    name: info?.name ?? claims.name,
    avatar: info?.picture ?? claims.avatar,
  };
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
