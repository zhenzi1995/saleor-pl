import { randomUUID } from 'node:crypto';
import {
  asJsonArray,
  asObject,
  cleanString,
  defaultSiteKey,
  mapFieldRow,
  mapSlotRow,
  mapTypeRow,
  isOnePerUserProductEnabled,
  normalizeDomain,
  normalizeTypeKey,
  readableData,
} from './content-schema.js';

/** 站点 */
export async function getSite(database, siteKey) {
  return database('sites').where({ key: siteKey }).first();
}

/** 与内容引擎一致的可见性：published 或已到期的 scheduled。唯一真相源，别在别处内联。 */
export function visibleStatus(query) {
  query.andWhere(function whereVisible() {
    this.where('status', 'published').orWhere(function whereScheduled() {
      this.where('status', 'scheduled').whereRaw('publish_at IS NOT NULL AND publish_at <= NOW()');
    });
  });
  return query;
}

/** raw SQL 形态的同一规则（knex 构造器不可用的地方用） */
export const VISIBLE_STATUS_SQL =
  "(status = 'published' OR (status = 'scheduled' AND publish_at IS NOT NULL AND publish_at <= NOW()))";

/** 请求域名 → sites.domain 对应的站点；多站点前台不依赖构建时 site key。 */
export async function resolveSiteByHost(database, host) {
  const hostname = normalizeDomain(host)
    .replace(/:\d+$/, '')
    .replace(/^www\./, '');
  if (!hostname) return null;
  return database('sites')
    .whereRaw("LOWER(REPLACE(COALESCE(domain, ''), 'www.', '')) = ?", [hostname])
    .andWhere({ enabled: true })
    .orderBy('date_created', 'asc')
    .first();
}

/**
 * 列出某站相关渠道（可选映射）。
 * 按产品口径：不维护站点↔渠道白名单；无映射时回退为全部渠道。
 * channel 合法性由前台 URL/市场解析保证，服务端只按 Request 过滤数据。
 */
export async function listSiteChannels(database, siteKey, env = process.env) {
  const rows = await database('site_channels')
    .where({ site_key: siteKey })
    .select('channel_slug');
  if (rows.length) return rows.map((row) => row.channel_slug);

  const channels = await database('channels').select('slug').orderBy('date_created', 'asc');
  return channels.map((row) => row.slug);
}

/** @deprecated 内容 API 不再做白名单校验；保留恒 true 以免旧调用方报错 */
export async function isChannelAllowed(_database, _siteKey, _channelSlug, _env = process.env) {
  return true;
}

/**
 * 类型全局共享（site_key IS NULL）；支持 pinglun 等别名。
 * 迁移过渡期若仍有站点专属行，回退取任意同 key（优先全局）。
 */
export async function resolveContentType(database, { siteKey, typeKey }) {
  const key = normalizeTypeKey(typeKey);
  if (!key) return null;

  const shared = await database('content_types')
    .where({ key, enabled: true })
    .whereNull('site_key')
    .first();
  if (shared) return mapTypeRow(shared);

  const row = await database('content_types')
    .where({ key, enabled: true })
    .andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    })
    .orderByRaw('CASE WHEN site_key IS NULL THEN 0 WHEN site_key = ? THEN 1 ELSE 2 END', [
      siteKey,
    ])
    .first();
  return mapTypeRow(row);
}

/** 收集类型上来源域名（Domain，初始空数组） */
export async function rememberTypeDomain(database, typeId, domain) {
  const host = cleanString(domain, 255).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!typeId || !host) return;
  const row = await database('content_types').where({ id: typeId }).first();
  if (!row) return;
  const domains = asJsonArray(row.domains);
  if (domains.includes(host)) return;
  domains.push(host);
  await database('content_types')
    .where({ id: typeId })
    .update({ domains: JSON.stringify(domains), date_updated: database.fn.now() });
}

/** 列出全局内容类型（含迁移期站点残留，去重按 key） */
export async function listContentTypes(database, { siteKey } = {}) {
  const rows = await database('content_types')
    .where({ enabled: true })
    .andWhere(function whereSite() {
      this.whereNull('site_key');
      if (siteKey) this.orWhere('site_key', siteKey);
    })
    .orderBy('key', 'asc');
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    if (seen.has(row.key)) continue;
    seen.add(row.key);
    out.push(mapTypeRow(row));
  }
  return out;
}

