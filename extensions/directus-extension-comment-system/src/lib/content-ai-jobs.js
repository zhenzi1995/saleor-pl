import {
  asObject,
  cleanString,
  normalizeDomain,
  validateSubmission,
} from './content-schema.js';
import {
  jitteredTimestamp,
  pickRandomMedia,
} from './content-assets.js';
import { fetchProductsFromDataApi } from './content-data-api.js';
import {
  createContentEntry,
  listContentFields,
  rememberTypeDomain,
  resolveContentType,
} from './content-store.js';
import { getAppSettings } from './settings.js';
import { langName } from './ai.js';
import { decryptSecret, encryptSecret } from './secret.js';
import { ensureAiUserPool, pickRandomAiUser } from './ai-users.js';
import { maskEmailForPublic } from './mask-public.js';
import { pickAccountField } from './content-account.js';

export class AiJobError extends Error {
  constructor(message, status = 400, details = []) {
    super(message);
    this.name = 'AiJobError';
    this.status = status;
    this.details = details;
  }
}

function pickRandom(arr) {
  if (!arr?.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function stableHash(text) {
  let hash = 0;
  for (const char of String(text || '')) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function aiEnabledFields(fields) {
  return (fields || []).filter(
    (field) =>
      field.enabled !== false &&
      field.ai_enabled &&
      !field.is_system &&
      field.key !== 'account' &&
      field.field_type !== 'account' &&
      field.field_type !== 'user',
  );
}

function mapJobRow(row) {
  if (!row) return null;
  const productSource = asObject(row.product_source);
  const sampleCount =
    Number(row.sample_count) ||
    Number(productSource.count) ||
    5;
  return {
    id: row.id,
    // 遗留字段：任务本身不再绑站；仅兼容旧数据
    siteKey: row.site_key || null,
    name: row.name,
    typeId: row.type_id,
    enabled: Boolean(row.enabled),
    fieldConfig: asObject(row.field_config),
    productSource,
    dataApiUrl: row.data_api_url || productSource.url || null,
    dataApiPasswordSet: Boolean(row.data_api_password || productSource.password),
    sampleCount,
    scheduleCron: row.schedule_cron || null,
    dailyLimit: Number(row.daily_limit) || 50,
    autoPublish: Boolean(row.auto_publish),
    lastRunAt: row.last_run_at,
    lastError: row.last_error,
    dateCreated: row.date_created,
    dateUpdated: row.date_updated,
  };
}

export async function listAiJobs(database, { siteKey = null } = {}) {
  let query = database('content_ai_jobs').orderBy('date_updated', 'desc');
  // 兼容：若传 site 只看该站遗留任务 + 全局任务
  if (siteKey) {
    query = query.where(function filterSite() {
      this.whereNull('site_key').orWhere('site_key', siteKey);
    });
  }
  const rows = await query;
  const jobs = rows.map(mapJobRow);
  if (!jobs.length) return jobs;

  // 附带最近一次运行摘要（按 started_at 倒序取每任务第一条）
  const recent = await database('content_ai_runs')
    .whereIn(
      'job_id',
      jobs.map((job) => job.id),
    )
    .orderBy('started_at', 'desc')
    .select('id', 'job_id', 'status', 'created', 'failed', 'error', 'started_at', 'finished_at');
  const byJob = new Map();
  for (const row of recent) {
    if (!byJob.has(row.job_id)) byJob.set(row.job_id, mapRunRow(row));
  }
  return jobs.map((job) => ({
    ...job,
    lastRun: byJob.get(job.id) || null,
  }));
}

function mapRunRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    jobId: row.job_id,
    jobName: row.job_name || null,
    status: row.status,
    created: Number(row.created) || 0,
    failed: Number(row.failed) || 0,
    skipped: Number(row.skipped) || 0,
    error: row.error || null,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

/** 运行日志：全局（可按任务）倒序；不再按站点筛 */
export async function listAiRuns(
  database,
  { jobId = null, status = null, limit = 50, page = 1 } = {},
) {
  const pageSize = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const currentPage = Math.max(Number(page) || 1, 1);
  const base = () =>
    database('content_ai_runs as r').join('content_ai_jobs as j', 'j.id', 'r.job_id');
  // 各状态数量（按任务筛，不受当前状态筛选影响）
  const statusQuery = base().select('r.status').count({ count: 'r.id' }).groupBy('r.status');
  if (jobId) statusQuery.where('r.job_id', jobId);
  const statusRows = await statusQuery;
  const statusCounts = {};
  for (const row of statusRows) statusCounts[row.status] = Number(row.count) || 0;
  const countQuery = base();
  if (jobId) countQuery.where('r.job_id', jobId);
  if (status) countQuery.where('r.status', status);
  const totalRow = await countQuery.count({ total: 'r.id' }).first();
  const total = Number(totalRow?.total) || 0;
  let query = base()
    .select(
      'r.id',
      'r.job_id',
      'j.name as job_name',
      'r.status',
      'r.created',
      'r.failed',
      'r.skipped',
      'r.error',
      'r.started_at',
      'r.finished_at',
    )
    .orderBy('r.started_at', 'desc')
    .limit(pageSize)
    .offset((currentPage - 1) * pageSize);
  if (jobId) query = query.where('r.job_id', jobId);
  if (status) query = query.where('r.status', status);
  const rows = await query;
  return {
    items: rows.map(mapRunRow),
    total,
    page: currentPage,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 0,
    statusCounts,
  };
}

export async function getAiJob(database, id) {
  return mapJobRow(await database('content_ai_jobs').where({ id }).first());
}

async function getAiJobSecrets(database, env, id) {
  const row = await database('content_ai_jobs').where({ id }).first();
  if (!row) return null;
  const source = asObject(row.product_source);
  return {
    dataApiUrl: row.data_api_url || source.url || null,
    // 新值已加密（v1:）；旧明文/旧 product_source.password 透传
    dataApiPassword:
      decryptSecret(env, row.data_api_password) || decryptSecret(env, source.password) || null,
    sampleCount: Number(row.sample_count) || Number(source.count) || 5,
  };
}

export async function upsertAiJob(
  database,
  env,
  {
    id,
    name,
    typeId,
    enabled = false,
    fieldConfig = {},
    productSource = {},
    dataApiUrl = null,
    dataApiPassword = undefined,
    sampleCount = 5,
    scheduleCron = null,
    dailyLimit = 50,
    autoPublish = false,
  },
) {
  const url = cleanString(dataApiUrl, 2000);
  const count = Math.min(Math.max(Number(sampleCount) || 5, 1), 50);
  const source = {
    ...asObject(productSource),
    count,
    ...(url ? { url } : {}),
  };
  // 密码只存加密列；不再写入 product_source JSON
  delete source.password;
  const payload = {
    site_key: null,
    name: cleanString(name, 255),
    type_id: typeId,
    enabled: Boolean(enabled),
    field_config: JSON.stringify(asObject(fieldConfig)),
    product_source: JSON.stringify(source),
    data_api_url: url || null,
    sample_count: count,
    schedule_cron: cleanString(scheduleCron, 64) || null,
    daily_limit: Math.min(Math.max(Number(dailyLimit) || 50, 1), 1000),
    auto_publish: Boolean(autoPublish),
    date_updated: database.fn.now(),
  };
  // 密码：未传则保留原值；传空串可清空；写入前加密
  if (typeof dataApiPassword === 'string') {
    payload.data_api_password = encryptSecret(env, cleanString(dataApiPassword, 512));
  }
  if (!payload.name) throw new AiJobError('任务名称必填');
  if (!payload.type_id) throw new AiJobError('内容类型必填');
  if (!payload.data_api_url) throw new AiJobError('请配置数据接口地址（不绑站/渠，靠接口拉产品）');

  if (id) {
    await database('content_ai_jobs').where({ id }).update(payload);
    return getAiJob(database, id);
  }
  const result = await database('content_ai_jobs')
    .insert({
      ...payload,
      date_created: database.fn.now(),
    })
    .returning('*');
  return mapJobRow(result[0]);
}

export async function deleteAiJob(database, id) {
  await database('content_ai_jobs').where({ id }).del();
}

/** 一次性迁移：旧明文密码 → v1 加密；旧 product_source.password 移入加密列 */
export async function migrateAiJobPasswords(database, env, logger) {
  const rows = await database('content_ai_jobs').select('id', 'data_api_password', 'product_source');
  let migrated = 0;
  for (const row of rows) {
    const source = asObject(row.product_source);
    const patch = {};
    let changed = false;

    if (source.password) {
      patch.data_api_password = encryptSecret(env, String(source.password));
      patch.product_source = JSON.stringify({ ...source, password: undefined });
      changed = true;
    } else if (row.data_api_password && !String(row.data_api_password).startsWith('v1:')) {
      patch.data_api_password = encryptSecret(env, row.data_api_password);
      changed = true;
    }
    if (!changed) continue;

    await database('content_ai_jobs')
      .where({ id: row.id })
      .update({ ...patch, date_updated: database.fn.now() });
    migrated += 1;
  }
  if (migrated) logger?.info?.(`AI 任务数据接口密码已加密迁移 ${migrated} 条`);
  return migrated;
}

/** {{title}} / {{language}} 等标签替换 */
function applyPromptTags(template, ctx) {
  const source = String(template ?? '');
  return source.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const value = ctx[key];
    if (value == null) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  });
}

function buildTagContext(product, locale) {
  const specs = asObject(product?.Specifications ?? product?.specifications);
  const sku = product?.entryKey?.productSku || product?.productSku || product?.sku || '';
  const ctx = {
    title: product?.title || product?.name || sku,
    name: product?.name || product?.title || sku,
    des: product?.des || product?.description || '',
    description: product?.description || product?.des || '',
    language: product?.language || langName(locale),
    lang: locale || 'en',
    locale: locale || 'en',
    sku,
    product: sku,
    productSku: sku,
    channel: product?.entryKey?.channel || product?.channel || '',
    domain: product?.domain || '',
    id: product?.id || '',
    specs,
    Specifications: specs,
    specifications: specs,
  };
  // 接口里其它简单字段也可作 {{标签}}
  const raw = asObject(product?.raw);
  for (const source of [raw, product || {}]) {
    for (const [key, value] of Object.entries(source)) {
      if (key in ctx || key === 'raw' || key === 'entryKey') continue;
      if (value == null) continue;
      if (['string', 'number', 'boolean'].includes(typeof value)) {
        ctx[key] = value;
      }
    }
  }
  return ctx;
}

function aiEndpointHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return String(url || '').slice(0, 80) || '未配置';
  }
}

