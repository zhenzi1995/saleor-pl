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
      type_id UUID REFERENCES content_types(id) ON DELETE CASCADE,
      key VARCHAR(64) NOT NULL,
      label VARCHAR(255) NOT NULL,
      field_type VARCHAR(32) NOT NULL,
      required BOOLEAN NOT NULL DEFAULT FALSE,
      position INTEGER NOT NULL DEFAULT 0,
      ai_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      is_system BOOLEAN NOT NULL DEFAULT FALSE,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      options JSONB NOT NULL DEFAULT '{}'::jsonb,
      validation JSONB NOT NULL DEFAULT '{}'::jsonb,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (type_id, key)
    )
  `);
  // 字段全局化：新字段不再归属某个类型（type_id 可空，使用关系走绑定表）
  await database.raw(`
    ALTER TABLE content_fields ALTER COLUMN type_id DROP NOT NULL
  `);
  // 需求：字段不再有「允许提交/提交需要登录/允许获取/获取需要登录」开关
  await database.raw(`
    ALTER TABLE content_fields
      DROP COLUMN IF EXISTS submit_enabled,
      DROP COLUMN IF EXISTS read_enabled,
      DROP COLUMN IF EXISTS login_required,
      DROP COLUMN IF EXISTS read_login_required
  `);

  // v2：字段↔类型多对多（一个字段可被多个类型圈选；类型圈选字段）。
  // content_fields.type_id 保留为遗留列（老类型仍绑单个字段），新字段走绑定表。
  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_type_fields (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      field_id UUID NOT NULL REFERENCES content_fields(id) ON DELETE CASCADE,
      position INTEGER NOT NULL DEFAULT 0,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (type_id, field_id)
    )
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_type_fields_field_idx
      ON content_type_fields (field_id)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_engine_migrations (
      name VARCHAR(128) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

  // 内容平台 v2：URL 级定位（domain/channel/slug）+ 用户 + 父级 + 类型 slug 副本。
  // 旧列（site_key/product_sku/author_*）保留，老挂件继续读写，前台切完再清理。
  await database.raw(`
    ALTER TABLE content_entries
      ADD COLUMN IF NOT EXISTS domain VARCHAR(255),
      ADD COLUMN IF NOT EXISTS slug VARCHAR(255),
      ADD COLUMN IF NOT EXISTS parent_uuid UUID,
      ADD COLUMN IF NOT EXISTS content_slug VARCHAR(64)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_v2_locator_idx
      ON content_entries (domain, channel_slug, slug, content_slug, status, date_created DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_v2_parent_idx
      ON content_entries (parent_uuid, content_slug, date_created DESC)
  `);
  // 条目 slug 是系统生成的随机 UUID；页面定位改为 product_sku（页面 Slug）。
  await database.raw(`
    ALTER TABLE content_entries
      ALTER COLUMN slug SET DEFAULT gen_random_uuid()::text
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_v2_page_idx
      ON content_entries (domain, channel_slug, product_sku, content_slug, status, date_created DESC)
  `);
  await database.raw(`
    CREATE OR REPLACE FUNCTION content_entries_slug_uuid()
    RETURNS trigger AS $$
    BEGIN
      IF NEW.slug IS NULL OR btrim(NEW.slug) = '' THEN
        NEW.slug := gen_random_uuid()::text;
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql
  `);
  await database.raw(`
    DROP TRIGGER IF EXISTS content_entries_slug_uuid_trg ON content_entries
  `);
  await database.raw(`
    CREATE TRIGGER content_entries_slug_uuid_trg
      BEFORE INSERT ON content_entries
      FOR EACH ROW EXECUTE FUNCTION content_entries_slug_uuid()
  `);
  // 内容提交限流：按账号全局固定窗口，多进程/重启共享；不再使用进程内 Map。
  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_submit_rate_limits (
      limit_key VARCHAR(255) PRIMARY KEY,
      window_started_at TIMESTAMPTZ NOT NULL,
      count INTEGER NOT NULL
    )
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

  // 用户模块：Logto 登录用户首见自动建档（id=sub），AI 假用户 is_fake_user=true
  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      oidc_sub VARCHAR(255),
      user_account VARCHAR(255) NOT NULL,
      email VARCHAR(255),
      name VARCHAR(255),
      avatar TEXT,
      is_fake_user BOOLEAN NOT NULL DEFAULT FALSE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_users_sub_idx
      ON content_users (oidc_sub) WHERE oidc_sub IS NOT NULL
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_slots (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      scope VARCHAR(16) NOT NULL DEFAULT 'product',
      target_id VARCHAR(255),
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      label VARCHAR(255),
      label_i18n JSONB NOT NULL DEFAULT '{}'::jsonb,
      position INTEGER NOT NULL DEFAULT 0,
      display_mode VARCHAR(16) NOT NULL DEFAULT 'tab',
      enabled BOOLEAN NOT NULL DEFAULT TRUE
    )
  `);
  await database.raw(`
    ALTER TABLE content_slots
      ADD COLUMN IF NOT EXISTS label_i18n JSONB NOT NULL DEFAULT '{}'::jsonb
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_slots_unique_idx
      ON content_slots (site_key, scope, COALESCE(target_id, ''), type_id)
  `);

  // 老数据迁移：问答内容位以前只有一个中文 label；给已有行补一份多语言标题。
  // 之后的新站点/新类型直接从后台上传 label_i18n，不再依赖前端硬编码翻译。
  const qaType = await database('content_types').where({ key: 'product_qa' }).first('id');
  if (qaType) {
    const qaLabels = {
      en: 'Questions & Answers',
      ja: 'よくある質問',
      sl: 'Vprašanja in odgovori',
      sk: 'Otázky a odpovede',
      cs: 'Otázky a odpovědi',
      pl: 'Pytania i odpowiedzi',
      hu: 'Kérdések és válaszok',
      hr: 'Pitanja i odgovori',
      ro: 'Întrebări și răspunsuri',
      bg: 'Въпроси и отговори',
      de: 'Fragen und Antworten',
      fr: 'Questions et réponses',
      es: 'Preguntas y respuestas',
      it: 'Domande e risposte',
      pt: 'Perguntas e respostas',
    };
    const qaSlots = await database('content_slots')
      .where({ type_id: qaType.id })
      .select('id', 'label_i18n');
    for (const slot of qaSlots) {
      const existing = slot.label_i18n && typeof slot.label_i18n === 'object' && !Array.isArray(slot.label_i18n)
        ? slot.label_i18n
        : {};
      const merged = { ...qaLabels, ...existing };
      if (Object.keys(merged).length !== Object.keys(existing).length) {
        await database('content_slots').where({ id: slot.id }).update({ label_i18n: merged });
      }
    }
  }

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

  // 旧 Saleor 商品同步已移除；历史列继续保留兼容
  await database.raw(
    `ALTER TABLE content_fields ADD COLUMN IF NOT EXISTS enabled BOOLEAN NOT NULL DEFAULT TRUE`,
  );
  // v2：列表隐藏（勾选后列表查询不返回该字段）
  await database.raw(
    `ALTER TABLE content_fields ADD COLUMN IF NOT EXISTS list_hidden BOOLEAN NOT NULL DEFAULT FALSE`,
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
  await database.raw(
    `ALTER TABLE media_files ADD COLUMN IF NOT EXISTS file_id UUID`,
  );
  await database.raw(`
    CREATE INDEX IF NOT EXISTS media_files_folder_idx
      ON media_files (site_key, folder, date_created DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS media_files_file_id_idx
      ON media_files (file_id)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_text_assets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
      title VARCHAR(255),
      body TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  // 文本库不再分文件夹：老库直接移除 folder 列与索引
  await database.raw(`
    DROP INDEX IF EXISTS content_text_assets_folder_idx
  `);
  await database.raw(`
    ALTER TABLE content_text_assets DROP COLUMN IF EXISTS folder
  `);
  // v2：文本库增加 slug（对外稳定标识）
  await database.raw(
    `ALTER TABLE content_text_assets ADD COLUMN IF NOT EXISTS slug VARCHAR(255)`,
  );
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_text_assets_slug_idx
      ON content_text_assets (site_key, slug)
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
      schedule_time VARCHAR(5),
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
  await database.raw(`
    ALTER TABLE content_ai_jobs
      ADD COLUMN IF NOT EXISTS schedule_time VARCHAR(5)
  `);
  // AI 任务生成后是否直接发布（默认草稿）
  await database.raw(`
    ALTER TABLE content_ai_jobs
      ADD COLUMN IF NOT EXISTS auto_publish BOOLEAN NOT NULL DEFAULT FALSE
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
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'rating',
    label: '评分',
    field_type: 'rating',
    required: true,
    position: 3,
    ai_enabled: true,
    is_system: false,
    options: { min: 1, max: 10 },
  },
  {
    key: 'content',
    label: '正文内容',
    field_type: 'rich_text',
    required: true,
    position: 4,
    ai_enabled: true,
    is_system: false,
    options: { maxLength: 5000, allowHtml: false },
  },
  {
    key: 'media',
    label: '媒体文件',
    field_type: 'media_list',
    required: false,
    position: 5,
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
    ai_enabled: true,
    is_system: false,
    options: {
      prompt:
        '给这个产品{{des}}写一个评论的摘要，要求不超过10个字，生成3-5条。评论的列表是{{pl-list}}',
    },
  },
];

