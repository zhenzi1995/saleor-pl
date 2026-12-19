import { generateFakeEmail } from './mask-email.js';
import { maskEmailForPublic } from './mask-public.js';

const MIN_AI_USERS = 250;

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 保证有足够多的 AI 用户供随机分配；不足时自动创建虚拟邮箱用户。
 */
export async function ensureAiUserPool(database, minSize = MIN_AI_USERS) {
  let users = await database('comment_users')
    .where({ is_ai_user: true })
    .select('id', 'email', 'user_account', 'name');

  // 旧假用户补齐 Logto 风格账号和展示名（展示名用脱敏邮箱）
  for (const user of users) {
    const patch = {};
    if (!user.user_account) patch.user_account = user.email;
    if (!user.name) patch.name = maskEmailForPublic(user.email) || user.email || null;
    if (Object.keys(patch).length) {
      await database('comment_users').where({ id: user.id }).update(patch);
      Object.assign(user, patch);
    }
  }

  if (users.length >= minSize) return users;

  let attempts = 0;
  while (users.length < minSize && attempts < minSize * 3) {
    attempts += 1;
    const email = generateFakeEmail();
    const exists = await database('comment_users').where({ email }).first();
    if (exists) continue;

    try {
      const [created] = await database('comment_users')
        .insert({
          email,
          user_account: email,
          name: maskEmailForPublic(email) || null,
          is_ai_user: true,
        })
        .returning(['id', 'email', 'user_account', 'name']);
      if (created) users.push(created);
    } catch {
      // 并发插入冲突时跳过
    }
  }

  return users;
}

/** 从 AI 用户池随机选取，尽量避免与最近几条重复 */
export function pickRandomAiUser(users, recentIds = []) {
  if (!users.length) return null;
  if (users.length === 1) return users[0];

  const blocked = new Set(recentIds.filter(Boolean));
  const candidates = users.filter((u) => !blocked.has(u.id));
  return pickRandom(candidates.length ? candidates : users);
}