/** 把底层 fetch/TLS 错误翻成可读中文 */
function explainFetchError(error, { what, target } = {}) {
  const cause = error?.cause;
  const bits = [error?.message, cause?.message, cause?.code, cause?.errno]
    .filter(Boolean)
    .map(String);
  const raw = bits.join('；');
  const lower = raw.toLowerCase();
  const where = target ? `（${target}）` : '';

  if (error?.name === 'AbortError') {
    return `${what}超时（超过 25 秒）${where}`;
  }
  if (lower.includes('enotfound') || lower.includes('getaddrinfo')) {
    return `${what}失败：域名解析不到${where}，请检查 AI 接口地址`;
  }
  if (lower.includes('econnrefused')) {
    return `${what}失败：连接被拒绝${where}，服务未启动或端口不对`;
  }
  if (
    lower.includes('certificate') ||
    lower.includes('cert ') ||
    lower.includes('tls') ||
    lower.includes('ssl') ||
    lower.includes('secure tls')
  ) {
    return `${what}失败：HTTPS/证书异常${where}`;
  }
  if (
    lower.includes('other side closed') ||
    lower.includes('socket') ||
    lower.includes('econnreset') ||
    lower.includes('und_err')
  ) {
    return `${what}失败：对端断开或网络不稳${where}。请检查代理/外网，或稍后重试`;
  }
  if (lower.includes('fetch failed')) {
    return `${what}失败：网络请求没发出去或中途断开${where}。细节：${raw || 'fetch failed'}`;
  }
  return `${what}失败${where}：${raw || error?.message || '未知错误'}`;
}

