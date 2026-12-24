/**
 * 内容引擎一次性迁移 + 遗留清理 + 账号/类型回填。
 * 从 content-bootstrap.js 拆出（纯搬移，执行顺序由 seedDefaultContent 保持原样）。
 * 这些函数按 content_engine_migrations 标记幂等，或按 NULL 判断幂等。
 */
import { asObject } from './content-schema.js';

/** 去掉评论遗留的昵称/头像系统字段及其绑定、字段值和 AI 配置里的引用。 */
async function cleanupLegacyContentFields(database, logger) {
  const fields = await database('content_fields')
    .whereIn('key', ['user_name', 'avatar'])
    .where({ is_system: true })
    .select('id', 'key');
  if (!fields.length) return { removed: 0 };
  const fieldIds = fields.map((field) => field.id);
  const bindings = await database('content_type_fields')
    .whereIn('field_id', fieldIds)
    .select('type_id');
  const typeIds = [...new Set(bindings.map((binding) => binding.type_id))];
  const keys = [...new Set(fields.map((field) => field.key))];

  await database('content_type_fields').whereIn('field_id', fieldIds).del();
  await database('content_fields').whereIn('id', fieldIds).del();
  for (const typeId of typeIds) {
    const placeholders = keys.map(() => '?').join(' - ');
    await database.raw(
      `UPDATE content_entries SET data = data - ${placeholders} WHERE type_id = ?`,
      [...keys, typeId],
    );
  }
  try {
    await database.raw(`
      UPDATE content_ai_jobs
         SET field_config = field_config - 'user_name' - 'avatar'
       WHERE field_config ?| ARRAY['user_name','avatar']
    `);
  } catch (error) {
    logger?.warn?.(error, '清理 AI 任务字段配置里的旧字段失败');
  }
  logger?.info?.(`已移除评论遗留字段：${keys.join(', ')}`);
  return { removed: fields.length };
}

/** 物理删除旧顶层账号列和索引，并清掉 Directus 字段元数据。 */
async function cleanupLegacyContentColumns(database, logger) {
  await database.raw('DROP INDEX IF EXISTS content_entries_v2_user_idx');
  for (const column of ['user_account', 'user_id']) {
    if (await database.schema.hasColumn('content_entries', column)) {
      await database.raw(`ALTER TABLE content_entries DROP COLUMN IF EXISTS ${column}`);
    }
  }
  await database.raw(`
    DELETE FROM directus_fields
     WHERE collection = 'content_entries' AND field IN ('user_account', 'user_id')
  `);
  logger?.info?.('旧 content_entries.user_account / user_id 列已清理');
}

/** 旧评论数据表和旧评论集合元数据：没有旧评论后彻底删除。 */
async function cleanupLegacyCommentTables(database, logger) {
  const { rows } = await database.raw(`
    SELECT tablename
      FROM pg_tables
     WHERE schemaname = 'public'
       AND (tablename LIKE 'comments_%'
            OR tablename IN ('ai_summaries', 'ai_comment_runs', 'comment_manager'))
  `);
  for (const row of rows || []) {
    const table = String(row.tablename || '');
    if (!/^(comments_[a-z0-9_]+|ai_summaries|ai_comment_runs|comment_manager)$/i.test(table)) continue;
    await database.raw(`DROP TABLE IF EXISTS "${table}" CASCADE`);
  }
  await database.raw(`
    DELETE FROM directus_fields
     WHERE collection IN ('comment_manager', 'ai_summaries')
        OR collection LIKE 'comments_%'
  `);
  await database.raw(`
    DELETE FROM directus_relations
     WHERE many_collection IN ('comment_manager', 'ai_summaries')
        OR one_collection IN ('comment_manager', 'ai_summaries')
        OR many_collection LIKE 'comments_%'
        OR one_collection LIKE 'comments_%'
  `);
  await database.raw(`
    DELETE FROM directus_collections
     WHERE collection IN ('comment_manager', 'ai_summaries', 'comment_system')
        OR collection LIKE 'comments_%'
  `);
  await database.raw(`
    DELETE FROM directus_presets
     WHERE collection IN ('comment_manager', 'ai_summaries', 'comment_system')
        OR collection LIKE 'comments_%'
  `);
  if (rows?.length) logger?.info?.(`旧评论表已清理：${rows.length} 张`);
  return { dropped: rows?.length || 0 };
}

