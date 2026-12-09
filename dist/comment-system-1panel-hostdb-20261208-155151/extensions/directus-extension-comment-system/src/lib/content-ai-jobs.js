import { asObject, cleanString, validateSubmission } from './content-schema.js';
import {
  jitteredTimestamp,
  pickRandomAccountText,
  pickRandomMedia,
} from './content-assets.js';
import { sampleProducts } from './content-products.js';
import { createContentEntry, listContentFields, resolveContentType } from './content-store.js';
import { getAppSettings } from './settings.js';
import { langName } from './ai.js';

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

function aiEnabledFields(fields) {
  return (fields || []).filter(
    (field) => field.enabled !== false && field.ai_enabled && !field.is_system,
  );
}

function mapJobRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    siteKey: row.site_key,
    name: row.name,
    typeId: row.type_id,
    enabled: Boolean(row.enabled),
    fieldConfig: asObject(row.field_config),
    productSource: asObject(row.product_source),
    scheduleCron: row.schedule_cron || null,
    dailyLimit: Number(row.daily_limit) || 50,
    lastRunAt: row.last_run_at,
    lastError: row.last_error,
    dateCreated: row.date_created,
    dateUpdated: row.date_updated,
  };
}

export async function listAiJobs(database, { siteKey }) {
  const rows = await database('content_ai_jobs')
    .where({ site_key: siteKey })
    .orderBy('date_updated', 'desc');
  return rows.map(mapJobRow);
}

export async function getAiJob(database, id) {
  return mapJobRow(await database('content_ai_jobs').where({ id }).first());
}

export async function upsertAiJob(
  database,
  {
    id,
    siteKey,
    name,
    typeId,
    enabled = false,
    fieldConfig = {},
    productSource = {},
    scheduleCron = null,
    dailyLimit = 50,
  },
) {
  const payload = {
    site_key: siteKey,
    name: cleanString(name, 255),
    type_id: typeId,
    enabled: Boolean(enabled),
    field_config: JSON.stringify(asObject(fieldConfig)),
    product_source: JSON.stringify(asObject(productSource)),
    schedule_cron: cleanString(scheduleCron, 64) || null,
    daily_limit: Math.min(Math.max(Number(dailyLimit) || 50, 1), 1000),
    date_updated: database.fn.now(),
  };
  if (!payload.name) throw new AiJobError('任务名称必填');
  if (!payload.type_id) throw new AiJobError('内容类型必填');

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

/** {{title}} / {{language}} 等标签替换 */
export function applyPromptTags(template, ctx) {
  const source = String(template ?? '');
  return source.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const value = ctx[key];
    if (value == null) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  });
}

function buildTagContext(product, locale) {
  const specs = asObject(product?.Specifications);
  return {
    title: product?.name || product?.productSku || '',
    name: product?.name || product?.productSku || '',
    des: product?.description || '',
    description: product?.description || '',
    language: langName(locale),
    lang: locale || 'en',
    sku: product?.entryKey?.productSku || product?.productSku || '',
    channel: product?.entryKey?.channel || product?.channel || '',
    domain: product?.domain || '',
    specs,
    Specifications: specs,
  };
}

