import { MODULE_BAR } from './studio-trim.js';

// 内容集合的自定义布局（需要在 directus_presets 里为每个用户写入）
const CONTENT_LAYOUTS = {
  content_entries: 'filter-table',
  content_ai_runs: 'ai-logs',
  sites: 'site-manage',
  comment_users: 'comment-users',
  content_text_assets: 'content-texts',
  media_files: 'media-library',
  content_fields: 'content-fields',
  content_types: 'content-types',
};

/**
 * 只负责把「自定义布局」写入预设。独立成一个函数，避免其他字段迁移出错时
 * 连页面布局都写不进去；逐个 collection 容错，某个失败不影响其它。
 */
export async function bootstrapContentLayouts(database, logger) {
  for (const [collection, layout] of Object.entries(CONTENT_LAYOUTS)) {
    try {
      await database.raw(
        `UPDATE directus_presets SET layout = ?, layout_query = NULL, layout_options = NULL WHERE collection = ?`,
        [layout, collection],
      );
      await database.raw(
        `INSERT INTO directus_presets ("user", collection, layout)
         SELECT u.id, ?, ?
           FROM directus_users u
          WHERE NOT EXISTS (
            SELECT 1 FROM directus_presets p WHERE p.collection = ? AND p.user = u.id
          )`,
        [collection, layout, collection],
      );
    } catch (error) {
      logger?.error?.(error, `页面布局预设写入失败：${collection}`);
    }
  }
  logger?.info?.('内容页面布局预设已检查');
}

