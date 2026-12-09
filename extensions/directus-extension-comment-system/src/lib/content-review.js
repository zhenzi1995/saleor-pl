import {
  commentTableExists,
  commentTableName,
  ensureChannelTable,
} from './comment-table.js';
import { parseMediaLinks } from './json.js';
import { maskEmailForPublic } from './mask-email.js';
import { asObject, usesEntriesStore } from './content-schema.js';
import { createContentEntry, listSiteChannels } from './content-store.js';

export class ContentError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** 旧表新评论镜像到 content_entries（读源为 entries 时）；失败不影响旧表写入 */
export async function mirrorLegacyCommentToEntries(database, env, logger, { channelSlug, productSku, user, row }) {
  try {
    const type = await database('content_types')
      .where({ key: 'product_review', site_key: null })
      .first();
    if (!type || !usesEntriesStore(type, env)) return null;
    const mapping = await database('site_channels')
      .where({ channel_slug: channelSlug })
      .first();
    if (!mapping?.site_key) return null;
    const legacyId = row.id;
    const publicName = maskEmailForPublic(user.email) || 'u***';
    return createContentEntry(database, {
      type,
      siteKey: mapping.site_key,
      channel: channelSlug,
      productSku,
      locale: row.lang || null,
      status: row.status || 'published',
      data: {
        rating: Number(row.rating),
        content: row.content,
        media: parseMediaLinks(row.media_links),
        user_name: publicName,
        avatar: null,
        created_at: row.date_created,
        account: user.email,
        legacy_comment_id: legacyId,
      },
      author: { kind: 'user', id: user.id, name: publicName, avatar: null },
      publishedAt: (row.status || 'published') === 'published' ? row.date_created : null,
      sourceRef: String(legacyId),
    });
  } catch (error) {
    logger?.warn?.(error, '评论镜像到内容引擎失败（不影响旧表写入）');
    return null;
  }
}

function maskUserId(userId) {
  const text = String(userId || '');
  if (text.length <= 8) return 'u***';
  return `${text.slice(0, 4)}***`;
}

function publicAuthorName(row) {
  return (
    maskEmailForPublic(row.user_email) ||
    maskUserId(row.user_id)
  );
}

function channelSelectSql(table, { productId, lang, channelSlug }) {
  const params = [channelSlug];
  let where = "WHERE c.status = 'published'";
  if (productId) {
    where += ' AND c.product_id = ?';
    params.push(productId);
  }
  if (lang) {
    where += ' AND c.lang = ?';
    params.push(String(lang).slice(0, 8));
  }

  const sql = `
    SELECT c.id,
           c.rating,
           c.content,
           c.media_links,
           c.likes,
           c.lang,
           c.status,
           c.date_created,
           c.user_id,
           u.email AS user_email,
           p.sku AS product_sku,
           ?::text AS channel_slug
      FROM "${table}" c
      LEFT JOIN comment_users u ON c.user_id = u.id
      LEFT JOIN products p ON c.product_id = p.id
      ${where}`;

  return { sql, params };
}

/**
 * 按站点/渠道/产品读取评论。
 * 不带 channel 时合并站点下所有渠道的 comments_{slug} 表。
 */
