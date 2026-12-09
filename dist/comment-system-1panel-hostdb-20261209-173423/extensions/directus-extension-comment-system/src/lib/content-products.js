import { asObject, cleanString } from './content-schema.js';
import { getSite, listSiteChannels } from './content-store.js';
import { langName } from './ai.js';
import { defaultLangForChannel } from './channel-lang.js';
import { getAppSettings } from './settings.js';
import { parseJsonArray } from './json.js';

function pickRandom(arr) {
  if (!arr?.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function normalizeDomain(domain, siteKey, env = process.env) {
  const raw = cleanString(domain || env.SITE_DOMAIN || '', 255);
  if (!raw) return null;
  return raw
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
}

function randomFactory(seed) {
  if (!seed) return Math.random;
  let state = 2166136261;
  const text = String(seed);
  for (let i = 0; i < text.length; i += 1) {
    state ^= text.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 别名 ID：domain-channel-productSlug（仅响应用，不当主键） */
export function buildProductAliasId({ domain, channel, productSku }) {
  return [domain, channel, productSku].map((part) => String(part || '').trim()).join('-');
}

function parseSkusByChannel(settings) {
  const raw = settings?.saleor_skus_by_channel;
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' && raw ? raw : {};
}

/**
 * 随机抽 N 个产品（跨站点启用渠道）。
 * 数据来自 saleor-sync 缓存的渠道 SKU + products 表。
 */
export async function sampleProducts(
  database,
  env,
  { siteKey, n = 5, channels: channelFilter = null, seed = null } = {},
) {
  const count = Math.min(Math.max(Number(n) || 5, 1), 50);
  const site = await getSite(database, siteKey);
  if (!site || !site.enabled) {
    throw Object.assign(new Error('站点不存在或未启用'), { status: 404 });
  }

  const siteChannels = await listSiteChannels(database, siteKey, env);
  let channels = siteChannels;
  if (Array.isArray(channelFilter) && channelFilter.length) {
    const allowed = new Set(siteChannels);
    channels = channelFilter.map((c) => cleanString(c, 128)).filter((c) => allowed.has(c));
  }
  if (!channels.length) {
    throw Object.assign(new Error('站点没有可用渠道'), { status: 404 });
  }

  const settings = await getAppSettings(database);
  const skusByChannel = parseSkusByChannel(settings);
  const domain = normalizeDomain(site.domain, siteKey, env);
  if (!domain) {
    throw Object.assign(
      new Error('站点未配置域名（sites.domain 或 SITE_DOMAIN），无法生成抽样 alias'),
      { status: 409 },
    );
  }

  const pool = [];
  const seen = new Set();
  for (const channel of channels) {
    const skus = Array.isArray(skusByChannel[channel]) ? skusByChannel[channel] : [];
    // 只使用 saleor-sync 记录的渠道 SKU；没有缓存就跳过，避免把全量产品重复塞进每个渠道
    for (const sku of skus) {
      const normalizedSku = String(sku || '').trim();
      if (!normalizedSku) continue;
      const key = `${channel}\u0000${normalizedSku}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pool.push({ channel, sku: normalizedSku });
    }
  }

  if (!pool.length) {
    throw Object.assign(new Error('没有可抽样的产品（请先同步 Saleor）'), { status: 404 });
  }

  // 无放回抽样；seed 可复现，池不够就全取
  const picked = [];
  const remaining = [...pool];
  const random = randomFactory(seed);
  while (picked.length < count && remaining.length) {
    const idx = Math.floor(random() * remaining.length);
    picked.push(remaining.splice(idx, 1)[0]);
  }

  const skuSet = [...new Set(picked.map((item) => item.sku))];
  const productRows = await database('products').whereIn('sku', skuSet).select('*');
  const bySku = new Map(productRows.map((row) => [row.sku, row]));

  return picked
    .filter(({ sku }) => bySku.has(sku))
    .map(({ channel, sku }) => {
    const product = bySku.get(sku);
    const locale = defaultLangForChannel(channel) || 'en';
    const specs = asObject(product.specs);
    return {
      id: buildProductAliasId({ domain, channel, productSku: sku }),
      entryKey: {
        site: siteKey,
        channel,
        productSku: sku,
        locale,
      },
      domain,
      name: product?.name || sku,
      thumbnail: product?.thumbnail || null,
      description: product?.description || null,
      Specifications: specs,
      language: langName(locale),
    };
  });
}

/** 解析对方文档的复合别名 → entryKey（可选兼容） */
export function parseProductAliasId(alias, { defaultSite = null } = {}) {
  const text = cleanString(alias, 512);
  if (!text) return null;
  const parts = text.split('-');
  if (parts.length < 3) return null;
  // domain 可能含点；从右侧拆 channel + sku，剩余拼 domain
  // 格式约定：{domain}-{channel}-{productSku}，channel 通常含 -market
  // 稳妥做法：若给了 defaultSite，用站点 domain 前缀匹配
  return {
    domain: parts[0],
    channel: parts[1],
    productSku: parts.slice(2).join('-'),
    site: defaultSite,
  };
}

export { parseJsonArray };