async function callAi(settings, messages) {
  if (!settings.ai_api_url) {
    throw new AiJobError('未配置 AI 接口（系统设置 → AI）', 503);
  }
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
      throw new AiJobError(`AI 接口失败（HTTP ${response.status}）`, 503);
    }
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new AiJobError('AI 返回为空', 503);
    return String(content);
  } catch (error) {
    if (error instanceof AiJobError) throw error;
    if (error?.name === 'AbortError') throw new AiJobError('AI 生成超时', 503);
    throw new AiJobError(error.message || 'AI 生成失败', 503);
  } finally {
    clearTimeout(timer);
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

async function fillSpecialField(database, field, cfg, { siteKey }) {
  const type = field.field_type;
  if (type === 'account' || type === 'user') {
    const folder = cfg.textFolder || cfg.folder || '/accounts';
    return pickRandomAccountText(database, { siteKey, folder });
  }
  if (type === 'media' || type === 'media_list') {
    const folder = cfg.mediaFolder || cfg.folder || '/';
    const url = await pickRandomMedia(database, { siteKey, folder });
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

  if (!aiEnabledFields(fields).length) {
    throw new AiJobError('该内容类型没有标记「允许 AI 生成」的字段', 400);
  }

  for (const field of fields) {
    if (field.enabled === false || !field.ai_enabled || field.is_system) continue;
    const cfg = asObject(fieldConfig[field.key]);
    if (['account', 'user', 'media', 'media_list', 'datetime', 'date'].includes(field.field_type)) {
      const value = await fillSpecialField(database, field, cfg, { siteKey: job.siteKey });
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
4. 只输出 JSON`;

    const content = await callAi(settings, [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]);
    const parsed = parseJsonObject(content);
    if (!parsed) throw new AiJobError('AI 没有返回合法 JSON', 502);
    aiData = parsed;
  }

  const merged = { ...aiData, ...localData };
  const submitable = fields.filter(
    (field) => field.enabled !== false && field.submit_enabled && !field.is_system,
  );
  // 工作流允许只填 ai_enabled 字段：临时把它们当成可提交来校验
  const forValidate = fields.map((field) =>
    field.ai_enabled
      ? { ...field, submit_enabled: true }
      : field,
  );
  const checked = validateSubmission(
    forValidate.filter((f) => f.ai_enabled || submitable.some((s) => s.key === f.key)),
    merged,
  );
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

  const type = await resolveContentType(database, {
    siteKey: job.siteKey,
    typeKey: typeRow.key,
  });
  const fields = await listContentFields(database, type.id);
  if (!aiEnabledFields(fields).length) {
    throw new AiJobError('该内容类型没有标记「允许 AI 生成」的字段', 400);
  }
  const source = asObject(job.productSource);
  const dailyLimit = Math.min(Math.max(Number(job.dailyLimit) || 50, 1), 1000);
  const usedRow = await database('content_ai_runs')
    .where({ job_id: job.id })
    .where('started_at', '>=', database.raw("date_trunc('day', NOW())"))
    .sum({ created: 'created' })
    .first();
  const usedToday = Number(usedRow?.created) || 0;
  if (usedToday >= dailyLimit) {
    throw new AiJobError(`该任务今日已达到上限（${dailyLimit} 条）`, 429);
  }
  const n = Math.min(Math.max(Number(source.count) || 5, 1), 20, dailyLimit - usedToday);
  const channels = Array.isArray(source.channels) ? source.channels : null;

  const runResult = await database('content_ai_runs')
    .insert({ job_id: job.id, status: 'running' })
    .returning('*');
  const runId = runResult[0]?.id;

  let products;
  try {
    products = await sampleProducts(database, env, {
      siteKey: job.siteKey,
      n,
      channels,
    });
  } catch (error) {
    const msg = error.message || '产品抽样失败';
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

  for (const product of products) {
    const locale = product.entryKey?.locale || 'en';
    try {
      const data = await generateWorkflowDraft(database, {
        job,
        type,
        fields,
        product,
        locale,
      });
      const accountField = fields.find((f) => f.field_type === 'account' && data[f.key]);
      const row = await createContentEntry(database, {
        type,
        siteKey: job.siteKey,
        channel: product.entryKey.channel,
        productSku: product.entryKey.productSku,
        locale,
        status: 'draft',
        data,
        author: {
          kind: 'workflow',
          name: accountField ? data[accountField.key] : `workflow:${job.name}`,
          avatar: null,
        },
      });
      created.push({
        id: row.id,
        productSku: product.entryKey.productSku,
        channel: product.entryKey.channel,
        aliasId: product.id,
      });
    } catch (error) {
      errors.push({
        productSku: product.entryKey?.productSku,
        error: error.message,
        details: error.details || [],
      });
    }
  }

  const errorText = errors.length
    ? errors
        .slice(0, 3)
        .map((item) => `${item.productSku}: ${item.error}`)
        .join('; ')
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
      error: errorText,
      finished_at: database.fn.now(),
    });
  }

  return {
    jobId: job.id,
    created: created.length,
    failed: errors.length,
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
export function cronMatchesNow(cron, now = new Date()) {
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