// 社区内容类型：用户问答、用户长评测、全站使用教程。
// 新字段统一用独立 key + AI 关闭，避免复用评论/摘要字段时继承 AI 允许标记。
const COMMUNITY_FIELD_DEFS = {
  question: {
    key: 'question',
    label: '问题',
    field_type: 'text',
    required: true,
    position: 2,
    ai_enabled: false,
    is_system: false,
    options: { maxLength: 500 },
  },
  answer: {
    key: 'answer',
    label: '回答',
    field_type: 'textarea',
    required: true,
    position: 3,
    ai_enabled: false,
    is_system: false,
    options: { maxLength: 5000 },
  },
  evaluation_title: {
    key: 'evaluation_title',
    label: '评测标题',
    field_type: 'text',
    required: true,
    position: 2,
    ai_enabled: false,
    is_system: false,
    options: { maxLength: 180 },
  },
  evaluation_rating: {
    key: 'evaluation_rating',
    label: '评测评分',
    field_type: 'rating',
    required: true,
    position: 3,
    ai_enabled: false,
    is_system: false,
    options: { min: 1, max: 10 },
  },
  evaluation_content: {
    key: 'evaluation_content',
    label: '评测正文',
    field_type: 'rich_text',
    required: true,
    position: 4,
    ai_enabled: false,
    is_system: false,
    options: { maxLength: 10000, allowHtml: false },
  },
  evaluation_pros: {
    key: 'evaluation_pros',
    label: '优点',
    field_type: 'textarea',
    required: false,
    position: 5,
    ai_enabled: false,
    is_system: false,
    options: { maxLength: 2000 },
  },
  evaluation_cons: {
    key: 'evaluation_cons',
    label: '缺点',
    field_type: 'textarea',
    required: false,
    position: 6,
    ai_enabled: false,
    is_system: false,
    options: { maxLength: 2000 },
  },
  evaluation_media: {
    key: 'evaluation_media',
    label: '评测图片/视频',
    field_type: 'media_list',
    required: false,
    position: 7,
    ai_enabled: false,
    is_system: false,
    options: { maxItems: 6 },
  },
  tutorial_title: {
    key: 'tutorial_title',
    label: '教程标题',
    field_type: 'text',
    required: true,
    position: 2,
    ai_enabled: false,
    is_system: false,
    options: { maxLength: 180 },
  },
  tutorial_content: {
    key: 'tutorial_content',
    label: '教程正文',
    field_type: 'rich_text',
    required: true,
    position: 3,
    ai_enabled: false,
    is_system: false,
    options: { maxLength: 20000, allowHtml: false },
  },
  tutorial_media: {
    key: 'tutorial_media',
    label: '教程图片/视频',
    field_type: 'media_list',
    required: false,
    position: 4,
    ai_enabled: false,
    is_system: false,
    options: { maxItems: 10 },
  },
};

