#!/usr/bin/env node

import { MODULE_BAR, STUDIO_TRIM_CSS } from '../extensions/directus-extension-comment-system/src/lib/studio-trim.js';

const BASE = process.env.DIRECTUS_URL || 'http://localhost:8055';
const EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const PASSWORD = process.env.ADMIN_PASSWORD || 'admin123456';
const GROUPS = [
  {
    collection: 'content_extend',
    translation: '扩展信息',
    icon: 'tune',
    sort: 1,
  },
  {
    collection: 'content_files',
    translation: '文件内容',
    icon: 'folder',
    sort: 2,
  },
  {
    collection: 'content_workflow',
    translation: '工作流',
    icon: 'account_tree',
    sort: 3,
  },
  {
    collection: 'content_sys',
    translation: '系统配置',
    icon: 'settings',
    sort: 4,
  },
  {
    collection: 'comment_system',
    translation: '评论运营（遗留）',
    icon: 'comment',
    sort: 98,
    hidden: true,
  },
  // 旧外壳隐藏，避免三级套娃
  {
    collection: 'content_engine',
    translation: '内容管理',
    icon: 'schema',
    sort: 99,
    hidden: true,
  },
  {
    collection: 'system_settings',
    translation: '系统',
    icon: 'settings',
    sort: 100,
    hidden: true,
  },
];

/** 每个集合放哪个分组、组内排序 */
const COLLECTION_GROUP = {
  channels: 'content_sys',
  products: 'comment_system',
  comment_users: 'content_sys',
  comment_manager: 'comment_system',
  ai_summaries: 'comment_system',
  media_files: 'content_files',
  content_text_assets: 'content_files',
  content_models: 'content_workflow',
  content_ai_jobs: 'content_workflow',
  content_ai_logs: 'content_sys',
  content_ai_runs: 'content_sys',
  content_entries: 'content_extend',
  content_types: 'content_extend',
  content_fields: 'content_extend',
  sites: 'content_sys',
  app_settings: 'content_sys',
  site_channels: 'content_extend',
  content_slots: 'content_extend',
  content_categories: 'content_extend',
  content_tags: 'content_extend',
  content_api_keys: 'content_extend',
};

const GROUP_SORT = {
  content_entries: 1,
  content_types: 2,
  content_fields: 3,
  media_files: 1,
  content_text_assets: 2,
  content_models: 1,
  content_ai_jobs: 2,
  sites: 1,
  channels: 2,
  app_settings: 1,
  content_ai_logs: 2,
  content_ai_runs: 2,
  comment_users: 3,
  site_channels: 90,
  content_slots: 91,
  content_categories: 92,
  content_tags: 93,
  content_api_keys: 94,
};

const HIDDEN_COLLECTIONS = new Set([
  'site_channels',
  'content_slots',
  'content_categories',
  'content_tags',
  'content_api_keys',
  'content_ai_jobs',
  'content_ai_logs',
  'products',
  'comment_manager',
  'ai_summaries',
  // 不绑站/渠：侧栏也不再露出
  'sites',
  'channels',
]);