/**
 * 把同 key 的多站点类型合并成全局一份（site_key NULL）。
 * 保留字段最多的那份；把 entries/slots/ai_jobs 的 type_id 指过去。
 */
export async function mergeGlobalContentTypes(database, logger) {
  // 无站点残留类型时无需合并：启动零写（全局 key 唯一索引已保证全局行唯一）
  const legacyType = await database('content_types').whereNotNull('site_key').first();
  if (!legacyType) return { merged: 0 };

  const keys = await database('content_types').distinct('key').pluck('key');
  let merged = 0;
  for (const key of keys) {
    const rows = await database('content_types').where({ key }).orderBy('date_created', 'asc');
    if (!rows.length) continue;

    let keeper = rows.find((row) => row.site_key == null) || null;
    if (!keeper) {
      let bestCount = -1;
      for (const row of rows) {
        const countRow = await database('content_fields')
          .where({ type_id: row.id })
          .count({ count: '*' })
          .first();
        const count = Number(countRow?.count ?? 0);
        if (count > bestCount) {
          bestCount = count;
          keeper = row;
        }
      }
    }
    if (!keeper) continue;

    for (const row of rows) {
      if (row.id === keeper.id) continue;
      const fields = await database('content_fields').where({ type_id: row.id });
      for (const field of fields) {
        const exists = await database('content_fields')
          .where({ type_id: keeper.id, key: field.key })
          .first();
        if (exists) continue;
        const { id: _id, type_id: _typeId, ...rest } = field;
        await database('content_fields').insert({ ...rest, type_id: keeper.id });
      }
      await database('content_entries').where({ type_id: row.id }).update({ type_id: keeper.id });
      await database('content_slots').where({ type_id: row.id }).update({ type_id: keeper.id });
      await database('content_ai_jobs').where({ type_id: row.id }).update({ type_id: keeper.id });
      await database('content_types').where({ id: row.id }).del();
      merged += 1;
    }

    if (keeper.site_key != null) {
      await database('content_types').where({ id: keeper.id }).update({
        site_key: null,
        date_updated: database.fn.now(),
      });
    }
  }
  if (merged) logger?.info?.(`内容类型已合并为全局：处理 ${merged} 个重复类型`);
  return { merged };
}

/**
 * 单评限制（旧称一人一产品）的默认值迁移：
 * - product_review / product_evaluation 默认开启
 * - product_qa 默认允许多条，可在内容类型页面手动开启
 * 只补没有该设置的现有类型，不覆盖运营手动改过的值。
 */
const ONE_PER_USER_PRODUCT_MIGRATION = 'community_one_per_user_product_v1';
async function ensureOnePerUserProductDefaults(database, logger) {
  const applied = await database('content_engine_migrations')
    .where({ name: ONE_PER_USER_PRODUCT_MIGRATION })
    .first();
  if (applied) return;

  const defaults = {
    product_review: true,
    product_evaluation: true,
    product_qa: false,
  };
  for (const [key, enabled] of Object.entries(defaults)) {
    const types = await database('content_types').where({ key });
    for (const row of types) {
      const settings = asObject(row.settings);
      if (Object.prototype.hasOwnProperty.call(settings, 'onePerUserProduct')) continue;
      await database('content_types')
        .where({ id: row.id })
        .update({
          settings: JSON.stringify({ ...settings, onePerUserProduct: enabled }),
          date_updated: database.fn.now(),
        });
    }
  }
  await database('content_engine_migrations')
    .insert({ name: ONE_PER_USER_PRODUCT_MIGRATION })
    .onConflict('name')
    .ignore();
  logger?.info?.('已补齐单评限制默认设置');
}