const COMMUNITY_TYPE_DEFS = [
  {
    key: 'product_qa',
    name: '产品问答',
    scope: 'product',
    renderer: 'faq_list',
    fields: ['question', 'answer'],
    legacyKeys: [],
    slot: { label: '产品问答', position: 10, i18n: 'qa' },
  },
  {
    key: 'product_evaluation',
    name: '产品评测',
    scope: 'product',
    renderer: 'rich_text',
    fields: [
      'evaluation_title',
      'evaluation_rating',
      'evaluation_content',
      'evaluation_pros',
      'evaluation_cons',
      'evaluation_media',
    ],
    legacyKeys: ['summaries', 'media'],
    slot: { label: '产品评测', position: 20, i18n: 'evaluation' },
  },
  {
    key: 'usage_tutorial',
    name: '使用教程',
    scope: 'global',
    renderer: 'rich_text',
    fields: ['tutorial_title', 'tutorial_content', 'tutorial_media'],
    legacyKeys: ['media'],
    slot: { label: '使用教程', position: 20, i18n: 'tutorial' },
  },
];

const COMMUNITY_SLOT_LABELS = {
  qa: {
    bg: 'Въпроси и отговори',
    cs: 'Otázky a odpovědi',
    de: 'Fragen und Antworten',
    en: 'Questions & Answers',
    es: 'Preguntas y respuestas',
    fr: 'Questions et réponses',
    hr: 'Pitanja i odgovori',
    hu: 'Kérdések és válaszok',
    it: 'Domande e risposte',
    ja: 'よくある質問',
    pl: 'Pytania i odpowiedzi',
    pt: 'Perguntas e respostas',
    ro: 'Întrebări și răspunsuri',
    sk: 'Otázky a odpovede',
    sl: 'Vprašanja in odgovori',
  },
  evaluation: {
    bg: 'Оценки на продукти',
    cs: 'Hodnocení produktů',
    de: 'Produktbewertungen',
    en: 'Product Reviews',
    es: 'Evaluaciones de productos',
    fr: 'Évaluations de produits',
    hr: 'Recenzije proizvoda',
    hu: 'Termékértékelések',
    it: 'Recensioni dei prodotti',
    ja: '製品レビュー',
    pl: 'Recenzje produktów',
    pt: 'Avaliações de produtos',
    ro: 'Evaluări de produse',
    sk: 'Hodnotenia produktov',
    sl: 'Ocene izdelkov',
  },
  tutorial: {
    bg: 'Ръководство за употреба',
    cs: 'Návod k použití',
    de: 'Gebrauchsanleitung',
    en: 'Usage Guide',
    es: 'Guía de uso',
    fr: "Guide d'utilisation",
    hr: 'Upute za korištenje',
    hu: 'Használati útmutató',
    it: "Guida all'uso",
    ja: '使用ガイド',
    pl: 'Instrukcja obsługi',
    pt: 'Guia de uso',
    ro: 'Ghid de utilizare',
    sk: 'Návod na použitie',
    sl: 'Navodila za uporabo',
  },
};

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
    let fieldId = existing?.id;
    if (!existing) {
      const inserted = await database('content_fields')
        .insert({
          type_id: typeId,
          ai_enabled: false,
          is_system: false,
          enabled: true,
          ...defaults,
          ...field,
          options: JSON.stringify(field.options || {}),
          validation: JSON.stringify({}),
        })
        .returning('id');
      fieldId = inserted[0]?.id;
    }
    // 绑定表同步（幂等）
    if (fieldId) {
      await database('content_type_fields')
        .insert({ type_id: typeId, field_id: fieldId, position: field.position || 0 })
        .onConflict(['type_id', 'field_id'])
        .ignore();
    }
  }
}

