import {
  defaultSiteKey,
  fieldsRequireLogin,
  normalizeSiteKey,
  readableFields,
  readableData,
  validateSubmission,
  asObject,
  cleanString,
  submitFields,
  typeRequiresVerifiedPurchase,
  reviewWritesComments,
  usesEntriesStore,
  isReviewType,
  entryStatusFromSettings,
  normalizeTypeKey,
} from '../lib/content-schema.js';
import { REVIEW_FIELDS, bootstrapContentEngine } from '../lib/content-bootstrap.js';
import { commentTableExists, commentTableName } from '../lib/comment-table.js';
import { Readable } from 'node:stream';
import {
  createContentEntry,
  countUserEntries,
  getSite,
  listContentEntries,
  listContentFields,
  listContentSlots,
  normalizePagination,
  rememberTypeDomain,
  resolveContentType,
  trimParam,
  mapEntryRow,
} from '../lib/content-store.js';
import {
  ContentError,
  loadReviewPage,
  mapReviewRows,
  migrateReviewsToEntries,
  reviewSubmissionToColumns,
  assertReviewColumns,
  insertLegacyComment,
  userHasLegacyComment,
  attachLegacyCommentId,
} from '../lib/content-review.js';
import { mediaUrlForFile, normalizeEntryMedia } from '../lib/media.js';
import { readSingleImage } from '../lib/image-upload.js';
import {
  canSignPreview,
  signPreviewToken,
  verifyPreviewToken,
} from '../lib/content-preview.js';
import {
  API_KEY_SCOPES,
  apiKeyCan,
  findApiKey,
  generateApiKey,
  touchApiKey,
} from '../lib/content-api-keys.js';
import {
  listCategories,
  listTags,
  validateTaxonomyData,
} from '../lib/content-taxonomy.js';
import { extractBearerToken, resolveUserFromToken } from '../lib/oidc.js';
import {
  checkRateLimit,
  rateLimitConfig,
  rateLimitKey,
} from '../lib/rate-limit.js';
import { PurchaseError, verifyPurchased } from '../lib/saleor-purchase.js';
import { AiDraftError, generateContentDraft } from '../lib/ai-content.js';
import { maskEmailForPublic } from '../lib/mask-email.js';
import {
  deleteTextAsset,
  insertMediaFile,
  listMediaFiles,
  listMediaFolders,
  listTextAssets,
  listTextFolders,
  upsertTextAsset,
} from '../lib/content-assets.js';
import { sampleProducts } from '../lib/content-products.js';
import {
  AiJobError,
  deleteAiJob,
  getAiJob,
  listAiJobs,
  listAiRuns,
  runAiJob,
  upsertAiJob,
} from '../lib/content-ai-jobs.js';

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

function parseLocale(value) {
  return cleanString(value, 8) || null;
}

function parseSite(req, env) {
  const raw = req.query?.site ?? req.body?.site ?? '';
  return normalizeSiteKey(raw || defaultSiteKey(env));
}

async function requireSite(database, siteKey) {
  const site = await getSite(database, siteKey);
  if (!site || !site.enabled) throw httpError(404, '站点不存在或未启用');
  return site;
}

async function requireType(database, siteKey, typeKey) {
  const key = normalizeTypeKey(typeKey);
  if (!key || !/^[a-z0-9_-]{1,64}$/i.test(key)) {
    throw httpError(400, '内容类型不合法');
  }
  const type = await resolveContentType(database, { siteKey, typeKey: key });
  if (!type) throw httpError(404, '内容类型不存在');
  return type;
}

function requestOriginHost(req) {
  const fromBody = trimParam(req.body?.domain ?? req.body?.Domain, 255);
  if (fromBody) return fromBody;
  const origin = String(req.headers?.origin || req.headers?.referer || '').trim();
  if (!origin) return '';
  try {
    return new URL(origin).host;
  } catch {
    return cleanString(origin, 255);
  }
}

async function touchTypeDomain(database, type, req) {
  try {
    await rememberTypeDomain(database, type.id, requestOriginHost(req));
  } catch {
    /* ignore */
  }
}

async function loadFields(database, type) {
  const fields = await listContentFields(database, type.id);
  if (fields.length) return fields;
  if (type.key === 'product_review') {
    return REVIEW_FIELDS.map((field) => ({
      ...field,
      options: field.options ?? {},
      validation: {},
    }));
  }
  return [];
}