export async function listContentFields(database, typeId) {
  // 类型圈选字段：唯一来源是绑定表（content_fields.type_id 已停用）
  const rows = await database('content_fields as f')
    .join('content_type_fields as tf', 'tf.field_id', 'f.id')
    .where('tf.type_id', typeId)
    .select('f.*', 'tf.position as bind_position')
    .orderBy('bind_position', 'asc')
    .orderBy('f.date_created', 'asc');
  return rows.map(mapFieldRow);
}

/**
 * 产品页内容位。产品专属内容位优先，其次通用内容位；同一类型只保留一个。
 */
export async function listContentSlots(
  database,
  { siteKey, scope = 'product', productSku, targetId },
) {
  const query = database('content_slots as s')
    .join('content_types as t', 's.type_id', 't.id')
    .where('s.site_key', siteKey)
    .where('s.scope', scope)
    .where('s.enabled', true)
    .where('t.enabled', true)
    .select(
      's.*',
      't.key as type_key',
      't.name',
      't.renderer',
      't.settings as type_settings',
    );

  const target = scope === 'product' ? productSku : targetId;
  if (target) {
    query.andWhere(function whereTarget() {
      this.whereNull('s.target_id').orWhere('s.target_id', target);
    });
  } else {
    query.whereNull('s.target_id');
  }

  const rows = await query;
  rows.sort((a, b) => {
    const aSpecific = a.target_id ? 1 : 0;
    const bSpecific = b.target_id ? 1 : 0;
    if (aSpecific !== bSpecific) return bSpecific - aSpecific;
    return (Number(a.position) || 0) - (Number(b.position) || 0);
  });

  const seen = new Set();
  const out = [];
  for (const row of rows) {
    if (seen.has(row.type_id)) continue;
    seen.add(row.type_id);
    out.push(mapSlotRow(row));
  }
  return out;
}

export function mapEntryRow(row, type, fields, options = {}) {
  const raw = asObject(row.data);
  const data = readableData(fields, raw, options);
  const likes = Number(raw.likes);
  return {
    id: row.id,
    type: type.key,
    status: row.status,
    created_at: row.date_created,
    updated_at: row.date_updated,
    published_at: row.published_at || null,
    publish_at: row.publish_at || null,
    channel: row.channel_slug,
    productSku: row.product_sku,
    locale: row.locale,
    author: {
      kind: row.author_kind || (row.author_id ? 'user' : 'admin'),
      id: row.author_id || row.author_admin_id || null,
      name: row.author_name,
      avatar: row.author_avatar,
    },
    data,
    ...(Number.isFinite(likes) ? { likes } : {}),
  };
}

function applyEntryFilters(query, { typeId, siteKey, channel, productSku, siteWide, locale }) {
  query.where('type_id', typeId).andWhere(function wherePublished() {
    this.where('status', 'published').orWhere(function whereScheduled() {
      this.where('status', 'scheduled').whereRaw('publish_at IS NOT NULL AND publish_at <= NOW()');
    });
  });
  if (siteKey) query.where('site_key', siteKey);
  if (channel) {
    query.andWhere(function whereChannel() {
      this.where('channel_slug', channel).orWhereNull('channel_slug');
    });
  }
  if (siteWide) {
    query.whereNull('product_sku');
  } else if (productSku) {
    query.andWhere(function whereProduct() {
      this.where('product_sku', productSku).orWhereNull('product_sku');
    });
  }
  if (locale) {
    query.andWhere(function whereLocale() {
      this.where('locale', locale).orWhereNull('locale');
    });
  }
  return query;
}

