import { randomUUID } from 'node:crypto';
import {
  asJsonArray,
  cleanString,
  entryData,
  listVisibleData,
  publicContentData,
  mapFieldRow,
  mapSlotRow,
  mapTypeRow,
  normalizeDomain,
  normalizeTypeKey,
} from './content-schema.js';
import { loadAccountProfiles, pickAccountField, entryAccountValue } from './content-account.js';
import { buildPublicUser } from './user-public.js';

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


/* ===== 以下从 endpoints/content-v2.js 搬入（纯搬移）：v2 查询构造与行映射，store 成为内容读写的唯一 DB 层 ===== */

export const RATING_VALUE_SQL =
  "CASE WHEN data->>'rating' ~ '^[0-9]+([.][0-9]+){0,1}$' THEN (data->>'rating')::numeric END";

export function normalizeRatingStats(row, ratingScale) {
  return {
    count: Number(row?.count) || 0,
    avg_rating: row?.avg_rating == null ? null : Number(row.avg_rating),
    rating_scale: ratingScale,
    rating_distribution: {
      5: Number(row?.stars_5) || 0,
      4: Number(row?.stars_4) || 0,
      3: Number(row?.stars_3) || 0,
      2: Number(row?.stars_2) || 0,
      1: Number(row?.stars_1) || 0,
    },
    first_review_at: row?.first_review_at || null,
  };
}

export function ratingScaleOf(fields) {
  const ratingField = fields.find((field) => field.key === 'rating' && field.enabled !== false);
  return Number(ratingField?.options?.max) || 10;
}

export function statsFilterQuery(database, type, { domain, channel, slugs }) {
  const query = database('content_entries')
    .where({ type_id: type.id })
    .andWhere(function applyVisibility() {
      visibleStatus(this);
    });
  if (domain) query.where('domain', domain);
  if (channel) query.where('channel_slug', channel);
  if (slugs?.length) query.whereIn('product_sku', slugs);
  return query;
}

export function statsSelect(database) {
  return [
    database.raw('COUNT(*)::int AS count'),
    database.raw(`AVG(${RATING_VALUE_SQL})::float AS avg_rating`),
    database.raw('MIN(date_created) AS first_review_at'),
    database.raw(`COUNT(*) FILTER (WHERE ${RATING_VALUE_SQL} >= 9)::int AS stars_5`),
    database.raw(`COUNT(*) FILTER (WHERE ${RATING_VALUE_SQL} >= 7 AND ${RATING_VALUE_SQL} < 9)::int AS stars_4`),
    database.raw(`COUNT(*) FILTER (WHERE ${RATING_VALUE_SQL} >= 5 AND ${RATING_VALUE_SQL} < 7)::int AS stars_3`),
    database.raw(`COUNT(*) FILTER (WHERE ${RATING_VALUE_SQL} >= 3 AND ${RATING_VALUE_SQL} < 5)::int AS stars_2`),
    database.raw(`COUNT(*) FILTER (WHERE ${RATING_VALUE_SQL} > 0 AND ${RATING_VALUE_SQL} < 3)::int AS stars_1`),
  ];
}

export async function loadRowAccountInfo(database, rows, fields) {
  const accountField = pickAccountField(fields);
  const profiles = accountField
    ? await loadAccountProfiles(
        database,
        rows.map((row) => entryAccountValue(row, accountField)),
      )
    : new Map();

  return {
    accountField,
    byIndex: rows.map((row) => {
      if (!accountField) return { user: null, maskedAccount: null, accountField: null };
      const raw = entryAccountValue(row, accountField);
      const user = buildPublicUser(raw, profiles.get(raw));
      return { user, maskedAccount: user?.account || null, accountField };
    }),
  };
}

/** 只返回对外可见列 + 按字段设置过滤的 data */
export function mapListRow(row, fields, accountInfo, type) {
  const raw = listVisibleData(fields, row.data);
  if (accountInfo?.maskedAccount && accountInfo.accountField) {
    raw[accountInfo.accountField.key] = accountInfo.maskedAccount;
  }
  const data = publicContentData(type, raw);
  const slug = row.product_sku || null;
  const entryUuid = row.slug || null;
  const renderer = String(type?.renderer || '');
  // 只返回当前界面实际使用的字段；自定义渲染器不再包通用 item envelope。
  if (renderer === 'merchant_profile' || type?.key === 'merchant_profile') {
    return { data };
  }
  if (type?.key === 'product_summary') {
    return { slug, entry_uuid: entryUuid, data };
  }
  if (type?.key === 'product_evaluation') {
    return {
      content_uuid: row.id,
      entry_uuid: entryUuid,
      created_at: row.date_created,
      user: accountInfo?.user || null,
      data,
    };
  }
  if (renderer === 'review_list') {
    return {
      content_uuid: row.id,
      entry_uuid: entryUuid,
      created_at: row.date_created,
      slug,
      likes: Number(row?.data?.likes) || 0,
      user: accountInfo?.user || null,
      data,
    };
  }
  return { content_uuid: row.id, data };
}

export function mapDetailRow(row, fields, accountInfo, type) {
  const raw = entryData(fields, row.data);
  if (accountInfo?.maskedAccount && accountInfo.accountField) {
    raw[accountInfo.accountField.key] = accountInfo.maskedAccount;
  }
  return {
    content_uuid: row.id,
    entry_uuid: row.slug || null,
    created_at: row.date_created,
    slug: row.product_sku || null,
    likes: Number(row?.data?.likes) || 0,
    user: accountInfo?.user || null,
    data: publicContentData(type, raw),
  };
}

/** 管理员预览专用：保留完整字段和值，token 由管理员签发；公开接口不走这里。 */
export function mapPreviewRow(row, fields, accountInfo) {
  const data = entryData(fields, row.data);
  if (accountInfo?.maskedAccount && accountInfo.accountField) {
    data[accountInfo.accountField.key] = accountInfo.maskedAccount;
  }
  return {
    content_uuid: row.id,
    entry_uuid: row.slug || null,
    created_at: row.date_created,
    slug: row.product_sku || null,
    likes: Number(row?.data?.likes) || 0,
    user: accountInfo?.user || null,
    data,
  };
}

export async function listQuery(
  database,
  type,
  { where, page, pageSize, publishAfter, publishBefore, accountFilter },
) {
  const base = database('content_entries')
    .where({ type_id: type.id })
    .andWhere(function applyFilters() {
      visibleStatus(this);
      for (const [col, value] of Object.entries(where)) {
        this.where(col, value);
      }
      if (accountFilter) this.whereRaw('data->>? = ?', [accountFilter.key, accountFilter.value]);
      if (publishAfter) this.where('publish_at', '>=', publishAfter);
      if (publishBefore) this.where('publish_at', '<=', publishBefore);
    });

  const countRow = await base.clone().count({ count: '*' }).first();
  const total = Number(countRow?.count ?? 0);

  const rows = await base
    .clone()
    .orderByRaw('COALESCE(published_at, date_created) DESC')
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { rows, total };
}
