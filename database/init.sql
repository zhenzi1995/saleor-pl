-- 业务表（Directus Studio 通过 Collection 映射管理）
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(128) NOT NULL UNIQUE,
  website TEXT NOT NULL,
  date_created TIMESTAMPTZ DEFAULT NOW(),
  date_updated TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku VARCHAR(255) NOT NULL UNIQUE,
  date_created TIMESTAMPTZ DEFAULT NOW(),
  date_updated TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comment_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  is_ai_user BOOLEAN NOT NULL DEFAULT FALSE,
  oidc_sub VARCHAR(255) UNIQUE,
  date_created TIMESTAMPTZ DEFAULT NOW(),
  date_updated TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
  avg_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  summaries JSONB NOT NULL DEFAULT '[]',
  date_updated TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  url TEXT NOT NULL,
  type VARCHAR(32) NOT NULL,
  title VARCHAR(255),
  date_created TIMESTAMPTZ DEFAULT NOW(),
  date_updated TIMESTAMPTZ DEFAULT NOW()
);

-- 合并配置为单表 Singleton
CREATE TABLE IF NOT EXISTS app_settings (
  id VARCHAR(64) PRIMARY KEY DEFAULT 'default',
  oidc_token_url TEXT NOT NULL DEFAULT '',
  oidc_jwks_url TEXT NOT NULL DEFAULT '',
  oidc_userinfo_url TEXT NOT NULL DEFAULT '',
  oidc_issuer TEXT,
  ai_api_url TEXT NOT NULL DEFAULT '',
  ai_api_key TEXT,
  ai_model TEXT,
  comment_prompt TEXT NOT NULL DEFAULT '请为 SKU {sku} 写一条中文商品评论',
  summary_prompt TEXT NOT NULL DEFAULT '请根据评论生成中文购买摘要',
  ai_comment_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ai_comment_daily_count INTEGER NOT NULL DEFAULT 10,
  ai_comment_skus JSONB NOT NULL DEFAULT '[]',
  ai_comment_channel_slug TEXT,
  ai_summary_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ai_summary_times JSONB NOT NULL DEFAULT '["09:00","18:00"]',
  saleor_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  date_updated TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO app_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 占位表：仅用于 Studio 侧边栏「评论」菜单，实际评论在 comments_{slug}
CREATE TABLE IF NOT EXISTS comment_manager (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid()
);