/** 启动时补全 Studio 字段与模块栏（免手动跑 migrate） */
export async function bootstrapStudioFields(database, logger) {
  await database.raw(`
    ALTER TABLE app_settings
      ADD COLUMN IF NOT EXISTS ai_data_api_url TEXT,
      ADD COLUMN IF NOT EXISTS ai_data_api_password TEXT
  `);

  // 文本库文件夹已从表和接口彻底移除
  await database.raw(`
    DELETE FROM directus_fields
     WHERE collection = 'content_text_assets' AND field = 'folder'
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
      ALTER COLUMN ai_model TYPE TEXT
  `);

  await database.raw(`
    UPDATE directus_fields
    SET required = false,
        validation = NULL,
        hidden = false
    WHERE collection = 'app_settings'
      AND field IN (
        'oidc_jwks_url', 'oidc_userinfo_url', 'oidc_issuer',
        'ai_api_url', 'ai_api_key', 'ai_model'
      )
  `);

  // 旧版 AI 评论/摘要和 Saleor 自动同步的设置列已没有代码使用。
  // 必须同时删除旧列和 Directus 字段元数据：只删元数据会让 Directus 把旧列
  // 重新识别成英文名字的新字段（Saleor Sync Enabled / Saleor Skus by Channel）。
  await database.raw(`
    ALTER TABLE app_settings
      DROP COLUMN IF EXISTS ai_comment_enabled,
      DROP COLUMN IF EXISTS ai_comment_daily_count,
      DROP COLUMN IF EXISTS ai_comment_channel_slug,
      DROP COLUMN IF EXISTS ai_comment_skus,
      DROP COLUMN IF EXISTS comment_prompt,
      DROP COLUMN IF EXISTS ai_summary_enabled,
      DROP COLUMN IF EXISTS ai_summary_times,
      DROP COLUMN IF EXISTS summary_prompt,
      DROP COLUMN IF EXISTS saleor_sync_enabled,
      DROP COLUMN IF EXISTS saleor_skus_by_channel
  `);
  await database.raw(`
    DELETE FROM directus_fields
    WHERE collection = 'app_settings'
      AND field IN (
        'ai_comment_enabled', 'ai_comment_daily_count', 'ai_comment_channel_slug',
        'ai_comment_skus', 'comment_prompt', 'ai_summary_enabled', 'ai_summary_times',
        'summary_prompt', 'saleor_sync_enabled', 'saleor_skus_by_channel'
      )
  `);

  // v2：提交防护（验证码 + 每账号每分钟上限）
  await database.raw(`
    ALTER TABLE app_settings
      ADD COLUMN IF NOT EXISTS captcha_site_key TEXT,
      ADD COLUMN IF NOT EXISTS captcha_secret_key TEXT,
      ADD COLUMN IF NOT EXISTS sub_limit_per_minute INTEGER NOT NULL DEFAULT 3
  `);
  for (const def of [
    {
      field: 'captcha_site_key',
      interface: 'input',
      width: 'half',
      sort: 31,
      label: '验证码 Site Key（Turnstile）',
      note: '前台渲染验证码用的 site key；留空则前端不显示验证码',
    },
    {
      field: 'captcha_secret_key',
      interface: 'input',
      width: 'half',
      sort: 32,
      label: '验证码 Secret Key（Turnstile）',
      note: '服务端校验用；留空则不校验验证码（仅限开发环境）',
    },
    {
      field: 'sub_limit_per_minute',
      interface: 'input',
      width: 'half',
      sort: 33,
      label: '每账号每分钟提交上限',
      note: '同一账号 1 分钟内最多提交的次数，防刷',
    },
    {
      field: 'ai_data_api_url',
      interface: 'input',
      width: 'full',
      sort: 34,
      label: 'AI 数据接口 URL（统一）',
      note: '所有 AI 任务共用的唯一数据接口。插件侧提供；POST 请求，固定密码放在 X-Content-Data-Key，返回数组。',
    },
    {
      field: 'ai_data_api_password',
      interface: 'input',
      width: 'half',
      sort: 35,
      label: 'AI 数据接口固定密码',
      note: '统一数据接口的固定密码，请求时放在 X-Content-Data-Key header；不写入代码。',
    },
  ]) {
    const patch = {
      hidden: false,
      readonly: false,
      required: false,
      interface: def.interface,
      width: def.width,
      sort: def.sort,
      note: def.note || null,
      translations: database.raw('?::json', [
        JSON.stringify([
          {
            language: 'zh-CN',
            translation: def.label,
            singular: def.label,
            plural: def.label,
          },
        ]),
      ]),
    };
    const updated = await database('directus_fields')
      .where({ collection: 'app_settings', field: def.field })
      .update(patch);
    if (!updated) {
      await database('directus_fields').insert({
        collection: 'app_settings',
        field: def.field,
        special: null,
        ...patch,
      });
    }
  }

  // Turnstile 部署级配置统一走 .env；后台两个输入框隐藏，避免公用系统被误改。
  // 保留旧字段值作为 env 未配置时的兜底。
  await database.raw(`
    UPDATE directus_fields SET hidden = true
    WHERE collection = 'app_settings'
      AND field IN ('captcha_site_key', 'captcha_secret_key')
  `);

  // v2：内容列表系统托管列只读（id / 创建时间 / 更新时间 Directus 默认只读）
  await database.raw(`
    INSERT INTO directus_fields (collection, field, interface, readonly, hidden, sort, width)
    SELECT 'content_entries', 'parent_uuid', 'input', true, false, 80, 'half'
    WHERE NOT EXISTS (
      SELECT 1 FROM directus_fields WHERE collection = 'content_entries' AND field = 'parent_uuid'
    )
  `);
  await database.raw(`
    UPDATE directus_fields SET readonly = true
    WHERE collection = 'content_entries' AND field IN ('parent_uuid', 'content_slug', 'type_id')
  `);
  // 条目内容类型不允许修改：原生表单不再展示可编辑关系；自定义详情页只做只读展示
  await database.raw(`
    UPDATE directus_fields SET hidden = true, readonly = true
    WHERE collection = 'content_entries' AND field = 'type_id'
  `);

  // 字段模型统一：类型从「字段绑定」表圈选，字段上的提交/读取/登录开关全部下线并移除
  await database.raw(`
    UPDATE directus_fields SET hidden = true
    WHERE collection = 'content_fields' AND field = 'type_id'
  `);
  await database.raw(`
    DELETE FROM directus_fields
    WHERE collection = 'content_fields'
      AND field IN ('submit_enabled', 'read_enabled', 'login_required', 'read_login_required')
  `);
  await database.raw(`
    INSERT INTO directus_fields (collection, field, interface, hidden, readonly, sort, width, translations)
    SELECT 'content_fields', 'list_hidden', 'boolean', false, false, 12, 'half',
           '[{"language":"zh-CN","translation":"列表隐藏","singular":"列表隐藏","plural":"列表隐藏"}]'::json
     WHERE NOT EXISTS (
       SELECT 1 FROM directus_fields WHERE collection = 'content_fields' AND field = 'list_hidden'
     )
  `);
  await database.raw(`
    UPDATE directus_fields
       SET hidden = false, readonly = false, interface = 'boolean'
     WHERE collection = 'content_fields' AND field = 'list_hidden'
  `);

  // 字段类型下拉：去掉「用户 / 账号」（字段不再跟登录用户绑定）
  const fieldTypeChoices = {
    choices: [
      { text: '文本', value: 'text' },
      { text: '多行文本', value: 'textarea' },
      { text: '富文本', value: 'rich_text' },
      { text: '数字', value: 'number' },
      { text: '评分', value: 'rating' },
      { text: '日期', value: 'date' },
      { text: '日期时间', value: 'datetime' },
      { text: '布尔', value: 'boolean' },
      { text: '单选', value: 'select' },
      { text: '多选', value: 'multi_select' },
      { text: '媒体', value: 'media' },
      { text: '媒体列表', value: 'media_list' },
      { text: '标签', value: 'tags' },
      { text: 'JSON', value: 'json' },
    ],
  };
  await database.raw(
    `UPDATE directus_fields SET options = ?::json
      WHERE collection = 'content_fields' AND field = 'field_type'`,
    [JSON.stringify(fieldTypeChoices)],
  );

  // 新建字段不再需要填 type_id（全局字段）
  await database('directus_fields')
    .where({ collection: 'content_fields', field: 'type_id' })
    .update({ required: false, hidden: true });

  // 内容列表 v2 列的后台元数据
  // 命名：页面 Slug / UUID / 站点域名 / 渠道 Slug
  for (const def of [
    { field: 'product_sku', sort: 10, label: '页面 Slug', readonly: false, hidden: false },
    { field: 'slug', sort: 11, label: 'UUID', readonly: true, hidden: false },
    { field: 'domain', sort: 12, label: '域名', readonly: false, hidden: false },
    { field: 'channel_slug', sort: 13, label: '渠道 Slug', readonly: false, hidden: false },
    { field: 'content_slug', sort: 34, label: '内容类型标识', readonly: true, hidden: true },
  ]) {
    const updated = await database('directus_fields')
      .where({ collection: 'content_entries', field: def.field })
      .update({
        hidden: def.hidden,
        readonly: def.readonly,
        interface: 'input',
        width: 'half',
        sort: def.sort,
        translations: database.raw('?::json', [
          JSON.stringify([{ language: 'zh-CN', translation: def.label, singular: def.label, plural: def.label }]),
        ]),
      });
    if (!updated) {
      await database('directus_fields').insert({
        collection: 'content_entries',
        field: def.field,
        interface: 'input',
        hidden: def.hidden,
        readonly: def.readonly,
        width: 'half',
        sort: def.sort,
        translations: database.raw('?::json', [
          JSON.stringify([{ language: 'zh-CN', translation: def.label, singular: def.label, plural: def.label }]),
        ]),
      });
    }
  }
  await database.raw(`
    UPDATE directus_fields SET hidden = false
     WHERE collection = 'content_entries' AND field = 'channel_slug'
  `);
  // 语言列后台不再暴露（v2 内容按 domain/channel/slug 定位，不靠 locale）
  await database.raw(`
    UPDATE directus_fields SET hidden = true
     WHERE collection = 'content_entries' AND field = 'locale'
  `);

  // Parent UUID 不展示；Source Ref 是历史去重键（domain-channel-sku 拼接），后台不露
  await database.raw(`
    UPDATE directus_fields SET hidden = true
     WHERE collection = 'content_entries' AND field = 'parent_uuid'
  `);
  await database.raw(`
    UPDATE directus_fields SET hidden = true, readonly = true
     WHERE collection = 'content_entries' AND field = 'source_ref'
  `);
  await database.raw(`
    INSERT INTO directus_fields (collection, field, interface, hidden, readonly, width, translations)
    SELECT 'content_entries', 'source_ref', 'input', true, true, 'half',
           '[{"language":"zh-CN","translation":"Source Ref","singular":"Source Ref","plural":"Source Ref"}]'::json
     WHERE NOT EXISTS (
       SELECT 1 FROM directus_fields WHERE collection = 'content_entries' AND field = 'source_ref'
     )
  `);

  // 需求：删除反向的类型绑定。类型页、字段页已用自定义布局（直接读写绑定表），
  // 这里移除早期为原生 M2M 准备的别名字段与关系元数据。
  await database('directus_fields')
    .where({ collection: 'content_types', field: 'bound_fields' })
    .del();
  await database('directus_fields')
    .where({ collection: 'content_fields', field: 'bound_types' })
    .del();
  await database('directus_relations')
    .where({ many_collection: 'content_type_fields', many_field: 'type_id' })
    .update({ one_field: null, junction_field: null, sort_field: null });
  await database('directus_relations')
    .where({ many_collection: 'content_type_fields', many_field: 'field_id' })
    .update({ one_field: null, junction_field: null });
  await database.raw(`
    UPDATE directus_collections SET sort_field = 'position'
     WHERE collection = 'content_type_fields'
  `);

  // 字段绑定表（junction）的字段元数据：只露「内容字段」下拉，其它隐藏
  for (const def of [
    { field: 'id', label: 'ID', interface: 'input', sort: 1, hidden: true, readonly: true, required: false },
    { field: 'type_id', label: '内容类型', interface: 'select-dropdown-m2o', sort: 2, hidden: true, readonly: false, required: true },
    { field: 'field_id', label: '内容字段', interface: 'select-dropdown-m2o', sort: 3, hidden: false, readonly: false, required: true },
    { field: 'position', label: '排序', interface: 'input', sort: 4, hidden: true, readonly: false, required: false },
    { field: 'date_created', label: '创建时间', interface: 'datetime', sort: 5, hidden: true, readonly: true, required: false },
  ]) {
    const patch = {
      hidden: def.hidden,
      readonly: def.readonly,
      required: def.required,
      interface: def.interface,
      width: 'half',
      sort: def.sort,
      translations: database.raw('?::json', [
        JSON.stringify([{ language: 'zh-CN', translation: def.label, singular: def.label, plural: def.label }]),
      ]),
    };
    const existing = await database('directus_fields')
      .where({ collection: 'content_type_fields', field: def.field })
      .first();
    if (existing) {
      await database('directus_fields').where({ id: existing.id }).update(patch);
    } else {
      await database('directus_fields').insert({
        collection: 'content_type_fields',
        field: def.field,
        ...patch,
      });
    }
  }

  // 字段说明（后台直接显示在字段下方，降低使用门槛）
  for (const [collection, field, note] of [
    ['content_types', 'key', '唯一标识（小写英文/下划线），接口里的 content-slug 就用它'],
    ['content_types', 'name', '后台显示名称'],
    ['content_fields', 'key', '字段标识，会作为接口 data 的 key'],
    ['content_fields', 'label', '显示名称'],
    ['content_fields', 'field_type', '字段类型，决定校验和展示方式'],
    ['content_fields', 'options', '选项/枚举配置（JSON）'],
    ['content_fields', 'required', '是否必填'],
    ['content_fields', 'ai_enabled', '允许 AI 工作流生成这个字段'],
    ['content_fields', 'list_hidden', '勾选后列表接口不返回该字段'],
    ['content_fields', 'enabled', '停用后该字段不参与校验/展示'],
    ['content_type_fields', 'field_id', '选择要加入这个类型的内容字段'],
  ]) {
    await database('directus_fields')
      .where({ collection, field })
      .update({ note });
  }

  // OIDC / AI 设置：更清晰的中文标签与说明
  for (const [field, label, note] of [
    ['oidc_jwks_url', 'OIDC JWKS 地址', 'Logto 的 JWKS 地址，用于校验前台登录 token（Logto 控制台 → 应用 → 端点）'],
    ['oidc_userinfo_url', 'OIDC Userinfo 地址', '可选；拿不到用户信息时用来补全（例如 .../oidc/me）'],
    ['oidc_issuer', 'OIDC Issuer', 'Logto Issuer，例如 https://你的logto/oidc'],
    ['ai_api_url', 'AI 接口地址', 'OpenAI 兼容的完整接口地址，例如 https://api.deepseek.com/chat/completions'],
    ['ai_api_key', 'AI 接口密钥', '接口密钥；保存后会加密存储'],
    ['ai_model', 'AI 模型', '模型名，例如 deepseek-chat'],
    ['captcha_site_key', '验证码 Site Key', '由环境变量 CONTENT_TURNSTILE_SITE_KEY 配置；后台不再显示'],
    ['captcha_secret_key', '验证码 Secret Key', '由环境变量 CONTENT_TURNSTILE_SECRET 配置；后台不再显示'],
    ['sub_limit_per_minute', '每账号每分钟提交上限', '同一账号 1 分钟内最多提交次数，防刷；默认 3'],
  ]) {
    const patch = { note };
    if (label) {
      patch.translations = database.raw('?::json', [
        JSON.stringify([{ language: 'zh-CN', translation: label, singular: label, plural: label }]),
      ]);
    }
    await database('directus_fields')
      .where({ collection: 'app_settings', field })
      .update(patch);
  }

  const moduleBarJson = JSON.stringify(MODULE_BAR);
  await database.raw(
    `UPDATE directus_settings SET module_bar = ?::json WHERE id = (SELECT id FROM directus_settings LIMIT 1)`,
    [moduleBarJson],
  );

  logger?.info?.('Studio 字段与模块栏已就绪');
}
