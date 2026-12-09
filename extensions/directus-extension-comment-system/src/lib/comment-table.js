import { deleteMirroredEntries } from './content-store.js';

function sanitizeSlug(slug) {
  const sanitized = String(slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_');
  if (!sanitized) throw new Error('无效的渠道 slug');
  return sanitized;
}

export function commentTableName(slug) {
  return `comments_${sanitizeSlug(slug)}`;
}

export { tableExists as commentTableExists };

async function tableExists(database, slug) {
  const table = commentTableName(slug);
  const result = await database.raw(
    'SELECT to_regclass(?) IS NOT NULL AS exists',
    [table],
  );
  return Boolean(result.rows?.[0]?.exists);
}

export async function createCommentTable(database, slug) {
  const table = commentTableName(slug);
  await database.raw(`
    CREATE TABLE IF NOT EXISTS "${table}" (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES comment_users(id) ON DELETE CASCADE,
      rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 10),
      content TEXT NOT NULL,
      media_links JSONB NOT NULL DEFAULT '[]',
      likes INTEGER NOT NULL DEFAULT 0,
      lang VARCHAR(8),
      status VARCHAR(16) NOT NULL DEFAULT 'published',
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  // 老表迁移：补 likes / lang 列
  await database.raw(
    `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS likes INTEGER NOT NULL DEFAULT 0`,
  );
  await database.raw(
    `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS lang VARCHAR(8)`,
  );
  await database.raw(
    `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'published'`,
  );
  await database.raw(
    `CREATE INDEX IF NOT EXISTS "${table}_product_lang_idx" ON "${table}" (product_id, lang)`,
  );
  await database.raw(
    `CREATE INDEX IF NOT EXISTS "${table}_date_created_idx" ON "${table}" (date_created DESC)`,
  );
  await database.raw(
    `CREATE INDEX IF NOT EXISTS "${table}_status_date_idx" ON "${table}" (status, date_created DESC)`,
  );
}

export async function dropCommentTable(database, slug) {
  const table = commentTableName(slug);
  await database.raw(`DROP TABLE IF EXISTS "${table}" CASCADE`);
}

export async function bootstrapExistingChannels(database) {
  // createCommentTable 全部是幂等语句（IF NOT EXISTS / ADD COLUMN IF NOT EXISTS），
  // 直接对所有渠道调用即可同时完成「建表」与「老表补列/补索引」。
  const rows = await database('channels').select('slug');
  for (const row of rows) {
    await createCommentTable(database, row.slug);
  }
}

export async function deleteCommentsByUserId(database, userId) {
  const channels = await database('channels').select('slug');
  const deletedIds = [];
  for (const { slug } of channels) {
    if (!(await tableExists(database, slug))) continue;
    const table = commentTableName(slug);
    const result = await database.raw(
      `DELETE FROM "${table}" WHERE user_id = ? RETURNING id`,
      [userId],
    );
    deletedIds.push(...(result.rows ?? []).map((row) => row.id));
  }
  await deleteMirroredEntries(database, deletedIds);
}

export async function deleteCommentsByProductId(database, productId) {
  const channels = await database('channels').select('slug');
  const deletedIds = [];
  for (const { slug } of channels) {
    if (!(await tableExists(database, slug))) continue;
    const table = commentTableName(slug);
    const result = await database.raw(
      `DELETE FROM "${table}" WHERE product_id = ? RETURNING id`,
      [productId],
    );
    deletedIds.push(...(result.rows ?? []).map((row) => row.id));
  }
  await deleteMirroredEntries(database, deletedIds);
}

export async function ensureChannelTable(database, slug) {
  const channel = await database('channels').where({ slug }).first();
  if (!channel) {
    throw new Error(`渠道 ${slug} 不存在`);
  }
  // 渠道行已在、表未建（手工建渠道 / 删欧后新建）时自动补表
  await createCommentTable(database, slug);
  return commentTableName(slug);
}
