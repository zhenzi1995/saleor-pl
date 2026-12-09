-- 生产环境增量补丁（幂等，可重复执行）
-- 在 1Panel PostgreSQL 的 comment_system 库执行

-- 1. 去掉 BSL 弹框
UPDATE directus_settings
SET project_owner = COALESCE(NULLIF(project_owner, ''), 'admin@example.com'),
    project_usage = COALESCE(NULLIF(project_usage, ''), 'other'),
    product_updates = false
WHERE project_owner IS NULL OR project_owner = '';

-- 2. AI 摘要 summaries：数据为 { "en": [...], "ja": [...] } 多语言 JSON，不能用 tags/list
UPDATE directus_fields
SET interface = 'input-code',
    display = 'raw',
    options = '{"language":"json"}',
    special = 'cast-json'
WHERE collection = 'ai_summaries' AND field = 'summaries'
  AND (interface IS DISTINCT FROM 'input-code');

-- 3. AI 摘要产品列显示 SKU
UPDATE directus_fields
SET display = 'related-values',
    display_options = '{"template":"{{sku}}"}'
WHERE collection = 'ai_summaries' AND field = 'product_id'
  AND (display_options IS NULL OR display_options::text NOT LIKE '%{{sku}}%');

-- 4. 产品 SKU 多行批量创建
UPDATE directus_fields
SET interface = 'input-multiline',
    note = '批量创建：每行一个 SKU，或用英文逗号分隔；保存后会自动创建多条，已存在的自动跳过。'
WHERE collection = 'products' AND field = 'sku'
  AND (interface IS DISTINCT FROM 'input-multiline');

-- 5. 系统配置：渠道列表、提示词改为多行输入
UPDATE directus_fields
SET interface = 'input-multiline'
WHERE collection = 'app_settings'
  AND field IN ('ai_comment_channel_slug', 'comment_prompt', 'summary_prompt')
  AND (interface IS DISTINCT FROM 'input-multiline');

-- 5b. app_settings 字段元数据缺失时补注册（线上常见：有 collection 无 directus_fields）
INSERT INTO directus_fields (collection, field, interface, hidden, readonly, sort, width)
SELECT v.collection, v.field, v.interface, v.hidden, v.readonly, v.sort, v.width
FROM (VALUES
  ('app_settings', 'id', 'input', true, true, 1, 'full'),
  ('app_settings', 'oidc_token_url', 'input', false, false, 2, 'full'),
  ('app_settings', 'oidc_jwks_url', 'input', false, false, 3, 'full'),
  ('app_settings', 'oidc_userinfo_url', 'input', false, false, 4, 'full'),
  ('app_settings', 'oidc_issuer', 'input', false, false, 5, 'full'),
  ('app_settings', 'ai_api_url', 'input', false, false, 6, 'full'),
  ('app_settings', 'ai_api_key', 'input', false, false, 7, 'full'),
  ('app_settings', 'ai_model', 'input', false, false, 8, 'full'),
  ('app_settings', 'comment_prompt', 'input-multiline', false, false, 9, 'full'),
  ('app_settings', 'summary_prompt', 'input-multiline', false, false, 10, 'full'),
  ('app_settings', 'ai_comment_enabled', 'boolean', false, false, 11, 'half'),
  ('app_settings', 'ai_comment_daily_count', 'input', false, false, 12, 'half'),
  ('app_settings', 'ai_comment_skus', 'input-code', false, false, 13, 'full'),
  ('app_settings', 'ai_comment_channel_slug', 'input-multiline', false, false, 14, 'full'),
  ('app_settings', 'ai_summary_enabled', 'boolean', false, false, 15, 'half'),
  ('app_settings', 'ai_summary_times', 'input-code', false, false, 16, 'full'),
  ('app_settings', 'date_updated', 'datetime', true, true, 17, 'half')
) AS v(collection, field, interface, hidden, readonly, sort, width)
WHERE NOT EXISTS (
  SELECT 1 FROM directus_fields df
  WHERE df.collection = v.collection AND df.field = v.field
);

