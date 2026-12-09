/**
 * 内容引擎：站点 / 类型 / 字段 / 值
 *
 * 这里是纯函数，不碰数据库，方便单独测试。
 * 数据库相关放在 content-store.js / content-review.js。
 */

export const DEFAULT_SITE_KEY = '24kvape';
export const DEFAULT_SITE_NAME = '24K Vape';

export const FIELD_TYPES = new Set([
  'text',
  'textarea',
  'rich_text',
  'number',
  'rating',
  'date',
  'datetime',
  'boolean',
  'select',
  'multi_select',
  'media',
  'media_list',
  'user',
  'account',
  'tags',
  'category',
  'json',
]);

/** 条目来源：用户 / AI 工作流 / 管理员 / API Key */
export const AUTHOR_KINDS = new Set(['user', 'workflow', 'admin', 'api']);

export const TYPE_SCOPES = new Set(['product', 'category', 'global']);
export const DISPLAY_MODES = new Set(['tab', 'section', 'accordion', 'sidebar']);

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

/** 字段能力：返回给前台/后台的布尔值 */
export function fieldFlags(field) {
  return {
    submit: Boolean(field.submit_enabled),
    read: Boolean(field.read_enabled),
    loginRequired: Boolean(field.login_required),
    readLoginRequired: Boolean(field.read_login_required),
    aiEnabled: Boolean(field.ai_enabled),
    required: Boolean(field.required),
  };
}

/** 公开字段定义：不泄漏 validation 里的内部规则（可按需补） */
export function publicField(field) {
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

/**
 * 读侧可见字段。
 * canReadPrivate=true（已登录用户）才包含 read_login_required。
 * API Key 不算私人读。
 */
export function viewableFields(fields, { canReadPrivate = false } = {}) {
  return fields.filter((field) => {
    if (field.enabled === false || !field.read_enabled) return false;
    if (field.read_login_required && !canReadPrivate) return false;
    return true;
  });
}

export function readableFields(fields, options = {}) {
  return viewableFields(fields, options).map(publicField);
}

export function submitFields(fields) {
  return fields.filter(
    (field) => field.enabled !== false && field.submit_enabled && !field.is_system,
  );
}

export function fieldsRequireLogin(fields) {
  return submitFields(fields).some((field) => field.login_required);
}

/** 类型 settings：已购买才能提交（兼容旧 verifiedPurchaseOnly） */
export function typeRequiresVerifiedPurchase(settings) {
  const cfg = asObject(settings);
  return cfg.verifiedPurchaseRequired === true || cfg.verifiedPurchaseOnly === true;
}

/** 评论读路径：entries（JSON）或 comments（旧表） */
export function reviewReadsFromEntries(type, env = process.env) {
  if (String(env.CONTENT_REVIEW_READ_FROM_ENTRIES || '').trim() === '1') return true;
  if (String(env.CONTENT_REVIEW_READ_FROM_ENTRIES || '').trim() === '0') return false;
  const source = asObject(type?.settings).source;
  return source === 'entries' || source == null || source === '';
}

/** 非评论类型，或评论已切到 entries */
export function usesEntriesStore(type, env = process.env) {
  return !isReviewType(type) || reviewReadsFromEntries(type, env);
}

/** 评论是否仍双写旧 comments_{slug} 表（默认关；主数据在内容列表） */
export function reviewWritesComments(type, env = process.env) {
  if (String(env.CONTENT_REVIEW_DUAL_WRITE || '').trim() === '0') return false;
  if (String(env.CONTENT_REVIEW_DUAL_WRITE || '').trim() === '1') return true;
  const settings = asObject(type?.settings);
  if (settings.writeComments === true) return true;
  if (settings.writeComments === false) return false;
  // 仅当显式读旧表时才双写；entries 主路径默认不写旧表
  return settings.source === 'comments';
}

/** 对外类型 Key 别名（YAML pinglun → 现网 product_review） */
export const TYPE_KEY_ALIASES = Object.freeze({
  pinglun: 'product_review',
  comment: 'product_review',
  review: 'product_review',
});

export function normalizeTypeKey(value) {
  const key = cleanString(value, 64).toLowerCase();
  if (!key) return '';
  return TYPE_KEY_ALIASES[key] || key;
}

export function isReviewType(typeOrKey) {
  if (typeof typeOrKey === 'string') {
    const key = normalizeTypeKey(typeOrKey);
    return key === 'product_review';
  }
  const key = typeOrKey?.key;
  return key === 'product_review' || asObject(typeOrKey?.settings).source === 'comments';
}

export function entryStatusFromSettings(settings, type = null) {
  if (type && typeof type.moderation === 'boolean') {
    return type.moderation ? 'pending' : 'published';
  }
  return asObject(settings).moderation === true ? 'pending' : 'published';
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
export function sanitizeRichText(value, options = {}) {
  if (!options.allowHtml) return stripHtml(value);
  return String(value ?? '')
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript\s*:/gi, '')
    .trim();
}

export function isMediaRef(value) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (!text) return false;
  return /^https?:\/\//i.test(text) || text.startsWith('/assets/') || text.startsWith('assets/');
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
export function coerceFieldValue(field, raw) {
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
 * - 只接受 submit_enabled 的字段
 * - 未知字段拒绝，防 mass assignment
 * - required / 类型 / 范围
 */
export function validateSubmission(fields, data) {
  const incoming = asObject(data);
  const allowed = new Map();
  for (const field of submitFields(fields)) allowed.set(field.key, field);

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
    submit_enabled: Boolean(row.submit_enabled),
    read_enabled: Boolean(row.read_enabled),
    login_required: Boolean(row.login_required),
    read_login_required: Boolean(row.read_login_required),
    ai_enabled: Boolean(row.ai_enabled),
    is_system: Boolean(row.is_system),
    enabled: row.enabled !== false,
    options: asObject(row.options),
    validation: asObject(row.validation),
  };
}

export function mapSlotRow(row) {
  return {
    type: row.type_key || row.key,
    key: row.type_key || row.key,
    label: row.label || row.name,
    renderer: row.renderer,
    position: Number(row.position) || 0,
    displayMode: row.display_mode,
    settings: asObject(row.type_settings || row.settings),
  };
}
