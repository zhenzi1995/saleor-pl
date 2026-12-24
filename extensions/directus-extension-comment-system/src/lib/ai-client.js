/**
 * AI 接口客户端：地址解析、错误翻译、单次调用、带重试调用。
 * 从 content-ai-jobs.js 拆出（纯搬移）；hostOf 原在 content-data-api.js（两份逐字相同，合并到此）。
 * 注意：与 content-data-api.js 的 explainFetchError 同构但文案刻意不同，别互相覆盖。
 */
import { AiJobError } from './content-error.js';

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return String(url || '').slice(0, 80) || '未配置';
  }
}

function aiEndpointHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return String(url || '').slice(0, 80) || '未配置';
  }
}

/** 把底层 fetch/TLS 错误翻成可读中文；与 content-data-api.js 的 explainFetchError 同构但文案刻意不同，别互相覆盖 */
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

export { hostOf, callAi, callAiWithRetry };
