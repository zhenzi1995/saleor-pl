/**
 * 内容引擎：站点 / 类型 / 字段 / 值
 *
 * 这里是纯函数，不碰数据库，方便单独测试。
 * 数据库相关放在 content-store.js。
 */

export const DEFAULT_SITE_KEY = '24kvape';
const DEFAULT_SITE_NAME = '24K Vape';

// 与 hooks/index.js 的 asJsonObject 同构但语义不同：本函数失败返回 {}（非 null），别合并
export function asObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

export function asJsonArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function cleanString(value, max = 255) {
  return String(value ?? '').trim().slice(0, max);
}

export function normalizeSiteKey(value) {
  return cleanString(value, 64).toLowerCase() || DEFAULT_SITE_KEY;
}

export function defaultSiteKey(env = process.env) {
  return normalizeSiteKey(env.DEFAULT_SITE_KEY || env.SITE_KEY || DEFAULT_SITE_KEY);
}

export function defaultSiteName(env = process.env) {
  return cleanString(env.DEFAULT_SITE_NAME || DEFAULT_SITE_NAME, 255);
}

export function splitCsv(value) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** 字段能力：只保留 AI 生成 + 列表隐藏（提交/读取权限在接口层统一处理） */
function fieldFlags(field) {
  return {
    aiEnabled: Boolean(field.ai_enabled),
    required: Boolean(field.required),
    listHidden: Boolean(field.list_hidden),
  };
}

/** 公开字段定义：不泄漏 validation 里的内部规则（可按需补） */
function publicField(field) {
  const options = asObject(field.options);
  return {
    key: field.key,
    label: field.label,
    type: field.field_type,
    required: Boolean(field.required),
    ...fieldFlags(field),
    ...(Object.keys(options).length ? { options } : {}),
  };
}

/** v2：字段全部可提交（系统字段除外），鉴权在接口处做 */
export function v2SubmitFields(fields) {
  return fields.filter((field) => field.enabled !== false && !field.is_system);
}

/** v2：详情输出：字段定义里有的 key 全部返回（系统字段与未定义 key 不泄漏） */
export function entryData(fields, data) {
  const source = asObject(data);
  const out = {};
  for (const field of fields) {
    if (field.enabled === false || field.is_system) continue;
    if (Object.prototype.hasOwnProperty.call(source, field.key)) {
      out[field.key] = source[field.key];
    }
  }
  return out;
}

/** v2：列表输出过滤掉勾选「列表隐藏」的字段 */
export function listVisibleData(fields, data) {
  const source = entryData(fields, data);
  const out = {};
  for (const field of fields) {
    if (field.enabled === false || field.list_hidden) continue;
    if (Object.prototype.hasOwnProperty.call(source, field.key)) {
      out[field.key] = source[field.key];
    }
  }
  return out;
}

const GENERIC_PUBLIC_RENDERERS = new Set([
  'rich_text',
  'faq_list',
  'spec_table',
  'doc_list',
  'tutorial_list',
  'regulation_list',
]);

/**
 * 公开列表的字段 schema：
 * - 通用内容段落需要 label/type 来渲染，保留 key/label/type；
 * - 评论、摘要、商户档案是自定义界面，不返回字段定义；
 * - 只返回列表可见字段，隐藏字段连“有这个名字”都不暴露。
 */
export function publicRenderFields(type, fields) {
  const renderer = cleanString(type?.renderer, 64);
  if (type?.key === 'product_summary') return null;
  // 这些类型由前台自定义组件渲染，type/fields 元数据不被界面使用。
  if (['product_qa', 'product_evaluation', 'usage_tutorial'].includes(String(type?.key || ''))) {
    return null;
  }
  if (renderer && !GENERIC_PUBLIC_RENDERERS.has(renderer)) return null;
  return (fields || [])
    .filter((field) => field.enabled !== false && !field.is_system && !field.list_hidden)
    .map((field) => ({
      key: field.key,
      label: field.label,
      type: field.field_type,
    }));
}