const COLLECTIONS = [
  {
    collection: 'channels',
    icon: 'store',
    note: '渠道：创建后自动建评论表 comments_{slug}',
    display_template: '{{name}} ({{slug}})',
    translation: '渠道',
    sort: 1,
  },
  {
    collection: 'products',
    icon: 'inventory_2',
    note: '产品 SKU',
    display_template: '{{sku}}',
    translation: '产品',
    sort: 2,
  },
  {
    collection: 'comment_users',
    icon: 'people',
    note: '评论用户 / AI 用户（邮箱在此查看）',
    display_template: '{{email}}',
    translation: '用户邮箱',
    sort: 3,
  },
  {
    collection: 'comment_manager',
    icon: 'rate_review',
    note: '统一评论管理（按渠道筛选）',
    display_template: '评论',
    translation: '评论',
    sort: 4,
    layout: 'comment-manager',
  },
  {
    collection: 'ai_summaries',
    icon: 'summarize',
    note: 'AI 生成的购买摘要',
    display_template: '{{product_id}}',
    translation: 'AI 摘要',
    sort: 5,
  },
  {
    collection: 'media_files',
    icon: 'perm_media',
    note: '媒体库：默认文件夹 Media；上传走腾讯云 COS（STORAGE_S3_* / MEDIA_CDN_BASE）',
    display_template: '{{title}}',
    translation: '媒体库',
    sort: 1,
  },
  {
    collection: 'content_text_assets',
    icon: 'notes',
    note: '文本库：正文存数据库（非对象存储）；标题用人话，不露 ID',
    display_template: '{{title}}',
    translation: '文本库',
    sort: 2,
  },
  {
    collection: 'content_ai_jobs',
    icon: 'auto_awesome',
    note: 'AI 工作流任务表（后台隐藏，由内容模型页管理）',
    display_template: '{{name}}',
    translation: 'AI任务表',
    sort: 2,
    hidden: true,
  },
  {
    collection: 'app_settings',
    icon: 'settings',
    note: 'OIDC + AI 配置（Singleton）',
    singleton: true,
    display_template: 'OIDC',
    translation: 'OIDC',
    sort: 2,
  },
  {
    collection: 'content_models',
    icon: 'auto_awesome',
    note: 'AI 任务配置；生成草稿后去「内容列表」发布；成败看「系统配置 → AI运行记录」',
    display_template: 'AI生成',
    translation: 'AI生成',
    sort: 1,
    layout: 'content-models',
  },
  {
    collection: 'content_ai_runs',
    icon: 'history',
    note: 'AI 任务运行日志（成败与失败原因）',
    display_template: '{{job_id.name}}',
    translation: 'AI运行记录',
    sort: 2,
    layout: 'tabular',
  },
  {
    collection: 'content_ai_logs',
    icon: 'history',
    note: '旧占位表，不显示',
    display_template: 'AI运行记录',
    translation: 'AI运行记录',
    sort: 99,
    hidden: true,
  },
  {
    collection: 'sites',
    icon: 'public',
    note: '站点：24kvape / 各品牌站',
    display_template: '{{name}} ({{key}})',
    translation: '站点列表',
    sort: 1,
  },
  {
    collection: 'site_channels',
    icon: 'link',
    note: '站点 ↔ Saleor 渠道',
    display_template: '{{site_key}} → {{channel_slug}}',
    translation: '站点渠道',
    sort: 9,
  },
  {
    collection: 'content_types',
    icon: 'schema',
    note: '内容类型（全局共享）：产品评论 / 问答 / 教程 / 法规 / 规格 / 文档',
    display_template: '{{name}} ({{key}})',
    translation: '内容类型',
    sort: 10,
  },
  {
    collection: 'content_fields',
    icon: 'view_list',
    note: '字段 + 能力（提交 / 读取 / 提交登录 / 读取登录 / AI）；类型全局共享',
    display_template: '{{label}} ({{key}})',
    translation: '内容字段',
    sort: 11,
  },
  {
    collection: 'content_entries',
    icon: 'article',
    note: '审核在这里：筛状态「待审核/草稿」→ 打开改成「已发布」或「已拒绝」。类型勾了「需要审核」时，用户/API 提交进待审核；AI 生成进草稿。',
    display_template: '{{id}}',
    translation: '内容列表',
    sort: 1,
  },
  {
    collection: 'content_slots',
    icon: 'dashboard',
    note: '内容位：产品页 / 分类页 / 首页挂哪些类型、顺序',
    display_template: '{{label}}',
    translation: '内容位',
    sort: 13,
  },
  {
    collection: 'content_categories',
    icon: 'account_tree',
    note: '内容分类树（按站点隔离）',
    display_template: '{{name}}',
    translation: '内容分类',
    sort: 14,
  },
  {
    collection: 'content_tags',
    icon: 'sell',
    note: '内容标签库（按站点隔离）',
    display_template: '{{name}}',
    translation: '内容标签',
    sort: 15,
  },
  {
    collection: 'content_api_keys',
    icon: 'key',
    note: '第三方内容 API Key（只显示一次完整 Key）',
    display_template: '{{name}}',
    translation: 'API Keys',
    sort: 16,
  },
];

const STRAY_COLLECTIONS = ['ce_sce_shi', 'ce_shi', 'test', '测试'];

const SYSTEM_FIELDS = {
  id: {
    interface: 'input',
    readonly: true,
    hidden: true,
    special: ['uuid'],
  },
  date_created: {
    interface: 'datetime',
    readonly: true,
    hidden: true,
    special: ['date-created'],
    width: 'half',
    translations: zhTranslation('创建时间'),
  },
  date_updated: {
    interface: 'datetime',
    readonly: true,
    hidden: true,
    special: ['date-updated'],
    width: 'half',
    translations: zhTranslation('更新时间'),
  },
};

