import { asObject, validateSubmission } from './content-schema.js';
import { getAppSettings } from './settings.js';
import { langName } from './ai.js';

/**
 * Phase 4：按内容类型生成 AI 草稿。
 * 只返回校验后的 data，不直接写库；调用方必须把 status 设为 draft。
 */

export class AiDraftError extends Error {
  constructor(message, status = 503, details = []) {
    super(message);
    this.name = 'AiDraftError';
    this.status = status;
    this.details = details;
  }
}

function fieldSpec(field) {
  const options = asObject(field.options);
  return {
    key: field.key,
    label: field.label,
    type: field.field_type,
    required: Boolean(field.required),
    ...(Object.keys(options).length ? { options } : {}),
  };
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
    // 有些模型会在 JSON 前后加解释，截取第一个 { 到最后一个 }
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

async function callAi(settings, messages) {
  if (!settings.ai_api_url) {
    throw new AiDraftError('未配置 AI 接口（系统设置 → AI）', 503);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(settings.ai_api_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.ai_api_key
          ? { Authorization: `Bearer ${settings.ai_api_key}` }
          : {}),
      },
      body: JSON.stringify({
        model: settings.ai_model || 'gpt-4o-mini',
        messages,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new AiDraftError(`AI 接口失败（HTTP ${response.status}）`, 503);
    }
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new AiDraftError('AI 返回为空', 503);
    return String(content);
  } catch (error) {
    if (error instanceof AiDraftError) throw error;
    if (error?.name === 'AbortError') throw new AiDraftError('AI 生成超时', 503);
    throw new AiDraftError(error.message || 'AI 生成失败', 503);
  } finally {
    clearTimeout(timer);
  }
}

export async function generateContentDraft(
  database,
  { type, fields, product, locale = 'en', prompt = '' },
) {
  const allFields = fields.filter(
    (field) => field.enabled !== false && field.submit_enabled && !field.is_system,
  );
  const usable = allFields.filter((field) => field.ai_enabled === true);
  if (!usable.length) {
    throw new AiDraftError('该类型没有标记为「允许 AI 生成」的字段', 400);
  }

  const settings = await getAppSettings(database);
  const language = langName(String(locale || 'en').split('-')[0]);
  const productLine = product
    ? `产品：${product.name || product.sku}（SKU: ${product.sku}）`
    : '产品：通用内容（不绑定具体产品）';

  const system =
    '你是电商内容编辑。只输出一个合法 JSON 对象，不要 Markdown 代码块，不要解释。';
  const user = `生成一条「${type.name}」(${type.key}) 草稿。
${productLine}
语言：${language}（${locale}）
字段定义：
${JSON.stringify(usable.map(fieldSpec), null, 2)}
${prompt ? `额外要求：${String(prompt).slice(0, 1000)}\n` : ''}
要求：
1. 输出 JSON 对象，key 必须是字段 key
2. 必填字段必须生成
3. 文本字段贴合产品，不要编造具体价格/库存/医疗功效
4. 媒体字段没有真实 URL 时留空或省略
5. 只输出 JSON`;

  const content = await callAi(settings, [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]);

  const parsed = parseJsonObject(content);
  if (!parsed) {
    throw new AiDraftError('AI 没有返回合法 JSON', 502);
  }

  const checked = validateSubmission(allFields, parsed);
  if (!checked.ok) {
    throw new AiDraftError('AI 草稿字段校验失败', 422, checked.errors);
  }
  if (!Object.keys(checked.data).length) {
    throw new AiDraftError('AI 草稿为空', 502);
  }

  return {
    data: checked.data,
    model: settings.ai_model || 'gpt-4o-mini',
  };
}