const ENTRY_IDENTITY_MIGRATION = 'content_entry_identity_uuid_v1';
/**
 * 条目 slug 从「页面 slug 副本」改为独立 UUID，页面定位改用 product_sku。
 * 一次性迁移：先保留旧 slug 到 product_sku，再把非 UUID 的老 slug 替换掉。
 */
async function ensureEntryIdentityMigration(database, logger) {
  const applied = await database('content_engine_migrations')
    .where({ name: ENTRY_IDENTITY_MIGRATION })
    .first();
  if (applied) return;

  await database.raw(`
    UPDATE content_entries
       SET product_sku = slug
     WHERE (product_sku IS NULL OR btrim(product_sku) = '')
       AND slug IS NOT NULL AND btrim(slug) <> ''
       AND slug !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  `);
  const result = await database.raw(`
    UPDATE content_entries
       SET slug = gen_random_uuid()::text
     WHERE slug IS NULL
        OR btrim(slug) = ''
        OR slug !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  `);
  await database('content_engine_migrations')
    .insert({ name: ENTRY_IDENTITY_MIGRATION })
    .onConflict('name')
    .ignore();
  logger?.info?.({ changed: Array.isArray(result) ? result.length : undefined }, '条目 UUID / 页面 Slug 身份迁移完成');
}

/** 评论不再维护手填 created_at 字段，统一用系统 date_created / date_updated。 */
async function ensureReviewTimeFieldMigration(database, logger) {
  // 每次放在旧绑定回填之后执行，防止 created_at 被 legacy content_fields.type_id 再次带回。
  await database.raw(`
    DELETE FROM content_type_fields ctf
     USING content_types t, content_fields f
     WHERE ctf.type_id = t.id
       AND ctf.field_id = f.id
       AND t.key = 'product_review'
       AND f.key = 'created_at'
  `);
  await database.raw(`
    UPDATE content_ai_jobs
       SET field_config = field_config - 'created_at'
     WHERE type_id IN (SELECT id FROM content_types WHERE key = 'product_review')
       AND jsonb_exists(field_config, 'created_at')
  `);
  logger?.info?.('产品评论已改为使用系统时间字段');
}

const AI_DIRECT_PUBLISH_MIGRATION = 'content_ai_direct_publish_v1';
/** AI 生成内容全部直接发布；一次性把存量 AI 草稿放出。 */
async function ensureAiDirectPublishMigration(database, logger) {
  const applied = await database('content_engine_migrations')
    .where({ name: AI_DIRECT_PUBLISH_MIGRATION })
    .first();
  if (applied) return;

  await database('content_ai_jobs').update({ auto_publish: true });

  const updated = await database.raw(`
    UPDATE content_entries e
       SET status = 'published',
           published_at = COALESCE(e.published_at, e.date_created, NOW()),
           date_updated = NOW()
     WHERE e.status IN ('draft', 'scheduled')
       AND (
         e.author_kind = 'workflow'
         OR EXISTS (
           SELECT 1 FROM comment_users u
            WHERE u.id = e.author_id
              AND u.is_ai_user = TRUE
         )
       )
    RETURNING e.id
  `);
  await database('content_engine_migrations')
    .insert({ name: AI_DIRECT_PUBLISH_MIGRATION })
    .onConflict('name')
    .ignore();
  logger?.info?.({ published: Array.isArray(updated) ? updated.length : undefined }, 'AI 生成内容已改为直接发布');
}