async function getCanonicalAccountField(database) {
  const byKey = await database('content_fields')
    .where({ key: 'account' })
    .where('enabled', true)
    .orderByRaw('CASE WHEN is_system THEN 0 ELSE 1 END')
    .orderBy('date_created', 'asc')
    .first();
  if (byKey) return byKey;
  return database('content_fields')
    .where({ field_type: 'account' })
    .where('enabled', true)
    .orderByRaw('CASE WHEN is_system THEN 0 ELSE 1 END')
    .orderBy('date_created', 'asc')
    .first();
}

/** 给单个内容类型自动补上账号字段绑定；幂等。 */
export async function bindAccountFieldToType(database, typeId) {
  if (!typeId) return null;
  const field = await getCanonicalAccountField(database);
  if (!field) return null;
  const existing = await database('content_type_fields')
    .where({ type_id: typeId, field_id: field.id })
    .first();
  if (existing) return existing;
  const maxRow = await database('content_type_fields')
    .where({ type_id: typeId })
    .max({ max: 'position' })
    .first();
  const position = Number(maxRow?.max || 0) + 1;
  const inserted = await database('content_type_fields')
    .insert({ type_id: typeId, field_id: field.id, position })
    .returning('*');
  return inserted[0] || null;
}

/** 所有内容类型都自动绑定 account 字段（账号由用户模块填写，客户端不能提交）。 */
export async function ensureAccountFieldBindings(database, logger) {
  const field = await getCanonicalAccountField(database);
  if (!field) return { bound: 0 };
  const types = await database('content_types').select('id');
  let bound = 0;
  for (const type of types) {
    const before = await database('content_type_fields')
      .where({ type_id: type.id, field_id: field.id })
      .first();
    if (before) continue;
    await bindAccountFieldToType(database, type.id);
    bound += 1;
  }
  if (bound) logger?.info?.(`已为 ${bound} 个内容类型自动绑定 account 字段`);
  return { bound };
}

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

