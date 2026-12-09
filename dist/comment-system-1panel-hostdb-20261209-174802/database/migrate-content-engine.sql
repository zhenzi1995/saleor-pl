-- 内容引擎（Phase 1）：站点 / 类型 / 字段 / 条目 / 内容位
-- 幂等脚本：可重复执行。扩展启动时也会跑同一套 bootstrap，正常不用手工执行。
-- 用法：docker compose exec -T postgres psql -U postgres -d comment_system < database/migrate-content-engine.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  domain TEXT,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS site_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
  channel_slug VARCHAR(128) NOT NULL REFERENCES channels(slug) ON DELETE CASCADE,
  UNIQUE (site_key, channel_slug)
);

CREATE TABLE IF NOT EXISTS content_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
  key VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  scope VARCHAR(16) NOT NULL DEFAULT 'product',
  renderer VARCHAR(32) NOT NULL DEFAULT 'rich_text',
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  domains JSONB NOT NULL DEFAULT '[]'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE content_types
  ADD COLUMN IF NOT EXISTS domains JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS content_types_site_key_idx
  ON content_types (site_key, key);
CREATE UNIQUE INDEX IF NOT EXISTS content_types_shared_key_idx
  ON content_types (key) WHERE site_key IS NULL;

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
  read_login_required BOOLEAN NOT NULL DEFAULT FALSE,
  ai_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  options JSONB NOT NULL DEFAULT '{}'::jsonb,
  validation JSONB NOT NULL DEFAULT '{}'::jsonb,
  date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (type_id, key)
);

ALTER TABLE content_fields
  ADD COLUMN IF NOT EXISTS enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE content_fields
  ADD COLUMN IF NOT EXISTS read_login_required BOOLEAN NOT NULL DEFAULT FALSE;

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
);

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
);

CREATE UNIQUE INDEX IF NOT EXISTS content_slots_unique_idx
  ON content_slots (site_key, scope, COALESCE(target_id, ''), type_id);

CREATE INDEX IF NOT EXISTS content_entries_type_site_date_idx
  ON content_entries (type_id, site_key, status, date_created DESC);
CREATE INDEX IF NOT EXISTS content_entries_type_site_product_idx
  ON content_entries (type_id, site_key, product_sku, status, date_created DESC);
CREATE INDEX IF NOT EXISTS content_entries_type_channel_idx
  ON content_entries (type_id, channel_slug, status, date_created DESC);
CREATE INDEX IF NOT EXISTS content_entries_data_gin
  ON content_entries USING GIN (data jsonb_path_ops);
CREATE INDEX IF NOT EXISTS content_slots_site_scope_idx
  ON content_slots (site_key, scope, enabled, position);

ALTER TABLE content_entries
  ADD COLUMN IF NOT EXISTS author_kind VARCHAR(16) NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS author_admin_id UUID,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS publish_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS source_ref VARCHAR(512);

CREATE UNIQUE INDEX IF NOT EXISTS content_entries_source_ref_idx
  ON content_entries (type_id, source_ref)
  WHERE source_ref IS NOT NULL;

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
);
CREATE UNIQUE INDEX IF NOT EXISTS content_categories_site_slug_idx
  ON content_categories (site_key, slug);

CREATE TABLE IF NOT EXISTS content_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
  slug VARCHAR(128) NOT NULL,
  name VARCHAR(255) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  date_created TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS content_tags_site_slug_idx
  ON content_tags (site_key, slug);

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
);
CREATE INDEX IF NOT EXISTS content_api_keys_site_idx
  ON content_api_keys (site_key, enabled, date_created DESC);

CREATE INDEX IF NOT EXISTS content_entries_publish_idx
  ON content_entries (status, publish_at)
  WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS content_entries_published_idx
  ON content_entries (site_key, type_id, published_at DESC);

-- Saleor 商品展示信息（后续 saleor-sync 填）
ALTER TABLE products ADD COLUMN IF NOT EXISTS name VARCHAR(255);
ALTER TABLE products ADD COLUMN IF NOT EXISTS thumbnail TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS specs JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Phase 5：媒体文件夹 / 文本库 / AI 工作流
ALTER TABLE media_files ADD COLUMN IF NOT EXISTS folder VARCHAR(255) NOT NULL DEFAULT '/';
ALTER TABLE media_files ADD COLUMN IF NOT EXISTS site_key VARCHAR(64);
CREATE INDEX IF NOT EXISTS media_files_folder_idx
  ON media_files (site_key, folder, date_created DESC);

CREATE TABLE IF NOT EXISTS content_text_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
  folder VARCHAR(255) NOT NULL DEFAULT '/',
  title VARCHAR(255),
  body TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS content_text_assets_folder_idx
  ON content_text_assets (site_key, folder, enabled, date_updated DESC);

CREATE TABLE IF NOT EXISTS content_ai_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  field_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  product_source JSONB NOT NULL DEFAULT '{}'::jsonb,
  schedule_cron VARCHAR(64),
  last_run_at TIMESTAMPTZ,
  last_error TEXT,
  date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS content_ai_jobs_site_idx
  ON content_ai_jobs (site_key, enabled, date_updated DESC);
ALTER TABLE content_ai_jobs
  ADD COLUMN IF NOT EXISTS daily_limit INTEGER NOT NULL DEFAULT 50;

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
);
ALTER TABLE content_ai_runs
  ADD COLUMN IF NOT EXISTS skipped INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS content_ai_runs_job_started_idx
  ON content_ai_runs (job_id, started_at DESC);