/** 字段↔类型绑定回填：把 content_fields.type_id 的遗留绑定同步进绑定表（幂等） */
async function backfillFieldTypeBindings(database) {
  await database.raw(`
    INSERT INTO content_type_fields (type_id, field_id, position)
    SELECT f.type_id, f.id, COALESCE(f.position, 0)
    FROM content_fields f
    WHERE f.type_id IS NOT NULL
    ON CONFLICT (type_id, field_id) DO NOTHING
  `);
}

/**
 * v2 列回填：只补 NULL（幂等），让旧行也能被新接口查到。
 * shortcut: 每次启动全表扫一遍（只 UPDATE NULL 行）；数据量上来后改成一次性迁移脚本。
 */
async function backfillV2Columns(database, logger) {
  await database.raw(`
    UPDATE content_entries e
    SET content_slug = t.key
    FROM content_types t
    WHERE e.type_id = t.id AND e.content_slug IS NULL
  `);
  await database.raw(`
    UPDATE content_entries SET slug = gen_random_uuid()::text
    WHERE slug IS NULL OR btrim(slug) = ''
  `);
  await database.raw(`
    UPDATE content_entries e
    SET domain = LOWER(REGEXP_REPLACE(REGEXP_REPLACE(s.domain, '^https?://', ''), '/.*$', ''))
    FROM sites s
    WHERE e.site_key = s.key AND e.domain IS NULL AND s.domain IS NOT NULL
  `);
  logger?.info?.('内容条目 v2 列回填完成');
}