function parseTypeSettings(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return { ...value };
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

/** 全局字段：新字段 type_id 留空，旧字段按 key 复用。 */
async function ensureCommunityField(database, def) {
  let field = await database('content_fields')
    .where({ key: def.key })
    .orderByRaw('CASE WHEN type_id IS NULL THEN 0 ELSE 1 END')
    .orderBy('date_created', 'asc')
    .first();
  if (!field) {
    const inserted = await database('content_fields')
      .insert({
        type_id: null,
        key: def.key,
        label: def.label,
        field_type: def.field_type,
        required: Boolean(def.required),
        position: 0,
        ai_enabled: false,
        is_system: false,
        enabled: true,
        options: JSON.stringify(def.options || {}),
        validation: JSON.stringify({}),
      })
      .returning('*');
    field = inserted[0];
  } else {
    const patch = {
      ai_enabled: false,
      required: Boolean(def.required),
      enabled: true,
    };
    // 只同步新类型要求的字段开关，不覆盖运营改过的 label/options。
    await database('content_fields').where({ id: field.id }).update(patch);
    field = { ...field, ...patch };
  }
  return field;
}

async function bindCommunityField(database, typeId, field, position) {
  const existing = await database('content_type_fields')
    .where({ type_id: typeId, field_id: field.id })
    .first();
  if (existing) {
    if (!Number(existing.position) && position) {
      await database('content_type_fields').where({ id: existing.id }).update({ position });
    }
    return;
  }
  await database('content_type_fields')
    .insert({ type_id: typeId, field_id: field.id, position: position || 1 })
    .onConflict(['type_id', 'field_id'])
    .ignore();
}

async function ensureCommunityType(database, siteKey, def, logger) {
  let type = await database('content_types').where({ key: def.key }).whereNull('site_key').first();
  if (!type) type = await database('content_types').where({ key: def.key }).first();

  const settings = {
    ...(type ? parseTypeSettings(type.settings) : {}),
    source: 'entries',
    moderation: false,
    submitPolicy: 'logged_in',
    writeComments: false,
    onePerUserProduct: def.key === 'product_evaluation',
  };

  if (!type) {
    const inserted = await database('content_types')
      .insert({
        site_key: null,
        key: def.key,
        name: def.name,
        scope: def.scope,
        renderer: def.renderer,
        settings: JSON.stringify(settings),
        domains: JSON.stringify([]),
        moderation: false,
        enabled: true,
      })
      .returning('*');
    type = inserted[0];
  } else {
    const patch = {
      moderation: false,
      settings: JSON.stringify(settings),
      date_updated: database.fn.now(),
    };
    if (def.key === 'usage_tutorial' && type.scope !== 'global') patch.scope = 'global';
    if (!type.name) patch.name = def.name;
    if (!type.renderer) patch.renderer = def.renderer;
    await database('content_types').where({ id: type.id }).update(patch);
    type = { ...type, ...patch };
  }

  const fields = [];
  for (const key of def.fields) {
    fields.push(await ensureCommunityField(database, COMMUNITY_FIELD_DEFS[key]));
  }
  for (let i = 0; i < fields.length; i += 1) {
    await bindCommunityField(database, type.id, fields[i], i + 2);
  }

  const marker = Number(settings.communityContentVersion) || 0;
  if (marker < 2 && def.legacyKeys.length) {
    const entries = await database('content_entries').where({ type_id: type.id }).count({ count: '*' }).first();
    if (Number(entries?.count || 0) === 0) {
      const legacyFields = await database('content_fields').whereIn('key', def.legacyKeys).select('id', 'key');
      if (legacyFields.length) {
        await database('content_type_fields')
          .where({ type_id: type.id })
          .whereIn('field_id', legacyFields.map((row) => row.id))
          .del();
      }
    } else {
      logger?.warn?.({
        typeKey: def.key,
        entries: Number(entries?.count || 0),
        message: '社区内容类型有内容，保留旧字段绑定',
      });
    }
  }

  await database('content_types')
    .where({ id: type.id })
    .update({
      settings: JSON.stringify({ ...settings, communityContentVersion: 2 }),
    });

  if (def.slot) {
    const slotScope = type.scope === 'global' ? 'global' : 'product';
    const existingSlot = await database('content_slots')
      .where({ site_key: siteKey, type_id: type.id, scope: slotScope })
      .whereNull('target_id')
      .first();
    if (!existingSlot) {
      const labelI18n = COMMUNITY_SLOT_LABELS[def.slot.i18n] || {};
      const inserted = await database('content_slots')
        .insert({
          site_key: siteKey,
          scope: slotScope,
          target_id: null,
          type_id: type.id,
          label: def.slot.label,
          label_i18n: JSON.stringify(labelI18n),
          position: def.slot.position,
          display_mode: 'section',
          enabled: true,
        })
        .returning('*');
      logger?.info?.(`已补充内容位：${def.slot.label} (${def.key})`);
      return { type, slot: inserted[0] };
    }
  }
  return { type };
}

/**
 * 新社区内容类型与字段：只迁移一次；迁移完成后用户删除类型/字段不会被下次启动重建。
 * 有内容的旧类型不清理字段绑定。
 */
const COMMUNITY_MIGRATION = 'community_content_types_v1';
async function ensureCommunityContentTypes(database, siteKey, logger) {
  const applied = await database('content_engine_migrations')
    .where({ name: COMMUNITY_MIGRATION })
    .first();
  if (applied) return;
  for (const def of COMMUNITY_TYPE_DEFS) {
    await ensureCommunityType(database, siteKey, def, logger);
  }
  // 问答字段关闭 AI：即使以前误开了，也不应生成 AI 问答。
  await database('content_fields')
    .whereIn('key', ['question', 'answer'])
    .update({ ai_enabled: false });
  await database('content_engine_migrations')
    .insert({ name: COMMUNITY_MIGRATION })
    .onConflict('name')
    .ignore();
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
      const settings = parseTypeSettings(row.settings);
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
      onePerUserProduct: true,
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
      ai_enabled: false,
      is_system: false,
      enabled: true,
    },
  });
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
  await ensureCommunityContentTypes(database, siteKey, logger);
  await ensureOnePerUserProductDefaults(database, logger);
  await ensureEntryIdentityMigration(database, logger);
  await ensureAiDirectPublishMigration(database, logger);
  await backfillFieldTypeBindings(database);
  await ensureReviewTimeFieldMigration(database, logger);
  await cleanupLegacyContentFields(database, logger);
  await ensureAccountFieldBindings(database, logger);
  await backfillV2Columns(database, logger);
  await mergeContentUsers(database);
  await backfillEntryAccounts(database, logger);
  await cleanupLegacyContentColumns(database, logger);
  await cleanupLegacyCommentTables(database, logger);

  logger?.info?.(`内容引擎默认数据已就绪：site=${siteKey} type=${type.key}+product_summary`);
  return { siteKey, typeId: type.id };
}

/** 评论图片使用 /assets/{id} 公开地址；Directus 默认 Public 策略没有 directus_files 权限会返回 403。 */
async function ensurePublicFileReadPermission(database, logger) {
  try {
    await database.raw(`
      INSERT INTO directus_permissions (collection, action, fields, policy)
      SELECT 'directus_files', 'read', '*', a.policy
      FROM directus_access a
      WHERE a.role IS NULL AND a."user" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM directus_permissions p
          WHERE p.collection = 'directus_files'
            AND p.action = 'read'
            AND p.policy = a.policy
        )
    `);
  } catch (error) {
    logger?.warn?.(`公开文件权限补齐失败：${error.message}`);
  }
}

export async function bootstrapContentEngine(database, env = process.env, logger) {
  await ensureContentSchema(database);
  const seeded = await seedDefaultContent(database, env, logger);
  await ensurePublicFileReadPermission(database, logger);
  return seeded;
}

export { DEFAULT_SITE_KEY, REVIEW_FIELDS };
