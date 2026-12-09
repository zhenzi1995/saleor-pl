import { Readable } from 'node:stream';

import {
  ensureChannelTable,
  createCommentTable,
} from '../lib/comment-table.js';
import { runDailyAiComments, rebalanceAiCommentCounts } from '../lib/ai-tasks.js';
import { syncSaleorProducts } from '../lib/saleor-sync.js';
import { parseMediaLinks, resolveSummariesByLang } from '../lib/json.js';
import {
  extractBearerToken,
  resolveUserFromToken,
} from '../lib/oidc.js';
import { maskEmailForPublic } from '../lib/mask-email.js';
import { WIDGET_JS } from '../lib/widget.js';
import {
  getUploadStorage,
  mediaUrlForFile,
  normalizeMediaRows,
} from '../lib/media.js';
import { readSingleImage } from '../lib/image-upload.js';
import {
  checkRateLimit,
  rateLimitConfig,
  rateLimitKey,
} from '../lib/rate-limit.js';
import { registerContentRoutes } from './content.js';
import { mirrorLegacyCommentToEntries } from '../lib/content-review.js';
import { deleteMirroredEntries } from '../lib/content-store.js';
import { asObject, stripHtml } from '../lib/content-schema.js';

/** 旧 API 提交的审核语义与内容 API 一致：跟随 product_review 的 moderation 设置 */
async function reviewStatusForInsert(database) {
  const type = await database('content_types')
    .where({ key: 'product_review', site_key: null })
    .first();
  const settings = asObject(type?.settings);
  const moderation =
    typeof type?.moderation === 'boolean' ? type.moderation : settings.moderation === true;
  return moderation ? 'pending' : 'published';
}

function maskCommentRowForPublic(row) {
  if (!row) return row;
  return {
    ...row,
    user_email: row.user_email ? maskEmailForPublic(row.user_email) : row.user_email,
  };
}

/** 评论排序：有图优先，再按时间倒序 */
function sortCommentRows(rows) {
  return [...rows].sort((a, b) => {
    const aHasMedia = parseMediaLinks(a.media_links).length > 0;
    const bHasMedia = parseMediaLinks(b.media_links).length > 0;
    if (aHasMedia !== bHasMedia) return bHasMedia ? 1 : -1;
    return new Date(b.date_created).getTime() - new Date(a.date_created).getTime();
  });
}

function isJapaneseLang(lang) {
  return /^ja/i.test(String(lang || ''));
}

function isJapanChannel(slug) {
  return /jp|japan/i.test(String(slug || ''));
}

/** 仅当前渠道评论（各市场独立，不再合并 eu/jp） */
async function fetchProductCommentsForChannel(database, channelSlug, productId, lang = null) {
  const table = await ensureChannelTable(database, channelSlug);
  const langCond = lang ? ' AND c.lang = ?' : '';
  const params = lang ? [productId, lang] : [productId];
  const result = await database.raw(
    `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.status, c.date_created,
            u.email AS user_email
     FROM "${table}" c
     LEFT JOIN comment_users u ON c.user_id = u.id
     WHERE c.product_id = ? AND c.status = 'published'${langCond}`,
    params,
  );
  return sortCommentRows(result.rows ?? []);
}

/** 日本渠道列表：约 90% 日语 + 10% 其它语言 */
function mixJapanComments(rows) {
  const japanese = [];
  const other = [];
  for (const row of rows) {
    if (isJapaneseLang(row.lang)) japanese.push(row);
    else other.push(row);
  }
  if (!other.length) return japanese;
  if (!japanese.length) return other;

  const mixed = [];
  let ji = 0;
  let oi = 0;
  while (ji < japanese.length || oi < other.length) {
    for (let slot = 0; slot < 9 && ji < japanese.length; slot += 1) {
      mixed.push(japanese[ji++]);
    }
    if (oi < other.length) mixed.push(other[oi++]);
  }
  return mixed;
}

function paginateComments(channelSlug, rows, page, pageSize) {
  const ordered = isJapanChannel(channelSlug) ? mixJapanComments(rows) : rows;
  const total = ordered.length;
  const offset = (page - 1) * pageSize;
  const items = ordered.slice(offset, offset + pageSize);
  return paginated(items, total, page, pageSize);
}

function paginated(items, total, page, pageSize) {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 0,
  };
}

function requireAdmin(req, res) {
  if (!req.accountability?.admin) {
    res.status(403).json({ error: '需要 Directus 管理员权限' });
    return false;
  }
  return true;
}

