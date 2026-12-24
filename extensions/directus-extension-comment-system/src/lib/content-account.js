import { asObject, cleanString } from './content-schema.js';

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