/** 各 Collection 字段界面（时间字段由数据库自动填充，表单里隐藏） */
const COLLECTION_FIELD_META = {
  channels: {
    name: { interface: 'input', required: true, width: 'half', translations: zhTranslation('渠道名') },
    slug: { interface: 'input', required: true, width: 'half', translations: zhTranslation('Slug') },
    website: { interface: 'input', required: true, width: 'full', translations: zhTranslation('网址') },
  },
  products: {
    sku: {
      interface: 'input-multiline',
      required: true,
      width: 'full',
      translations: zhTranslation('SKU'),
      note: '批量创建：每行一个 SKU，或用英文逗号分隔；保存后会自动创建多条，已存在的自动跳过。',
    },
  },
  comment_users: {
    email: {
      interface: 'input',
      required: true,
      width: 'full',
      translations: zhTranslation('邮箱'),
      note: '真实用户邮箱（Logto 登录后自动创建）；AI 用户请填虚拟邮箱',
      validation: { _and: [{ email: { _regex: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' } }] },
      validation_message: '请填写有效邮箱，不要填网址',
    },
    is_ai_user: { interface: 'boolean', width: 'half', translations: zhTranslation('AI 用户') },
    oidc_sub: { interface: 'input', width: 'half', translations: zhTranslation('OIDC Sub') },
  },
  ai_summaries: {
    product_id: { interface: 'select-dropdown-m2o', required: true, translations: zhTranslation('产品') },
    avg_score: { interface: 'input', readonly: true, translations: zhTranslation('平均分') },
    summaries: {
      interface: 'input-code',
      readonly: true,
      width: 'full',
      translations: zhTranslation('摘要列表'),
      options: { language: 'json' },
    },
  },
  app_settings: {
    oidc_token_url: {
      interface: 'input',
      hidden: true,
      required: false,
      width: 'full',
      sort: 2,
      translations: zhTranslation('OIDC Token URL'),
    },
    oidc_jwks_url: {
      interface: 'input',
      required: false,
      width: 'full',
      sort: 3,
      translations: zhTranslation('OIDC JWKS URL'),
    },
    oidc_userinfo_url: {
      interface: 'input',
      required: false,
      width: 'full',
      sort: 4,
      translations: zhTranslation('OIDC Userinfo URL'),
    },
    oidc_issuer: {
      interface: 'input',
      required: false,
      width: 'full',
      sort: 5,
      translations: zhTranslation('OIDC Issuer'),
    },
    ai_api_url: {
      interface: 'input',
      required: false,
      width: 'full',
      sort: 6,
      translations: zhTranslation('AI API URL'),
    },
    ai_api_key: {
      interface: 'input',
      required: false,
      width: 'half',
      sort: 7,
      translations: zhTranslation('AI API Key'),
    },
    ai_model: {
      interface: 'input',
      required: false,
      width: 'half',
      sort: 8,
      translations: zhTranslation('AI Model'),
    },
    // 旧评论自动生成/摘要：新「工作流 → AI生成」已替代，不从界面露出
    ai_comment_enabled: { interface: 'boolean', hidden: true, width: 'half' },
    ai_comment_daily_count: { interface: 'input', hidden: true, width: 'half' },
    ai_comment_skus: { interface: 'input-code', hidden: true, width: 'full', options: { language: 'json' } },
    ai_comment_channel_slug: { interface: 'input-multiline', hidden: true, width: 'full' },
    comment_prompt: { interface: 'input-multiline', hidden: true, width: 'full' },
    ai_summary_enabled: { interface: 'boolean', hidden: true, width: 'half' },
    ai_summary_times: { interface: 'input-code', hidden: true, width: 'full', options: { language: 'json' } },
    summary_prompt: { interface: 'input-multiline', hidden: true, width: 'full' },
    saleor_sync_enabled: {
      interface: 'boolean',
      width: 'half',
      sort: 14,
      translations: zhTranslation('自动同步 Saleor 商品'),
      note: '开启后从 lynkvape.com 拉取商品 slug，追加到「产品」与 AI Comment Skus（启动时、每天 00:05、保存本页时执行）',
    },
  },
  sites: {
    key: { interface: 'input', required: true, width: 'half', translations: zhTranslation('站点 Key') },
    name: { interface: 'input', required: true, width: 'half', translations: zhTranslation('站点名') },
    domain: { interface: 'input', width: 'full', translations: zhTranslation('域名') },
    enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('启用') },
  },
  site_channels: {
    site_key: { interface: 'input', required: true, width: 'half', translations: zhTranslation('站点 Key') },
    channel_slug: { interface: 'input', required: true, width: 'half', translations: zhTranslation('渠道 Slug') },
  },
  // 内容类型（对齐 YAML）：Key / 名称 / 来源域名 / 审核 / 启用
  content_types: {
    key: {
      interface: 'input',
      required: true,
      width: 'half',
      translations: zhTranslation('类型标识'),
      note: '唯一，如 pinglun / product_review',
    },
    name: {
      interface: 'input',
      required: true,
      width: 'half',
      translations: zhTranslation('类型名称'),
      note: '方便查看，可不唯一',
    },
    // 域名 / 创建时间 / 更新时间：建类型时不展示；由系统在内容列表每条数据上自动带
    domains: {
      interface: 'input-code',
      hidden: true,
      width: 'full',
      readonly: true,
      options: { language: 'json' },
      translations: zhTranslation('来源域名'),
    },
    moderation: {
      interface: 'boolean',
      width: 'half',
      translations: zhTranslation('需要审核'),
      note: '默认否。开启后：用户/API 提交进「内容列表」状态=待审核；在内容列表筛「待审核」→ 改成已发布或已拒绝。AI 任务仍写草稿，也在内容列表处理。',
    },
    enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('启用') },
    site_key: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('站点 Key') },
    scope: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('作用域') },
    renderer: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('前台渲染器') },
    settings: {
      interface: 'input-code',
      hidden: true,
      width: 'full',
      options: { language: 'json' },
      translations: zhTranslation('设置 JSON'),
    },
  },
  // 文本库：纯数据库；不露 ID / 站点
  content_text_assets: {
    folder: {
      interface: 'input',
      width: 'half',
      translations: zhTranslation('文件夹'),
      note: '如 /账号名',
    },
    title: { interface: 'input', width: 'half', translations: zhTranslation('标题') },
    body: {
      interface: 'input-multiline',
      required: true,
      width: 'full',
      translations: zhTranslation('正文'),
    },
    enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('启用') },
    site_key: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('站点 Key') },
  },
  media_files: {
    url: { interface: 'input', required: true, width: 'full', translations: zhTranslation('地址') },
    type: {
      interface: 'select-dropdown',
      required: true,
      width: 'half',
      options: { choices: [{ text: '图片', value: 'image' }, { text: '视频', value: 'video' }] },
      translations: zhTranslation('类型'),
    },
    title: { interface: 'input', width: 'half', translations: zhTranslation('标题') },
    folder: {
      interface: 'input',
      width: 'half',
      translations: zhTranslation('文件夹'),
      note: '默认 Media；对接腾讯云 COS（STORAGE_S3_*）',
    },
    site_key: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('站点 Key') },
  },
  // 内容字段：选「内容类型」名称，不露 UUID
  content_fields: {
    type_id: {
      interface: 'select-dropdown-m2o',
      required: true,
      width: 'half',
      translations: zhTranslation('内容类型'),
      options: { template: '{{name}} ({{key}})' },
      display: 'related-values',
      display_options: { template: '{{name}}' },
    },
    key: { interface: 'input', required: true, width: 'half', translations: zhTranslation('字段 Key') },
    label: { interface: 'input', required: true, width: 'half', translations: zhTranslation('字段名') },
    field_type: {
      interface: 'select-dropdown',
      width: 'half',
      options: { choices: [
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
        { text: '用户', value: 'user' },
        { text: '账号', value: 'account' },
        { text: '标签', value: 'tags' },
        { text: 'JSON', value: 'json' },
      ] },
      translations: zhTranslation('字段类型'),
    },
    required: { interface: 'boolean', width: 'half', translations: zhTranslation('必填') },
    position: { interface: 'input', width: 'half', translations: zhTranslation('排序') },
    submit_enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('允许提交') },
    read_enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('允许读取') },
    login_required: { interface: 'boolean', width: 'half', translations: zhTranslation('提交需登录') },
    read_login_required: { interface: 'boolean', width: 'half', translations: zhTranslation('读取需登录') },
    ai_enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('允许 AI') },
    is_system: { interface: 'boolean', hidden: true, width: 'half', translations: zhTranslation('系统字段') },
    enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('启用') },
    options: {
      interface: 'input-code',
      width: 'full',
      options: { language: 'json' },
      translations: zhTranslation('选项 JSON'),
    },
    validation: {
      interface: 'input-code',
      hidden: true,
      width: 'full',
      options: { language: 'json' },
      translations: zhTranslation('校验 JSON'),
    },
  },
  // 内容列表：选类型 + 填字段 JSON + 状态（常规数据列表）
  content_entries: {
    // 列表/详情里直接看创建/更新时间（其他集合仍默认隐藏）
    date_created: {
      interface: 'datetime',
      readonly: true,
      hidden: false,
      width: 'half',
      translations: zhTranslation('创建时间'),
    },
    date_updated: {
      interface: 'datetime',
      readonly: true,
      hidden: false,
      width: 'half',
      translations: zhTranslation('更新时间'),
    },
    type_id: {
      interface: 'select-dropdown-m2o',
      required: true,
      width: 'half',
      translations: zhTranslation('内容类型'),
      options: { template: '{{name}} ({{key}})' },
      display: 'related-values',
      display_options: { template: '{{name}}' },
    },
    status: {
      interface: 'select-dropdown',
      width: 'half',
      display: 'labels',
      options: { choices: [
        { text: '草稿', value: 'draft' },
        { text: '待审核', value: 'pending' },
        { text: '定时发布', value: 'scheduled' },
        { text: '已发布', value: 'published' },
        { text: '已拒绝', value: 'rejected' },
        { text: '已归档', value: 'archived' },
      ] },
      display_options: {
        showAsDot: true,
        choices: [
          { text: '草稿', value: 'draft', foreground: '#9ca3af', background: 'rgba(156,163,175,.15)' },
          { text: '待审核', value: 'pending', foreground: '#f59e0b', background: 'rgba(245,158,11,.15)' },
          { text: '定时发布', value: 'scheduled', foreground: '#60a5fa', background: 'rgba(96,165,250,.15)' },
          { text: '已发布', value: 'published', foreground: '#22c55e', background: 'rgba(34,197,94,.15)' },
          { text: '已拒绝', value: 'rejected', foreground: '#ef4444', background: 'rgba(239,68,68,.15)' },
          { text: '已归档', value: 'archived', foreground: '#6b7280', background: 'rgba(107,114,128,.15)' },
        ],
      },
      translations: zhTranslation('状态'),
    },
    product_sku: { interface: 'input', width: 'half', translations: zhTranslation('产品标识') },
    locale: { interface: 'input', width: 'half', translations: zhTranslation('语言') },
    data: {
      interface: 'input-code',
      width: 'full',
      options: { language: 'json' },
      translations: zhTranslation('内容数据'),
      note: '按该类型的内容字段填写 JSON，如账号/正文/媒体',
    },
    publish_at: { interface: 'datetime', width: 'half', translations: zhTranslation('计划发布时间') },
    published_at: { interface: 'datetime', readonly: true, hidden: true, width: 'half', translations: zhTranslation('发布时间') },
    author_name: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('作者名') },
    author_avatar: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('作者头像') },
    site_key: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('站点 Key') },
    channel_slug: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('渠道 Slug') },
    author_kind: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('作者类型') },
    author_id: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('作者用户 ID') },
    author_admin_id: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('管理员作者 ID') },
    schema_version: { interface: 'input', hidden: true, width: 'half', translations: zhTranslation('Schema 版本') },
  },
  content_categories: {
    site_key: { interface: 'input', required: true, width: 'half', translations: zhTranslation('站点 Key') },
    parent_id: { interface: 'input', width: 'half', translations: zhTranslation('父分类 ID') },
    slug: { interface: 'input', required: true, width: 'half', translations: zhTranslation('Slug') },
    name: { interface: 'input', required: true, width: 'half', translations: zhTranslation('名称') },
    description: { interface: 'input-multiline', width: 'full', translations: zhTranslation('描述') },
    position: { interface: 'input', width: 'half', translations: zhTranslation('排序') },
    enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('启用') },
  },
  content_tags: {
    site_key: { interface: 'input', required: true, width: 'half', translations: zhTranslation('站点 Key') },
    slug: { interface: 'input', required: true, width: 'half', translations: zhTranslation('Slug') },
    name: { interface: 'input', required: true, width: 'half', translations: zhTranslation('名称') },
    enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('启用') },
  },
  content_api_keys: {
    site_key: { interface: 'input', required: true, width: 'half', translations: zhTranslation('站点 Key') },
    name: { interface: 'input', required: true, width: 'half', translations: zhTranslation('名称') },
    key_prefix: { interface: 'input', readonly: true, width: 'half', translations: zhTranslation('Key 前缀') },
    key_hash: { interface: 'input', readonly: true, hidden: true, width: 'half', translations: zhTranslation('Key Hash') },
    scopes: { interface: 'input-code', width: 'full', options: { language: 'json' }, translations: zhTranslation('Scopes') },
    type_keys: { interface: 'input-code', width: 'full', options: { language: 'json' }, translations: zhTranslation('类型白名单') },
    enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('启用') },
    last_used_at: { interface: 'datetime', readonly: true, width: 'half', translations: zhTranslation('最后使用') },
    created_by: { interface: 'input', width: 'half', translations: zhTranslation('创建人') },
  },
  content_ai_runs: {
    job_id: {
      interface: 'select-dropdown-m2o',
      required: true,
      width: 'half',
      options: { template: '{{name}}' },
      display: 'related-values',
      display_options: { template: '{{name}}' },
      translations: zhTranslation('任务'),
    },
    status: {
      interface: 'select-dropdown',
      width: 'half',
      display: 'labels',
      options: { choices: [
        { text: '运行中', value: 'running' },
        { text: '成功', value: 'done' },
        { text: '部分失败', value: 'partial' },
        { text: '失败', value: 'failed' },
      ] },
      display_options: {
        showAsDot: true,
        choices: [
          { text: '运行中', value: 'running', foreground: '#f59e0b', background: 'rgba(245,158,11,.15)' },
          { text: '成功', value: 'done', foreground: '#22c55e', background: 'rgba(34,197,94,.15)' },
          { text: '部分失败', value: 'partial', foreground: '#f97316', background: 'rgba(249,115,22,.15)' },
          { text: '失败', value: 'failed', foreground: '#ef4444', background: 'rgba(239,68,68,.15)' },
        ],
      },
      translations: zhTranslation('结果'),
    },
    created: { interface: 'input', width: 'half', translations: zhTranslation('成功'), options: { min: 0 } },
    failed: { interface: 'input', width: 'half', translations: zhTranslation('失败'), options: { min: 0 } },
    skipped: { interface: 'input', width: 'half', translations: zhTranslation('跳过'), options: { min: 0 } },
    error: { interface: 'input-multiline', width: 'full', translations: zhTranslation('失败原因') },
    started_at: { interface: 'datetime', width: 'half', translations: zhTranslation('开始时间') },
    finished_at: { interface: 'datetime', width: 'half', translations: zhTranslation('结束时间') },
  },
  content_slots: {
    site_key: { interface: 'input', required: true, width: 'half', translations: zhTranslation('站点 Key') },
    scope: {
      interface: 'select-dropdown',
      width: 'half',
      options: { choices: [
        { text: '产品', value: 'product' },
        { text: '分类', value: 'category' },
        { text: '全站', value: 'global' },
      ] },
      translations: zhTranslation('作用域'),
    },
    target_id: { interface: 'input', width: 'half', translations: zhTranslation('目标 ID'), note: '空 = 全站/所有产品' },
    type_id: { interface: 'input', required: true, width: 'half', translations: zhTranslation('内容类型 ID') },
    label: { interface: 'input', width: 'half', translations: zhTranslation('前台标题') },
    position: { interface: 'input', width: 'half', translations: zhTranslation('排序') },
    display_mode: {
      interface: 'select-dropdown',
      width: 'half',
      options: { choices: [
        { text: 'Tab', value: 'tab' },
        { text: 'Section', value: 'section' },
        { text: 'Accordion', value: 'accordion' },
        { text: 'Sidebar', value: 'sidebar' },
      ] },
      translations: zhTranslation('展示方式'),
    },
    enabled: { interface: 'boolean', width: 'half', translations: zhTranslation('启用') },
  },
};