function typePayload(type) {
  return {
    key: type.key,
    name: type.name,
    scope: type.scope,
    renderer: type.renderer,
    settings: type.settings,
  };
}

function requestedData(req, fields) {
  if (req.body?.data && typeof req.body.data === 'object') return req.body.data;
  const source = {};
  for (const field of fields) {
    if (field.enabled === false || !field.submit_enabled || field.is_system) continue;
    if (Object.prototype.hasOwnProperty.call(req.body ?? {}, field.key)) {
      source[field.key] = req.body[field.key];
    }
  }
  // 兼容旧客户端：mediaLinks / media
  if (source.media === undefined) {
    if (req.body?.mediaLinks !== undefined) source.media = req.body.mediaLinks;
    else if (req.body?.media !== undefined) source.media = req.body.media;
  }
  return source;
}

async function optionalUser(database, env, req) {
  // 内容 API 的 Logto token 走自定义头，避免 Directus 先按自己的 Bearer 校验。
  const token =
    String(req.headers['x-logto-access-token'] || '').trim() ||
    extractBearerToken(req);
  if (!token) return null;
  try {
    const user = await resolveUserFromToken(database, env, token);
    return { user, token };
  } catch (error) {
    throw httpError(401, error.message || '登录状态无效');
  }
}

function authorFromUser(user) {
  if (!user) return null;
  const name = maskEmailForPublic(user.email) || 'u***';
  return { kind: 'user', id: user.id, name, avatar: null };
}

function logtoIdToken(req) {
  return String(req.headers['x-logto-id-token'] || '').trim() || null;
}

function enforceRateLimit(req, res, env, { siteKey, typeKey, user }) {
  const { limit, windowMs } = rateLimitConfig(env);
  const result = checkRateLimit(rateLimitKey(req, `${siteKey}:${typeKey}`, user), {
    limit,
    windowMs,
  });
  if (!result.allowed) {
    res.set('Retry-After', String(result.retryAfter));
    res.status(429).json({ error: '请求太频繁，请稍后再试', retryAfter: result.retryAfter });
    return false;
  }
  return true;
}

function pagePayload({ total, page, pageSize }) {
  return {
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 0,
  };
}

function parseListParams(query, pagination) {
  return {
    channel: trimParam(query?.channel, 128) || null,
    productSku: trimParam(query?.productSku, 255) || null,
    siteWide: query?.siteWide === '1' || query?.siteWide === 'true',
    locale: parseLocale(query?.locale),
    lang: parseLocale(query?.lang),
    page: pagination.page,
    pageSize: pagination.pageSize,
  };
}

async function reviewList(database, env, { siteKey, type, fields, params, canReadPrivate = false }) {
  const { page, pageSize } = params;
  const result = await loadReviewPage(database, {
    siteKey,
    channel: params.channel,
    productSku: params.productSku,
    lang: params.lang,
    page,
    pageSize,
    env,
  });
  const entries = mapReviewRows(result.rows).map((entry) => ({
    ...entry,
    data: readableData(fields, entry.data, { canReadPrivate }),
  }));
  await normalizeEntryMedia(database, env, entries);
  const ratingField = fields.find(
    (field) => field.key === 'rating' && field.enabled !== false,
  );
  return {
    type: typePayload(type),
    fields: readableFields(fields, { canReadPrivate }),
    entries,
    stats: {
      count: result.total,
      avg_rating: result.avgRating,
      rating_scale: Number(ratingField?.options?.max) || 10,
      rating_distribution: result.distribution,
      first_review_at: result.firstReviewAt,
    },
    ...pagePayload({ total: result.total, page, pageSize }),
  };
}

async function genericList(database, env, { siteKey, type, fields, params, canReadPrivate = false }) {
  const { page, pageSize } = params;
  const result = await listContentEntries(database, {
    type,
    fields,
    siteKey,
    channel: params.channel,
    productSku: params.productSku,
    siteWide: params.siteWide,
    locale: params.locale,
    page,
    pageSize,
    canReadPrivate,
  });
  await normalizeEntryMedia(database, env, result.entries);
  return {
    type: typePayload(type),
    fields: readableFields(fields, { canReadPrivate }),
    entries: result.entries,
    stats: result.stats,
    ...pagePayload({ total: result.total, page, pageSize }),
  };
}

async function listContentPayload(database, env, args) {
  const list = usesEntriesStore(args.type, env) ? genericList : reviewList;
  return list(database, env, args);
}

