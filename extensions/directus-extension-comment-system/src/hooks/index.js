import { decodeJwt } from 'jose';
import {
  bootstrapExistingChannels,
  createCommentTable,
  deleteCommentsByProductId,
  deleteCommentsByUserId,
  dropCommentTable,
} from '../lib/comment-table.js';
import {
  runDailyAiComments,
  runSummaryTasksIfDue,
} from '../lib/ai-tasks.js';
import { ensureAiUserPool } from '../lib/ai-users.js';
import { syncSaleorProducts } from '../lib/saleor-sync.js';
import { bootstrapStudioFields } from '../lib/studio-bootstrap.js';
import { bootstrapContentEngine } from '../lib/content-bootstrap.js';
import { bootstrapContentNav } from '../lib/nav-bootstrap.js';
import { defaultSiteKey } from '../lib/content-schema.js';
import { migrateAiJobPasswords, runDueAiJobs } from '../lib/content-ai-jobs.js';
import {
  LOGOUT_HTML,
  STUDIO_TRIM_CSS,
  STUDIO_TRIM_JS,
  trimSettings,
} from '../lib/studio-trim.js';

export default (
  { action, init, schedule, embed, filter },
  { database, logger, services, getSchema, env },
) => {
  embed('head', `<style>${STUDIO_TRIM_CSS}</style>`);
  embed('body', LOGOUT_HTML);
  embed('body', `<script>${STUDIO_TRIM_JS}<\/script>`);

  filter('settings.read', async (payload) => {
    if (Array.isArray(payload)) {
      payload[0] = trimSettings(payload[0]);
      return payload;
    }
    return trimSettings(payload);
  });

  // Logto Token 走 Authorization: Bearer，需跳过 Directus 自身 JWT 校验
  filter('authenticate', async (defaultAccountability, meta) => {
    const token = meta?.req?.token;
    if (!token) return;

    const path = String(meta?.req?.path || meta?.req?.url || '').split('?')[0];
    const method = String(meta?.req?.method || '').toUpperCase();
    // Logto Bearer 会触发 Directus 自身 JWT 校验，这些公开路径需要跳过
    const LOGTO_BYPASS = [
      { method: 'POST', path: '/public-api/comments' },
      { method: 'POST', path: '/public-api/comments/upload' },
      { method: 'GET', path: '/public-api/comments/mine' },
    ];
    const needsBypass = LOGTO_BYPASS.some(
      (rule) => method === rule.method && path === rule.path,
    );

    if (!needsBypass) return;

    try {
      const payload = decodeJwt(token);
      if (payload.iss === 'directus') return;
    } catch {
      // 非 JWT（如占位符字符串），交给端点自行返回 401
    }

    return defaultAccountability;
  });

  const APP_SETTINGS_TEXT_FIELDS = [
    'oidc_token_url',
    'oidc_jwks_url',
    'oidc_userinfo_url',
    'oidc_issuer',
    'ai_api_url',
    'ai_api_key',
    'ai_model',
    'comment_prompt',
    'summary_prompt',
    'ai_comment_channel_slug',
  ];

  function normalizeAppSettingsPayload(payload) {
    if (!payload || typeof payload !== 'object') return payload;
    for (const key of APP_SETTINGS_TEXT_FIELDS) {
      if (payload[key] === null || payload[key] === undefined) {
        payload[key] = '';
      }
    }
    return payload;
  }

  filter('items.update', async (payload, meta) => {
    if (meta?.collection !== 'app_settings') return payload;
    const key = payload?.id ?? 'default';
    const existing = await database('app_settings').where({ id: key }).first();
    const merged = existing ? { ...existing, ...payload } : payload;
    return normalizeAppSettingsPayload(merged);
  });

  filter('items.create', async (payload, meta) => {
    if (meta?.collection !== 'app_settings') return payload;
    return normalizeAppSettingsPayload(payload);
  });

  // SKU 支持批量创建：一行一个或英文逗号分隔，已存在的自动跳过
  filter('products.items.create', async (payload, _meta, context) => {
    const raw = payload?.sku;
    if (typeof raw !== 'string') return payload;

    const skus = [...new Set(raw.split(/[\n,]/).map((s) => s.trim()).filter(Boolean))];
    if (skus.length === 0) return payload;

    const { ItemsService } = services;
    const schema = context?.schema || (await getSchema());
    const productsService = new ItemsService('products', {
      schema,
      accountability: context?.accountability ?? null,
    });

    const existingRows = await productsService.readByQuery({
      filter: { sku: { _in: skus } },
      fields: ['sku'],
      limit: -1,
    });
    const existing = new Set((existingRows || []).map((r) => r.sku));
    const toCreate = skus.filter((s) => !existing.has(s));

    if (toCreate.length === 0) {
      throw new Error('这些 SKU 已全部存在');
    }

    payload.sku = toCreate[0];
    if (toCreate.length > 1) {
      await productsService.createMany(toCreate.slice(1).map((sku) => ({ sku })));
    }
    return payload;
  });

  init('app.after', async () => {
    // 部署安全兜底：公开已知的默认密钥/密码必须替换
    const DEFAULT_CREDENTIALS = [
      ['DIRECTUS_KEY', 'replace-with-random-key', env.KEY],
      ['DIRECTUS_SECRET', 'replace-with-random-secret', env.SECRET],
      ['ADMIN_PASSWORD', 'admin123456', env.ADMIN_PASSWORD],
      ['ADMIN_EMAIL', 'admin@example.com', env.ADMIN_EMAIL],
    ];
    for (const [name, placeholder, value] of DEFAULT_CREDENTIALS) {
      if (!value || String(value) === placeholder) {
        logger?.error?.(
          `[安全] ${name} 仍是公开默认值（${placeholder}）！生产环境请立即在 .env 里改成随机值，否则任何人都能伪造登录/读取加密数据。`,
        );
      }
    }

    await database.raw(`
      CREATE TABLE IF NOT EXISTS comment_manager (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid()
      )
    `);
    await bootstrapExistingChannels(database);
    await bootstrapStudioFields(database, logger);

    try {
      await bootstrapContentEngine(database, env, logger);
    } catch (error) {
      logger?.error?.(error, '内容引擎建表/默认数据失败');
    }

    try {
      await migrateAiJobPasswords(database, env, logger);
    } catch (error) {
      logger?.error?.(error, 'AI 任务密码加密迁移失败');
    }

    try {
      await bootstrapContentNav(database, logger);
    } catch (error) {
      logger?.error?.(error, '内容导航菜单重组失败');
    }

    try {
      await ensureAiUserPool(database, 250);
      logger?.info?.('AI 用户池已检查（目标 250）');
    } catch (error) {
      logger?.warn?.(error, '启动时补足 AI 用户池失败');
    }

    try {
      await syncSaleorProducts(database, env, logger);
    } catch (error) {
      logger?.warn?.(error, '启动时 Saleor 商品同步失败');
    }
  });

  action('items.create', async ({ collection, payload }) => {
    if (collection !== 'channels') return;
    await createCommentTable(database, payload.slug);
    try {
      const siteKey = defaultSiteKey(env);
      const site = await database('sites').where({ key: siteKey }).first();
      if (site) {
        await database('site_channels')
          .insert({ site_key: siteKey, channel_slug: payload.slug })
          .onConflict(['site_key', 'channel_slug'])
          .ignore();
      }
    } catch (error) {
      logger?.warn?.(error, '渠道 → 站点映射写入失败');
    }
  });

  action('items.update', async ({ collection, payload }) => {
    if (collection !== 'app_settings') return;
    if (payload?.saleor_sync_enabled !== true) return;
    try {
      await syncSaleorProducts(database, env, logger, { force: true });
    } catch (error) {
      logger?.error?.(error, '保存系统配置后 Saleor 同步失败');
    }
  });

  async function applyContentEntryDefaults(keys, accountability) {
    const ids = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
    if (!ids.length) return;
    let author = null;
    const userId = accountability?.user;
    if (userId) {
      const user = await database('directus_users')
        .where({ id: userId })
        .select('id', 'first_name', 'last_name', 'email')
        .first();
      if (user) {
        const name =
          [user.first_name, user.last_name].filter(Boolean).join(' ').trim() ||
          user.email ||
          '管理员';
        author = { id: user.id, name };
      }
    }
    for (const id of ids) {
      const row = await database('content_entries').where({ id }).first();
      if (!row) continue;
      const patch = {};
      if (!row.author_name && author) {
        patch.author_name = author.name;
        patch.author_admin_id = author.id;
        patch.author_kind = 'admin';
      }
      if (row.status === 'published' && !row.published_at) {
        patch.published_at = database.fn.now();
      }
      if (Object.keys(patch).length) {
        await database('content_entries').where({ id }).update(patch);
      }
    }
  }

  action('content_entries.items.create', async ({ key }, context) => {
    try {
      await applyContentEntryDefaults([key], context?.accountability);
    } catch (error) {
      logger?.warn?.(error, '内容条目作者/发布时间自动填充失败');
    }
  });

  action('content_entries.items.update', async ({ keys }, context) => {
    try {
      await applyContentEntryDefaults(keys, context?.accountability);
    } catch (error) {
      logger?.warn?.(error, '内容条目作者/发布时间自动填充失败');
    }
  });

  schedule('* * * * *', async () => {
    try {
      const count = await database('content_entries')
        .where({ status: 'scheduled' })
        .whereNotNull('publish_at')
        .where('publish_at', '<=', database.fn.now())
        .update({
          status: 'published',
          published_at: database.raw('COALESCE(published_at, NOW())'),
          date_updated: database.fn.now(),
        });
      if (count) logger?.info?.(`已定时发布 ${count} 条内容`);
    } catch (error) {
      logger?.error?.(error, '内容定时发布任务失败');
    }

    try {
      await runDueAiJobs(database, env, logger);
    } catch (error) {
      logger?.error?.(error, '内容 AI 工作流定时任务失败');
    }
  });

  const pendingChannelSlugById = new Map();

  filter('items.delete', async (payload, meta) => {
    if (meta?.collection !== 'channels') return payload;
    const keys = Array.isArray(payload) ? payload : meta?.keys;
    const ids = Array.isArray(keys) ? keys : [];
    if (!ids.length) return payload;
    try {
      const rows = await database('channels').whereIn('id', ids).select('id', 'slug');
      for (const row of rows) {
        if (row?.id && row?.slug) pendingChannelSlugById.set(String(row.id), row.slug);
      }
    } catch (error) {
      logger?.warn?.(error, '删除渠道前记录 slug 失败');
    }
    return payload;
  });

  action('items.delete', async ({ collection, keys }) => {
    if (collection === 'channels') {
      const slugs = new Set();
      for (const id of keys || []) {
        const key = String(id);
        const cached = pendingChannelSlugById.get(key);
        if (cached) {
          slugs.add(cached);
          pendingChannelSlugById.delete(key);
        }
      }
      // 兜底：若 filter 未命中，再查一次（未删干净时）
      if (!slugs.size && keys?.length) {
        const rows = await database('channels').whereIn('id', keys).select('slug');
        for (const row of rows) {
          if (row?.slug) slugs.add(row.slug);
        }
      }
      for (const slug of slugs) {
        await dropCommentTable(database, slug);
      }
      return;
    }

    if (collection === 'comment_users') {
      for (const userId of keys) {
        await deleteCommentsByUserId(database, userId);
      }
      return;
    }

    if (collection === 'products') {
      for (const productId of keys) {
        await deleteCommentsByProductId(database, productId);
      }
    }
  });

  schedule('5 0 * * *', async () => {
    try {
      await syncSaleorProducts(database, env, logger);
    } catch (error) {
      logger?.error?.(error, 'Saleor 商品定时同步失败');
    }
  });

  schedule('10 0 * * *', async () => {
    try {
      await runDailyAiComments(database, logger);
    } catch (error) {
      logger?.error?.(error, 'AI 评论任务失败（00:10）');
    }
  });

  schedule('10 12 * * *', async () => {
    try {
      await runDailyAiComments(database, logger);
    } catch (error) {
      logger?.error?.(error, 'AI 评论任务失败（12:10）');
    }
  });

  const summaryRunMarks = new Set();
  schedule('* * * * *', async () => {
    try {
      await runSummaryTasksIfDue(database, logger, summaryRunMarks);
    } catch (error) {
      logger?.error?.(error, 'AI 摘要任务失败');
    }
  });
};