/** 公开列表的数据只保留当前渲染器实际展示的字段。 */
export function publicContentData(type, data) {
  const source = asObject(data);
  const key = String(type?.key || '');
  const renderer = String(type?.renderer || '');
  if (key === 'product_review' || renderer === 'review_list') {
    const out = {};
    for (const field of ['rating', 'content', 'media']) {
      if (Object.prototype.hasOwnProperty.call(source, field)) out[field] = source[field];
    }
    return out;
  }
  if (key === 'product_summary') {
    return Object.prototype.hasOwnProperty.call(source, 'summaries')
      ? { summaries: source.summaries }
      : {};
  }
  if (key === 'merchant_profile' || renderer === 'merchant_profile') {
    const { account, ...rest } = source;
    return rest;
  }
  if (key === 'product_qa') {
    const out = {};
    for (const field of ['question', 'answer']) {
      if (Object.prototype.hasOwnProperty.call(source, field)) out[field] = source[field];
    }
    return out;
  }
  if (key === 'product_evaluation') {
    const out = {};
    for (const field of [
      'evaluation_title',
      'evaluation_rating',
      'evaluation_content',
      'evaluation_pros',
      'evaluation_cons',
      'evaluation_media',
    ]) {
      if (Object.prototype.hasOwnProperty.call(source, field)) out[field] = source[field];
    }
    return out;
  }
  if (key === 'usage_tutorial') {
    const out = {};
    for (const field of ['tutorial_title', 'tutorial_content', 'tutorial_media']) {
      if (Object.prototype.hasOwnProperty.call(source, field)) out[field] = source[field];
    }
    return out;
  }
  return source;
}

/** v2：domain 统一为小写完整 host（去掉协议与路径） */
export function normalizeDomain(value) {
  return cleanString(value, 255)
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
}

/** 读侧可见字段：所有启用的字段都可读（读取不需要登录） */
function viewableFields(fields) {
  return fields.filter((field) => field.enabled !== false);
}

export function readableFields(fields, options = {}) {
  return viewableFields(fields, options).map(publicField);
}

/** 所有非系统字段都可提交（登录在接口层统一强制） */
export function submitFields(fields) {
  return fields.filter((field) => field.enabled !== false && !field.is_system);
}

/** 对外类型 Key 别名（YAML pinglun → 现网 product_review） */
const TYPE_KEY_ALIASES = Object.freeze({
  pinglun: 'product_review',
  comment: 'product_review',
  review: 'product_review',
});

export function normalizeTypeKey(value) {
  const key = cleanString(value, 64).toLowerCase();
  if (!key) return '';
  return TYPE_KEY_ALIASES[key] || key;
}

/**
 * 单评限制：同一登录账号对同一商品只允许提交一条。
 * 由内容类型 settings.onePerUserProduct 控制；前台隐藏表单，后台 content-sub 强制校验。
 */
export function isOnePerUserProductEnabled(settings) {
  return asObject(settings).onePerUserProduct === true;
}

export function stripHtml(value) {
  return String(value ?? '')
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** 只允许非常有限的安全标签；公开提交默认走纯文本。 */
function sanitizeRichText(value, options = {}) {
  if (!options.allowHtml) return stripHtml(value);
  return String(value ?? '')
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript\s*:/gi, '')
    .trim();
}

function isMediaRef(value) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (!text) return false;
  // 前端上传后返回同域代理地址 /api/pl-file/assets/{id}；Directus 本地 /assets/{id} 也接受。
  return (
    /^https?:\/\//i.test(text) ||
    text.startsWith('/assets/') ||
    text.startsWith('assets/') ||
    text.startsWith('/api/pl-file/assets/') ||
    text.startsWith('/api/pl-file/')
  );
}

function choiceValues(options) {
  const choices = options?.choices;
  if (!Array.isArray(choices)) return null;
  return choices
    .map((choice) =>
      typeof choice === 'string'
        ? choice
        : choice && typeof choice === 'object'
          ? choice.value
          : null,
    )
    .filter((value) => value != null);
}

