/**
 * AI 任务：按对方口径不绑站/渠，定时请求「数据接口」拿产品 JSON。
 * 期望单条大致形态：
 * {
 *   id: "domain-channel-productSlug",
 *   domain, channel, product|productSku|sku,
 *   name?, title?, description|des?, Specifications|specifications?,
 *   language?, locale?
 * }
 */
import { asObject, cleanString } from './content-schema.js';
import { langName } from './ai.js';

function buildProductAliasId({ domain, channel, productSku }) {
  return [domain, channel, productSku].map((part) => String(part || '').trim()).join('-');
}

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return String(url || '').slice(0, 80) || '未配置';
  }
}

function explainFetchError(error, { what, target } = {}) {
  const cause = error?.cause;
  const bits = [error?.message, cause?.message, cause?.code, cause?.errno]
    .filter(Boolean)
    .map(String);
  const raw = bits.join('；');
  const lower = raw.toLowerCase();
  const where = target ? `（${target}）` : '';
  if (error?.name === 'AbortError') return `${what}超时（超过 20 秒）${where}`;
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
  const domain = normalizeDomain(item.domain);
  const channel = cleanString(item.channel || item.channel_slug || '', 128);
  const productSku = cleanString(
    item.product || item.productSku || item.product_sku || item.sku || '',
    255,
  );
  const locale =
    cleanString(item.locale || item.lang || '', 16) ||
    localeFromLanguage(item.language, 'en');
  const specs = asObject(item.Specifications ?? item.specifications);
  const name = cleanString(item.name || item.title || productSku, 255) || productSku;
  const description = String(item.description ?? item.des ?? '');
  const id =
    cleanString(item.id, 512) ||
    buildProductAliasId({ domain, channel, productSku });

  return {
    id,
    domain,
    name,
    title: name,
    thumbnail: item.thumbnail || null,
    description,
    des: description,
    Specifications: specs,
    specifications: specs,
    language: item.language || langName(locale),
    locale,
    channel,
    product: productSku,
    productSku,
    sku: productSku,
    entryKey: {
      site: null,
      channel,
      productSku,
      locale,
    },
    raw: item,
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
 * 请求任务配置的数据接口，拿 N 条产品。
 * 支持 POST { count } + 密码头；也兼容 GET ?n=
 */
export async function fetchProductsFromDataApi({
  url,
  password,
  count = 5,
  timeoutMs = 20000,
} = {}) {
  const endpoint = cleanString(url, 2000);
  if (!endpoint) {
    throw Object.assign(new Error('未配置数据接口地址'), { status: 400 });
  }
  const n = Math.min(Math.max(Number(count) || 5, 1), 50);
  const host = hostOf(endpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  const secret = cleanString(password, 512);
  if (secret) {
    headers['X-Internal-Key'] = secret;
    headers.Authorization = `Bearer ${secret}`;
  }

  try {
    let response = null;
    let lastError = null;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ count: n }),
        signal: controller.signal,
      });
    } catch (error) {
      lastError = error;
    }

    // POST 网络失败 / 405/404 时再试 GET
    if (
      !response ||
      response.status === 404 ||
      response.status === 405 ||
      response.status === 501
    ) {
      try {
        const sep = endpoint.includes('?') ? '&' : '?';
        response = await fetch(`${endpoint}${sep}n=${n}&count=${n}`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            ...(secret
              ? { 'X-Internal-Key': secret, Authorization: `Bearer ${secret}` }
              : {}),
          },
          signal: controller.signal,
        });
      } catch (error) {
        lastError = error;
      }
    }

    if (!response) {
      throw lastError || new Error('数据接口无响应');
    }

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
    if (!list.length) {
      throw Object.assign(new Error(`数据接口返回空列表（${host}）`), { status: 404 });
    }

    const products = list
      .slice(0, n)
      .map((row) => normalizeDataApiProduct(row))
      .filter((row) => row.productSku && row.domain);

    if (!products.length) {
      throw Object.assign(
        new Error(
          `数据接口有数据但缺必填字段（需要 domain + product/channel；${host}）`,
        ),
        { status: 502 },
      );
    }
    return products;
  } catch (error) {
    if (error?.status) throw error;
    throw Object.assign(
      new Error(explainFetchError(error, { what: '请求数据接口', target: host })),
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}

/** 按域名反查站点 key（可选；查不到则条目 site_key 留空） */
export async function resolveSiteKeyByDomain(database, domain) {
  const host = normalizeDomain(domain);
  if (!host) return null;
  // 不用 regexp：SQL 字符串里的 ? 会被 Knex 当成绑定占位符。
  const row = await database('sites')
    .whereRaw("lower(coalesce(domain, '')) in (?, ?, ?)", [
      host,
      `https://${host}`,
      `http://${host}`,
    ])
    .orWhereRaw('lower(key) = ?', [host.split('.')[0]])
    .first();
  return row?.key || null;
}

export { normalizeDomain, hostOf };
