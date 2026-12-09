import { asObject, cleanString, validateSubmission } from './content-schema.js';
import {
  jitteredTimestamp,
  pickRandomAccountText,
  pickRandomMedia,
} from './content-assets.js';
import {
  fetchProductsFromDataApi,
  resolveSiteKeyByDomain,
} from './content-data-api.js';
import {
  createContentEntry,
  listContentFields,
  rememberTypeDomain,
  resolveContentType,
} from './content-store.js';
import { getAppSettings } from './settings.js';
import { langName } from './ai.js';
import { decryptSecret, encryptSecret } from './secret.js';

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
    (field) => field.enabled !== false && field.ai_enabled && !field.is_system,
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
  { jobId = null, limit = 50, page = 1 } = {},
) {
  const pageSize = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const currentPage = Math.max(Number(page) || 1, 1);
  const base = () =>
    database('content_ai_runs as r').join('content_ai_jobs as j', 'j.id', 'r.job_id');
  const countQuery = base();
  if (jobId) countQuery.where('r.job_id', jobId);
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
  const rows = await query;
  return {
    items: rows.map(mapRunRow),
    total,
    page: currentPage,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 0,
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
      throw new AiJobError(
        `调用 AI 接口失败（HTTP ${response.status}，${host}）${detail}`,
        503,
      );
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

async function callAiWithRetry(settings, messages) {
  try {
    return await callAi(settings, messages);
  } catch (error) {
    const message = String(error?.message || '');
    const retryable =
      error instanceof AiJobError &&
      /证书|TLS|网络|超时|断开|连接|fetch failed|ECONN|ETIMEDOUT|UND_ERR/i.test(message);
    if (!retryable) throw error;
    await new Promise((resolve) => setTimeout(resolve, 800));
    return callAi(settings, messages);
  }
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
  if (type === 'account' || type === 'user') {
    const folder = cfg.textFolder || cfg.folder || '/accounts';
    return pickRandomAccountText(database, { siteKey: null, folder });
  }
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
  { job, type, fields, product, locale },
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
    const cfg = asObject(fieldConfig[field.key]);
    if (['account', 'user', 'media', 'media_list', 'datetime', 'date'].includes(field.field_type)) {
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

    const content = await callAiWithRetry(settings, [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]);
    const parsed = parseJsonObject(content);
    if (!parsed) throw new AiJobError('AI 没有返回合法 JSON', 502);
    aiData = parsed;
  }

  const submitable = fields.filter(
    (field) => field.enabled !== false && field.submit_enabled && !field.is_system,
  );
  // 工作流允许只填 ai_enabled 字段：临时把它们当成可提交来校验
  const forValidate = fields.map((field) =>
    field.ai_enabled
      ? { ...field, submit_enabled: true }
      : field,
  );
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
      const repairedContent = await callAiWithRetry(settings, [
        {
          role: 'system',
          content:
            '你是电商内容编辑。只输出一个合法 JSON 对象，不要 Markdown 代码块，不要解释。',
        },
        { role: 'user', content: repair },
      ]);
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
export async function runAiJob(database, env, jobId, { force = false } = {}) {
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
      });
      const accountField = fields.find((f) => f.field_type === 'account' && data[f.key]);
      const siteKey = await resolveSiteKeyByDomain(database, product.domain);
      if (!siteKey) {
        throw new AiJobError(
          `数据接口 domain 未匹配站点：${product.domain || '(空)'}`,
          422,
        );
      }
      if (product.domain) {
        await rememberTypeDomain(database, type.id, product.domain);
      }
      const row = await createContentEntry(database, {
        type,
        siteKey,
        channel,
        productSku: sku,
        locale,
        status: 'draft',
        data,
        sourceRef: product.id || null,
        author: {
          kind: 'workflow',
          name: accountField ? data[accountField.key] : `workflow:${job.name}`,
          avatar: null,
        },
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

/** 简易 cron：支持 `m h * * *`（分 时）；`*` 表示每分钟/每小时由调用方每分钟触发后匹配 */
function parseCronNumber(value, min, max, { sunday7 = false } = {}) {
  if (value === '*') return null;
  const num = Number(value);
  if (!Number.isInteger(num)) return null;
  if (sunday7 && num === 7) return 0;
  return num >= min && num <= max ? num : null;
}

/** 解析单个 cron 段：*, 5, 1-5, 1,3,5, 星号斜杠步长 */
function cronPartMatches(part, current, min, max, opts = {}) {
  const text = String(part || '').trim();
  if (!text) return false;
  for (const item of text.split(',')) {
    const chunk = item.trim();
    if (!chunk) continue;
    if (chunk === '*') return true;
    const stepMatch = chunk.match(/^\*\/(\d+)$/);
    if (stepMatch) {
      const step = Number(stepMatch[1]);
      if (step > 0 && (current - min) % step === 0) return true;
      continue;
    }
    const rangeMatch = chunk.match(/^(\d+)-(\d+)(?:\/(\d+))?$/);
    if (rangeMatch) {
      const from = parseCronNumber(rangeMatch[1], min, max, opts);
      const to = parseCronNumber(rangeMatch[2], min, max, opts);
      const step = rangeMatch[3] ? Number(rangeMatch[3]) : 1;
      if (from == null || to == null || step < 1) continue;
      if (current >= from && current <= to && (current - from) % step === 0) return true;
      continue;
    }
    const value = parseCronNumber(chunk, min, max, opts);
    if (value === current) return true;
  }
  return false;
}

/**
 * 完整五段 cron：分 时 日 月 周。
 * 5 段之外的扩展字段忽略；服务端按本地时区执行。
 * 日/周同时受限时按标准 cron 的 OR 语义。
 */
function cronMatchesNow(cron, now = new Date()) {
  const text = cleanString(cron, 64);
  if (!text) return false;
  const parts = text.split(/\s+/);
  if (parts.length < 5) {
    // 兼容旧的两段配置（分 时）
    if (parts.length === 2) {
      return (
        cronPartMatches(parts[0], now.getMinutes(), 0, 59) &&
        cronPartMatches(parts[1], now.getHours(), 0, 23)
      );
    }
    return false;
  }
  const [minute, hour, dom, month, dow] = parts;
  if (!cronPartMatches(minute, now.getMinutes(), 0, 59)) return false;
  if (!cronPartMatches(hour, now.getHours(), 0, 23)) return false;
  if (!cronPartMatches(month, now.getMonth() + 1, 1, 12)) return false;
  const domRestricted = dom !== '*';
  const dowRestricted = dow !== '*';
  const dayOfMonthOk = cronPartMatches(dom, now.getDate(), 1, 31);
  const dayOfWeekOk = cronPartMatches(dow, now.getDay(), 0, 6, { sunday7: true });
  if (domRestricted && dowRestricted) return dayOfMonthOk || dayOfWeekOk;
  if (domRestricted) return dayOfMonthOk;
  if (dowRestricted) return dayOfWeekOk;
  return true;
}

export async function runDueAiJobs(database, env, logger) {
  const rows = await database('content_ai_jobs')
    .where({ enabled: true })
    .whereNotNull('schedule_cron');
  let ran = 0;
  for (const row of rows) {
    const job = mapJobRow(row);
    if (!cronMatchesNow(job.scheduleCron)) continue;
    // 同一分钟内不重复：last_run_at 在 55 秒内则跳过
    if (job.lastRunAt) {
      const last = new Date(job.lastRunAt).getTime();
      if (Number.isFinite(last) && Date.now() - last < 55_000) continue;
    }
    try {
      const result = await runAiJob(database, env, job.id, { force: true });
      ran += 1;
      logger?.info?.(
        `内容 AI 工作流 ${job.name}：创建 ${result.created}，失败 ${result.failed}`,
      );
    } catch (error) {
      logger?.error?.(error, `内容 AI 工作流 ${job.name} 失败`);
    }
  }
  return ran;
}

export { mapJobRow, pickRandom };