async function createdEntryResponse(database, env, { row, type, fields, canReadPrivate }) {
  const entry = mapEntryRow(row, type, fields, { canReadPrivate });
  const normalized = await normalizeEntryMedia(database, env, [entry]);
  return {
    entry: normalized[0],
    type: typePayload(type),
    fields: readableFields(fields, { canReadPrivate }),
  };
}

async function requireVerifiedPurchase(env, req, { accessToken, user, productSku }) {
  try {
    await verifyPurchased(env, {
      accessToken,
      idToken: logtoIdToken(req),
      productSku,
      userId: user.id,
    });
  } catch (error) {
    if (error instanceof PurchaseError) {
      throw httpError(error.status || 403, error.message);
    }
    throw error;
  }
}

async function maybeRequireVerifiedPurchase(env, req, settings, { accessToken, user, productSku }) {
  if (!typeRequiresVerifiedPurchase(settings)) return;
  if (!user) throw httpError(401, '请先登录');
  if (!productSku) throw httpError(400, 'productSku 必填');
  await requireVerifiedPurchase(env, req, { accessToken, user, productSku });
}

async function assertOnePerUser(database, { type, siteKey, userId, productSku, message }) {
  const count = await countUserEntries(database, {
    typeId: type.id,
    siteKey,
    authorId: userId,
    productSku,
  });
  if (count > 0) throw httpError(409, message);
}

