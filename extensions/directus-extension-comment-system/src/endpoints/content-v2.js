import { randomUUID } from 'node:crypto';
import {
  asObject,
  cleanString,
  listVisibleData,
  entryData,
  normalizeDomain,
  normalizeTypeKey,
  isOnePerUserProductEnabled,
  validateContentData,
  readableFields,
  publicRenderFields,
  publicContentData,
} from '../lib/content-schema.js';
import {
  listContentFields,
  listContentSlots,
  resolveContentType,
  resolveSiteByHost,
} from '../lib/content-store.js';
import {
  entryAccountValue,
  loadAccountProfiles,
  pickAccountField,
} from '../lib/content-account.js';
import { buildPublicUser } from '../lib/user-public.js';
import { maskAccountForPublic, maskEmailForPublic } from '../lib/mask-public.js';
import { extractBearerToken, resolveContentUserFromToken } from '../lib/oidc.js';
import { checkPersistentRateLimit } from '../lib/rate-limit.js';
import { getCaptchaClientIp, verifyTurnstile } from '../lib/captcha.js';
import { getAppSettings } from '../lib/settings.js';
import { ContentError } from '../lib/content-error.js';
import { verifyPreviewToken } from '../lib/content-preview.js';
import { readSingleMedia } from '../lib/image-upload.js';
import { getUploadStorage, mediaUrlForFile } from '../lib/media.js';
import { Readable } from 'node:stream';

/**
 * 内容平台 v2：
 *   /content-list         按 domain/channel/页面 Slug + content-slug 分页列表（带 type/fields）
 *   /content-stats        按页面 Slug 批量/整体聚合评分统计
 *   /content-uuid-list    按父级 content-uuid + content-slug 分页列表
 *   /content-user-list    按 user-account + content-slug 分页列表
 *   /content-user-sync    登录后同步用户档案到 comment_users（Logto token）
 *   /content-my-list      我的内容（Logto token 决定账号，可读待审/草稿）
 *   /content-detail       按 content-uuid 查详情
 *   /content-slots        内容位布局
 *   /content-like         点赞/取消点赞
 *   /content-upload       图片上传（Logto token）
 *   /content-preview      预览 token 读单条内容
 *   /content-sub          提交（必须带 Logto token；account 字段由登录用户自动写入）
 * 全部 POST（除 captcha-config 为 GET）；挂在 /public-api 下。
 */

function httpError(status, message) {
  return new ContentError(status, message);
}

function sendError(res, error, logger) {
  if (error instanceof ContentError || error?.status) {
    return res.status(error.status || 400).json({ error: error.message });
  }
  logger?.error?.(error);
  return res.status(500).json({ error: error.message || '服务器错误' });
}

