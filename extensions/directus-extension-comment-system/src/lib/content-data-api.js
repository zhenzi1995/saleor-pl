/**
 * AI 任务唯一数据接口的客户端。
 * 接口返回数组；数组每项必须有 domain / channel / product。
 * 其余可选字段仅按白名单读取（name, description, specifications,
 * language, locale, thumbnail, category, id）。
 * 渠道和域名关系、分类和产品组合由 Saleor 插件负责；这里不校验业务关系。
 */
import { asObject, cleanString } from './content-schema.js';
import { langName } from './ai.js';
import { buildProductAliasId } from './content-products.js';

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return String(url || '').slice(0, 80) || '未配置';
  }
}

function explainFetchError(error, { what, target, timeoutMs = 60000 } = {}) {
  const cause = error?.cause;
  const bits = [error?.message, cause?.message, cause?.code, cause?.errno]
    .filter(Boolean)
    .map(String);
  const raw = bits.join('；');
  const lower = raw.toLowerCase();
  const where = target ? `（${target}）` : '';
  if (error?.name === 'AbortError') return `${what}超时（超过 ${Math.round(timeoutMs / 1000)} 秒）${where}`;
  if (lower.includes('enotfound') || lower.includes('getaddrinfo')) {
    return `${what}失败：域名解析不到${where}`;
  }
  if (lower.includes('econnrefused')) {
    return `${what}失败：连接被拒绝${where}`;
  }
  if (lower.includes('certificate') || lower.includes('tls') || lower.includes('ssl')) {
    return `${what}失败：HTTPS/证书异常${where}`;
  }
  if (
    lower.includes('other side closed') ||
    lower.includes('socket') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  ) {
    return `${what}失败：网络断开或不稳${where}。细节：${raw || 'fetch failed'}`;
  }
  return `${what}失败${where}：${raw || error?.message || '未知错误'}`;
}

function normalizeDomain(domain) {
  return cleanString(domain || '', 255)
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
}

function localeFromLanguage(language, fallback = 'en') {
  const text = String(language || '').trim().toLowerCase();
  if (!text) return fallback;
  if (/^[a-z]{2}([-_][a-z]{2})?$/.test(text)) return text.split(/[-_]/)[0];
  const map = {
    english: 'en',
    japanese: 'ja',
    日语: 'ja',
    日本語: 'ja',
    polish: 'pl',
    波兰语: 'pl',
    german: 'de',
    德语: 'de',
    french: 'fr',
    spanish: 'es',
    italian: 'it',
    hungarian: 'hu',
    chinese: 'zh',
    中文: 'zh',
  };
  return map[text] || fallback;
}

/** 把数据接口返回的一条 JSON 规范成工作流内部产品上下文 */
export function normalizeDataApiProduct(raw) {
  const item = asObject(raw);
  // 只读白名单字段；未知字段不进入生成上下文。
  const domain = normalizeDomain(item.domain);
  const channel = cleanString(item.channel, 128);
  const productSku = cleanString(item.product, 255);
  // 结构校验只保证字段存在和基本格式；不校验渠道/域名/产品归属关系。
  if (!domain) throw new Error('数据接口数组项缺少 domain');
  if (!channel) throw new Error('数据接口数组项缺少 channel');
  if (!productSku) throw new Error('数据接口数组项缺少 product');
  const locale =
    cleanString(item.locale || '', 16) ||
    localeFromLanguage(item.language, 'en');
  const specs = asObject(item.specifications ?? item.Specifications);
  const name = cleanString(item.name || productSku, 255) || productSku;
  const description = String(item.description ?? '');
  const category = cleanString(item.category || '', 255) || null;
  const id =
    cleanString(item.id, 512) ||
    buildProductAliasId({ domain, channel, productSku });
  const language = cleanString(item.language || langName(locale), 64);
  const thumbnail = cleanString(item.thumbnail || '', 2000) || null;
  // 白名单 raw：提示词里只能拿到这些字段，未知字段不进入模板上下文。
  const allowedRaw = {
    id,
    domain,
    channel,
    product: productSku,
    name,
    description,
    specifications: specs,
    language,
    locale,
    thumbnail,
    category,
  };

  return {
    id,
    domain,
    name,
    title: name,
    thumbnail,
    description,
    des: description,
    Specifications: specs,
    specifications: specs,
    language,
    locale,
    channel,
    category,
    product: productSku,
    productSku,
    sku: productSku,
    entryKey: {
      site: null,
      channel,
      productSku,
      locale,
    },
    raw: allowedRaw,
  };
}

function extractItems(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.products)) return payload.products;
  return null;
}

/**
 * 请求唯一数据接口。POST 空 JSON；固定密码放 X-Content-Data-Key。
 * 返回数组长度就是本次生成目标数，不传 count，也不截断。
 */
export async function fetchProductsFromDataApi({
  url,
  password,
  timeoutMs = 60000,
} = {}) {
  const endpoint = cleanString(url, 2000);
  if (!endpoint) {
    throw Object.assign(new Error('未配置统一 AI 数据接口地址'), { status: 400 });
  }
  const secret = cleanString(password, 512);
  if (!secret) {
    throw Object.assign(new Error('未配置统一 AI 数据接口固定密码'), { status: 400 });
  }
  const host = hostOf(endpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Content-Data-Key': secret,
      },
      body: JSON.stringify({}),
      signal: controller.signal,
    });
    if (!response.ok) {
      let detail = '';
      try {
        detail = (await response.text()).slice(0, 200);
      } catch {
        /* ignore */
      }
      throw Object.assign(
        new Error(
          `数据接口返回 HTTP ${response.status}${detail ? `：${detail}` : ''}（${host}）`,
        ),
        { status: 502 },
      );
    }
    const payload = await response.json();
    const list = extractItems(payload);
    if (!list) {
      throw Object.assign(
        new Error(`数据接口返回格式不对，需要 JSON 数组或 { items: [] }（${host}）`),
        { status: 502 },
      );
    }
    // 数组为空是合法结果：本次生成 0 条，不当错误。
    return list.map((row, index) => {
      try {
        return normalizeDataApiProduct(row);
      } catch (error) {
        throw Object.assign(
          new Error(`数据接口第 ${index + 1} 条不合法：${error.message}（${host}）`),
          { status: 502 },
        );
      }
    });
  } catch (error) {
    if (error?.status) throw error;
    throw Object.assign(
      new Error(explainFetchError(error, { what: '请求数据接口', target: host, timeoutMs })),
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}

export { hostOf };