function numberInRange(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  if (min != null && num < Number(min)) return null;
  if (max != null && num > Number(max)) return null;
  return num;
}

/**
 * 校验单个字段值，返回 { ok, value, error }。
 * 空值交给 validateSubmission 判断 required。
 */
function coerceFieldValue(field, raw) {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: undefined };
  }
  const options = asObject(field.options);

  switch (field.field_type) {
    case 'text':
    case 'textarea':
    case 'account':
    case 'user': {
      if (typeof raw !== 'string' && typeof raw !== 'number') {
        return { ok: false, error: `${field.label || field.key} 需要文本` };
      }
      const max = Number(options.maxLength) || (field.field_type === 'account' ? 255 : 10000);
      // options.raw=true：源文，不 strip；公开渲染时由前台决定是否转义
      const value = String(raw).trim().slice(0, max);
      return { ok: true, value };
    }
    case 'rich_text': {
      if (typeof raw !== 'string') {
        return { ok: false, error: `${field.label || field.key} 需要文本` };
      }
      const max = Number(options.maxLength) || 20000;
      return { ok: true, value: sanitizeRichText(raw, options).slice(0, max) };
    }
    case 'number': {
      const value = numberInRange(raw, options.min, options.max);
      return value == null
        ? { ok: false, error: `${field.label || field.key} 需要数字` }
        : { ok: true, value };
    }
    case 'rating': {
      const min = options.min == null ? 1 : Number(options.min);
      const max = options.max == null ? 10 : Number(options.max);
      const value = numberInRange(raw, min, max);
      return value == null
        ? { ok: false, error: `${field.label || field.key} 需要在 ${min}–${max} 之间` }
        : { ok: true, value };
    }
    case 'date':
    case 'datetime': {
      const text = String(raw).trim();
      const time = Date.parse(text);
      if (Number.isNaN(time)) {
        return { ok: false, error: `${field.label || field.key} 日期格式不正确` };
      }
      return { ok: true, value: new Date(time).toISOString() };
    }
    case 'boolean': {
      if (typeof raw === 'boolean') return { ok: true, value: raw };
      if (raw === 1 || raw === '1' || raw === 'true') return { ok: true, value: true };
      if (raw === 0 || raw === '0' || raw === 'false') return { ok: true, value: false };
      return { ok: false, error: `${field.label || field.key} 需要布尔值` };
    }
    case 'select': {
      const values = choiceValues(options);
      const value = String(raw);
      if (values?.length && !values.includes(value)) {
        return { ok: false, error: `${field.label || field.key} 选项无效` };
      }
      return { ok: true, value };
    }
    case 'multi_select': {
      const values = choiceValues(options);
      const list = Array.isArray(raw) ? raw : String(raw).split(',');
      const cleaned = [...new Set(list.map((item) => String(item).trim()).filter(Boolean))];
      if (values?.length && cleaned.some((item) => !values.includes(item))) {
        return { ok: false, error: `${field.label || field.key} 选项无效` };
      }
      return { ok: true, value: cleaned };
    }
    case 'media': {
      const value = String(raw).trim();
      return isMediaRef(value)
        ? { ok: true, value }
        : { ok: false, error: `${field.label || field.key} 需要媒体地址` };
    }
    case 'media_list': {
      const list = Array.isArray(raw) ? raw : [raw];
      const max = Number(options.maxItems) || 6;
      const cleaned = list.map((item) => String(item).trim()).filter(Boolean);
      if (cleaned.length > max) {
        return { ok: false, error: `${field.label || field.key} 最多 ${max} 个文件` };
      }
      if (cleaned.some((item) => !isMediaRef(item))) {
        return { ok: false, error: `${field.label || field.key} 包含无效媒体地址` };
      }
      return { ok: true, value: cleaned };
    }
    case 'tags': {
      const list = Array.isArray(raw) ? raw : String(raw).split(',');
      const cleaned = [...new Set(list.map((item) => String(item).trim()).filter(Boolean))];
      return { ok: true, value: cleaned.slice(0, Number(options.maxItems) || 20) };
    }
    case 'category': {
      const value = cleanString(raw, 128);
      return value
        ? { ok: true, value }
        : { ok: false, error: `${field.label || field.key} 分类不合法` };
    }
    case 'json': {
      if (typeof raw === 'string') {
        try {
          return { ok: true, value: JSON.parse(raw) };
        } catch {
          return { ok: false, error: `${field.label || field.key} 需要合法 JSON` };
        }
      }
      if (raw && typeof raw === 'object') return { ok: true, value: raw };
      return { ok: false, error: `${field.label || field.key} 需要合法 JSON` };
    }
    default:
      return { ok: true, value: raw };
  }
}