async function callAi(settings, messages) {
  if (!settings.ai_api_url) {
    throw new AiJobError('未配置 AI 接口：请到「系统配置 → OIDC」填写 AI API 地址与密钥', 503);
  }
  const host = aiEndpointHost(settings.ai_api_url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(settings.ai_api_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.ai_api_key ? { Authorization: `Bearer ${settings.ai_api_key}` } : {}),
      },
      body: JSON.stringify({
        model: settings.ai_model || 'gpt-4o-mini',
        messages,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      let detail = '';
      try {
        const body = await response.text();
        detail = body ? `：${body.slice(0, 180)}` : '';
      } catch {
        /* ignore */
      }
      const error = new AiJobError(
        `调用 AI 接口失败（HTTP ${response.status}，${host}）${detail}`,
        503,
      );
      error.httpStatus = response.status;
      error.host = host;
      throw error;
    }
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new AiJobError(`AI 返回为空（${host}），请检查模型名与密钥`, 503);
    return String(content);
  } catch (error) {
    if (error instanceof AiJobError) throw error;
    throw new AiJobError(
      explainFetchError(error, { what: '调用 AI 接口', target: host }),
      503,
    );
  } finally {
    clearTimeout(timer);
  }
}

/** AI 服务端过载/限流时值得重试的状态码 */
const AI_RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
/** 重试间隔：首次 2s，第二次 6s（+ 随机抖动，避免同时打爆） */
const AI_RETRY_DELAYS = [2000, 6000];