export async function listContentEntries(
  database,
  {
    type,
    fields,
    siteKey,
    channel,
    productSku,
    siteWide = false,
    locale,
    page = 1,
    pageSize = 20,
    canReadPrivate = false,
  },
) {
  const offset = (page - 1) * pageSize;
  const base = applyEntryFilters(
    database('content_entries'),
    { typeId: type.id, siteKey, channel, productSku, siteWide, locale },
  );

  const countRow = await base
    .clone()
    .count({ count: '*' })
    .first();
  const total = Number(countRow?.count ?? 0);

  const rows = await base
    .clone()
    .orderByRaw('COALESCE(published_at, date_created) DESC')
    .limit(pageSize)
    .offset(offset);

  let stats = { count: total };
  const ratingField = fields.find(
    (field) => field.key === 'rating' && field.enabled !== false,
  );
  if (ratingField) {
    const statQuery = applyEntryFilters(
      database('content_entries'),
      { typeId: type.id, siteKey, channel, productSku, siteWide, locale },
    );
    const statRow = await statQuery
      .select(
        database.raw("COUNT(*)::int AS count"),
        database.raw(
          "AVG(CASE WHEN data->>'rating' ~ '^[0-9]+([.][0-9]+){0,1}$' THEN (data->>'rating')::numeric END)::float AS avg_rating",
        ),
      )
      .first();
    stats = {
      count: Number(statRow?.count ?? total),
      avg_rating: statRow?.avg_rating ?? null,
      rating_scale: Number(ratingField.options?.max) || 10,
    };
  }

  return {
    entries: rows.map((row) => mapEntryRow(row, type, fields, { canReadPrivate })),
    total,
    stats,
  };
}

export async function createContentEntry(
  database,
  {
    type,
    siteKey,
    channel,
    productSku,
    locale,
    status,
    data,
    author,
    publishedAt = null,
    publishAt = null,
    schemaVersion = 1,
    sourceRef = null,
    // v2 列（旧调用方不传即 NULL，行为不变）
    domain = null,
    slug = null,
    contentSlug = null,
    parentUuid = null,
  },
) {
  const entrySlug = cleanString(slug, 255) || randomUUID();
  const authorKind = author?.kind || (author?.id ? 'user' : 'admin');
  const authorId = authorKind === 'user' ? author?.id || null : null;
  const authorAdminId = authorKind === 'admin' ? author?.adminId || null : null;
  // workflow / api：不写 user/admin id，只保留 name
  // 先用 query builder 插入，再单独写 source_ref，避免 raw SQL 绑定数不一致。
  const [created] = await database('content_entries')
    .insert({
      type_id: type.id,
      site_key: siteKey,
      channel_slug: channel || null,
      product_sku: productSku || null,
      locale: locale || null,
      author_kind: authorKind,
      author_id: authorId,
      author_admin_id: authorAdminId,
      author_name: author?.name || null,
      author_avatar: author?.avatar || null,
      status,
      published_at:
        publishedAt || (status === 'published' ? new Date().toISOString() : null),
      publish_at: publishAt || null,
      data: JSON.stringify(data ?? {}),
      schema_version: schemaVersion,
      domain: domain || null,
      slug: entrySlug,
      // v2 类型标记：所有行都带上类型 key（旧行 NULL，由迁移/回填补）
      content_slug: contentSlug || type?.key || null,
      // 用户账号唯一来源是 data.account（请用 account 字段），不再写顶层 user_id/user_account
      parent_uuid: parentUuid || null,
    })
    .returning('*');

  if (!created || !sourceRef) return created || null;

  const ref = cleanString(sourceRef, 512) || null;
  if (!ref) return created;

  try {
    await database('content_entries').where({ id: created.id }).update({ source_ref: ref });
    created.source_ref = ref;
    return created;
  } catch (error) {
    if (error?.code !== '23505') throw error;
    // 另一个并发任务已经写入同一 source_ref：删掉本次孤儿行，按已存在处理。
    await database('content_entries').where({ id: created.id }).del();
    return null;
  }
}

export async function countUserEntries(database, { typeId, siteKey, authorId, productSku = null }) {
  const query = database('content_entries')
    .where({ type_id: typeId, site_key: siteKey, author_id: authorId })
    .whereIn('status', ['pending', 'published']);
  if (productSku) query.where({ product_sku: productSku });
  const row = await query.count({ count: '*' }).first();
  return Number(row?.count ?? 0);
}

export async function touchType(database, typeId) {
  await database('content_types').where({ id: typeId }).update({ date_updated: database.fn.now() });
}

export function normalizePagination(query) {
  const page = Math.max(Number(query?.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query?.pageSize) || 20, 1), 100);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export function trimParam(value, max = 255) {
  return cleanString(value, max);
}

/** 旧表评论被删除时同步删镜像 entries（按 source_ref） */
export async function deleteMirroredEntries(database, legacyIds) {
  const ids = (Array.isArray(legacyIds) ? legacyIds : [legacyIds]).filter(Boolean);
  if (!ids.length) return 0;
  return database('content_entries').whereIn('source_ref', ids).del();
}

export { asJsonArray };
