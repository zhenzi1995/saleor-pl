import {
  DEFAULT_SITE_KEY,
  defaultSiteKey,
  defaultSiteName,
  cleanString,
  splitCsv,
} from './content-schema.js';

/**
 * 内容引擎建表 + 默认数据。
 *
 * 设计成幂等：每次 Directus 启动都执行一遍，已有表和已有配置都不会被覆盖。
 * 这样不用手动跑迁移；database/migrate-content-engine.sql 只是给 DBA/手工部署用。
 */

export async function ensureContentSchema(database) {
  try {
    await database.raw(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
  } catch {
    // 托管数据库可能没有扩展权限；PG13+ 自带 gen_random_uuid()
  }

  await database.raw(`
    CREATE TABLE IF NOT EXISTS sites (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      key VARCHAR(64) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      domain TEXT,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS site_channels (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      channel_slug VARCHAR(128) NOT NULL REFERENCES channels(slug) ON DELETE CASCADE,
      UNIQUE (site_key, channel_slug)
    )
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_types (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
      key VARCHAR(64) NOT NULL,
      name VARCHAR(255) NOT NULL,
      scope VARCHAR(16) NOT NULL DEFAULT 'product',
      renderer VARCHAR(32) NOT NULL DEFAULT 'rich_text',
      settings JSONB NOT NULL DEFAULT '{}'::jsonb,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_types_site_key_idx
      ON content_types (site_key, key)
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_types_shared_key_idx
      ON content_types (key) WHERE site_key IS NULL
  `);
  await database.raw(`
    ALTER TABLE content_types
      ADD COLUMN IF NOT EXISTS domains JSONB NOT NULL DEFAULT '[]'::jsonb
  `);
  await database.raw(`
    ALTER TABLE content_types
      ADD COLUMN IF NOT EXISTS moderation BOOLEAN NOT NULL DEFAULT FALSE
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_fields (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      key VARCHAR(64) NOT NULL,
      label VARCHAR(255) NOT NULL,
      field_type VARCHAR(32) NOT NULL,
      required BOOLEAN NOT NULL DEFAULT FALSE,
      position INTEGER NOT NULL DEFAULT 0,
      submit_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      read_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      login_required BOOLEAN NOT NULL DEFAULT FALSE,
      ai_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      is_system BOOLEAN NOT NULL DEFAULT FALSE,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      options JSONB NOT NULL DEFAULT '{}'::jsonb,
      validation JSONB NOT NULL DEFAULT '{}'::jsonb,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (type_id, key)
    )
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
      channel_slug VARCHAR(128),
      product_sku VARCHAR(255),
      locale VARCHAR(8),
      author_id UUID REFERENCES comment_users(id) ON DELETE SET NULL,
      author_name VARCHAR(255),
      author_avatar TEXT,
      status VARCHAR(16) NOT NULL DEFAULT 'published',
      data JSONB NOT NULL DEFAULT '{}'::jsonb,
      schema_version INTEGER NOT NULL DEFAULT 1,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await database.raw(`
    ALTER TABLE content_entries
      ADD COLUMN IF NOT EXISTS author_kind VARCHAR(16) NOT NULL DEFAULT 'admin',
      ADD COLUMN IF NOT EXISTS author_admin_id UUID,
      ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS publish_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS source_ref VARCHAR(512)
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_entries_source_ref_idx
      ON content_entries (type_id, source_ref)
      WHERE source_ref IS NOT NULL
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_categories (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      parent_id UUID REFERENCES content_categories(id) ON DELETE SET NULL,
      slug VARCHAR(128) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_categories_site_slug_idx
      ON content_categories (site_key, slug)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_tags (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      slug VARCHAR(128) NOT NULL,
      name VARCHAR(255) NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_tags_site_slug_idx
      ON content_tags (site_key, slug)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_api_keys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      name VARCHAR(255) NOT NULL,
      key_prefix VARCHAR(16) NOT NULL,
      key_hash CHAR(64) NOT NULL UNIQUE,
      scopes JSONB NOT NULL DEFAULT '["content:write"]'::jsonb,
      type_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      last_used_at TIMESTAMPTZ,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by UUID
    )
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_api_keys_site_idx
      ON content_api_keys (site_key, enabled, date_created DESC)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_slots (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      scope VARCHAR(16) NOT NULL DEFAULT 'product',
      target_id VARCHAR(255),
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      label VARCHAR(255),
      position INTEGER NOT NULL DEFAULT 0,
      display_mode VARCHAR(16) NOT NULL DEFAULT 'tab',
      enabled BOOLEAN NOT NULL DEFAULT TRUE
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_slots_unique_idx
      ON content_slots (site_key, scope, COALESCE(target_id, ''), type_id)
  `);

  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_type_site_date_idx
      ON content_entries (type_id, site_key, status, date_created DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_type_site_product_idx
      ON content_entries (type_id, site_key, product_sku, status, date_created DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_type_channel_idx
      ON content_entries (type_id, channel_slug, status, date_created DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_data_gin
      ON content_entries USING GIN (data jsonb_path_ops)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_slots_site_scope_idx
      ON content_slots (site_key, scope, enabled, position)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_publish_idx
      ON content_entries (status, publish_at)
      WHERE status = 'scheduled'
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_published_idx
      ON content_entries (site_key, type_id, published_at DESC)
  `);

  // Saleor 商品展示信息；Phase 1 先留列，后续 saleor-sync 填
  await database.raw(
    `ALTER TABLE content_fields ADD COLUMN IF NOT EXISTS enabled BOOLEAN NOT NULL DEFAULT TRUE`,
  );
  // Phase 6：登录才能读取
  await database.raw(
    `ALTER TABLE content_fields ADD COLUMN IF NOT EXISTS read_login_required BOOLEAN NOT NULL DEFAULT FALSE`,
  );

  await database.raw(`ALTER TABLE products ADD COLUMN IF NOT EXISTS name VARCHAR(255)`);
  await database.raw(`ALTER TABLE products ADD COLUMN IF NOT EXISTS thumbnail TEXT`);
  await database.raw(`ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT`);
  await database.raw(
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS specs JSONB NOT NULL DEFAULT '{}'::jsonb`,
  );

  // Phase 5：媒体文件夹 + 文本库 + AI 工作流
  await database.raw(
    `ALTER TABLE media_files ADD COLUMN IF NOT EXISTS folder VARCHAR(255) NOT NULL DEFAULT '/'`,
  );
  await database.raw(
    `ALTER TABLE media_files ADD COLUMN IF NOT EXISTS site_key VARCHAR(64)`,
  );
  await database.raw(`
    CREATE INDEX IF NOT EXISTS media_files_folder_idx
      ON media_files (site_key, folder, date_created DESC)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_text_assets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
      folder VARCHAR(255) NOT NULL DEFAULT '/',
      title VARCHAR(255),
      body TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_text_assets_folder_idx
      ON content_text_assets (site_key, folder, enabled, date_updated DESC)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_ai_jobs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE SET NULL,
      name VARCHAR(255) NOT NULL,
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      enabled BOOLEAN NOT NULL DEFAULT FALSE,
      field_config JSONB NOT NULL DEFAULT '{}'::jsonb,
      product_source JSONB NOT NULL DEFAULT '{}'::jsonb,
      data_api_url TEXT,
      data_api_password TEXT,
      sample_count INTEGER NOT NULL DEFAULT 5,
      schedule_cron VARCHAR(64),
      daily_limit INTEGER NOT NULL DEFAULT 50,
      last_run_at TIMESTAMPTZ,
      last_error TEXT,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    ALTER TABLE content_ai_jobs
      ADD COLUMN IF NOT EXISTS daily_limit INTEGER NOT NULL DEFAULT 50
  `);
  // 任务不绑站/渠：site_key 可空；数据来自任务上的数据接口
  await database.raw(`
    ALTER TABLE content_ai_jobs
      ADD COLUMN IF NOT EXISTS data_api_url TEXT,
      ADD COLUMN IF NOT EXISTS data_api_password TEXT,
      ADD COLUMN IF NOT EXISTS sample_count INTEGER NOT NULL DEFAULT 5
  `);
  await database.raw(`
    DO $$ BEGIN
      ALTER TABLE content_ai_jobs ALTER COLUMN site_key DROP NOT NULL;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `);
  await database.raw(`
    DO $$ BEGIN
      ALTER TABLE content_ai_jobs DROP CONSTRAINT IF EXISTS content_ai_jobs_site_key_fkey;
      ALTER TABLE content_ai_jobs
        ADD CONSTRAINT content_ai_jobs_site_key_fkey
        FOREIGN KEY (site_key) REFERENCES sites(key) ON DELETE SET NULL;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `);
  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_ai_runs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      job_id UUID NOT NULL REFERENCES content_ai_jobs(id) ON DELETE CASCADE,
      status VARCHAR(16) NOT NULL DEFAULT 'running',
      created INTEGER NOT NULL DEFAULT 0,
      failed INTEGER NOT NULL DEFAULT 0,
      skipped INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      finished_at TIMESTAMPTZ
    )
  `);
  await database.raw(`
    ALTER TABLE content_ai_runs
      ADD COLUMN IF NOT EXISTS skipped INTEGER NOT NULL DEFAULT 0
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_ai_jobs_site_idx
      ON content_ai_jobs (site_key, enabled, date_updated DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_ai_runs_job_started_idx
      ON content_ai_runs (job_id, started_at DESC)
  `);
}

/** 评论字段：对齐 YAML（账号/头像/昵称/正文/媒体）+ 评分 */
const REVIEW_FIELDS = [
  {
    key: 'account',
    label: '账号',
    field_type: 'account',
    required: false,
    position: 1,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'avatar',
    label: '头像',
    field_type: 'media',
    required: false,
    position: 2,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'user_name',
    label: '昵称',
    field_type: 'text',
    required: false,
    position: 3,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'created_at',
    label: '时间',
    field_type: 'datetime',
    required: false,
    position: 4,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'rating',
    label: '评分',
    field_type: 'rating',
    required: true,
    position: 5,
    submit_enabled: true,
    read_enabled: true,
    login_required: true,
    read_login_required: false,
    ai_enabled: true,
    is_system: false,
    options: { min: 1, max: 10 },
  },
  {
    key: 'content',
    label: '正文内容',
    field_type: 'rich_text',
    required: true,
    position: 6,
    submit_enabled: true,
    read_enabled: true,
    login_required: true,
    read_login_required: false,
    ai_enabled: true,
    is_system: false,
    options: { maxLength: 5000, allowHtml: false },
  },
  {
    key: 'media',
    label: '媒体文件',
    field_type: 'media_list',
    required: false,
    position: 7,
    submit_enabled: true,
    read_enabled: true,
    login_required: true,
    read_login_required: false,
    ai_enabled: true,
    is_system: false,
    options: { maxItems: 6 },
  },
];

const SUMMARY_FIELDS = [
  {
    key: 'product_slug',
    label: '产品 slug',
    field_type: 'text',
    required: true,
    position: 1,
    submit_enabled: true,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: false,
    options: {},
  },
  {
    key: 'summaries',
    label: '产品评论摘要',
    field_type: 'json',
    required: false,
    position: 2,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: true,
    is_system: false,
    options: {
      prompt:
        '给这个产品{{des}}写一个评论的摘要，要求不超过10个字，生成3-5条。评论的列表是{{pl-list}}',
    },
  },
];

const MERCHANT_FIELDS = [
  { key: 'legal_name', label: '法定主体名称', field_type: 'text', required: true, position: 1 },
  { key: 'legal_address', label: '注册地址', field_type: 'textarea', required: false, position: 2 },
  { key: 'vat_id', label: 'VAT / 税号', field_type: 'text', required: false, position: 3 },
  { key: 'register_no', label: '注册号', field_type: 'text', required: false, position: 4 },
  { key: 'email', label: '客服邮箱', field_type: 'text', required: false, position: 5 },
  { key: 'phone', label: '客服电话', field_type: 'text', required: false, position: 6 },
  { key: 'support_hours', label: '客服时间', field_type: 'text', required: false, position: 7 },
  { key: 'guarantee', label: '买家保障说明', field_type: 'textarea', required: false, position: 8 },
  { key: 'member_since', label: '始于', field_type: 'date', required: false, position: 9 },
  { key: 'terms_url', label: 'Terms URL', field_type: 'text', required: false, position: 10 },
  { key: 'privacy_url', label: 'Privacy URL', field_type: 'text', required: false, position: 11 },
  { key: 'returns_url', label: 'Returns URL', field_type: 'text', required: false, position: 12 },
  { key: 'shipping_url', label: 'Shipping URL', field_type: 'text', required: false, position: 13 },
  { key: 'buyer_protection_url', label: 'Buyer protection URL', field_type: 'text', required: false, position: 14 },
];

const SALEOR_CHANNEL_NAMES = {
  'eu-market': 'Europe',
  'jp-market': 'Japan',
  'pl-market': 'Poland',
  'hub-market': '24K Store',
};

async function ensureSaleorChannels(database, env) {
  const slugs = splitCsv(env.SALEOR_CHANNELS || 'eu-market,jp-market,hub-market');
  if (!slugs.length) return;
  const website = String(env.STORE_WEBSITE || env.SITE_URL || 'https://lynkvape.com').trim();
  for (const slug of slugs) {
    await database('channels')
      .insert({
        name: SALEOR_CHANNEL_NAMES[slug] || slug,
        slug,
        website,
      })
      .onConflict('slug')
      .ignore();
  }
}

async function ensureDefaultSite(database, env) {
  const key = defaultSiteKey(env);
  const name = defaultSiteName(env);
  const domain = cleanString(env.SITE_DOMAIN || env.PUBLIC_SITE_URL || '', 255);

  await database('sites')
    .insert({ key, name, domain: domain || null, enabled: true })
    .onConflict('key')
    .ignore();
  if (domain) {
    await database('sites')
      .where({ key })
      .whereNull('domain')
      .update({ domain });
  }

  // 不再自动写入 site_channels：类型/内容不绑站渠；渠道表独立维护即可

  return key;
}

async function ensureFields(database, typeId, fields, defaults = {}) {
  for (const field of fields) {
    const existing = await database('content_fields')
      .where({ type_id: typeId, key: field.key })
      .first();
    if (existing) continue;
    await database('content_fields').insert({
      type_id: typeId,
      submit_enabled: false,
      read_enabled: true,
      login_required: false,
      read_login_required: false,
      ai_enabled: false,
      is_system: false,
      enabled: true,
      ...defaults,
      ...field,
      options: JSON.stringify(field.options || {}),
      validation: JSON.stringify({}),
    });
  }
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

async function ensureGlobalType(database, { key, name, scope, renderer, settings = {}, fields, fieldDefaults }) {
  let type = await database('content_types').where({ key }).whereNull('site_key').first();
  if (!type) type = await database('content_types').where({ key }).first();

  if (!type) {
    const inserted = await database('content_types')
      .insert({
        site_key: null,
        key,
        name,
        scope,
        renderer,
        settings: JSON.stringify(settings),
        domains: JSON.stringify([]),
        moderation: settings.moderation === true,
        enabled: true,
      })
      .returning('*');
    type = inserted[0];
  } else if (type.site_key != null) {
    await database('content_types').where({ id: type.id }).update({
      site_key: null,
      date_updated: database.fn.now(),
    });
    type = { ...type, site_key: null };
  }

  await ensureFields(database, type.id, fields, fieldDefaults);
  return type;
}

async function ensureProductSlot(database, { siteKey, typeId, label = '评论', position = 1 }) {
  const slot = await database('content_slots')
    .where({ site_key: siteKey, scope: 'product', type_id: typeId })
    .whereNull('target_id')
    .first();
  if (slot) return slot;
  const inserted = await database('content_slots')
    .insert({
      site_key: siteKey,
      scope: 'product',
      target_id: null,
      type_id: typeId,
      label,
      position,
      display_mode: 'tab',
      enabled: true,
    })
    .returning('*');
  return inserted[0];
}

async function ensureReviewType(database, siteKey) {
  const type = await ensureGlobalType(database, {
    key: 'product_review',
    name: '产品评论',
    scope: 'product',
    renderer: 'review_list',
    settings: {
      source: 'entries',
      writeComments: false,
      ratingField: 'rating',
      ratingScale: 10,
      moderation: true,
      submitPolicy: 'logged_in',
      onePerUser: false,
      verifiedPurchaseRequired: false,
      verifiedPurchaseOnly: false,
    },
    fields: REVIEW_FIELDS,
  });
  // 已有环境：关掉默认双写（不覆盖运营显式 true）
  const settings = typeof type.settings === 'string' ? JSON.parse(type.settings || '{}') : (type.settings || {});
  if (settings.writeComments !== true && settings.source !== 'comments') {
    await database('content_types')
      .where({ id: type.id })
      .update({
        settings: JSON.stringify({ ...settings, source: 'entries', writeComments: false }),
        date_updated: database.fn.now(),
      });
  }
  await ensureProductSlot(database, { siteKey, typeId: type.id });
  return type;
}

async function ensureProductSummaryType(database) {
  return ensureGlobalType(database, {
    key: 'product_summary',
    name: '产品评论摘要',
    scope: 'product',
    renderer: 'rich_text',
    settings: {
      moderation: false,
      aiPrompt:
        '给这个产品{{des}}写一个评论的摘要，要求不超过10个字，生成3-5条。评论的列表是{{pl-list}}',
    },
    fields: SUMMARY_FIELDS,
  });
}

async function ensureMerchantProfileType(database) {
  return ensureGlobalType(database, {
    key: 'merchant_profile',
    name: '商户档案',
    scope: 'global',
    renderer: 'merchant_profile',
    settings: {},
    fields: MERCHANT_FIELDS,
    fieldDefaults: {
      submit_enabled: false,
      read_enabled: true,
      login_required: false,
      read_login_required: false,
      ai_enabled: false,
      is_system: false,
      enabled: true,
    },
  });
}

/**
 * 默认数据：站点（可选维度）、全局类型/字段（不绑站渠）、内容位。
 * 只补缺；不自动写 site_channels。
 */
export async function seedDefaultContent(database, env = process.env, logger) {
  await ensureSaleorChannels(database, env);
  await mergeGlobalContentTypes(database, logger);
  const siteKey = await ensureDefaultSite(database, env);
  const type = await ensureReviewType(database, siteKey);
  await ensureProductSummaryType(database);
  await ensureMerchantProfileType(database);

  logger?.info?.(`内容引擎默认数据已就绪：site=${siteKey} type=${type.key}+product_summary`);
  return { siteKey, typeId: type.id };
}

export async function bootstrapContentEngine(database, env = process.env, logger) {
  await ensureContentSchema(database);
  return seedDefaultContent(database, env, logger);
}

export { DEFAULT_SITE_KEY, REVIEW_FIELDS };