export function registerContentRoutes(router, { database, env, logger, services, getSchema }) {
  // 手工触发建表/默认数据（需要 Directus 管理员 Token；正常启动会自动执行）
  router.post('/content/admin/bootstrap', async (req, res) => {
    if (!req.accountability?.admin) {
      return res.status(403).json({ error: '需要 Directus 管理员权限' });
    }
    try {
      const result = await bootstrapContentEngine(database, env, logger);
      return res.json({ ok: true, ...result });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // Phase 6c：评论表 → content_entries 回填（管理员）
  router.post('/content/admin/migrate-reviews', async (req, res) => {
    if (!req.accountability?.admin) {
      return res.status(403).json({ error: '需要 Directus 管理员权限' });
    }
    try {
      const siteKey = trimParam(req.body?.site || req.body?.siteKey || req.query?.site, 64) || null;
      const dryRun = req.body?.dryRun === true || req.body?.dryRun === '1';
      const switchSource = req.body?.switchSource !== false && req.body?.switchSource !== '0';
      const result = await migrateReviewsToEntries(database, { siteKey, dryRun, switchSource });
      return res.json({ ok: true, ...result });
    } catch (error) {
      if (error instanceof ContentError) {
        return res.status(error.status || 400).json({ error: error.message });
      }
      return sendError(res, error, logger);
    }
  });

  // AI 生成草稿（管理员；只写 draft，不发布）
  router.post('/content/admin/ai-draft', async (req, res) => {
    if (!req.accountability?.admin) {
      return res.status(403).json({ error: '需要 Directus 管理员权限' });
    }
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const typeKey = trimParam(req.body?.typeKey, 64);
      const type = await requireType(database, siteKey, typeKey);
      const fields = await loadFields(database, type);
      const productSku = trimParam(req.body?.productSku, 255) || null;
      const channel = trimParam(req.body?.channel, 128) || null;
      const locale = parseLocale(req.body?.locale) || 'en';
      const prompt = cleanString(req.body?.prompt, 1000);

      let product = null;
      if (productSku) {
        product = await database('products').where({ sku: productSku }).first();
        if (!product) return res.status(404).json({ error: '产品不存在' });
      }

      const generated = await generateContentDraft(database, {
        type,
        fields,
        product,
        locale,
        prompt,
      });

      const author = { id: null, name: 'AI 草稿', avatar: null };
      const row = await createContentEntry(database, {
        type,
        siteKey,
        channel,
        productSku,
        locale,
        status: 'draft',
        data: generated.data,
        author,
      });

      return res.status(201).json({
        entry: {
          id: row.id,
          type: type.key,
          status: row.status,
          created_at: row.date_created,
          channel: row.channel_slug,
          productSku: row.product_sku,
          locale: row.locale,
          author,
          data: generated.data,
        },
        type: typePayload(type),
        fields: readableFields(fields),
        ai: { model: generated.model },
      });
    } catch (error) {
      if (error instanceof AiDraftError) {
        return res.status(error.status || 502).json({
          error: error.message,
          ...(error.details?.length ? { details: error.details } : {}),
        });
      }
      return sendError(res, error, logger);
    }
  });

  // 分类/标签（公开只读；后台直接走 Directus items）
  router.get('/content/taxonomy', async (req, res) => {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const kind = cleanString(req.query?.kind || 'category', 16);
      if (kind === 'tag' || kind === 'tags') {
        return res.json({ kind: 'tag', items: await listTags(database, siteKey) });
      }
      const items = await listCategories(database, siteKey);
      return res.json({ kind: 'category', items });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 媒体库：文件夹 + 上传
  router.get('/content/admin/media', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      const folder = cleanString(req.query?.folder, 255) || null;
      const search = cleanString(req.query?.search, 120) || null;
      const items = await listMediaFiles(database, {
        siteKey,
        folder: folder || undefined,
        search: search || undefined,
        limit: req.query?.limit,
      });
      const folders = await listMediaFolders(database, { siteKey });
      return res.json({ items, folders });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/media', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!services?.FilesService || !getSchema) {
        return res.status(503).json({ error: 'Directus FilesService 不可用' });
      }
      const contentType = String(req.headers['content-type'] || '');
      if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
        return res.status(400).json({ error: '需要 multipart/form-data' });
      }
      const siteKey = parseSite(req, env);
      const folder = cleanString(req.query?.folder || req.headers['x-media-folder'], 255) || '/';
      const file = await readSingleImage(req);
      const storage = cleanString(env.MEDIA_STORAGE || 'local', 32);
      const filesService = new services.FilesService({
        schema: await getSchema(),
        accountability: null,
      });
      const id = await filesService.uploadOne(Readable.from(file.buffer), {
        filename_download: file.filename,
        type: file.mimeType,
        storage,
      });
      const fileRow = await database('directus_files').where({ id }).first();
      const url = mediaUrlForFile(env, fileRow);
      const item = await insertMediaFile(database, {
        url,
        type: 'image',
        title: file.filename,
        folder,
        siteKey,
      });
      return res.status(201).json({
        id,
        url,
        key: fileRow?.filename_disk ?? null,
        folder: item?.folder || folder,
        item,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 文本库（仅管理员；不进公开 API）
  router.get('/content/admin/texts', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const items = await listTextAssets(database, {
        siteKey,
        folder: cleanString(req.query?.folder, 255) || undefined,
        search: cleanString(req.query?.search, 120) || undefined,
        limit: req.query?.limit,
      });
      const folders = await listTextFolders(database, { siteKey });
      return res.json({ items, folders });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/texts', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const item = await upsertTextAsset(database, {
        siteKey,
        folder: req.body?.folder,
        title: req.body?.title,
        body: req.body?.body,
        enabled: req.body?.enabled !== false,
      });
      return res.status(201).json({ item });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.patch('/content/admin/texts/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const existing = await database('content_text_assets').where({ id: req.params.id }).first();
      if (!existing) return res.status(404).json({ error: '文本不存在' });
      const item = await upsertTextAsset(database, {
        id: req.params.id,
        siteKey: existing.site_key,
        folder: req.body?.folder ?? existing.folder,
        title: req.body?.title ?? existing.title,
        body: req.body?.body ?? existing.body,
        enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : existing.enabled,
      });
      return res.json({ item });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/texts/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      await deleteTextAsset(database, req.params.id);
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // AI 工作流（不绑站/渠：靠任务上的数据接口拉产品）
  router.get('/content/admin/ai-jobs', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      return res.json({ items: await listAiJobs(database, {}) });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/ai-jobs', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const item = await upsertAiJob(database, env, {
        name: req.body?.name,
        typeId: req.body?.typeId || req.body?.type_id,
        enabled: Boolean(req.body?.enabled),
        fieldConfig: req.body?.fieldConfig || req.body?.field_config,
        productSource: req.body?.productSource || req.body?.product_source,
        dataApiUrl: req.body?.dataApiUrl ?? req.body?.data_api_url,
        dataApiPassword: req.body?.dataApiPassword ?? req.body?.data_api_password,
        sampleCount:
          req.body?.sampleCount ??
          req.body?.sample_count ??
          req.body?.count ??
          req.body?.productSource?.count,
        scheduleCron: req.body?.scheduleCron || req.body?.schedule_cron,
        dailyLimit: req.body?.dailyLimit || req.body?.daily_limit,
      });
      return res.status(201).json({ item });
    } catch (error) {
      if (error instanceof AiJobError) {
        return res.status(error.status).json({ error: error.message, details: error.details });
      }
      return sendError(res, error, logger);
    }
  });

  router.patch('/content/admin/ai-jobs/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const existing = await getAiJob(database, req.params.id);
      if (!existing) return res.status(404).json({ error: '任务不存在' });
      const passwordRaw =
        req.body?.dataApiPassword ?? req.body?.data_api_password;
      const item = await upsertAiJob(database, env, {
        id: existing.id,
        name: req.body?.name ?? existing.name,
        typeId: req.body?.typeId || req.body?.type_id || existing.typeId,
        enabled:
          typeof req.body?.enabled === 'boolean' ? req.body.enabled : existing.enabled,
        fieldConfig: req.body?.fieldConfig || req.body?.field_config || existing.fieldConfig,
        productSource:
          req.body?.productSource || req.body?.product_source || existing.productSource,
        dataApiUrl:
          req.body?.dataApiUrl ??
          req.body?.data_api_url ??
          existing.dataApiUrl,
        // undefined = 不改密码；字符串（含空）= 更新
        dataApiPassword: passwordRaw === undefined ? undefined : String(passwordRaw),
        sampleCount:
          req.body?.sampleCount ??
          req.body?.sample_count ??
          req.body?.count ??
          existing.sampleCount,
        scheduleCron:
          req.body?.scheduleCron ?? req.body?.schedule_cron ?? existing.scheduleCron,
        dailyLimit:
          req.body?.dailyLimit ?? req.body?.daily_limit ?? existing.dailyLimit,
      });
      return res.json({ item });
    } catch (error) {
      if (error instanceof AiJobError) {
        return res.status(error.status).json({ error: error.message, details: error.details });
      }
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/ai-jobs/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      await deleteAiJob(database, req.params.id);
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/ai-jobs/:id/run', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const result = await runAiJob(database, env, req.params.id, {
        force: req.body?.force !== false,
      });
      return res.json(result);
    } catch (error) {
      if (error instanceof AiJobError) {
        return res.status(error.status).json({
          error: error.message,
          details: error.details,
        });
      }
      return sendError(res, error, logger);
    }
  });

  router.get('/content/admin/ai-runs', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const jobId = cleanString(req.query?.job || req.query?.jobId || '', 64) || null;
      const limit = Number(req.query?.pageSize || req.query?.limit) || 50;
      const page = Number(req.query?.page) || 1;
      return res.json(await listAiRuns(database, { jobId, limit, page }));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 定时发布 + 预览
  router.post('/content/admin/preview-link', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!canSignPreview(env)) return res.status(503).json({ error: 'CONTENT_PREVIEW_SECRET 未配置' });
      const entryId = cleanString(req.body?.entryId, 64);
      const row = await database('content_entries').where({ id: entryId }).first();
      if (!row) return res.status(404).json({ error: '内容条目不存在' });
      const token = signPreviewToken(env, {
        entryId: row.id,
        typeId: row.type_id,
        siteKey: row.site_key,
      });
      const base = cleanString(
        env.CONTENT_PREVIEW_BASE_URL || env.PUBLIC_SITE_URL || '',
        500,
      ).replace(/\/$/, '');
      const path = `/preview/content?token=${encodeURIComponent(token)}`;
      return res.json({ token, url: base ? `${base}${path}` : path });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.get('/content/preview', async (req, res) => {
    try {
      const data = verifyPreviewToken(env, req.query?.token);
      if (!data) return res.status(401).json({ error: '预览链接无效或已过期' });
      const row = await database('content_entries').where({ id: data.e }).first();
      if (!row) return res.status(404).json({ error: '内容不存在' });
      if (data.s && row.site_key && data.s !== row.site_key) {
        return res.status(403).json({ error: '预览 token 与站点不匹配' });
      }
      const type = await database('content_types').where({ id: row.type_id }).first();
      if (!type) return res.status(404).json({ error: '内容类型不存在' });
      const fields = await listContentFields(database, type.id);
      const entry = mapEntryRow(row, { key: type.key }, fields);
      await normalizeEntryMedia(database, env, [entry]);
      return res.json({
        type: typePayload({
          key: type.key,
          name: type.name,
          scope: type.scope,
          renderer: type.renderer,
          settings: asObject(type.settings),
        }),
        fields: readableFields(fields),
        entries: [entry],
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 第三方 API Key（管理员管理）
  router.get('/content/admin/api-keys', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const rows = await database('content_api_keys')
        .where({ site_key: siteKey })
        .orderBy('date_created', 'desc');
      return res.json({
        items: rows.map((row) => ({
          id: row.id,
          name: row.name,
          key_prefix: row.key_prefix,
          scopes: row.scopes,
          type_keys: row.type_keys,
          enabled: row.enabled,
          last_used_at: row.last_used_at,
          date_created: row.date_created,
        })),
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/api-keys', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const name = cleanString(req.body?.name, 255);
      if (!name) return res.status(400).json({ error: 'Key 名称必填' });
      const scopes = Array.isArray(req.body?.scopes)
        ? req.body.scopes.filter((item) => API_KEY_SCOPES.includes(item))
        : ['content:write'];
      const typeKeys = Array.isArray(req.body?.typeKeys)
        ? req.body.typeKeys.map((item) => cleanString(item, 64)).filter(Boolean)
        : [];
      const generated = generateApiKey();
      const result = await database('content_api_keys')
        .insert({
          site_key: siteKey,
          name,
          key_prefix: generated.prefix,
          key_hash: generated.hash,
          scopes: JSON.stringify(scopes),
          type_keys: JSON.stringify(typeKeys),
          created_by: req.accountability?.user || null,
        })
        .returning('*');
      return res.status(201).json({ key: generated.key, item: result[0] });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.patch('/content/admin/api-keys/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const payload = {};
      if (typeof req.body?.enabled === 'boolean') payload.enabled = req.body.enabled;
      if (typeof req.body?.name === 'string') payload.name = cleanString(req.body.name, 255);
      if (Object.keys(payload).length) {
        await database('content_api_keys').where({ id: req.params.id }).update(payload);
      }
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/api-keys/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      await database('content_api_keys').where({ id: req.params.id }).del();
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 产品抽样（必须在 /content/:typeKey 之前注册）
  router.get('/content/products/sample', async (req, res) => {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const bearer = String(extractBearerToken(req) || '').trim();
      const rawApiKey = String(
        req.headers['x-api-key'] || (bearer.startsWith('ck_live_') ? bearer : ''),
      ).trim();
      // 管理员可直接调；外部必须带 products:sample 或 content:admin
      if (!req.accountability?.admin) {
        if (!rawApiKey) return res.status(401).json({ error: '需要 API Key 或管理员登录' });
        const apiKey = await findApiKey(database, rawApiKey);
        if (!apiKey) return res.status(401).json({ error: 'API Key 无效或已停用' });
        if (
          !apiKeyCan(apiKey, { siteKey, scope: 'products:sample' }) &&
          !apiKeyCan(apiKey, { siteKey, scope: 'content:admin' })
        ) {
          return res.status(403).json({ error: 'API Key 没有 products:sample 权限' });
        }
        await touchApiKey(database, apiKey.id);
      }
      const channels = cleanString(req.query?.channels, 500)
        ? cleanString(req.query.channels, 500)
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : null;
      const items = await sampleProducts(database, env, {
        siteKey,
        n: req.query?.n || req.query?.count || 5,
        channels,
        seed: req.query?.seed ? cleanString(req.query.seed, 128) : null,
      });
      return res.json({ items, count: items.length });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 内容位：产品页按顺序渲染
  router.get('/content/slots', async (req, res) => {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const scope = cleanString(req.query?.scope || 'product', 16);
      if (!['product', 'category', 'global'].includes(scope)) {
        return res.status(400).json({ error: 'scope 不合法' });
      }
      const productSku = trimParam(req.query?.productSku, 255) || null;
      const targetId = trimParam(req.query?.target || req.query?.targetId, 255) || null;
      const slots = await listContentSlots(database, { siteKey, scope, productSku, targetId });
      return res.json(slots);
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  async function readTypePayload(req, { statsOnly = false } = {}) {
    const siteKey = parseSite(req, env);
    await requireSite(database, siteKey);
    const type = await requireType(database, siteKey, req.params.typeKey);
    const fields = await loadFields(database, type);
    // 公开读：过期/无效的 Logto token 不应把整个列表打成 401；按匿名处理。
    let auth = null;
    try {
      auth = await optionalUser(database, env, req);
    } catch {
      auth = null;
    }
    const canReadPrivate = Boolean(auth?.user);
    const pagination = statsOnly
      ? { page: 1, pageSize: 1 }
      : normalizePagination(req.query);
    const params = parseListParams(req.query, pagination);
    const payload = await listContentPayload(database, env, {
      siteKey,
      type,
      fields,
      params,
      canReadPrivate,
    });
    if (statsOnly) {
      return { type: payload.type, stats: payload.stats, total: payload.total };
    }
    return payload;
  }

  // YAML 简写：GET/POST /content/neirong?key=…（须注册在 :typeKey 之前）
  router.get('/content/neirong', async (req, res) => {
    try {
      const key = normalizeTypeKey(req.query?.key || req.query?.typeKey);
      if (!key) return res.status(400).json({ error: 'key 必填' });
      req.params.typeKey = key;
      return res.json(await readTypePayload(req));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 统计（评论评分 / 内容数量）
  router.get('/content/:typeKey/stats', async (req, res) => {
    try {
      return res.json(await readTypePayload(req, { statsOnly: true }));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 读内容
  router.get('/content/:typeKey', async (req, res) => {
    try {
      return res.json(await readTypePayload(req));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 内容点赞（公开；与旧 comments/like 保持同样语义）
  router.post('/content/:typeKey/:id/like', async (req, res) => {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const type = await requireType(database, siteKey, req.params.typeKey);
      const id = trimParam(req.params.id, 64);
      if (!id) return res.status(400).json({ error: '内容 ID 必填' });
      const action = req.body?.action === 'unlike' ? 'unlike' : 'like';
      const delta = action === 'unlike' ? -1 : 1;
      const result = await database.raw(
        `UPDATE content_entries
         SET data = jsonb_set(
           data,
           '{likes}',
           to_jsonb(GREATEST(0, COALESCE((CASE WHEN data->>'likes' ~ '^[0-9]+$' THEN data->>'likes' END)::int, 0) + ?))
         )
         WHERE id = ? AND type_id = ? AND site_key = ? AND status = 'published'
         RETURNING id, (data->>'likes')::int AS likes`,
        [delta, id, type.id, siteKey],
      );
      if (!result.rows?.length) return res.status(404).json({ error: '内容不存在' });
      // 镜像自旧表的评论：同步旧表计数，保证两条读路径数字一致
      try {
        const entryRow = await database('content_entries').where({ id }).first();
        if (entryRow?.source_ref && entryRow.channel_slug) {
          if (await commentTableExists(database, entryRow.channel_slug)) {
            const table = commentTableName(entryRow.channel_slug);
            await database.raw(
              `UPDATE "${table}" SET likes = GREATEST(0, likes + ?)
               WHERE id = ? AND status = 'published'`,
              [delta, entryRow.source_ref],
            );
          }
        }
      } catch (error) {
        logger?.warn?.(error, '点赞同步旧表失败（不影响内容点赞）');
      }
      return res.json({ id: result.rows[0].id, likes: result.rows[0].likes });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 提交内容 / 评论（含 YAML 简写 POST /content/neirong + body.key）
  async function createEntryHandler(req, res) {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const type = await requireType(database, siteKey, req.params.typeKey);
      const fields = await loadFields(database, type);
      const settings = asObject(type.settings);

      const auth = await optionalUser(database, env, req);
      const user = auth?.user ?? null;
      const accessToken = auth?.token ?? null;

      const rawApiKey = String(req.headers['x-api-key'] || '').trim();
      const apiKey = rawApiKey ? await findApiKey(database, rawApiKey) : null;
      if (rawApiKey && !apiKey) {
        return res.status(401).json({ error: 'API Key 无效或已停用' });
      }
      if (apiKey && !apiKeyCan(apiKey, { siteKey, scope: 'content:write', typeKey: type.key })) {
        return res.status(403).json({ error: 'API Key 没有该站点/类型的写入权限' });
      }
      if (apiKey && fieldsRequireLogin(fields)) {
        return res.status(403).json({ error: '该内容类型包含登录字段，API Key 不能提交' });
      }

      const needsLogin =
        fieldsRequireLogin(fields) || settings.submitPolicy === 'logged_in';
      if (needsLogin && !user) {
        return res.status(401).json({ error: '请先登录' });
      }

      if (!enforceRateLimit(req, res, env, { siteKey, typeKey: type.key, user })) {
        return;
      }

      const channel = trimParam(req.body?.channel, 128) || null;
      const productSku = trimParam(req.body?.productSku, 255) || null;
      const locale = parseLocale(req.body?.locale ?? req.body?.lang);
      const data = requestedData(req, fields);
      const checked = validateSubmission(fields, data);
      if (!checked.ok) {
        return res.status(400).json({
          error: '提交内容不合法',
          details: checked.errors,
        });
      }
      const taxErrors = await validateTaxonomyData(database, siteKey, fields, checked.data);
      if (taxErrors.length) {
        return res.status(400).json({ error: '分类/标签不合法', details: taxErrors });
      }

      // 渠道由 Request/JSON 带入并作数据过滤；不做站点↔渠道白名单校验

      if (isReviewType(type)) {
        if (!channel) return res.status(400).json({ error: 'channel 必填' });
        if (!productSku) return res.status(400).json({ error: 'productSku 必填' });
        if (!user) return res.status(401).json({ error: '评论需要登录' });

        const product = await database('products').where({ sku: productSku }).first();
        if (!product) return res.status(404).json({ error: '产品不存在' });

        await maybeRequireVerifiedPurchase(env, req, settings, {
          accessToken,
          user,
          productSku,
        });

        if (settings.onePerUser) {
          await assertOnePerUser(database, {
            type,
            siteKey,
            userId: user.id,
            productSku,
            message: '你已经评论过这个产品',
          });
          if (
            reviewWritesComments(type, env) &&
            (await userHasLegacyComment(database, {
              channel,
              productId: product.id,
              userId: user.id,
            }))
          ) {
            return res.status(409).json({ error: '你已经评论过这个产品' });
          }
        }

        const cols = assertReviewColumns(reviewSubmissionToColumns(checked.data));
        const status = entryStatusFromSettings(settings, type);
        const author = authorFromUser(user);
        let entryData = {
          ...checked.data,
          account: user.email || author.name,
          user_name: author.name,
          avatar: author.avatar,
          created_at: new Date().toISOString(),
        };

        const row = await createContentEntry(database, {
          type,
          siteKey,
          channel,
          productSku,
          locale,
          status,
          data: entryData,
          author,
          publishedAt: status === 'published' ? new Date().toISOString() : null,
        });
        await touchTypeDomain(database, type, req);

        if (reviewWritesComments(type, env)) {
          const legacyId = await insertLegacyComment(database, {
            channel,
            productId: product.id,
            userId: user.id,
            cols,
            locale,
            status,
          });
          entryData = await attachLegacyCommentId(database, row.id, entryData, legacyId);
        }

        return res.status(201).json(
          await createdEntryResponse(database, env, {
            row: { ...row, data: entryData },
            type,
            fields,
            canReadPrivate: true,
          }),
        );
      }

      await maybeRequireVerifiedPurchase(env, req, settings, {
        accessToken,
        user,
        productSku,
      });

      if (settings.onePerUser && user) {
        await assertOnePerUser(database, {
          type,
          siteKey,
          userId: user.id,
          message: '你已经提交过了',
        });
      }

      const status = entryStatusFromSettings(settings, type);
      const author = user
        ? authorFromUser(user)
        : apiKey
          ? { kind: 'api', name: apiKey.name, avatar: null }
          : null;
      const row = await createContentEntry(database, {
        type,
        siteKey,
        channel,
        productSku,
        locale,
        status,
        data: checked.data,
        author,
        publishedAt: status === 'published' ? new Date().toISOString() : null,
      });
      await touchTypeDomain(database, type, req);
      if (apiKey) await touchApiKey(database, apiKey.id);

      return res.status(201).json(
        await createdEntryResponse(database, env, {
          row,
          type,
          fields,
          canReadPrivate: Boolean(user),
        }),
      );
    } catch (error) {
      return sendError(res, error, logger);
    }
  }

  router.post('/content/neirong', async (req, res) => {
    const key = normalizeTypeKey(req.body?.key);
    if (!key) return res.status(400).json({ error: 'key 必填' });
    req.params = { ...(req.params || {}), typeKey: key };
    return createEntryHandler(req, res);
  });

  // 根路径别名（YAML：POST /api/neirong）
  router.post('/neirong', async (req, res) => {
    const key = normalizeTypeKey(req.body?.key);
    if (!key) return res.status(400).json({ error: 'key 必填' });
    req.params = { ...(req.params || {}), typeKey: key };
    return createEntryHandler(req, res);
  });
  router.get('/neirong', async (req, res) => {
    try {
      const key = normalizeTypeKey(req.query?.key || req.query?.typeKey);
      if (!key) return res.status(400).json({ error: 'key 必填' });
      req.params.typeKey = key;
      return res.json(await readTypePayload(req));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/:typeKey/entries', createEntryHandler);
}
