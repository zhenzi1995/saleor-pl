import { MODULE_BAR } from './studio-trim.js';

/**
 * 「系统配置 → OIDC / AI」页里的旧版 AI 字段。
 * 整组默认 hidden（旧版评论生成已由「工作流 → AI生成」取代，界面不再露出）；
 * 想临时露出来改值，把对应项的 hidden 改成 false 重启即可。
 */
const AI_SETTINGS_FIELDS = [
  {
    field: 'ai_comment_enabled',
    hidden: true,
    interface: 'boolean',
    width: 'half',
    sort: 21,
    label: 'AI 自动评论',
    note: '开启后每天上午、下午各随机一个时间点跑一轮（按日期固定，重启不会变）。关闭只影响后续生成，存量评论不动',
  },
  {
    field: 'ai_comment_daily_count',
    hidden: true,
    interface: 'input',
    width: 'half',
    sort: 22,
    label: '每轮每个渠道条数',
    note: '每个渠道条目每轮各生成这么多条，一天两轮。例：12 个渠道条目 × 10 条 × 2 轮 = 240 条/天',
  },
  {
    field: 'ai_comment_channel_slug',
    hidden: true,
    interface: 'input-multiline',
    width: 'full',
    sort: 23,
    label: 'AI 评论渠道（渠道:语言）',
    note: '每行一个或逗号分隔，格式「渠道slug:语言码」。语言码用 ISO 639-1：sl 斯洛文尼亚、hr 克罗地亚、pl 波兰、hu 匈牙利、sk 斯洛伐克、ja 日语、en 英语。注意 si 是僧伽罗语，斯洛文尼亚要写 sl（写 si 会自动按 sl 处理）',
  },
  {
    field: 'ai_comment_skus',
    hidden: true,
    interface: 'input-code',
    width: 'full',
    sort: 24,
    label: 'AI Comment SKUs',
    note: '参与自动评论的 SKU 池（JSON 数组），需同时存在于 Saleor 对应渠道',
    options: { language: 'json' },
  },
  {
    field: 'comment_prompt',
    hidden: true,
    interface: 'input-multiline',
    width: 'full',
    sort: 25,
    label: '评论 Prompt',
    note: '支持 {lang}（语言名）与 {sku} 占位符',
  },
  {
    field: 'ai_summary_enabled',
    hidden: true,
    interface: 'boolean',
    width: 'half',
    sort: 26,
    label: 'AI 摘要（旧）',
    note: '按下面的时间点自动刷新商品摘要',
  },
  {
    field: 'ai_summary_times',
    hidden: true,
    interface: 'input-code',
    width: 'full',
    sort: 27,
    label: '摘要运行时间',
    note: 'JSON 数组，例：["09:00","18:00"]（服务器时区）',
    options: { language: 'json' },
  },
  {
    field: 'summary_prompt',
    hidden: true,
    interface: 'input-multiline',
    width: 'full',
    sort: 28,
    label: '摘要 Prompt',
    note: '生成 3 条短标签用的提示词',
  },
];

// 内容集合的自定义布局（需要在 directus_presets 里为每个用户写入）
const CONTENT_LAYOUTS = {
  content_entries: 'filter-table',
  content_ai_runs: 'ai-logs',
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
      ADD COLUMN IF NOT EXISTS saleor_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS saleor_skus_by_channel JSONB NOT NULL DEFAULT '{}'::jsonb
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

  // 旧版 AI 评论 / 摘要：字段定义里的 hidden 决定是否显示（渠道/语言、SKU 池、Prompt、摘要隐藏）。
  for (const def of AI_SETTINGS_FIELDS) {
    const patch = {
      hidden: def.hidden === true,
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
      options: def.options ? database.raw('?::json', [JSON.stringify(def.options)]) : null,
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
  // 命名区分：产品 SKU / 条目 Slug / 站点域名 / 销售渠道
  for (const def of [
    { field: 'product_sku', sort: 10, label: '产品 SKU', readonly: false, hidden: false },
    { field: 'slug', sort: 11, label: '条目 Slug', readonly: false, hidden: false },
    { field: 'domain', sort: 12, label: '站点域名', readonly: false, hidden: false },
    { field: 'channel_slug', sort: 13, label: '销售渠道', readonly: false, hidden: false },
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
    ['captcha_site_key', '验证码 Site Key', 'Cloudflare Turnstile 的 Site Key；留空则前端不显示验证码'],
    ['captcha_secret_key', '验证码 Secret Key', 'Cloudflare Turnstile 的 Secret Key；留空则不校验验证码'],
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

  logger?.info?.('Studio 字段 saleor_sync_enabled 与模块栏已就绪');
}