/**
 * 校验提交数据：
 * - 所有非系统字段可提交（登录在接口层统一强制）
 * - 未知字段拒绝，防 mass assignment
 * - required / 类型 / 范围
 */
function validateAgainst(fields, data, allowedFields) {
  const incoming = asObject(data);
  const allowed = new Map();
  for (const field of allowedFields) allowed.set(field.key, field);

  const errors = [];
  const clean = {};

  for (const key of Object.keys(incoming)) {
    if (!allowed.has(key)) errors.push(`未知字段: ${key}`);
  }

  for (const field of allowed.values()) {
    const result = coerceFieldValue(field, incoming[field.key]);
    if (!result.ok) {
      errors.push(result.error);
      continue;
    }
    const empty =
      result.value === undefined ||
      result.value === '' ||
      (Array.isArray(result.value) && result.value.length === 0);
    if (empty) {
      if (field.required) errors.push(`${field.label || field.key} 必填`);
      continue;
    }
    clean[field.key] = result.value;
  }

  return { ok: errors.length === 0, errors, data: clean };
}

export function validateSubmission(fields, data) {
  return validateAgainst(fields, data, submitFields(fields));
}

/** v2：所有非系统字段可提交（登录在接口层强制），其余校验一致 */
export function validateContentData(fields, data) {
  return validateAgainst(fields, data, v2SubmitFields(fields));
}


/** 只返回当前 viewer 可见字段的数据（公开 API 用） */
export function readableData(fields, data, options = {}) {
  const source = asObject(data);
  const out = {};
  for (const field of viewableFields(fields, options)) {
    if (Object.prototype.hasOwnProperty.call(source, field.key)) {
      out[field.key] = source[field.key];
    }
  }
  return out;
}

export function mapTypeRow(row) {
  if (!row) return null;
  const settings = asObject(row.settings);
  const moderation =
    row.moderation != null ? Boolean(row.moderation) : settings.moderation === true;
  return {
    id: row.id,
    siteKey: row.site_key,
    key: row.key,
    name: row.name,
    scope: row.scope,
    renderer: row.renderer,
    settings,
    domains: asJsonArray(row.domains),
    moderation,
    enabled: Boolean(row.enabled),
    dateCreated: row.date_created ?? null,
    dateUpdated: row.date_updated ?? null,
  };
}

export function mapFieldRow(row) {
  return {
    id: row.id,
    typeId: row.type_id,
    key: row.key,
    label: row.label,
    field_type: row.field_type,
    required: Boolean(row.required),
    position: Number(row.position) || 0,
    ai_enabled: Boolean(row.ai_enabled),
    is_system: Boolean(row.is_system),
    enabled: row.enabled !== false,
    list_hidden: Boolean(row.list_hidden),
    options: asObject(row.options),
    validation: asObject(row.validation),
  };
}

export function mapSlotRow(row) {
  return {
    type: row.type_key || row.key,
    key: row.type_key || row.key,
    label: row.label || row.name,
    labelI18n: asObject(row.label_i18n),
    renderer: row.renderer,
    position: Number(row.position) || 0,
    displayMode: row.display_mode,
    onePerUserProduct: isOnePerUserProductEnabled(row.type_settings),
  };
}