async function callAiWithRetry(settings, messages, logger) {
  for (let attempt = 0; attempt <= AI_RETRY_DELAYS.length; attempt += 1) {
    try {
      return await callAi(settings, messages);
    } catch (error) {
      const message = String(error?.message || '');
      const status = Number(error?.httpStatus) || 0;
      const retryable =
        AI_RETRY_STATUS.has(status) ||
        (error instanceof AiJobError &&
          /证书|TLS|网络|超时|断开|连接|fetch failed|ECONN|ETIMEDOUT|UND_ERR/i.test(message));
      if (!retryable || attempt === AI_RETRY_DELAYS.length) throw error;

      const wait = AI_RETRY_DELAYS[attempt] + Math.floor(Math.random() * 800);
      logger?.warn?.(
        `AI 接口 ${status || '网络异常'}，${Math.round(wait / 1000)}s 后重试（第 ${attempt + 1} 次）`,
      );
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return null;
}

function parseJsonObject(content) {
  const text = String(content || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try {
      const parsed = JSON.parse(text.slice(start, end + 1));
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

async function fillSpecialField(database, field, cfg) {
  const type = field.field_type;
  // 素材库不绑任务站点：全局（site_key 空）+ 任意站素材都可抽
  // 账号字段由用户模块/假用户池分配，不再从文本库抽
  if (type === 'media' || type === 'media_list') {
    const folder = cfg.mediaFolder || cfg.folder || '/';
    const url = await pickRandomMedia(database, { siteKey: null, folder });
    if (!url) return type === 'media_list' ? [] : undefined;
    return type === 'media_list' ? [url] : url;
  }
  if (type === 'datetime' || type === 'date') {
    const jitter = asObject(cfg.jitter);
    return jitteredTimestamp({
      minSec: jitter.minSec ?? cfg.minSec ?? 3600,
      maxSec: jitter.maxSec ?? cfg.maxSec ?? 86400,
    });
  }
  return undefined;
}

/**
 * 对单个产品上下文生成一条 draft 条目。
 */
export async function generateWorkflowDraft(
  database,
  { job, type, fields, product, locale, logger },
) {
  const fieldConfig = asObject(job.fieldConfig);
  const tagCtx = buildTagContext(product, locale);
  const localData = {};
  const aiFields = [];

  // 产品标识类字段从数据接口自动回填，避免 AI 生成摘要时被“产品 slug 必填”卡住。
  for (const field of fields) {
    if (['product_slug', 'productSku', 'product_sku', 'sku', 'product'].includes(field.key)) {
      localData[field.key] = tagCtx.sku;
    }
  }

  if (!aiEnabledFields(fields).length) {
    throw new AiJobError('该内容类型没有标记「允许 AI 生成」的字段', 400);
  }

  for (const field of fields) {
    if (field.enabled === false || !field.ai_enabled || field.is_system) continue;
    if (field.key === 'account' || field.field_type === 'account' || field.field_type === 'user') {
      continue;
    }
    const cfg = asObject(fieldConfig[field.key]);
    if (['media', 'media_list', 'datetime', 'date'].includes(field.field_type)) {
      const value = await fillSpecialField(database, field, cfg);
      if (value !== undefined) localData[field.key] = value;
      continue;
    }
    aiFields.push({ field, cfg });
  }

  let aiData = {};
  if (aiFields.length) {
    const settings = await getAppSettings(database);
    const fieldSpecs = aiFields.map(({ field, cfg }) => ({
      key: field.key,
      label: field.label,
      type: field.field_type,
      required: Boolean(field.required),
      prompt: applyPromptTags(cfg.prompt || '', tagCtx),
    }));

    const system =
      '你是电商内容编辑。只输出一个合法 JSON 对象，不要 Markdown 代码块，不要解释。';
    const requiredKeys = aiFields
      .filter(({ field }) => field.required)
      .map(({ field }) => field.key);
    const user = `生成一条「${type.name}」(${type.key}) 草稿。
产品：${tagCtx.name}（SKU: ${tagCtx.sku}）
渠道：${tagCtx.channel}
域名：${tagCtx.domain}
语言：${tagCtx.language}（${locale}）
规格：${JSON.stringify(tagCtx.specs)}
字段与提示词：
${JSON.stringify(fieldSpecs, null, 2)}
要求：
1. 输出 JSON，key 必须是字段 key
2. 尽量遵循每个字段的 prompt
3. 不要编造具体价格/库存/医疗功效
4. 只输出 JSON${requiredKeys.length ? `
5. 必须包含这些 key，不能省略或换名：${requiredKeys.join(', ')}` : ''}`;

    const content = await callAiWithRetry(
      settings,
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      logger,
    );
    const parsed = parseJsonObject(content);
    if (!parsed) throw new AiJobError('AI 没有返回合法 JSON', 502);
    aiData = parsed;
  }

  const submitable = fields.filter(
    (field) => field.enabled !== false && !field.is_system,
  );
  // 字段已无提交开关：AI 字段和其它字段用同一套定义校验
  // 账号字段由 runAiJob 从用户模块分配，不参与 AI 校验/必填检查
  const accountKeys = new Set(
    fields
      .filter(
        (field) =>
          field.key === 'account' ||
          field.field_type === 'account' ||
          field.field_type === 'user',
      )
      .map((field) => field.key),
  );
  const forValidate = fields.filter((field) => !accountKeys.has(field.key));
  const validate = (data) =>
    validateSubmission(
      forValidate.filter(
        (f) => f.ai_enabled || submitable.some((s) => s.key === f.key),
      ),
      data,
    );

  let merged = { ...aiData, ...localData };
  let checked = validate(merged);

  // AI 偶尔会漏必填 key（尤其是 rating）。校验失败时带错误重试一次。
  if (!checked.ok && aiFields.length) {
    const settings = await getAppSettings(database);
    const requiredKeys = aiFields
      .filter(({ field }) => field.required)
      .map(({ field }) => field.key);
    const repair = `上一次输出没有通过字段校验。
错误：
${checked.errors.map((item) => `- ${item}`).join('\n')}
必须输出一个 JSON 对象，不能有 Markdown，不能解释。
${requiredKeys.length ? `必须包含的 key：${requiredKeys.join(', ')}。` : ''}
字段 key 和类型：
${aiFields
  .map(({ field }) => `- ${field.key} (${field.field_type})${field.required ? ' 必填' : ''}`)
  .join('\n')}
产品：${tagCtx.name}
语言：${tagCtx.language}（${locale}）
只输出修正后的完整 JSON。`;
    try {
      const repairedContent = await callAiWithRetry(
        settings,
        [
          {
            role: 'system',
            content:
              '你是电商内容编辑。只输出一个合法 JSON 对象，不要 Markdown 代码块，不要解释。',
          },
          { role: 'user', content: repair },
        ],
        logger,
      );
      const repaired = parseJsonObject(repairedContent);
      if (repaired) {
        aiData = { ...aiData, ...repaired };
        merged = { ...aiData, ...localData };
        checked = validate(merged);
      }
    } catch {
      // 保留第一次的校验错误，交给下面统一报出
    }
  }

  // 评分是展示型数值，模型偶尔会漏掉；给 rating 一个稳定兜底，其他必填字段仍严格校验。
  if (!checked.ok) {
    const fallback = {};
    for (const field of forValidate) {
      if (
        field.field_type !== 'rating' ||
        !field.required ||
        !field.ai_enabled ||
        checked.data[field.key] != null
      ) {
        continue;
      }
      const options = asObject(field.options);
      const min = Number.isFinite(Number(options.min)) ? Number(options.min) : 1;
      const max = Number.isFinite(Number(options.max)) ? Number(options.max) : 10;
      const span = Math.max(max - min + 1, 1);
      fallback[field.key] =
        min + (stableHash(`${tagCtx.sku}|${tagCtx.channel}|${tagCtx.id}`) % span);
    }
    if (Object.keys(fallback).length) {
      merged = { ...merged, ...fallback };
      checked = validate(merged);
    }
  }

  if (!checked.ok) {
    throw new AiJobError('工作流草稿字段校验失败', 422, checked.errors);
  }
  if (!Object.keys(checked.data).length) {
    throw new AiJobError('工作流没有生成任何有效字段，已跳过空草稿', 422);
  }
  return checked.data;
}

/**
 * 跑一次 AI 工作流：抽 N 个产品 → 各写一条 draft。
 * 绝不 published。
 */
export async function runAiJob(database, env, jobId, { force = false, logger } = {}) {
  const job = await getAiJob(database, jobId);
  if (!job) throw new AiJobError('任务不存在', 404);
  if (!job.enabled && !force) throw new AiJobError('任务未启用', 400);

  const typeRow = await database('content_types').where({ id: job.typeId }).first();
  if (!typeRow || !typeRow.enabled) throw new AiJobError('内容类型不存在或未启用', 404);

  // 类型全局共享，不按任务站点解析
  const type = await resolveContentType(database, {
    siteKey: null,
    typeKey: typeRow.key,
  });
  const fields = await listContentFields(database, type.id);
  if (!aiEnabledFields(fields).length) {
    throw new AiJobError('该内容类型没有标记「允许 AI 生成」的字段', 400);
  }
  const secrets = await getAiJobSecrets(database, env, job.id);
  const dailyLimit = Math.min(Math.max(Number(job.dailyLimit) || 50, 1), 1000);
  const usedRow = await database('content_ai_runs')
    .where({ job_id: job.id })
    .where('started_at', '>=', database.raw("date_trunc('day', NOW())"))
    .sum({ used: database.raw('(created + failed)') })
    .first();
  const usedToday = Number(usedRow?.used) || 0;
  if (usedToday >= dailyLimit) {
    throw new AiJobError(`该任务今日已达到上限（${dailyLimit} 条）`, 429);
  }
  const n = Math.min(
    Math.max(Number(secrets?.sampleCount || job.sampleCount) || 5, 1),
    20,
    dailyLimit - usedToday,
  );

  const runResult = await database('content_ai_runs')
    .insert({ job_id: job.id, status: 'running' })
    .returning('*');
  const runId = runResult[0]?.id;

  let products;
  try {
    if (!secrets?.dataApiUrl) {
      throw Object.assign(new Error('任务未配置数据接口地址'), { status: 400 });
    }
    products = await fetchProductsFromDataApi({
      url: secrets.dataApiUrl,
      // 界面已不再维护单任务密码：优先使用服务端全局密钥，兼容旧任务密码
      password: env.CONTENT_PRODUCTS_INTERNAL_KEY || secrets.dataApiPassword || '',
      count: n,
    });
  } catch (error) {
    const msg = `拉取产品数据失败：${error.message || '未知错误'}。请检查数据接口地址与 CONTENT_PRODUCTS_INTERNAL_KEY。`;
    await database('content_ai_jobs')
      .where({ id: job.id })
      .update({ last_error: msg, date_updated: database.fn.now() });
    if (runId) {
      await database('content_ai_runs').where({ id: runId }).update({
        status: 'failed',
        error: msg,
        finished_at: database.fn.now(),
      });
    }
    throw new AiJobError(msg, error.status || 500);
  }

  const created = [];
  const errors = [];
  let skipped = 0;

  for (const product of products) {
    const locale = product.entryKey?.locale || product.locale || 'en';
    const sku = product.entryKey?.productSku || product.productSku || '未知SKU';
    const channel = product.entryKey?.channel || product.channel || '';
    try {
      const data = await generateWorkflowDraft(database, {
        job,
        type,
        fields,
        product,
        locale,
        logger,
      });
      const accountField = pickAccountField(fields);
      // 账号只来自用户模块（随机假用户），不从 AI 文本或文本库生成
      let autoAiUser = null;
      let autoAiName = null;
      if (accountField) {
        const pool = await ensureAiUserPool(database);
        autoAiUser = pickRandomAiUser(pool, []);
        if (autoAiUser) {
          autoAiName =
            autoAiUser.name ||
            maskEmailForPublic(autoAiUser.email) ||
            autoAiUser.user_account ||
            autoAiUser.email ||
            'u***';
          data[accountField.key] = autoAiUser.user_account || autoAiUser.email;
          // 评论类兼容展示字段（用户账号唯一来源仍是 account 字段）
          if (fields.some((f) => f.key === 'created_at')) {
            data.created_at = data.created_at || new Date().toISOString();
          }
        }
      }
      const domain = normalizeDomain(product.domain);
      // v2 口径：domain 直接存 host，不再要求匹配站点；缺 domain 时照常生成，管理员可事后补
      if (!domain) logger?.warn?.(`AI 任务 ${job.name}：数据接口未提供 domain，条目 ${sku} 将不带 domain`);
      if (product.domain) {
        await rememberTypeDomain(database, type.id, product.domain);
      }
      const row = await createContentEntry(database, {
        type,
        siteKey: null,
        channel,
        productSku: sku,
        locale,
        status: job.autoPublish ? 'published' : 'draft',
        data,
        publishedAt: job.autoPublish ? new Date().toISOString() : null,
        sourceRef: product.id || null,
        author: autoAiUser
          ? { kind: 'user', id: autoAiUser.id, name: autoAiName, avatar: null }
          : {
              kind: 'workflow',
              name: accountField ? data[accountField.key] : `workflow:${job.name}`,
              avatar: null,
            },
        domain: domain || null,
        slug: sku,
        contentSlug: type.key,
      });
      if (!row) {
        skipped += 1;
        continue;
      }
      created.push({
        id: row.id,
        productSku: sku,
        channel,
        domain: product.domain,
        aliasId: product.id,
      });
    } catch (error) {
      const detail =
        Array.isArray(error.details) && error.details.length
          ? `（${error.details
              .slice(0, 3)
              .map((d) => d.message || d.path || JSON.stringify(d))
              .join('；')}）`
          : '';
      errors.push({
        productSku: sku,
        channel,
        error: error.message || '生成失败',
        details: error.details || [],
        display: `产品「${sku}」${channel ? `（渠道 ${channel}）` : ''}：${error.message || '生成失败'}${detail}`,
      });
    }
  }

  const errorText = errors.length
    ? errors
        .slice(0, 3)
        .map((item) => item.display || `产品「${item.productSku}」：${item.error}`)
        .join(' | ')
    : null;
  await database('content_ai_jobs')
    .where({ id: job.id })
    .update({
      last_run_at: database.fn.now(),
      last_error: errorText,
      date_updated: database.fn.now(),
    });
  if (runId) {
    await database('content_ai_runs').where({ id: runId }).update({
      status: errors.length ? 'partial' : 'done',
      created: created.length,
      failed: errors.length,
      skipped,
      error: errorText,
      finished_at: database.fn.now(),
    });
  }

  return {
    jobId: job.id,
    created: created.length,
    failed: errors.length,
    skipped,
    entries: created,
    errors,
  };
}

/* ------------------------------------------------------------------ *
 * 自动运行：不再用 cron。
 * 勾了「启用」的任务，每天在自己的随机时间点（按任务 id + 日期哈希）跑一次；
 * 不勾就只能手动跑（手动接口带 force）。
 * ------------------------------------------------------------------ */

const pad2 = (n) => String(n).padStart(2, '0');

function dayKeyOf(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatMinute(minute) {
  return `${pad2(Math.floor(minute / 60))}:${pad2(minute % 60)}`;
}

/** 32 位整数混合（splitmix32），避免相邻 id/日期算出相邻时间 */
function mix32(value) {
  let x = value >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

/** 某任务某天的随机时间点（0–1439 分钟），同一天重启不会变 */
export function randomMinuteForJob(jobId, dayKey) {
  const seed = stableHash(`${jobId}|${dayKey}`) >>> 0;
  return mix32(seed ^ 0x9e3779b9) % 1440;
}

/**
 * 每分钟被 hook 调用：启用且今天还没跑过、且已过当天随机时间点的任务跑一次。
 * 新建/当天跑过的任务当天不再自动跑，避免"一建就跑"和重复执行。
 */
/** 到点后允许执行的窗口（分钟）：错过就等明天，不会半夜补跑 */
const AI_JOB_RUN_WINDOW = 30;

export async function runDueAiJobs(database, env, logger) {
  const rows = await database('content_ai_jobs').where({ enabled: true });
  if (!rows.length) return 0;

  const now = new Date();
  const dayKey = dayKeyOf(now);
  const minuteOfDay = now.getHours() * 60 + now.getMinutes();
  let ran = 0;

  for (const row of rows) {
    const job = mapJobRow(row);
    const target = randomMinuteForJob(job.id, dayKey);

    if (minuteOfDay < target) continue;
    if (minuteOfDay - target > AI_JOB_RUN_WINDOW) continue;
    if (dayKeyOf(job.lastRunAt) === dayKey) continue;
    if (dayKeyOf(job.dateCreated) === dayKey) continue;

    try {
      const result = await runAiJob(database, env, job.id, { force: true, logger });
      ran += 1;
      logger?.info?.(
        `内容 AI 工作流 ${job.name}：创建 ${result.created}，失败 ${result.failed}` +
          `（今日随机时间点 ${formatMinute(target)}）`,
      );
    } catch (error) {
      // 失败也记一次运行时间，避免这一分钟内反复重试到晚上
      await database('content_ai_jobs')
        .where({ id: job.id })
        .update({ last_run_at: database.fn.now(), last_error: String(error?.message || error).slice(0, 1000) })
        .catch(() => {});
      logger?.error?.(error, `内容 AI 工作流 ${job.name} 失败`);
    }
  }
  return ran;
}

export { mapJobRow, pickRandom };