export async function loadReviewPage(
  database,
  {
    siteKey,
    channel,
    productSku,
    lang,
    page = 1,
    pageSize = 20,
    env = process.env,
  },
) {
  const channelSlug = channel ? String(channel).trim() : '';
  const channels = channelSlug
    ? [channelSlug]
    : await listSiteChannels(database, siteKey, env);

  if (!channels.length) {
    return {
      rows: [],
      total: 0,
      avgRating: null,
      firstReviewAt: null,
      distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      channels: [],
    };
  }

  // 指定 channel 时直接读该表；不再校验是否在站点渠道白名单内

  const sku = productSku ? String(productSku).trim() : '';
  let productId = null;
  if (sku) {
    const product = await database('products').where({ sku }).first();
    if (!product) throw new ContentError(404, '产品不存在');
    productId = product.id;
  }

  const selections = [];
  for (const slug of channels) {
    const table = await ensureChannelTable(database, slug);
    selections.push(channelSelectSql(table, { productId, lang, channelSlug: slug }));
  }

  const unionSql = selections.map((item) => item.sql).join('\nUNION ALL\n');
  const unionParams = selections.flatMap((item) => item.params);
  const offset = (page - 1) * pageSize;

  const pageResult = await database.raw(
    `SELECT * FROM (${unionSql}) x
     ORDER BY date_created DESC, id DESC
     LIMIT ? OFFSET ?`,
    [...unionParams, pageSize, offset],
  );

  const statResult = await database.raw(
    `SELECT COUNT(*)::int AS count,
            AVG(rating)::float AS avg_rating,
            MIN(date_created) AS first_review_at,
            COUNT(*) FILTER (WHERE rating >= 9)::int AS stars_5,
            COUNT(*) FILTER (WHERE rating >= 7 AND rating < 9)::int AS stars_4,
            COUNT(*) FILTER (WHERE rating >= 5 AND rating < 7)::int AS stars_3,
            COUNT(*) FILTER (WHERE rating >= 3 AND rating < 5)::int AS stars_2,
            COUNT(*) FILTER (WHERE rating < 3)::int AS stars_1
       FROM (${unionSql}) x`,
    unionParams,
  );

  const stat = statResult.rows?.[0] ?? {};
  return {
    rows: pageResult.rows ?? [],
    total: Number(stat.count ?? 0),
    avgRating: stat.avg_rating == null ? null : Number(stat.avg_rating),
    firstReviewAt: stat.first_review_at || null,
    distribution: {
      5: Number(stat.stars_5 ?? 0),
      4: Number(stat.stars_4 ?? 0),
      3: Number(stat.stars_3 ?? 0),
      2: Number(stat.stars_2 ?? 0),
      1: Number(stat.stars_1 ?? 0),
    },
    channels,
  };
}

function mapReviewRow(row) {
  const name = publicAuthorName(row);
  const media = parseMediaLinks(row.media_links);
  return {
    id: row.id,
    type: 'product_review',
    status: row.status || 'published',
    created_at: row.date_created,
    channel: row.channel_slug,
    productSku: row.product_sku || null,
    locale: row.lang || null,
    author: {
      id: row.user_id,
      name,
      avatar: null,
    },
    data: {
      user_name: name,
      avatar: null,
      created_at: row.date_created,
      rating: Number(row.rating),
      content: row.content,
      media,
    },
    likes: Number(row.likes) || 0,
  };
}

export function mapReviewRows(rows) {
  return rows.map(mapReviewRow);
}

/** 把提交的 data 转成 comments_{slug} 的列 */
export function reviewSubmissionToColumns(data) {
  return {
    rating: Number(data.rating),
    content: String(data.content ?? '').trim(),
    media: Array.isArray(data.media) ? data.media : [],
  };
}

export function assertReviewColumns(cols) {
  const rating = Number(cols.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 10 || !cols.content) {
    throw new ContentError(400, '评论字段配置不完整或内容为空');
  }
  return { ...cols, rating };
}

/** 双写旧评论表；返回 legacy id */
export async function insertLegacyComment(
  database,
  { channel, productId, userId, cols, locale, status },
) {
  const table = await ensureChannelTable(database, channel);
  const result = await database.raw(
    `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links, lang, status)
     VALUES (?, ?, ?, ?, ?::jsonb, ?, ?)
     RETURNING id`,
    [
      productId,
      userId,
      cols.rating,
      cols.content,
      JSON.stringify(cols.media),
      locale,
      status,
    ],
  );
  return result.rows?.[0]?.id || null;
}