const COLLECTION_SYSTEM_FIELDS = {
  channels: ['id', 'date_created', 'date_updated'],
  products: ['id', 'date_created', 'date_updated'],
  comment_users: ['id', 'date_created', 'date_updated'],
  comment_manager: ['id'],
  ai_summaries: ['id', 'date_updated'],
  media_files: ['id', 'date_created', 'date_updated'],
  content_text_assets: ['id', 'date_created', 'date_updated'],
  app_settings: ['id', 'date_updated'],
  sites: ['id', 'date_created', 'date_updated'],
  site_channels: ['id'],
  content_types: ['id', 'date_created', 'date_updated'],
  content_fields: ['id', 'date_created'],
  content_entries: ['id', 'date_created', 'date_updated'],
  content_categories: ['id', 'date_created', 'date_updated'],
  content_tags: ['id', 'date_created'],
  content_api_keys: ['id', 'date_created'],
  content_slots: ['id'],
  content_ai_runs: ['id'],
};

async function waitForDirectus(maxAttempts = 60) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      const res = await fetch(`${BASE}/server/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Directus 未就绪: ${BASE}`);
}

async function login() {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.errors?.[0]?.message || '登录 Directus 失败');
  }
  return data.data.access_token;
}

function zhTranslation(name) {
  return [
    {
      language: 'zh-CN',
      translation: name,
      singular: name,
      plural: name,
    },
  ];
}