/** 账号字段（data.account）回填：以用户模块的 user_account 为唯一账号标识。 */
async function backfillEntryAccounts(database, logger) {
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_account_idx
      ON content_entries (type_id, (data->>'account'))
  `);

  let bindingResult;
  try {
    bindingResult = await database.raw(`
      SELECT DISTINCT tf.type_id, f.key
        FROM content_type_fields tf
        JOIN content_fields f ON f.id = tf.field_id
       WHERE COALESCE(f.enabled, TRUE) = TRUE
         AND (f.key = 'account' OR f.field_type = 'account')
    `);
  } catch (error) {
    logger?.warn?.(error, '读取 account 字段绑定失败，跳过账号回填');
    return;
  }
  const bindings = bindingResult?.rows || [];
  const hasUserId = await database.schema.hasColumn('content_entries', 'user_id');
  const hasUserAccount = await database.schema.hasColumn('content_entries', 'user_account');

  for (const binding of bindings) {
    const typeId = binding.type_id;
    const key = binding.key;
    // 1) 旧 AI 条目：user_id 指向 comment_users（仅旧库有该列）
    if (hasUserId) {
      await database.raw(
        `UPDATE content_entries e
            SET data = jsonb_set(COALESCE(e.data, '{}'::jsonb), ARRAY[?]::text[], to_jsonb(u.user_account), true)
           FROM comment_users u
          WHERE e.type_id = ?
            AND e.user_id = u.id
            AND COALESCE(u.user_account, '') <> ''
            AND e.data->>? IS DISTINCT FROM u.user_account`,
        [key, typeId, key],
      );
    }
    // 2) data.account 现在是邮箱/账号，统一改成用户模块的 user_account
    await database.raw(
      `UPDATE content_entries e
          SET data = jsonb_set(COALESCE(e.data, '{}'::jsonb), ARRAY[?]::text[], to_jsonb(u.user_account), true)
         FROM comment_users u
        WHERE e.type_id = ?
          AND COALESCE(u.user_account, '') <> ''
          AND (
            u.user_account = e.data->>?
            OR (u.email IS NOT NULL AND LOWER(u.email) = LOWER(e.data->>?))
          )
          AND e.data->>? IS DISTINCT FROM u.user_account`,
      [key, typeId, key, key, key],
    );
    // 3) 旧数据只在顶层 user_account 里有账号（可能是用户模块账号）
    if (hasUserAccount) {
      await database.raw(
        `UPDATE content_entries e
            SET data = jsonb_set(COALESCE(e.data, '{}'::jsonb), ARRAY[?]::text[], to_jsonb(u.user_account), true)
           FROM comment_users u
          WHERE e.type_id = ?
            AND e.user_account IS NOT NULL
            AND e.user_account <> ''
            AND COALESCE(u.user_account, '') <> ''
            AND (
              u.user_account = e.user_account
              OR (u.email IS NOT NULL AND LOWER(u.email) = LOWER(e.user_account))
            )
            AND e.data->>? IS DISTINCT FROM u.user_account`,
        [key, typeId, key],
      );
    }
  }
  logger?.info?.('内容条目 account 字段已按用户模块回填');
}

/**
 * 用户表合并：内容平台的 content_users 并进评论系统的 comment_users（后台「用户管理」），
 * 只跑一次、幂等。content_entries.user_id 指向 comment_users。
 */
async function mergeContentUsers(database) {
  if (!(await database.schema.hasTable('comment_users'))) return;
  await database.raw(`
    ALTER TABLE comment_users
      ADD COLUMN IF NOT EXISTS user_account VARCHAR(255),
      ADD COLUMN IF NOT EXISTS name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS avatar TEXT
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS comment_users_user_account_idx
      ON comment_users (user_account)
  `);
  // 账号兜底：老用户/假用户没有 user_account 时先用邮箱补上（OIDC 登录后会更新为 Logto 用户名）
  await database.raw(`
    UPDATE comment_users
       SET user_account = email
     WHERE (user_account IS NULL OR user_account = '')
       AND email IS NOT NULL AND email <> ''
  `);
  if (!(await database.schema.hasTable('content_users'))) return;

  await database.raw(`
    UPDATE comment_users u
       SET user_account = COALESCE(u.user_account, c.user_account),
           name = COALESCE(u.name, c.name),
           avatar = COALESCE(u.avatar, c.avatar),
           oidc_sub = COALESCE(u.oidc_sub, c.oidc_sub)
      FROM content_users c
     WHERE (u.oidc_sub IS NOT NULL AND u.oidc_sub = c.oidc_sub)
        OR (u.email = c.email AND c.email IS NOT NULL)
  `);
  await database.raw(`
    INSERT INTO comment_users
      (id, email, oidc_sub, is_ai_user, user_account, name, avatar, date_created, date_updated)
    SELECT c.id,
           COALESCE(NULLIF(c.email, ''), c.user_account || '@local'),
           c.oidc_sub,
           COALESCE(c.is_fake_user, FALSE),
           c.user_account,
           c.name,
           c.avatar,
           COALESCE(c.date_created, NOW()),
           COALESCE(c.date_updated, NOW())
      FROM content_users c
     WHERE NOT EXISTS (
       SELECT 1 FROM comment_users u
        WHERE (c.oidc_sub IS NOT NULL AND u.oidc_sub = c.oidc_sub)
           OR (c.email IS NOT NULL AND u.email = c.email)
           OR u.id = c.id
     )
     ON CONFLICT DO NOTHING
  `);
  if (await database.schema.hasColumn('content_entries', 'user_id')) {
    await database.raw(`
      UPDATE content_entries e
         SET user_id = u.id
        FROM content_users c, comment_users u
       WHERE e.user_id = c.id
         AND e.user_id <> u.id
         AND ((c.oidc_sub IS NOT NULL AND u.oidc_sub = c.oidc_sub)
              OR (c.email IS NOT NULL AND u.email = c.email))
    `);
  }
}

export {
  ensureOnePerUserProductDefaults,
  ensureEntryIdentityMigration,
  ensureReviewTimeFieldMigration,
  ensureAiDirectPublishMigration,
  backfillFieldTypeBindings,
  backfillV2Columns,
  backfillEntryAccounts,
  mergeContentUsers,
  cleanupLegacyContentFields,
  cleanupLegacyContentColumns,
  cleanupLegacyCommentTables,
};