export async function userHasLegacyComment(database, { channel, productId, userId }) {
  const table = await ensureChannelTable(database, channel);
  const existing = await database.raw(
    `SELECT id FROM "${table}" WHERE product_id = ? AND user_id = ? AND status <> 'rejected' LIMIT 1`,
    [productId, userId],
  );
  return Boolean(existing.rows?.length);
}

export async function attachLegacyCommentId(database, entryId, entryData, legacyId) {
  if (!legacyId) return entryData;
  const data = { ...entryData, legacy_comment_id: legacyId };
  await database('content_entries')
    .where({ id: entryId })
    .update({ data: JSON.stringify(data) });
  return data;
}

/**
 * 把 comments_{slug} 回填到 content_entries（幂等，靠 data.legacy_comment_id）。
 * switchSource=true 时把类型 settings.source 切到 entries，并保留 writeComments。
 */
export async function migrateReviewsToEntries(
  database,
  { siteKey = null, dryRun = false, switchSource = true } = {},
) {
  const type = await database('content_types')
    .where({ key: 'product_review' })
    .orderByRaw('CASE WHEN site_key IS NULL THEN 0 ELSE 1 END')
    .first();
  if (!type) throw new ContentError(404, '找不到 product_review 内容类型');

  const channelQuery = database('site_channels').select('site_key', 'channel_slug');
  if (siteKey) channelQuery.where({ site_key: siteKey });
  const channels = await channelQuery;

  let inserted = 0;
  let skipped = 0;
  const tables = [];

  for (const row of channels) {
    const channel = row.channel_slug;
    const site = row.site_key;
    if (!(await commentTableExists(database, channel))) continue;
    const table = commentTableName(channel);
    tables.push(table);

    const comments = await database.raw(
      `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes,
              c.lang, c.status, c.date_created,
              u.email AS user_email, p.sku AS product_sku
         FROM "${table}" c
         LEFT JOIN comment_users u ON c.user_id = u.id
         LEFT JOIN products p ON c.product_id = p.id
        WHERE c.status IN ('published', 'pending', 'draft', 'rejected')`,
    );

    for (const comment of comments.rows || []) {
      const legacyId = String(comment.id);
      const exists = await database('content_entries')
        .where({ type_id: type.id, site_key: site, channel_slug: channel })
        .whereRaw(`data->>'legacy_comment_id' = ?`, [legacyId])
        .first();
      if (exists) {
        skipped += 1;
        continue;
      }

      const name = publicAuthorName(comment);
      const media = parseMediaLinks(comment.media_links);
      const data = {
        rating: Number(comment.rating),
        content: comment.content,
        media,
        user_name: name,
        avatar: null,
        created_at: comment.date_created,
        likes: Number(comment.likes) || 0,
        legacy_comment_id: legacyId,
      };
      const status = comment.status || 'published';
      if (dryRun) {
        inserted += 1;
        continue;
      }

      await database('content_entries').insert({
        type_id: type.id,
        site_key: site,
        channel_slug: channel,
        product_sku: comment.product_sku || null,
        locale: comment.lang || null,
        author_kind: 'user',
        author_id: comment.user_id || null,
        author_name: name,
        status,
        published_at: status === 'published' ? comment.date_created : null,
        data: JSON.stringify(data),
        schema_version: 1,
        date_created: comment.date_created || database.fn.now(),
        date_updated: comment.date_created || database.fn.now(),
      });
      inserted += 1;
    }
  }

  if (!dryRun && switchSource) {
    const settings = {
      ...asObject(type.settings),
      source: 'entries',
      writeComments: true,
    };
    await database('content_types')
      .where({ id: type.id })
      .update({ settings: JSON.stringify(settings), date_updated: database.fn.now() });
  }

  return {
    typeId: type.id,
    tables,
    inserted,
    skipped,
    dryRun,
    source: switchSource ? 'entries' : asObject(type.settings).source || 'comments',
  };
}
