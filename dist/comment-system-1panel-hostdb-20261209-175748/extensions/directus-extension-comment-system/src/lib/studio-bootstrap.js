import { MODULE_BAR } from './studio-trim.js';

/** 启动时补全 Studio 字段与模块栏（免手动跑 migrate） */
export async function bootstrapStudioFields(database, logger) {
  await database.raw(`
    ALTER TABLE app_settings
      ADD COLUMN IF NOT EXISTS saleor_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS saleor_skus_by_channel JSONB NOT NULL DEFAULT '{}'::jsonb
  `);

  // OIDC / API URL 等字段统一为 TEXT，避免 VALUE_TOO_LONG（Directus 从库表自省类型，无需改 directus_fields）
  await database.raw(`
    ALTER TABLE app_settings
      ALTER COLUMN oidc_token_url TYPE TEXT,
      ALTER COLUMN oidc_jwks_url TYPE TEXT,
      ALTER COLUMN oidc_userinfo_url TYPE TEXT,
      ALTER COLUMN oidc_issuer TYPE TEXT,
      ALTER COLUMN ai_api_url TYPE TEXT,
      ALTER COLUMN ai_api_key TYPE TEXT,
      ALTER COLUMN ai_model TYPE TEXT,
      ALTER COLUMN comment_prompt TYPE TEXT,
      ALTER COLUMN summary_prompt TYPE TEXT,
      ALTER COLUMN ai_comment_channel_slug TYPE TEXT
  `);

  await database.raw(`
    UPDATE directus_fields
    SET required = false,
        validation = NULL,
        hidden = false
    WHERE collection = 'app_settings'
      AND field IN (
        'oidc_jwks_url', 'oidc_userinfo_url', 'oidc_issuer',
        'ai_api_url', 'ai_api_key', 'ai_model',
        'saleor_sync_enabled'
      )
  `);

  await database.raw(`
    UPDATE directus_fields
    SET hidden = true,
        required = false
    WHERE collection = 'app_settings'
      AND field IN (
        'comment_prompt', 'summary_prompt', 'ai_comment_channel_slug',
        'ai_comment_enabled', 'ai_comment_daily_count', 'ai_comment_skus',
        'ai_summary_enabled', 'ai_summary_times', 'saleor_skus_by_channel'
      )
  `);

  await database.raw(`
    INSERT INTO directus_fields (collection, field, interface, hidden, readonly, sort, width)
    SELECT 'app_settings', 'saleor_skus_by_channel', 'input-code', true, true, 15, 'full'
    WHERE NOT EXISTS (
      SELECT 1 FROM directus_fields
      WHERE collection = 'app_settings' AND field = 'saleor_skus_by_channel'
    )
  `);
  await database.raw(`
    UPDATE directus_fields
    SET hidden = true, readonly = true
    WHERE collection = 'app_settings' AND field = 'saleor_skus_by_channel'
  `);

  await database.raw(`
    UPDATE directus_fields
    SET interface = 'input', width = 'full', hidden = false, required = false
    WHERE collection = 'app_settings'
      AND field IN ('oidc_jwks_url', 'oidc_userinfo_url', 'oidc_issuer', 'ai_api_url')
  `);

  await database.raw(`
    UPDATE directus_fields
    SET interface = 'input', width = 'half', hidden = false, required = false
    WHERE collection = 'app_settings'
      AND field IN ('ai_api_key', 'ai_model')
  `);

  await database.raw(`
    UPDATE directus_fields
    SET hidden = true,
        required = false
    WHERE collection = 'app_settings' AND field = 'oidc_token_url'
  `);

  await database.raw(`
    INSERT INTO directus_fields (collection, field, interface, hidden, readonly, sort, width, translations, note)
    SELECT
      'app_settings',
      'saleor_sync_enabled',
      'boolean',
      false,
      false,
      14,
      'half',
      '[{"language":"zh-CN","translation":"自动同步 Saleor 商品","singular":"自动同步 Saleor 商品","plural":"自动同步 Saleor 商品"}]'::json,
      '开启后从 lynkvape.com 拉取商品 slug，写入「产品」并更新 AI Comment Skus（启动时、每天 00:05、保存本页时执行）'
    WHERE NOT EXISTS (
      SELECT 1 FROM directus_fields
      WHERE collection = 'app_settings' AND field = 'saleor_sync_enabled'
    )
  `);

  await database.raw(`
    UPDATE directus_fields
    SET interface = 'boolean',
        hidden = false,
        readonly = false,
        sort = 14,
        width = 'half',
        translations = '[{"language":"zh-CN","translation":"自动同步 Saleor 商品","singular":"自动同步 Saleor 商品","plural":"自动同步 Saleor 商品"}]'::json,
        note = '开启后从 lynkvape.com 拉取商品 slug，追加到「产品」与 AI Comment Skus（启动时、每天 00:05、保存本页时执行）'
    WHERE collection = 'app_settings' AND field = 'saleor_sync_enabled'
  `);

  const moduleBarJson = JSON.stringify(MODULE_BAR);
  await database.raw(
    `UPDATE directus_settings SET module_bar = ?::json WHERE id = (SELECT id FROM directus_settings LIMIT 1)`,
    [moduleBarJson],
  );

  logger?.info?.('Studio 字段 saleor_sync_enabled 与模块栏已就绪');
}
