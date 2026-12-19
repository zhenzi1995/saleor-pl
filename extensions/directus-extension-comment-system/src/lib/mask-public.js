/**
 * 公开（前台）返回使用的脱敏工具。
 * 这里不能引入 node:crypto 等 Node 内置模块，前端扩展也会复用。
 */

/** 公开接口返回时脱敏邮箱（首字符 + ***@域名） */
export function maskEmailForPublic(email) {
  if (!email || typeof email !== 'string') return null;
  const at = email.indexOf('@');
  if (at <= 0) return 'u***';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!domain) return 'u***';
  return `${local.slice(0, 1)}***@${domain}`;
}

/** 公开接口返回时脱敏账号：邮箱走邮箱规则，其他账号保留首尾字符 */
export function maskAccountForPublic(account) {
  const text = String(account ?? '').trim();
  if (!text) return null;
  if (text.includes('@')) return maskEmailForPublic(text);
  if (text.length <= 2) return 'u***';
  return `${text.slice(0, 1)}***${text.slice(-1)}`;
}
