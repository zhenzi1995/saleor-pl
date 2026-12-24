import { Readable } from 'node:stream';
import {
  defaultSiteKey,
  normalizeSiteKey,
  cleanString,
} from '../lib/content-schema.js';
import { bootstrapContentEngine } from '../lib/content-bootstrap.js';
import { getSite } from '../lib/content-store.js';
import { ContentError } from '../lib/content-error.js';
import { canSignPreview, signPreviewToken } from '../lib/content-preview.js';
import { getUploadStorage, mediaUrlForFile } from '../lib/media.js';
import { readSingleMedia } from '../lib/image-upload.js';
import {
  contentTypeDeletionImpact,
  deleteContentField,
  deleteContentSite,
  deleteContentType,
  fieldDeletionImpact,
  mediaDeletionImpact,
  resolveMediaDirectusFile,
  siteDeletionImpact,
} from '../lib/content-admin-delete.js';
import {
  deleteTextAsset,
  insertMediaFile,
  listMediaFiles,
  listMediaFolders,
  listTextAssets,
  upsertTextAsset,
} from '../lib/content-assets.js';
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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value) {
  return UUID_RE.test(String(value || ''));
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

export function registerContentRoutes(router, { database, env, logger, services, getSchema }) {
  // 后台生成单条内容预览链接（管理员）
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
        siteKey: row.site_key || row.domain || '',
      });
      const base = cleanString(env.CONTENT_PREVIEW_BASE_URL || '', 500).replace(/\/$/, '');
      const path = `/preview/content?token=${encodeURIComponent(token)}`;
      return res.json({ token, url: base ? `${base}${path}` : path });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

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
      const file = await readSingleMedia(req);
      const storage = getUploadStorage(env);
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
        fileId: id,
        type: String(file.mimeType || '').startsWith('video/') ? 'video' : 'image',
        title: file.filename,
        folder,
        siteKey,
      });
      return res.status(201).json({
        id,
        url,
        folder: item?.folder || folder,
        item,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 管理员删除：类型/字段/媒体/站点。有内容禁止删除，无强制删除。
  router.get('/content/admin/types/:id/delete-impact', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!isUuid(req.params.id)) throw httpError(400, '内容类型 ID 不合法');
      const impact = await contentTypeDeletionImpact(database, req.params.id);
      if (!impact) throw httpError(404, '内容类型不存在');
      return res.json(impact);
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/types/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!isUuid(req.params.id)) throw httpError(400, '内容类型 ID 不合法');
      const impact = await contentTypeDeletionImpact(database, req.params.id);
      if (!impact) throw httpError(404, '内容类型不存在');
      if (impact.blocked) return res.status(409).json({ error: impact.reasons.join('；'), impact });
      await deleteContentType(database, req.params.id);
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.get('/content/admin/fields/:id/delete-impact', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!isUuid(req.params.id)) throw httpError(400, '内容字段 ID 不合法');
      const impact = await fieldDeletionImpact(database, req.params.id);
      if (!impact) throw httpError(404, '内容字段不存在');
      return res.json(impact);
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/fields/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!isUuid(req.params.id)) throw httpError(400, '内容字段 ID 不合法');
      const impact = await fieldDeletionImpact(database, req.params.id);
      if (!impact) throw httpError(404, '内容字段不存在');
      if (impact.blocked) return res.status(409).json({ error: impact.reasons.join('；'), impact });
      await deleteContentField(database, req.params.id);
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.get('/content/admin/sites/:id/delete-impact', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!isUuid(req.params.id)) throw httpError(400, '站点 ID 不合法');
      const impact = await siteDeletionImpact(database, env, req.params.id);
      if (!impact) throw httpError(404, '站点不存在');
      return res.json(impact);
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/sites/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!isUuid(req.params.id)) throw httpError(400, '站点 ID 不合法');
      const impact = await siteDeletionImpact(database, env, req.params.id);
      if (!impact) throw httpError(404, '站点不存在');
      if (impact.blocked) return res.status(409).json({ error: impact.reasons.join('；'), impact });
      await deleteContentSite(database, env, req.params.id);
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.get('/content/admin/media/:id/delete-impact', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!isUuid(req.params.id)) throw httpError(400, '媒体 ID 不合法');
      const impact = await mediaDeletionImpact(database, req.params.id);
      if (!impact) throw httpError(404, '媒体不存在');
      return res.json(impact);
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/media/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!isUuid(req.params.id)) throw httpError(400, '媒体 ID 不合法');
      const impact = await mediaDeletionImpact(database, req.params.id);
      if (!impact) throw httpError(404, '媒体不存在');
      if (impact.blocked) return res.status(409).json({ error: impact.reasons.join('；'), impact });
      const mediaRow = await database('media_files').where({ id: req.params.id }).first();
      const file = await resolveMediaDirectusFile(database, mediaRow);
      if (file) {
        if (!services?.FilesService || !getSchema) {
          return res.status(503).json({ error: 'Directus FilesService 不可用' });
        }
        const filesService = new services.FilesService({
          schema: await getSchema(),
          accountability: null,
        });
        await filesService.deleteOne(file.id);
      }
      await database('media_files').where({ id: req.params.id }).del();
      return res.json({ ok: true, fileDeleted: Boolean(file) });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 内容列表管理员搜索：按 account 字段匹配条目（Directus 当前版本不支持 JSON 嵌套过滤）
  router.get('/content/admin/entry-account-ids', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const keyword = cleanString(req.query?.keyword, 120);
      if (!keyword) return res.json({ ids: [] });
      const rows = await database('content_entries')
        .whereRaw("data->>'account' ILIKE ?", [`%${keyword}%`])
        .orderBy('date_updated', 'desc')
        .limit(120)
        .select('id');
      return res.json({ ids: rows.map((row) => row.id) });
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
        search: cleanString(req.query?.search, 120) || undefined,
        limit: req.query?.limit,
      });
      return res.json({ items });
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
        slug: req.body?.slug,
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
        slug: req.body?.slug ?? existing.slug,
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

  // AI 工作流（必须选站点；以站点 domain 为准，数据接口只提供商品）
  router.get('/content/admin/ai-jobs', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      return res.json({ items: await listAiJobs(database) });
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
        scheduleTime: req.body?.scheduleTime ?? req.body?.schedule_time ?? null,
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
      const item = await upsertAiJob(database, env, {
        id: existing.id,
        name: req.body?.name ?? existing.name,
        typeId: req.body?.typeId || req.body?.type_id || existing.typeId,
        enabled:
          typeof req.body?.enabled === 'boolean' ? req.body.enabled : existing.enabled,
        fieldConfig: req.body?.fieldConfig || req.body?.field_config || existing.fieldConfig,
        scheduleTime:
          req.body?.scheduleTime ?? req.body?.schedule_time ?? existing.scheduleTime ?? null,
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

  // 运行 AI 工作流：默认后台异步（返回 202），避免 Cloudflare 100 秒超时（524）。
  // 脚本需要同步结果时传 { "wait": true }。
  router.post('/content/admin/ai-jobs/:id/run', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const job = await getAiJob(database, req.params.id);
      if (!job) return res.status(404).json({ error: '任务不存在' });

      const running = await database('content_ai_runs')
        .where({ job_id: job.id, status: 'running' })
        .where('started_at', '>', database.raw("NOW() - INTERVAL '30 minutes'"))
        .first();
      if (running) {
        return res.status(409).json({ error: '该任务正在运行中，稍后刷新即可看到结果' });
      }

      const force = req.body?.force !== false;

      if (req.body?.wait === true) {
        const result = await runAiJob(database, env, job.id, { force, logger });
        return res.json(result);
      }

      // 后台跑：立刻返回，前端轮询列表里的「上次结果」看进度
      runAiJob(database, env, job.id, { force, logger }).catch(async (error) => {
        const message = String(error?.message || error).slice(0, 1000);
        logger?.error?.(error, `AI 工作流手动运行失败：${job.name}`);
        await database('content_ai_jobs')
          .where({ id: job.id })
          .update({ last_error: message })
          .catch(() => {});
        await database('content_ai_runs')
          .where({ job_id: job.id, status: 'running' })
          .where('started_at', '>', database.raw("NOW() - INTERVAL '30 minutes'"))
          .update({ status: 'failed', error: message, finished_at: database.fn.now() })
          .catch(() => {});
      });
      return res.status(202).json({ ok: true, started: true, jobId: job.id, name: job.name });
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
      const status = cleanString(req.query?.status || '', 16) || null;
      const limit = Number(req.query?.pageSize || req.query?.limit) || 50;
      const page = Number(req.query?.page) || 1;
      return res.json(await listAiRuns(database, { jobId, status, limit, page }));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

}
