import { maskAccountForPublic, maskEmailForPublic } from './mask-public.js';

/**
 * 把内容条目的 account 值 + 用户模块记录，转成公开返回的用户信息。
 * account 永远是去敏后的值；未匹配到用户模块时，只返回去敏账号，其余为空。
 */
export function buildPublicUser(account, user) {
  const raw = String(account ?? '').trim();
  if (!raw) return null;

  const effectiveAccount = user?.user_account || raw;
  const maskedAccount = maskAccountForPublic(effectiveAccount);
  if (!user) {
    return {
      account: maskedAccount,
      email: null,
      name: null,
      avatar: null,
    };
  }

  return {
    account: maskedAccount,
    email: maskEmailForPublic(user.email),
    name: String(user.name || '').trim() || maskedAccount || null,
    avatar: user.avatar || null,
  };
}

export { maskAccountForPublic, maskEmailForPublic };