export default {
  id: 'public-api',
  handler: (router, { database, env, logger, services, getSchema }) => {
    // CORS：挂件会从任意第三方站点跨域请求，公开评论场景允许所有来源；
    // /content/admin 走 Directus Bearer（Studio 同源调用），不放宽 CORS。
    router.use((req, res, next) => {
      // /content/admin（内容引擎）与 /admin/（评论管理）都是 Directus Bearer 管理路由，不放宽
      const isAdminPath =
        String(req.path || '').includes('/content/admin') || String(req.path || '').includes('/admin/');
      if (!isAdminPath) {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Logto-Id-Token, X-Store-Key, X-API-Key');
        res.setHeader('Access-Control-Max-Age', '86400');
        if (req.method === 'OPTIONS') return res.sendStatus(204);
      }
      next();
    });

    // 内容引擎：/public-api/content/*
    registerContentRoutes(router, { database, env, logger, services, getSchema });

    // 可嵌入挂件脚本：任意站点 <script src=".../public-api/widget.js"> 引入
    router.get('/widget.js', (req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(WIDGET_JS);
    });

    // 提交评论（Logto Bearer Token）
    router.post('/comments', async (req, res) => {
      try {
        const token = extractBearerToken(req);
        if (!token) return res.status(401).json({ error: '缺少 Bearer Token' });

        const user = await resolveUserFromToken(database, env, token);

        const rate = checkRateLimit(
          rateLimitKey(req, 'comments:create', user),
          rateLimitConfig(env),
        );
        if (!rate.allowed) {
          res.set('Retry-After', String(rate.retryAfter));
          return res.status(429).json({ error: '请求太频繁，请稍后再试', retryAfter: rate.retryAfter });
        }

        const { channelSlug, productSku, rating, content, mediaLinks } = req.body ?? {};

        if (!channelSlug || !productSku || !rating || !content) {
          return res.status(400).json({ error: '参数不完整' });
        }

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const product = await database('products').where({ sku: productSku }).first();
        if (!product) return res.status(404).json({ error: '产品不存在' });

        const table = await ensureChannelTable(database, channelSlug);
        const links = JSON.stringify(parseMediaLinks(mediaLinks));
        const status = await reviewStatusForInsert(database);
        const safeContent = stripHtml(String(content ?? ''));
        if (!safeContent) return res.status(400).json({ error: '正文内容不能为空' });

        const result = await database.raw(
          `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links, status)
           VALUES (?, ?, ?, ?, ?::jsonb, ?)
           RETURNING id, product_id, user_id, rating, content, media_links, status, date_created`,
          [product.id, user.id, rating, safeContent, links, status],
        );

        const [row] = await normalizeMediaRows(database, env, result.rows ?? []);
        await mirrorLegacyCommentToEntries(database, env, logger, {
          channelSlug,
          productSku,
          user,
          row,
        });
        return res.json(row);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    /**
     * 评论晒图上传（Logto Bearer Token）。
     * 静态前台直接在浏览器里上传，不再需要前台持有 Directus 管理员账号：
     * 身份由 Logto Token 校验，文件由扩展用服务端权限写入。
     * 返回 { id }，图片地址为 <directus>/assets/<id>
     */
    router.post('/comments/upload', async (req, res) => {
      try {
        const token = extractBearerToken(req);
        if (!token) return res.status(401).json({ error: '缺少 Bearer Token' });
        const user = await resolveUserFromToken(database, env, token);

        const rate = checkRateLimit(
          rateLimitKey(req, 'comments:upload', user),
          rateLimitConfig(env),
        );
        if (!rate.allowed) {
          res.set('Retry-After', String(rate.retryAfter));
          return res.status(429).json({ error: '上传太频繁，请稍后再试', retryAfter: rate.retryAfter });
        }

        const contentType = String(req.headers['content-type'] || '');
        if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
          return res.status(400).json({ error: '需要 multipart/form-data' });
        }

        const file = await readSingleImage(req);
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
          key: fileRow?.filename_disk ?? null,
          storage,
        });
      } catch (error) {
        if (error?.status) {
          return res.status(error.status).json({ error: error.message });
        }
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 我的评论（Logto Bearer Token）：替代原先需要管理员账号的 admin 列表
    router.get('/comments/mine', async (req, res) => {
      try {
        const token = extractBearerToken(req);
        if (!token) return res.status(401).json({ error: '缺少 Bearer Token' });
        const user = await resolveUserFromToken(database, env, token);

        const channelSlug = String(req.query.channelSlug || '').trim();
        if (!channelSlug) {
          return res.status(400).json({ error: 'channelSlug 必填' });
        }
        const page = Math.max(Number(req.query.page) || 1, 1);
        const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 20, 1), 100);
        const offset = (page - 1) * pageSize;

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const table = await ensureChannelTable(database, channelSlug);
        const countResult = await database.raw(
          `SELECT COUNT(*)::int AS count FROM "${table}" c WHERE c.user_id = ?`,
          [user.id],
        );
        const total = countResult.rows?.[0]?.count ?? 0;
        const listResult = await database.raw(
          `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.status, c.date_created,
                  p.sku AS product_sku, u.email AS user_email
           FROM "${table}" c
           LEFT JOIN products p ON c.product_id = p.id
           LEFT JOIN comment_users u ON c.user_id = u.id
           WHERE c.user_id = ?
           ORDER BY c.date_created DESC
           LIMIT ? OFFSET ?`,
          [user.id, pageSize, offset],
        );
        const items = await normalizeMediaRows(database, env, listResult.rows ?? []);
        return res.json(paginated(items, total, page, pageSize));
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    /**
     * 商城代发评论（Woo / 自建站）
     * Header: X-Store-Key: <COMMENT_STORE_KEY>
     * 自动 upsert 产品与评论用户，rating 支持 1–5（转 10 分制）或 1–10
     */
    router.post('/comments/store', async (req, res) => {
      try {
        const expected = String(env.COMMENT_STORE_KEY || '').trim();
        if (!expected) {
          return res.status(503).json({ error: '未配置 COMMENT_STORE_KEY' });
        }
        const got = String(
          req.headers['x-store-key'] || req.headers['x-comment-store-key'] || '',
        ).trim();
        if (!got || got !== expected) {
          return res.status(401).json({ error: '无效的 Store Key' });
        }

        const {
          channelSlug,
          productSku,
          rating,
          content,
          mediaLinks,
          email,
          lang,
        } = req.body ?? {};

        if (!channelSlug || !productSku || !rating || !content || !email) {
          return res.status(400).json({ error: '参数不完整' });
        }

        const safeEmail = String(email).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
          return res.status(400).json({ error: '邮箱无效' });
        }

        let score = Number(rating);
        if (!Number.isFinite(score)) {
          return res.status(400).json({ error: '评分无效' });
        }
        // 5 星制 → 10 分制
        if (score >= 1 && score <= 5 && Number.isInteger(score)) {
          score = score * 2;
        }
        score = Math.min(10, Math.max(1, Math.round(score)));

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        let product = await database('products').where({ sku: String(productSku) }).first();
        if (!product) {
          const inserted = await database('products')
            .insert({ sku: String(productSku) })
            .returning('*');
          product = inserted[0];
        }

        let user = await database('comment_users').where({ email: safeEmail }).first();
        if (!user) {
          const inserted = await database('comment_users')
            .insert({ email: safeEmail, is_ai_user: false })
            .returning('*');
          user = inserted[0];
        }

        await createCommentTable(database, channelSlug);
        const table = await ensureChannelTable(database, channelSlug);
        const links = JSON.stringify(parseMediaLinks(mediaLinks));
        const langVal = lang ? String(lang).trim().slice(0, 8) : null;
        const status = await reviewStatusForInsert(database);
        const safeContent = stripHtml(String(content ?? ''));
        if (!safeContent) return res.status(400).json({ error: '正文内容不能为空' });

        const result = await database.raw(
          `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links, lang, status)
           VALUES (?, ?, ?, ?, ?::jsonb, ?, ?)
           RETURNING id, product_id, user_id, rating, content, media_links, lang, status, date_created`,
          [product.id, user.id, score, safeContent, links, langVal, status],
        );

        const [row] = await normalizeMediaRows(database, env, result.rows ?? []);
        await mirrorLegacyCommentToEntries(database, env, logger, {
          channelSlug,
          productSku: String(productSku),
          user,
          row,
        });
        return res.status(201).json(row);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 查询评论（公开）
    router.get('/comments', async (req, res) => {
      try {
        const channelSlug = req.query.channelSlug;
        const productSku = req.query.productSku;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 20, 1), 100);
        const sortBy = ['date_created', 'rating'].includes(req.query.sortBy)
          ? req.query.sortBy
          : 'date_created';
        const sortOrder = req.query.sortOrder === 'asc' ? 'ASC' : 'DESC';
        const lang = req.query.lang ? String(req.query.lang).trim() : null;
        const offset = (page - 1) * pageSize;

        if (!channelSlug || !productSku) {
          return res.status(400).json({ error: 'channelSlug 与 productSku 必填' });
        }

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const product = await database('products').where({ sku: productSku }).first();
        if (!product) return res.status(404).json({ error: '产品不存在' });

        const allRows = await fetchProductCommentsForChannel(database, channelSlug, product.id, lang);
        const pageResult = paginateComments(channelSlug, allRows, page, pageSize);
        pageResult.items = await normalizeMediaRows(
          database,
          env,
          pageResult.items.map(maskCommentRowForPublic),
        );
        return res.json(pageResult);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 批量评分统计
    router.post('/comments/stats', async (req, res) => {
      try {
        const { channelSlug, skus, lang } = req.body ?? {};
        if (!channelSlug || !Array.isArray(skus)) {
          return res.status(400).json({ error: 'channelSlug 与 skus 必填' });
        }

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const products = await database('products').whereIn('sku', skus).select('id', 'sku');
        const langValue = lang ? String(lang).trim() : null;

        const stats = await Promise.all(
          products.map(async (product) => {
            const rows = await fetchProductCommentsForChannel(
              database,
              channelSlug,
              product.id,
              langValue,
            );
            if (!rows.length) {
              return { sku: product.sku, avgRating: 0, count: 0 };
            }
            const sum = rows.reduce((acc, row) => acc + Number(row.rating), 0);
            return {
              sku: product.sku,
              avgRating: sum / rows.length,
              count: rows.length,
            };
          }),
        );

        // 保持请求顺序
        const productMap = new Map(stats.map((s) => [s.sku, s]));
        return res.json(skus.map((sku) => productMap.get(sku) ?? { sku, avgRating: 0, count: 0 }));
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 批量 AI 摘要
    router.post('/comments/ai-summaries', async (req, res) => {
      try {
        const { skus, lang } = req.body ?? {};
        if (!Array.isArray(skus)) {
          return res.status(400).json({ error: 'skus 必填' });
        }
        const langCode = lang ? String(lang).trim() : null;

        const products = await database('products').whereIn('sku', skus).select('id', 'sku');
        const summaries = await database('ai_summaries')
          .whereIn('product_id', products.map((p) => p.id))
          .select('product_id', 'avg_score', 'summaries');

        const summaryMap = new Map(summaries.map((s) => [s.product_id, s]));
        const result = skus.map((sku) => {
          const product = products.find((p) => p.sku === sku);
          if (!product) return { sku, avgScore: 0, summaries: [] };
          const row = summaryMap.get(product.id);
          const list = resolveSummariesByLang(row?.summaries, langCode);
          return {
            sku,
            avgScore: row?.avg_score ?? 0,
            summaries: list,
          };
        });

        return res.json(result);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 点赞 / 取消点赞（公开；防重复由前端 localStorage 控制，后端只维护计数）
    router.post('/comments/like', async (req, res) => {
      try {
        const { channelSlug, commentId, action } = req.body ?? {};
        if (!channelSlug || !commentId) {
          return res.status(400).json({ error: 'channelSlug 与 commentId 必填' });
        }

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const table = await ensureChannelTable(database, channelSlug);
        const delta = action === 'unlike' ? -1 : 1;
        const result = await database.raw(
          `UPDATE "${table}" SET likes = GREATEST(0, likes + ?)
           WHERE id = ? AND status = 'published' RETURNING id, likes`,
          [delta, commentId],
        );
        if (!result.rows?.length) return res.status(404).json({ error: '评论不存在' });

        // 镜像到内容引擎的评论：同步 entries 计数，保证两条读路径数字一致
        try {
          const type = await database('content_types')
            .where({ key: 'product_review', site_key: null })
            .first();
          if (type) {
            await database('content_entries')
              .where({ type_id: type.id, source_ref: commentId })
              .update({
                data: database.raw(
                  `jsonb_set(COALESCE(data, '{}'), '{likes}', to_jsonb(GREATEST(0, COALESCE((CASE WHEN data->>'likes' ~ '^[0-9]+$' THEN data->>'likes' END)::int, 0) + ?)))`,
                  [delta],
                ),
              });
          }
        } catch (error) {
          logger?.warn?.(error, '点赞同步到内容引擎失败（不影响旧表点赞）');
        }

        return res.json({ id: result.rows[0].id, likes: result.rows[0].likes });
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 管理员评论 CRUD（需 Directus 管理员 Token）
    router.get('/admin/:slug/comments', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug } = req.params;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 20, 1), 100);
        const offset = (page - 1) * pageSize;
        const productSku = String(req.query.productSku || '').trim();
        const userEmail = String(req.query.userEmail || '').trim();
        const statusFilter = String(req.query.status || '').trim();
        const table = await ensureChannelTable(database, slug);

        const conditions = [];
        const params = [];
        if (['published', 'pending', 'rejected'].includes(statusFilter)) {
          conditions.push('c.status = ?');
          params.push(statusFilter);
        }
        if (productSku) {
          conditions.push('p.sku ILIKE ?');
          params.push(`%${productSku}%`);
        }
        if (userEmail) {
          conditions.push('u.email ILIKE ?');
          params.push(`%${userEmail}%`);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        const countResult = await database.raw(
          `SELECT COUNT(*)::int AS count
           FROM "${table}" c
           LEFT JOIN products p ON c.product_id = p.id
           LEFT JOIN comment_users u ON c.user_id = u.id
           ${where}`,
          params,
        );
        const total = countResult.rows?.[0]?.count ?? 0;

        const listResult = await database.raw(
          `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.status, c.date_created,
                  p.sku AS product_sku, u.email AS user_email
           FROM "${table}" c
           LEFT JOIN products p ON c.product_id = p.id
           LEFT JOIN comment_users u ON c.user_id = u.id
           ${where}
           ORDER BY c.date_created DESC
           LIMIT ? OFFSET ?`,
          [...params, pageSize, offset],
        );

        const items = await normalizeMediaRows(database, env, listResult.rows ?? []);
        return res.json(paginated(items, total, page, pageSize));
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    router.post('/admin/:slug/comments', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug } = req.params;
        const { productId, userId, rating, content, mediaLinks } = req.body ?? {};
        if (!productId || !userId || !rating || !content) {
          return res.status(400).json({ error: '参数不完整' });
        }
        const ratingNum = Number(rating);
        if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 10) {
          return res.status(400).json({ error: '评分需在 1–10 之间' });
        }

        const table = await ensureChannelTable(database, slug);
        const links = JSON.stringify(parseMediaLinks(mediaLinks));
        const safeContent = stripHtml(String(content ?? ''));
        if (!safeContent) return res.status(400).json({ error: '正文内容不能为空' });
        const result = await database.raw(
          `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links)
           VALUES (?, ?, ?, ?, ?::jsonb)
           RETURNING id, product_id, user_id, rating, content, media_links, status, date_created`,
          [productId, userId, ratingNum, safeContent, links],
        );
        const [row] = await normalizeMediaRows(database, env, result.rows ?? []);

        // 镜像到内容引擎：读源为 entries 时后台新增评论同样可见
        const product = await database('products').where({ id: productId }).first();
        const user = await database('comment_users').where({ id: userId }).first();
        if (product?.sku && user) {
          await mirrorLegacyCommentToEntries(database, env, logger, {
            channelSlug: slug,
            productSku: product.sku,
            user,
            row,
          });
        }
        return res.status(201).json(row);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    router.patch('/admin/:slug/comments/:id', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug, id } = req.params;
        const table = await ensureChannelTable(database, slug);
        const existing = await database.raw(
          `SELECT * FROM "${table}" WHERE id = ?`,
          [id],
        );
        const row = existing.rows?.[0];
        if (!row) return res.status(404).json({ error: '评论不存在' });

        const rating = req.body?.rating ?? row.rating;
        const ratingNum = Number(rating);
        if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 10) {
          return res.status(400).json({ error: '评分需在 1–10 之间' });
        }
        const content = stripHtml(String(req.body?.content ?? row.content));
        const links = JSON.stringify(
          parseMediaLinks(req.body?.mediaLinks ?? row.media_links),
        );
        const requestedStatus = String(req.body?.status || '').trim();
        const status = ['published', 'pending', 'rejected'].includes(requestedStatus)
          ? requestedStatus
          : row.status || 'published';

        const result = await database.raw(
          `UPDATE "${table}" SET rating = ?, content = ?, media_links = ?::jsonb, status = ?
           WHERE id = ? RETURNING id, product_id, user_id, rating, content, media_links, status, date_created`,
          [ratingNum, content, links, status, id],
        );
        const [savedRow] = await normalizeMediaRows(database, env, result.rows ?? []);

        // 同步镜像条目：审核（status）与内容修改对读 entries 的前台生效
        try {
          const type = await database('content_types')
            .where({ key: 'product_review', site_key: null })
            .first();
          if (type) {
            const entry = await database('content_entries')
              .where({ type_id: type.id, source_ref: id })
              .first();
            if (entry) {
              const entryData = asObject(entry.data);
              const patch = {
                status,
                data: JSON.stringify({
                  ...entryData,
                  rating: ratingNum,
                  content,
                  ...(parseMediaLinks(links).length || entryData.media ? { media: parseMediaLinks(links) } : {}),
                }),
                date_updated: database.fn.now(),
              };
              if (status === 'published' && !entry.published_at) {
                patch.published_at = database.fn.now();
              }
              if (status !== 'published') {
                patch.published_at = null;
              }
              await database('content_entries').where({ id: entry.id }).update(patch);
            }
          }
        } catch (error) {
          logger?.warn?.(error, '评论修改同步到内容引擎失败（不影响旧表审核）');
        }

        return res.json(savedRow);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    router.delete('/admin/:slug/comments/:id', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug, id } = req.params;
        const table = await ensureChannelTable(database, slug);
        const result = await database.raw(
          `DELETE FROM "${table}" WHERE id = ? RETURNING id`,
          [id],
        );
        if (!result.rows?.length) return res.status(404).json({ error: '评论不存在' });
        await deleteMirroredEntries(database, [id]);
        return res.json({ success: true });
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    router.post('/admin/:slug/comments/batch-delete', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug } = req.params;
        const ids = req.body?.ids;
        if (!Array.isArray(ids) || !ids.length) {
          return res.status(400).json({ error: 'ids 必填' });
        }

        const table = await ensureChannelTable(database, slug);
        const placeholders = ids.map(() => '?').join(',');
        const result = await database.raw(
          `DELETE FROM "${table}" WHERE id IN (${placeholders}) RETURNING id`,
          ids,
        );
        await deleteMirroredEntries(database, (result.rows ?? []).map((r) => r.id));
        return res.json({ deleted: result.rows?.length ?? 0 });
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 从 Saleor（lynkvape.com）同步商品 slug → products + AI Comment Skus
    router.post('/admin/sync-saleor-products', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const channels = Array.isArray(req.body?.channels)
          ? req.body.channels.map((c) => String(c).trim()).filter(Boolean)
          : undefined;
        const result = await syncSaleorProducts(database, env, logger, {
          channels,
          force: true,
        });
        if (!result.ok) {
          return res.status(502).json(result);
        }
        return res.json(result);
      } catch (error) {
        logger?.error?.(error, 'Saleor 商品同步失败');
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 立即生成一次 AI 评论（管理员手动触发，不必等每天 00:10 的定时任务）
    router.post('/admin/run-ai-comments', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const result = await runDailyAiComments(database, logger);
        return res.json(result);
      } catch (error) {
        logger?.error?.(error, 'AI 评论手动任务失败');
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 将各 SKU 评论数调整到 2～25 的稳定随机目标（解决全部一样的问题）
    router.post('/admin/rebalance-ai-comments', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const result = await rebalanceAiCommentCounts(database, logger, process.env);
        if (!result.ok) {
          return res.status(400).json(result);
        }
        return res.json(result);
      } catch (error) {
        logger?.error?.(error, '评论数 rebalance 失败');
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 批量新增产品：支持数组或「换行/逗号分隔」字符串，自动去重、跳过已存在
    router.post('/admin/products/bulk', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const raw = req.body?.skus;
        const list = Array.isArray(raw)
          ? raw
          : String(raw ?? '').split(/[\n,]/);
        const skus = list.map((s) => String(s).trim()).filter(Boolean);
        if (!skus.length) return res.status(400).json({ error: 'skus 必填' });

        const placeholders = skus.map(() => '(?)').join(',');
        const result = await database.raw(
          `INSERT INTO products (sku) VALUES ${placeholders}
           ON CONFLICT (sku) DO NOTHING RETURNING sku`,
          skus,
        );
        const createdSkus = (result.rows ?? []).map((r) => r.sku);
        return res.json({
          total: skus.length,
          created: createdSkus.length,
          skipped: skus.length - createdSkus.length,
          createdSkus,
        });
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });
  },
};