-- 6. 渠道与 OIDC/API URL 字段加长（旧库 VARCHAR 过短会 VALUE_TOO_LONG）
ALTER TABLE app_settings
  ALTER COLUMN ai_comment_channel_slug TYPE TEXT,
  ALTER COLUMN oidc_token_url TYPE TEXT,
  ALTER COLUMN oidc_jwks_url TYPE TEXT,
  ALTER COLUMN oidc_userinfo_url TYPE TEXT,
  ALTER COLUMN oidc_issuer TYPE TEXT,
  ALTER COLUMN ai_api_url TYPE TEXT,
  ALTER COLUMN ai_api_key TYPE TEXT,
  ALTER COLUMN ai_model TYPE TEXT,
  ALTER COLUMN comment_prompt TYPE TEXT,
  ALTER COLUMN summary_prompt TYPE TEXT;

-- Directus 11 从数据库自省字段类型，改列类型后重启 directus 即可

UPDATE directus_fields
SET required = false,
    validation = NULL
WHERE collection = 'app_settings'
  AND field IN (
    'oidc_token_url', 'oidc_jwks_url', 'oidc_userinfo_url', 'oidc_issuer',
    'ai_api_url', 'ai_api_key', 'ai_model',
    'comment_prompt', 'summary_prompt', 'ai_comment_channel_slug'
  );

UPDATE directus_fields
SET hidden = true,
    required = false
WHERE collection = 'app_settings' AND field = 'oidc_token_url';

UPDATE directus_fields
SET interface = 'input', width = 'full', hidden = false, required = false
WHERE collection = 'app_settings'
  AND field IN ('oidc_jwks_url', 'oidc_userinfo_url', 'oidc_issuer', 'ai_api_url');

UPDATE directus_fields
SET interface = 'input', width = 'half', hidden = false, required = false
WHERE collection = 'app_settings'
  AND field IN ('ai_api_key', 'ai_model');

UPDATE directus_fields
SET hidden = false
WHERE collection = 'app_settings'
  AND field IN (
    'comment_prompt', 'summary_prompt', 'ai_comment_channel_slug',
    'ai_comment_enabled', 'ai_comment_daily_count', 'ai_comment_skus',
    'ai_summary_enabled', 'ai_summary_times', 'saleor_sync_enabled'
  );

-- 7. 平均分保留 1 位小数
UPDATE ai_summaries
SET avg_score = ROUND(avg_score::numeric, 1)
WHERE avg_score IS NOT NULL;

-- 8. 清理旧版纯数字 @gmail.com AI 邮箱（多样化邮箱由启动时或 seed 脚本生成）
DELETE FROM comment_users
WHERE is_ai_user = true
  AND email ~ '^[0-9]{11,14}@gmail\.com$';

-- 9. AI 用户池（目标 250，多样化假邮箱）
--    方式 A：Directus 启动时自动补足（推荐）
--    方式 B：node scripts/seed-ai-users.mjs
--    方式 C：把旧邮箱批量换成多样化 → node scripts/batch-update-ai-emails.mjs

-- 10. Saleor 自动同步开关（系统配置里开启后：启动 / 每天 00:05 / 保存时自动拉商品）
ALTER TABLE app_settings
  ADD COLUMN IF NOT EXISTS saleor_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO directus_fields (collection, field, interface, hidden, readonly, sort, width)
SELECT v.collection, v.field, v.interface, v.hidden, v.readonly, v.sort, v.width
FROM (VALUES
  ('app_settings', 'saleor_sync_enabled', 'boolean', false, false, 18, 'half')
) AS v(collection, field, interface, hidden, readonly, sort, width)
WHERE NOT EXISTS (
  SELECT 1 FROM directus_fields df
  WHERE df.collection = v.collection AND df.field = v.field
);

UPDATE directus_fields
SET interface = 'boolean',
    translations = '[{"language":"zh-CN","translation":"自动同步 Saleor 商品","singular":"自动同步 Saleor 商品","plural":"自动同步 Saleor 商品"}]'::json,
    note = '开启后从 lynkvape.com 拉取商品 slug，写入「产品」并更新 AI Comment Skus（启动时、每天 00:05、保存本页时执行）'
WHERE collection = 'app_settings' AND field = 'saleor_sync_enabled';

-- 11. AI 用户旧邮箱请用 Node 脚本批量替换为多样化邮箱：
--     node scripts/batch-update-ai-emails.mjs
--     或补足至 250：node scripts/seed-ai-users.mjs

-- 12. 各 Saleor 渠道商品 slug 缓存（rebalance / AI 评论按渠道分配 SKU，避免 Docker 内无法访问 Saleor）
ALTER TABLE app_settings
  ADD COLUMN IF NOT EXISTS saleor_skus_by_channel JSONB NOT NULL DEFAULT '{}'::jsonb;