function buildMeta(cfg) {
  return {
    collection: cfg.collection,
    icon: cfg.icon,
    note: cfg.note,
    display_template: cfg.display_template,
    singleton: cfg.singleton ?? false,
    hidden: HIDDEN_COLLECTIONS.has(cfg.collection) || cfg.hidden === true,
    translations: zhTranslation(cfg.translation),
    group: COLLECTION_GROUP[cfg.collection] || 'comment_system',
    sort: GROUP_SORT[cfg.collection] ?? cfg.sort,
    collapse: 'open',
    ...(cfg.layout ? { layout: cfg.layout } : {}),
  };
}

async function ensureFolders(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  for (const group of GROUPS) {
    const meta = {
      collection: group.collection,
      icon: group.icon,
      hidden: group.hidden === true,
      singleton: false,
      collapse: 'open',
      translations: zhTranslation(group.translation),
      sort: group.sort,
      // 必须显式写 null，否则 PATCH 会保留旧的 parent group（藏在已隐藏的「内容管理」下）
      group: group.group ?? null,
    };
    const check = await fetch(`${BASE}/collections/${group.collection}`, { headers });
    if (check.ok) {
      const data = await check.json();
      if (data.data?.meta) {
        const res = await fetch(`${BASE}/collections/${group.collection}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ meta }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(
            `更新分组 ${group.collection} 失败: ${err.errors?.[0]?.message || res.statusText}`,
          );
        }
        console.log(`✓ 分组「${group.translation}」已更新`);
        continue;
      }
    }

    const res = await fetch(`${BASE}/collections`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        collection: group.collection,
        meta,
        schema: null,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(
        `创建分组 ${group.collection} 失败: ${data.errors?.[0]?.message || res.statusText}`,
      );
    }
    console.log(`+ 分组「${group.translation}」已创建`);
  }
}

async function ensureCollection(token, cfg) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  const meta = buildMeta(cfg);

  const check = await fetch(`${BASE}/collections/${cfg.collection}`, { headers });
  const existing = check.ok ? await check.json() : null;

  if (check.ok && existing?.data?.meta) {
    const res = await fetch(`${BASE}/collections/${cfg.collection}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ meta }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(
        `更新 ${cfg.collection} 失败: ${data.errors?.[0]?.message}`,
      );
    }
    console.log(`✓ ${cfg.translation} (${cfg.collection}) 已更新`);
    return;
  }

  if (check.ok && existing?.data && !existing.data.meta) {
    const res = await fetch(`${BASE}/collections/${cfg.collection}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ meta }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(
        `注册 ${cfg.collection} 失败: ${data.errors?.[0]?.message}`,
      );
    }
    console.log(`+ ${cfg.translation} (${cfg.collection}) 已注册到 Studio`);
    return;
  }

  const res = await fetch(`${BASE}/collections`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      collection: cfg.collection,
      meta,
      schema: { name: cfg.collection },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      `创建 ${cfg.collection} 失败: ${data.errors?.[0]?.message || res.statusText}`,
    );
  }
  console.log(`+ ${cfg.translation} (${cfg.collection}) 已创建`);
}

async function removeStrayCollections(token) {
  const headers = { Authorization: `Bearer ${token}` };

  for (const name of STRAY_COLLECTIONS) {
    const check = await fetch(`${BASE}/collections/${name}`, { headers });
    if (!check.ok) continue;

    const res = await fetch(`${BASE}/collections/${name}`, {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      console.log(`- 已删除误建 Collection: ${name}`);
    }
  }
}

async function ensureContentTypeRelations(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  const pairs = [
    { collection: 'content_fields', field: 'type_id', related: 'content_types' },
    { collection: 'content_entries', field: 'type_id', related: 'content_types' },
    { collection: 'content_slots', field: 'type_id', related: 'content_types' },
    { collection: 'content_ai_runs', field: 'job_id', related: 'content_ai_jobs' },
  ];
  for (const pair of pairs) {
    const check = await fetch(
      `${BASE}/relations/${encodeURIComponent(pair.collection)}/${encodeURIComponent(pair.field)}`,
      { headers },
    );
    if (check.ok) continue;
    const res = await fetch(`${BASE}/relations`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        collection: pair.collection,
        field: pair.field,
        related_collection: pair.related,
        meta: {
          many_collection: pair.collection,
          many_field: pair.field,
          one_collection: pair.related,
          one_deselect_action: 'nullify',
        },
        schema: { on_delete: 'SET NULL' },
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      console.warn(
        `  关系 ${pair.collection}.${pair.field} 跳过: ${data.errors?.[0]?.message || res.status}`,
      );
    } else {
      console.log(`+ 关系 ${pair.collection}.${pair.field} → ${pair.related}`);
    }
  }
}

async function configureFields(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  for (const [collection, fieldMap] of Object.entries(COLLECTION_FIELD_META)) {
    const systemFields = COLLECTION_SYSTEM_FIELDS[collection] ?? [];
    for (const field of systemFields) {
      const meta = SYSTEM_FIELDS[field];
      if (!meta) continue;
      const res = await fetch(`${BASE}/fields/${collection}/${field}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ meta }),
      });
      if (!res.ok) {
        const data = await res.json();
        console.warn(`  跳过 ${collection}.${field}: ${data.errors?.[0]?.message}`);
      }
    }
    for (const [field, meta] of Object.entries(fieldMap)) {
      const res = await fetch(`${BASE}/fields/${collection}/${field}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ meta }),
      });
      if (!res.ok) {
        const data = await res.json();
        console.warn(`  跳过 ${collection}.${field}: ${data.errors?.[0]?.message}`);
      }
    }
  }
  console.log('✓ 字段界面已配置（创建时间/更新时间自动隐藏）');
}

async function ensureLayoutPreset(token, collection, layout) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const listRes = await fetch(
    `${BASE}/presets?filter[collection][_eq]=${encodeURIComponent(collection)}&filter[user][_null]=true&filter[role][_null]=true&limit=1`,
    { headers },
  );
  const listData = listRes.ok ? await listRes.json() : { data: [] };
  const existing = listData.data?.[0];

  const body = {
    collection,
    layout,
    layout_query: { [layout]: { page: 1 } },
  };

  if (existing?.id) {
    const res = await fetch(`${BASE}/presets/${existing.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json();
      console.warn(`  预设 ${collection} 更新跳过: ${data.errors?.[0]?.message}`);
    } else {
      console.log(`✓ ${collection} 默认 layout = ${layout}`);
    }
    return;
  }

  const res = await fetch(`${BASE}/presets`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json();
    console.warn(`  预设 ${collection} 创建跳过: ${data.errors?.[0]?.message}`);
  } else {
    console.log(`+ ${collection} 默认 layout = ${layout}`);
  }
}

