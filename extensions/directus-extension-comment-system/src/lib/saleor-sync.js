import { parseJsonArray } from './json.js';
import { getAppSettings } from './settings.js';

const SLUGS_QUERY = `
  query ProductSlugs($channel: String!, $first: Int!, $after: String) {
    products(channel: $channel, first: $first, after: $after) {
      edges {
        node {
          slug
          name
          description
          thumbnail {
            url
          }
          attributes {
            attribute {
              slug
              name
            }
            values {
              name
              plainText
              boolean
              dateTime
            }
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

/** Saleor attributes → 扁平 specs JSON */
function specsFromAttributes(attributes) {
  const specs = {};
  for (const item of attributes || []) {
    const key = String(item?.attribute?.slug || item?.attribute?.name || '').trim();
    if (!key) continue;
    const values = (item?.values || [])
      .map((value) => {
        if (value?.plainText) return String(value.plainText).trim();
        if (value?.name) return String(value.name).trim();
        if (typeof value?.boolean === 'boolean') return value.boolean;
        if (value?.dateTime) return String(value.dateTime);
        return null;
      })
      .filter((value) => value !== null && value !== '');
    if (!values.length) continue;
    specs[key] = values.length === 1 ? values[0] : values;
  }
  return specs;
}

/** EditorJS / 纯文本 description → 短纯文本 */
function plainDescription(raw) {
  if (!raw) return null;
  const text = String(raw);
  // Saleor description 有时是 EditorJS JSON 字符串
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      const blocks = parsed?.blocks;
      if (Array.isArray(blocks)) {
        return blocks
          .map((block) => block?.data?.text || '')
          .join(' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 2000) || null;
      }
    } catch {
      // fall through
    }
  }
  return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000) || null;
}

const PAGE_SIZE = 100;

function resolveSaleorApiUrl(env) {
  const url = String(env.SALEOR_API_URL || 'https://lynkvape.com/graphql/').trim();
  return url.endsWith('/') ? url : `${url}/`;
}

function resolveSaleorChannels(env, settings) {
  const fromSettings = String(settings?.saleor_channels || '').trim();
  const raw = fromSettings || String(env.SALEOR_CHANNELS || env.SALEOR_CHANNEL || 'eu-market,jp-market').trim();
  return [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))];
}

/** 是否开启 Saleor 自动同步（系统配置优先，其次 .env SALEOR_SYNC_ON_START） */
export async function isSaleorSyncEnabled(database, env) {
  const settings = await getAppSettings(database);
  if (settings.saleor_sync_enabled === true) return true;
  if (settings.saleor_sync_enabled === false) return false;
  return env.SALEOR_SYNC_ON_START !== 'false';
}

async function saleorGraphql(apiUrl, query, variables, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Saleor 请求失败: HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json.errors?.length) {
      throw new Error(json.errors[0]?.message || 'Saleor GraphQL 错误');
    }
    return json.data;
  } finally {
    clearTimeout(timer);
  }
}

/** 拉取某 Saleor 渠道下全部商品（slug / name / thumbnail） */
export async function fetchSaleorProducts(apiUrl, channel) {
  const products = [];
  let after = null;

  while (true) {
    const data = await saleorGraphql(apiUrl, SLUGS_QUERY, {
      channel,
      first: PAGE_SIZE,
      after,
    });
    const connection = data?.products;
    if (!connection) break;

    for (const edge of connection.edges ?? []) {
      const node = edge?.node;
      const slug = String(node?.slug || '').trim();
      if (!slug) continue;
      products.push({
        slug,
        name: node?.name ? String(node.name).trim() : null,
        thumbnail: node?.thumbnail?.url ? String(node.thumbnail.url).trim() : null,
        description: plainDescription(node?.description),
        specs: specsFromAttributes(node?.attributes),
      });
    }

    if (!connection.pageInfo?.hasNextPage) break;
    after = connection.pageInfo.endCursor ?? null;
    if (!after) break;
  }

  return products;
}

/** 拉取某 Saleor 渠道下全部商品 slug（分页） */
export async function fetchSaleorProductSlugs(apiUrl, channel) {
  const products = await fetchSaleorProducts(apiUrl, channel);
  return products.map((product) => product.slug);
}

const PRODUCT_CHUNK_SIZE = 100;

/** 批量写入/更新 products（sku / name / thumbnail / description / specs） */
async function upsertProducts(database, products) {
  if (!products.length) return;

  for (let i = 0; i < products.length; i += PRODUCT_CHUNK_SIZE) {
    const chunk = products.slice(i, i + PRODUCT_CHUNK_SIZE);
    const values = [];
    const placeholders = [];
    for (const product of chunk) {
      placeholders.push('(?, ?, ?, ?, ?::jsonb)');
      values.push(
        product.slug,
        product.name,
        product.thumbnail,
        product.description ?? null,
        JSON.stringify(product.specs && typeof product.specs === 'object' ? product.specs : {}),
      );
    }
    await database.raw(
      `INSERT INTO products (sku, name, thumbnail, description, specs) VALUES ${placeholders.join(',')}
       ON CONFLICT (sku) DO UPDATE
         SET name = COALESCE(EXCLUDED.name, products.name),
             thumbnail = COALESCE(EXCLUDED.thumbnail, products.thumbnail),
             description = COALESCE(EXCLUDED.description, products.description),
             specs = CASE
               WHEN EXCLUDED.specs = '{}'::jsonb THEN products.specs
               ELSE EXCLUDED.specs
             END,
             date_updated = NOW()`,
      values,
    );
  }
}

/** 返回已存在的 sku 集合（分块查询） */
async function existingProductSkus(database, skus) {
  const existing = new Set();
  for (let i = 0; i < skus.length; i += PRODUCT_CHUNK_SIZE) {
    const chunk = skus.slice(i, i + PRODUCT_CHUNK_SIZE);
    if (!chunk.length) continue;
    const rows = await database('products').whereIn('sku', chunk).select('sku');
    for (const row of rows) existing.add(row.sku);
  }
  return existing;
}

/**
 * 从 Saleor 同步商品 slug：
 * 1. 写入 products 表（跳过已存在）
 * 2. 将 Saleor 中新出现的 slug 追加到 app_settings.ai_comment_skus（保留原有项，不整表替换）
 */
export async function syncSaleorProducts(database, env, logger, options = {}) {
  if (!options.force && !(await isSaleorSyncEnabled(database, env))) {
    return { ok: false, skipped: true, reason: '未开启 Saleor 自动同步（请在系统配置中开启）' };
  }

  const settings = await getAppSettings(database);
  const apiUrl = resolveSaleorApiUrl(env);
  const channels = options.channels?.length
    ? options.channels
    : resolveSaleorChannels(env, settings);

  if (!channels.length) {
    return { ok: false, reason: '未配置 SALEOR_CHANNELS' };
  }

  const slugSet = new Set();
  const productBySlug = new Map();
  const perChannel = {};
  const perChannelSlugs = {};

  for (const channel of channels) {
    try {
      const list = await fetchSaleorProducts(apiUrl, channel);
      perChannel[channel] = list.length;
      perChannelSlugs[channel] = list.map((product) => product.slug);
      for (const product of list) {
        slugSet.add(product.slug);
        if (!productBySlug.has(product.slug) || product.name) {
          productBySlug.set(product.slug, product);
        }
      }
    } catch (error) {
      logger?.error?.(error, `Saleor 渠道 ${channel} 拉取失败`);
      perChannel[channel] = -1;
    }
  }

  const slugs = [...slugSet].sort();
  if (!slugs.length) {
    return {
      ok: false,
      reason: 'Saleor 未返回任何商品 slug（请检查 SALEOR_API_URL / SALEOR_CHANNELS）',
      apiUrl,
      channels,
      perChannel,
    };
  }

  const products = slugs.map(
    (slug) =>
      productBySlug.get(slug) ?? {
        slug,
        name: null,
        thumbnail: null,
        description: null,
        specs: {},
      },
  );
  const existing = await existingProductSkus(database, slugs);
  const createdSkus = slugs.filter((slug) => !existing.has(slug));
  const skipped = slugs.length - createdSkus.length;
  await upsertProducts(database, products);

  const existingAiSkus = parseJsonArray(settings.ai_comment_skus, []);
  const aiSkuSet = new Set(existingAiSkus);
  const appendedAiSkus = [];
  for (const slug of slugs) {
    if (!aiSkuSet.has(slug)) {
      aiSkuSet.add(slug);
      appendedAiSkus.push(slug);
    }
  }
  const mergedAiSkus = [...existingAiSkus, ...appendedAiSkus];

  if (appendedAiSkus.length) {
    await database('app_settings')
      .where({ id: 'default' })
      .update({
        ai_comment_skus: JSON.stringify(mergedAiSkus),
        date_updated: database.fn.now(),
      });
  }

  if (Object.keys(perChannelSlugs).length) {
    await database('app_settings')
      .where({ id: 'default' })
      .update({
        saleor_skus_by_channel: JSON.stringify(perChannelSlugs),
        date_updated: database.fn.now(),
      });
  }

  const result = {
    ok: true,
    apiUrl,
    channels,
    perChannel,
    totalSlugs: slugs.length,
    productsCreated: createdSkus.length,
    productsSkipped: skipped,
    aiCommentSkusAppended: appendedAiSkus.length,
    aiCommentSkusTotal: mergedAiSkus.length,
    slugs,
  };

  logger?.info?.(
    `Saleor 商品同步完成：${slugs.length} 个 slug，新增产品 ${createdSkus.length}，跳过 ${skipped}；AI Comment Skus 追加 ${appendedAiSkus.length} 个`,
  );

  return result;
}

/** 读取当前 AI Comment Skus（便于对比） */
export async function readAiCommentSkus(database) {
  const row = await database('app_settings').where({ id: 'default' }).first();
  return parseJsonArray(row?.ai_comment_skus, []);
}

/**
 * 某评论渠道应处理的 SKU：ai_comment_skus ∩ Saleor 该渠道商品。
 * 避免日本渠道给欧洲专属 SKU 生成评论（导致 99 条评论 / 20 个日本商品）。
 */
export async function resolveSkusForCommentChannel(database, env, channelSlug) {
  const settings = await getAppSettings(database);
  const aiSkus = parseJsonArray(settings.ai_comment_skus, []);
  if (!aiSkus.length) return [];

  const cachedMap =
    typeof settings.saleor_skus_by_channel === 'string'
      ? (() => {
          try {
            return JSON.parse(settings.saleor_skus_by_channel);
          } catch {
            return null;
          }
        })()
      : settings.saleor_skus_by_channel;
  const cached = Array.isArray(cachedMap?.[channelSlug]) ? cachedMap[channelSlug] : [];
  if (cached.length) {
    const cachedSet = new Set(cached);
    return aiSkus.filter((sku) => cachedSet.has(sku));
  }

  const apiUrl = resolveSaleorApiUrl(env);
  try {
    const saleorSlugs = await fetchSaleorProductSlugs(apiUrl, channelSlug);
    const saleorSet = new Set(saleorSlugs);
    return aiSkus.filter((sku) => saleorSet.has(sku));
  } catch {
    // Saleor 不可用时宁可跳过生成，也不跨渠道生成错误市场的评论
    return [];
  }
}
