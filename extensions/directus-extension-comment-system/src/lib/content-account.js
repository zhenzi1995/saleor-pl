import { asObject, cleanString } from './content-schema.js';
import { buildPublicUser, maskAccountForPublic } from './user-public.js';

/** 账号字段：优先 key=account，其次 field_type=account；只看启用字段 */
export function pickAccountField(fields = []) {
  const enabled = (fields || []).filter((field) => field && field.enabled !== false);
  return (
    enabled.find((field) => field.key === 'account') ||
    enabled.find((field) => field.field_type === 'account') ||
    null
  );
}

export function entryAccountValue(entry, field) {
  if (!field) return '';
  return cleanString(asObject(entry?.data)[field.key], 255);
}

export function maskedAccountValue(account) {
  return maskAccountForPublic(account);
}

const PROFILE_CHUNK_SIZE = 300;

/** 批量读取用户模块账号（comment_users.user_account） */
export async function loadAccountProfiles(database, accounts) {
  const unique = [
    ...new Set(
      (accounts || [])
        .map((value) => cleanString(value, 255))
        .filter(Boolean),
    ),
  ];
  const profiles = new Map();
  for (let i = 0; i < unique.length; i += PROFILE_CHUNK_SIZE) {
    const chunk = unique.slice(i, i + PROFILE_CHUNK_SIZE);
    const rows = await database('comment_users')
      .whereIn('user_account', chunk)
      .select('id', 'user_account', 'email', 'name', 'avatar');
    for (const row of rows) {
      if (!profiles.has(row.user_account)) profiles.set(row.user_account, row);
    }
  }
  return profiles;
}

/**
 * 给条目补上 user 对象；data.account 在原对象上替换为脱敏账号。
 * 用于老的内容读接口（返回值直接包含 entries）。
 */
export async function enrichEntriesWithUsers(database, entries, fields) {
  const list = Array.isArray(entries) ? entries : [];
  const accountField = pickAccountField(fields);
  if (!accountField) return list;

  const profiles = await loadAccountProfiles(
    database,
    list.map((entry) => entryAccountValue(entry, accountField)),
  );
  for (const entry of list) {
    const raw = entryAccountValue(entry, accountField);
    const profile = profiles.get(raw);
    const user = buildPublicUser(raw, profile);
    entry.user = user;
    if (user && entry.data && Object.prototype.hasOwnProperty.call(entry.data, accountField.key)) {
      entry.data = { ...entry.data, [accountField.key]: user.account };
    }
    // 旧 author 字段可能存的是完整账号/邮箱，公开读取时一并脱敏
    if (entry.author && typeof entry.author.name === 'string' && entry.author.name) {
      const authorName = entry.author.name;
      const exposesAccount =
        (raw && authorName === raw) ||
        (profile?.user_account && authorName === profile.user_account) ||
        (profile?.email && authorName === profile.email) ||
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authorName);
      if (exposesAccount) {
        entry.author.name = user?.email || user?.account || null;
      }
    }
  }
  return list;
}