async function ensureCommentLayoutPreset(token) {
  await ensureLayoutPreset(token, 'comment_manager', 'comment-manager');
}

/** 删除集合的全部视图预设（含用户级——用户级会遮蔽全局预设） */
async function deleteCollectionPresets(token, collection) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  const listRes = await fetch(
    `${BASE}/presets?filter[collection][_eq]=${encodeURIComponent(collection)}&limit=-1`,
    { headers },
  );
  const list = listRes.ok ? (await listRes.json()).data ?? [] : [];
  for (const preset of list) {
    const res = await fetch(`${BASE}/presets/${preset.id}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) console.warn(`  预设删除跳过: ${preset.id}`);
  }
  console.log(`✓ ${collection} 视图预设已清理（${list.length} 条）`);
}

async function ensureContentEntriesColumns(token) {
  await deleteCollectionPresets(token, 'content_entries');
  console.log('✓ 内容列表：原生表格布局（自带删除/修改/分页）');
}

async function ensureContentFieldColumns(token) {
  await deleteCollectionPresets(token, 'content_fields');
  console.log('✓ 内容字段：原生表格布局（自带删除/修改/分页）');
}

async function ensureContentRunsColumns(token) {
  await deleteCollectionPresets(token, 'content_ai_runs');
  console.log('✓ AI运行记录：原生表格布局（自带筛选/分页）');
}

async function ensureMediaFilesLayoutPreset(token) {
  // 线上媒体库可能残留旧 comment-manager 预设；清掉后回到普通表格
  await deleteCollectionPresets(token, 'media_files');
  await ensureLayoutPreset(token, 'media_files', 'tabular');
}

async function ensureContentModelsLayoutPreset(token) {
  // 先清掉用户级预设，否则会遮蔽全局 ai-logs 布局（表现为原生空表视图）
  await deleteCollectionPresets(token, 'content_ai_logs');
  await ensureLayoutPreset(token, 'content_ai_logs', 'ai-logs');
  await ensureLayoutPreset(token, 'content_models', 'content-models');
}

async function configureStudio(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const res = await fetch(`${BASE}/settings`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      project_name: '评论系统',
      project_descriptor: '评论系统管理后台',
      default_language: 'zh-CN',
      module_bar: MODULE_BAR,
      report_bug_url: null,
      report_feature_url: null,
      report_error_url: null,
      custom_css: STUDIO_TRIM_CSS.trim(),
    }),
  });

  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.errors?.[0]?.message || 'Studio 配置失败');
  }
  console.log('✓ Studio 界面已裁剪');
}

async function main() {
  console.log('等待 Directus 就绪...');
  await waitForDirectus();
  console.log('登录 Directus...');
  const token = await login();

  // 先让扩展建内容引擎表/默认数据，避免 Collection 注册时表还不存在
  try {
    const bootstrap = await fetch(`${BASE}/public-api/content/admin/bootstrap`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (bootstrap.ok) {
      console.log('✓ 内容引擎表/默认数据已就绪');
    } else {
      console.warn(`  内容引擎 bootstrap 跳过: HTTP ${bootstrap.status}（扩展启动时仍会自动执行）`);
    }
  } catch (error) {
    console.warn(`  内容引擎 bootstrap 跳过: ${error.message}`);
  }

  await removeStrayCollections(token);
  await ensureFolders(token);

  for (const cfg of COLLECTIONS) {
    await ensureCollection(token, cfg);
  }

  await ensureContentTypeRelations(token);
  await configureFields(token);
  await ensureContentEntriesColumns(token);
  await ensureContentFieldColumns(token);
  await ensureContentRunsColumns(token);
  await ensureMediaFilesLayoutPreset(token);

  // 列表标题用人话，不露 UUID
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  for (const [collection, template] of [
    ['content_types', '{{name}} ({{key}})'],
    ['content_fields', '{{label}} ({{key}})'],
    ['content_entries', '{{type_id.name}} · {{status}}'],
  ]) {
    const res = await fetch(`${BASE}/collections/${collection}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ meta: { display_template: template } }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      console.warn(`  display_template ${collection} 跳过: ${data.errors?.[0]?.message || res.status}`);
    } else {
      console.log(`✓ ${collection} 标题模板 = ${template}`);
    }
  }

  await ensureCommentLayoutPreset(token);
  await ensureContentModelsLayoutPreset(token);
  await configureStudio(token);
  console.log(
    '\n左侧菜单：扩展信息 / 文件 / 工作流(AI生成) / 系统配置(OIDC·AI运行记录)；站与渠已隐藏',
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