function normalizePagination(body) {
  const page = Math.max(Number(body?.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(body?.pageSize) || 10, 1), 100);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

function publicType(type) {
  // 公开接口只返回定位/渲染所需的类型信息；type.settings 含审核策略和 AI 提示词，不能外泄。
  return {
    key: type.key,
    name: type.name,
    scope: type.scope,
    renderer: type.renderer,
  };
}

/** 通用渲染器才需要 type/字段 schema；自定义界面不带这些元数据。 */
function publicMeta(type, fields) {
  const fieldView = publicRenderFields(type, fields);
  if (!fieldView) return {};
  return {
    type: publicType(type),
    fields: fieldView,
  };
}

function requestLogtoToken(req) {
  return cleanString(req.headers?.['x-logto-access-token'], 2048) || extractBearerToken(req);
}

/** 多站点：浏览器 Host（BFF 透传）或服务端预取传入的 storefront-host。 */
function requestStorefrontHost(req, body = {}) {
  return cleanString(
    req.headers?.['x-storefront-host'] ||
      req.headers?.['x-forwarded-host'] ||
      body?.['storefront-host'] ||
      body?.storefrontHost ||
      '',
    255,
  );
}

/**
 * 按 Host → sites.domain 解析站点；Host 不命中时回退 body.domain / body.site。
 * 这样 24kvape.ceshi1.store 这类测试域（未登记在 sites.domain）仍能用 body.domain 工作。
 */
async function resolveRequestSite(database, req, body = {}) {
  const host = requestStorefrontHost(req, body);
  if (host) {
    const byHost = await resolveSiteByHost(database, host);
    if (byHost) return byHost;
  }
  const domain = normalizeDomain(body?.domain);
  if (domain) {
    const byDomain = await resolveSiteByHost(database, domain);
    if (byDomain) return byDomain;
  }
  const siteKey = cleanString(body?.site, 64);
  if (siteKey) {
    const row = await database('sites').where({ key: siteKey }).first();
    if (row) return row;
  }
  return null;
}

function normalizeSlugBatch(body) {
  const raw = Array.isArray(body?.slugs)
    ? body.slugs
    : Array.isArray(body?.slug)
      ? body.slug
      : body?.slug
        ? [body.slug]
        : [];
  return [
    ...new Set(
      raw
        .map((value) => cleanString(value, 255))
        .filter(Boolean),
    ),
  ].slice(0, 500);
}

const RATING_VALUE_SQL =
  "CASE WHEN data->>'rating' ~ '^[0-9]+([.][0-9]+){0,1}$' THEN (data->>'rating')::numeric END";

function normalizeRatingStats(row, ratingScale) {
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

function ratingScaleOf(fields) {
  const ratingField = fields.find((field) => field.key === 'rating' && field.enabled !== false);
  return Number(ratingField?.options?.max) || 10;
}

function statsFilterQuery(database, type, { domain, channel, slugs }) {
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

function statsSelect(database) {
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

async function loadType(database, contentSlug) {
  const key = normalizeTypeKey(contentSlug);
  if (!key || !/^[a-z0-9_-]{1,64}$/i.test(key)) {
    throw httpError(400, 'content-slug 不合法');
  }
  const type = await resolveContentType(database, { siteKey: null, typeKey: key });
  if (!type) throw httpError(404, '内容类型不存在');
  return type;
}

async function loadFields(database, type) {
  return listContentFields(database, type.id);
}

/**
 * 批量把内容条目的 account 字段匹配到用户模块。
 * 返回每行对应的 accountField / 去敏账号 / 用户信息。
 */
async function loadRowAccountInfo(database, rows, fields) {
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
function mapListRow(row, fields, accountInfo, type) {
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

/** 详情接口：列表隐藏字段也应返回，类型/字段元数据按详情可见范围给出。 */
function publicDetailMeta(type, fields) {
  return {
    type: publicType(type),
    fields: readableFields(fields),
  };
}

function mapDetailRow(row, fields, accountInfo, type) {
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
function mapPreviewRow(row, fields, accountInfo) {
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

/** 与内容引擎一致的可见性：published 或已到期的 scheduled */
function visibleStatus(query) {
  query.andWhere(function whereVisible() {
    this.where('status', 'published').orWhere(function whereScheduled() {
      this.where('status', 'scheduled').whereRaw('publish_at IS NOT NULL AND publish_at <= NOW()');
    });
  });
  return query;
}

async function listQuery(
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

export function registerContentV2Routes(router, { database, env, logger, services, getSchema }) {
  // 前台据此决定是否渲染验证码组件
  router.get('/captcha-config', async (req, res) => {
    try {
      const settings = await getAppSettings(database);
      const siteKey = cleanString(env.CONTENT_TURNSTILE_SITE_KEY || settings.captcha_site_key || '', 255);
      const limit = Math.max(
        Number(settings.sub_limit_per_minute || env.CONTENT_SUB_PER_MINUTE || 3) || 3,
        1,
      );
      return res.json({ enabled: Boolean(siteKey), siteKey: siteKey || null, subLimitPerMinute: limit });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content-list', async (req, res) => {
    try {
      const body = asObject(req.body);
      if (!cleanString(body['content-slug'], 64)) throw httpError(400, 'content-slug 必填');
      const type = await loadType(database, body['content-slug']);
      const fields = await loadFields(database, type);
      const { page, pageSize } = normalizePagination(body);

      const site = await resolveRequestSite(database, req, body);
      const filters = {};
      const domainFilter = site?.domain ? normalizeDomain(site.domain) : normalizeDomain(body.domain);
      if (domainFilter) filters.domain = domainFilter;
      if (body.channel) filters.channel_slug = cleanString(body.channel, 128);
      const pageSlug = cleanString(body.slug, 255);
      if (pageSlug) filters.product_sku = pageSlug;
      if (body.status) filters.status = cleanString(body.status, 16);
      const publishAfter = cleanString(body['publish-after'] ?? body.publish_after ?? '', 32) || null;
      const publishBefore = cleanString(body['publish-before'] ?? body.publish_before ?? '', 32) || null;

      const { rows, total } = await listQuery(database, type, {
        where: filters,
        page,
        pageSize,
        publishAfter,
        publishBefore,
      });
      const accountInfo = await loadRowAccountInfo(database, rows, fields);
      return res.json({
        ...publicMeta(type, fields),
        items: rows.map((row, index) => mapListRow(row, fields, accountInfo.byIndex[index], type)),
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize) || 0,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 公开评分统计：按 slug 批量聚合，或只回站点/渠道整体 stats。
  router.post('/content-stats', async (req, res) => {
    try {
      const body = asObject(req.body);
      if (!cleanString(body['content-slug'], 64)) throw httpError(400, 'content-slug 必填');
      const type = await loadType(database, body['content-slug']);
      const fields = await loadFields(database, type);
      const site = await resolveRequestSite(database, req, body);
      const domain = site?.domain ? normalizeDomain(site.domain) : body.domain ? normalizeDomain(body.domain) : null;
      const channel = cleanString(body.channel, 128) || null;
      const slugs = normalizeSlugBatch(body);
      const query = statsFilterQuery(database, type, { domain, channel, slugs });
      const select = statsSelect(database);
      const aggregateRow = await query.clone().select(select).first();
      const groupedRows = slugs.length
        ? await query
            .clone()
            .select('product_sku', ...select)
            .groupBy('product_sku')
        : [];
      const scale = ratingScaleOf(fields);
      const statsBySlug = new Map(
        groupedRows.map((row) => [cleanString(row.product_sku, 255), normalizeRatingStats(row, scale)]),
      );
      const emptyStats = normalizeRatingStats(null, scale);
      const items = slugs.map((slug) => ({
        slug,
        stats: statsBySlug.get(slug) || emptyStats,
      }));
      const stats = normalizeRatingStats(aggregateRow, scale);
      return res.json({
        stats,
        total: stats.count,
        items,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content-uuid-list', async (req, res) => {
    try {
      const body = asObject(req.body);
      const parentUuid = cleanString(body['content-uuid'], 64);
      if (!parentUuid) throw httpError(400, 'content-uuid（父级）必填');
      if (!cleanString(body['content-slug'], 64)) throw httpError(400, 'content-slug 必填');
      const type = await loadType(database, body['content-slug']);
      const fields = await loadFields(database, type);
      const { page, pageSize } = normalizePagination(body);

      const { rows, total } = await listQuery(database, type, {
        where: { parent_uuid: parentUuid },
        page,
        pageSize,
      });
      const accountInfo = await loadRowAccountInfo(database, rows, fields);
      return res.json({
        ...publicMeta(type, fields),
        items: rows.map((row, index) => mapListRow(row, fields, accountInfo.byIndex[index], type)),
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize) || 0,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 前台登录后立即调用：只做 Logto token 校验 + 用户 upsert，不读取任何评论内容。
  // 让后台「用户管理」不再依赖用户先打开「我的评论」或提交内容才出现登录账号。
  router.post('/content-user-sync', async (req, res) => {
    try {
      const token = requestLogtoToken(req);
      if (!token) throw httpError(401, '请先登录');
      let user;
      try {
        user = await resolveContentUserFromToken(database, env, token);
      } catch (error) {
        throw httpError(401, error.message || '登录状态无效');
      }
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 我的内容列表：Logto token 决定账号，可看自己未公开/待审条目（channel 可选）。
  router.post('/content-my-list', async (req, res) => {
    try {
      const body = asObject(req.body);
      if (!cleanString(body['content-slug'], 64)) throw httpError(400, 'content-slug 必填');
      const token = requestLogtoToken(req);
      if (!token) throw httpError(401, '请先登录');
      let user;
      try {
        user = await resolveContentUserFromToken(database, env, token);
      } catch (error) {
        throw httpError(401, error.message || '登录状态无效');
      }
      const type = await loadType(database, body['content-slug']);
      const fields = await loadFields(database, type);
      const accountField = pickAccountField(fields);
      if (!accountField) throw httpError(400, '该内容类型未配置 account 字段，无法查询我的内容');
      const { page, pageSize } = normalizePagination(body);
      const site = await resolveRequestSite(database, req, body);
      const domain = site?.domain ? normalizeDomain(site.domain) : body.domain ? normalizeDomain(body.domain) : null;
      const channel = cleanString(body.channel, 128) || null;
      const slug = cleanString(body.slug, 255) || null;
      let base = database('content_entries')
        .where({ type_id: type.id })
        .whereRaw('data->>? = ?', [accountField.key, user.user_account]);
      if (domain) base = base.where('domain', domain);
      if (channel) base = base.where('channel_slug', channel);
      if (slug) base = base.where('product_sku', slug);
      const countRow = await base.clone().count({ count: '*' }).first();
      const total = Number(countRow?.count ?? 0);
      const rows = await base
        .clone()
        .orderByRaw('date_created DESC')
        .limit(pageSize)
        .offset((page - 1) * pageSize);
      const accountInfo = await loadRowAccountInfo(database, rows, fields);
      return res.json({
        ...publicMeta(type, fields),
        items: rows.map((row, index) => mapListRow(row, fields, accountInfo.byIndex[index], type)),
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize) || 0,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content-user-list', async (req, res) => {
    try {
      const body = asObject(req.body);
      const userAccount = cleanString(body['user-account'], 255);
      if (!userAccount) throw httpError(400, 'user-account 必填');
      if (!cleanString(body['content-slug'], 64)) throw httpError(400, 'content-slug 必填');
      const type = await loadType(database, body['content-slug']);
      const fields = await loadFields(database, type);
      const accountField = pickAccountField(fields);
      if (!accountField) {
        throw httpError(400, '该内容类型未配置 account 字段，无法按用户账号查询');
      }
      const { page, pageSize } = normalizePagination(body);

      const { rows, total } = await listQuery(database, type, {
        where: {},
        accountFilter: { key: accountField.key, value: userAccount },
        page,
        pageSize,
      });
      const accountInfo = await loadRowAccountInfo(database, rows, fields);
      return res.json({
        ...publicMeta(type, fields),
        items: rows.map((row, index) => mapListRow(row, fields, accountInfo.byIndex[index], type)),
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize) || 0,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content-detail', async (req, res) => {
    try {
      const body = asObject(req.body);
      const uuid = cleanString(body['content-uuid'], 64);
      if (!uuid) throw httpError(400, 'content-uuid 必填');

      const row = await visibleStatus(database('content_entries').where({ id: uuid })).first();
      if (!row) throw httpError(404, '内容不存在');
      const type = await database('content_types').where({ id: row.type_id }).first();
      if (!type) throw httpError(404, '内容类型不存在');
      const fields = await loadFields(database, { id: row.type_id });
      const accountInfo = await loadRowAccountInfo(database, [row], fields);
      return res.json({
        ...publicDetailMeta(type, fields),
        ...mapDetailRow(row, fields, accountInfo.byIndex[0], type),
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 预览：只能凭管理员签发的 token 读单条草稿/定时内容。
  router.post('/content-preview', async (req, res) => {
    try {
      const body = asObject(req.body);
      const data = verifyPreviewToken(env, body.token);
      if (!data) throw httpError(401, '预览链接无效或已过期');
      const row = await database('content_entries').where({ id: data.e }).first();
      if (!row) throw httpError(404, '内容不存在');
      if (data.t && row.type_id !== data.t) throw httpError(403, '预览 token 与内容不匹配');
      const type = await database('content_types').where({ id: row.type_id }).first();
      if (!type) throw httpError(404, '内容类型不存在');
      const fields = await loadFields(database, { id: row.type_id });
      const accountInfo = await loadRowAccountInfo(database, [row], fields);
      const item = mapPreviewRow(row, fields, accountInfo.byIndex[0]);
      return res.json({
        type: publicType(type),
        fields: readableFields(fields),
        items: [item],
        total: 1,
        page: 1,
        pageSize: 1,
        totalPages: 1,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 内容位（产品/分类/全局）；复用站点 key 的 content_slots。
  router.post('/content-slots', async (req, res) => {
    try {
      const body = asObject(req.body);
      const site = await resolveRequestSite(database, req, body);
      const siteKey =
        site?.key || cleanString(body.site, 64) || cleanString(env.DEFAULT_SITE_KEY, 64);
      if (!siteKey) throw httpError(400, 'site 必填');
      const scope = ['product', 'category', 'global'].includes(body.scope)
        ? body.scope
        : 'product';
      const productSku = cleanString(body.productSku, 255) || null;
      const targetId = cleanString(body.target, 255) || null;
      const slots = await listContentSlots(database, {
        siteKey,
        scope,
        productSku,
        targetId,
      });
      return res.json(slots);
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 公开点赞（保持旧语义：按 content UUID 增减 data.likes）。
  router.post('/content-like', async (req, res) => {
    try {
      const body = asObject(req.body);
      const id = cleanString(body['content-uuid'] || body.id, 64);
      if (!id) throw httpError(400, 'content-uuid 必填');
      const type = await loadType(database, body['content-slug']);
      const action = body.action === 'unlike' ? 'unlike' : 'like';
      const delta = action === 'unlike' ? -1 : 1;
      const result = await database.raw(
        `UPDATE content_entries
         SET data = jsonb_set(
           data,
           '{likes}',
           to_jsonb(GREATEST(0, COALESCE((CASE WHEN data->>'likes' ~ '^[0-9]+$' THEN data->>'likes' END)::int, 0) + ?))
         ),
         date_updated = NOW()
         WHERE id = ? AND type_id = ?
           AND (status = 'published' OR (status = 'scheduled' AND publish_at IS NOT NULL AND publish_at <= NOW()))
         RETURNING id, (data->>'likes')::int AS likes`,
        [delta, id, type.id],
      );
      if (!result.rows?.length) throw httpError(404, '内容不存在');
      return res.json({ id: result.rows[0].id, likes: Number(result.rows[0].likes) || 0 });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 评论晒图上传：x-logto-access-token / Authorization Bearer；文件由扩展服务端权限写入。
  router.post('/content-upload', async (req, res) => {
    try {
      const token = requestLogtoToken(req);
      if (!token) throw httpError(401, '请先登录');
      let user;
      try {
        user = await resolveContentUserFromToken(database, env, token);
      } catch (error) {
        throw httpError(401, error.message || '登录状态无效');
      }

      const rate = await checkPersistentRateLimit(database, `v2:upload:${user.id}`, {
        limit: 20,
        windowMs: 60 * 1000,
      });
      if (!rate.allowed) {
        res.set('Retry-After', String(rate.retryAfter));
        return res.status(429).json({ error: '上传太频繁，请稍后再试', retryAfter: rate.retryAfter });
      }

      const contentType = String(req.headers['content-type'] || '');
      if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
        throw httpError(400, '需要 multipart/form-data');
      }
      const file = await readSingleMedia(req);
      const filesService = new services.FilesService({
        schema: await getSchema(),
        accountability: null,
      });
      const storage = getUploadStorage(env);
      const id = await filesService.uploadOne(Readable.from(file.buffer), {
        filename_download: file.filename,
        type: file.mimeType,
        storage,
      });
      const fileRow = await database('directus_files').where({ id }).first();
      return res.json({
        id,
        url: mediaUrlForFile(env, fileRow),
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content-sub', async (req, res) => {
    try {
      const body = asObject(req.body);

      // 验证码（配置了 secret 才校验；先于登录，挡住无差别脚本）
      const settings = await getAppSettings(database);
      const captchaSecret = cleanString(
        env.CONTENT_TURNSTILE_SECRET || settings.captcha_secret_key || '',
        255,
      );
      if (captchaSecret) {
        const captchaToken = cleanString(
          body['captcha-token'] || body.captchaToken || req.headers['x-captcha-token'] || '',
          2048,
        );
        const captcha = await verifyTurnstile(captchaSecret, captchaToken, getCaptchaClientIp(req));
        if (!captcha.ok) throw httpError(400, captcha.error);
      }

      // 一律要求登录：身份从 token 来，body 里的 user-account 忽略
      const token =
        String(req.headers['x-logto-access-token'] || '').trim() ||
        extractBearerToken(req);
      if (!token) throw httpError(401, '请先登录');

      let user;
      try {
        user = await resolveContentUserFromToken(database, env, token);
      } catch (error) {
        throw httpError(401, error.message || '登录状态无效');
      }

      const site = await resolveRequestSite(database, req, body);
      const domain = site?.domain ? normalizeDomain(site.domain) : normalizeDomain(body.domain);
      if (!domain) throw httpError(400, 'domain 必填');
      const channel = cleanString(body.channel, 128);
      if (!channel) throw httpError(400, 'channel 必填');
      const slug = cleanString(body.slug, 255);
      if (!slug) throw httpError(400, 'slug 必填');
      const type = await loadType(database, body['content-slug']);
      const fields = await loadFields(database, type);
      const accountField = pickAccountField(fields);
      const data = body.data && typeof body.data === 'object' ? body.data : null;
      if (!data) throw httpError(400, 'data 必填且为 JSON 对象');
      const submittedData = { ...data };
      // 账号由登录态写入，忽略客户端伪造的 account
      if (accountField) delete submittedData[accountField.key];

      const parentUuid = cleanString(body['content-uuid'], 64) || null;
      if (parentUuid) {
        const parent = await database('content_entries').where({ id: parentUuid }).first();
        if (!parent) throw httpError(404, '父级内容不存在');
      }

      // 单评限制，由内容类型 settings.onePerUserProduct 控制。
      // 在服务端强制校验，直接调用 API 也不能重复提交。
      if (isOnePerUserProductEnabled(type.settings)) {
        if (!accountField) {
          throw httpError(400, '该内容类型未配置用户账号字段，无法执行单评限制');
        }
        let duplicateQuery = database('content_entries')
          .where({ type_id: type.id, product_sku: slug })
          .whereRaw('data->>? = ?', [accountField.key, user.user_account]);
        if (site?.key) {
          duplicateQuery = duplicateQuery.andWhere({ site_key: site.key });
        } else if (domain) {
          duplicateQuery = duplicateQuery.andWhere({ domain });
        }
        const existingEntry = await duplicateQuery.first('id');
        if (existingEntry) {
          throw httpError(409, '该产品你已经提交过，不能重复提交');
        }
      }

      // 每账号每分钟上限（可配置，默认 3 次/分钟）
      const subPerMinute = Math.max(
        Number(settings.sub_limit_per_minute || env.CONTENT_SUB_PER_MINUTE || 3) || 3,
        1,
      );
      // 按账号全局计数（不区分域名/类型），PG 共享状态，跨进程/重启有效。
      const rate = await checkPersistentRateLimit(
        database,
        `v2:sub:${user.id}`,
        { limit: subPerMinute, windowMs: 60 * 1000 },
      );
      if (!rate.allowed) {
        res.set('Retry-After', String(rate.retryAfter));
        return res.status(429).json({ error: '提交太频繁，请稍后再试', retryAfter: rate.retryAfter });
      }

      const validationFields = accountField
        ? fields.filter((field) => field.key !== accountField.key)
        : fields;
      const checked = validateContentData(validationFields, submittedData);
      if (!checked.ok) {
        throw httpError(400, checked.errors.join('；') || '提交内容不合法');
      }
      if (accountField) {
        checked.data[accountField.key] = user.user_account;
      }

      // 真实用户提交一律待审核；AI 任务在 content-ai-jobs 内直接发布。
      const status = 'pending';
      const [created] = await database('content_entries')
        .insert({
          type_id: type.id,
          site_key: site?.key || null,
          channel_slug: channel,
          product_sku: slug, // 旧列兼容：老读路径按 product 过滤时也能命中
          locale: null,
          author_kind: 'user',
          author_id: null,
          author_admin_id: null,
          author_name: maskEmailForPublic(user.email) || maskAccountForPublic(user.user_account),
          author_avatar: user.avatar || null,
          status,
          published_at: null,
          publish_at: null,
          domain,
          slug: randomUUID(),
          parent_uuid: parentUuid,
          content_slug: type.key,
          data: JSON.stringify(checked.data),
          schema_version: 2,
        })
        .returning('*');

      const accountInfo = await loadRowAccountInfo(database, [created], fields);
      return res.status(201).json({
        ...mapListRow(created, fields, accountInfo.byIndex[0], type),
        updated_at: created.date_updated,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });
}
