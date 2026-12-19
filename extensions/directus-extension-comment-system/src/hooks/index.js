import { decodeJwt } from 'jose';
import { ensureAiUserPool } from '../lib/ai-users.js';
import { syncSaleorProducts } from '../lib/saleor-sync.js';
import { bootstrapContentLayouts, bootstrapStudioFields } from '../lib/studio-bootstrap.js';
import { bootstrapContentEngine, bindAccountFieldToType } from '../lib/content-bootstrap.js';
import { bootstrapContentNav } from '../lib/nav-bootstrap.js';
import { defaultSiteKey } from '../lib/content-schema.js';
import { migrateAiJobPasswords, runDueAiJobs } from '../lib/content-ai-jobs.js';
import { loadAccountProfiles } from '../lib/content-account.js';
import { buildPublicUser } from '../lib/user-public.js';
import {
  LOGOUT_HTML,
  STUDIO_TRIM_CSS,
  STUDIO_TRIM_JS,
  trimSettings,
} from '../lib/studio-trim.js';


function asJsonObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return { ...value };
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { ...parsed };
    } catch {
      return null;
    }
  }
  return null;
}

/** Directus 后台 / 原生 API 读取 content_entries 时：账号脱敏，并附上用户模块的公开资料。 */
async function decorateContentEntriesForRead(records, database) {
  const list = Array.isArray(records) ? records : records ? [records] : [];
  const rawByRecord = new Map();
  const accounts = [];
  for (const record of list) {
    const data = asJsonObject(record?.data);
    const raw = typeof data?.account === 'string' ? data.account.trim() : '';
    rawByRecord.set(record, raw);
    if (raw) accounts.push(raw);
  }
  let profiles = new Map();
  if (accounts.length) {
    try {
      profiles = await loadAccountProfiles(database, accounts);
    } catch {
      profiles = new Map();
    }
  }
  for (const record of list) {
    if (!record || typeof record !== 'object') continue;
    const raw = rawByRecord.get(record) || '';
    if (!raw) {
      record.user = null;
      continue;
    }
    const profile = profiles.get(raw) || null;
    const user = buildPublicUser(raw, profile);
    record.user = user;
    record.user_matched = Boolean(profile);
    if (record.data && typeof record.data === 'object' && !Array.isArray(record.data)) {
      record.data = { ...record.data, account: user?.account || '' };
    }
    // 旧 author_name 可能存的是账号/邮箱，API 读取时一并脱敏。
    if (typeof record.author_name === 'string' && record.author_name) {
      const name = record.author_name;
      const exposesIdentity =
        name === raw ||
        name === profile?.user_account ||
        (profile?.email && name === profile.email) ||
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name);
      if (exposesIdentity) record.author_name = user?.email || user?.account || null;
    }
  }
  return records;
}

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
      { method: 'POST', path: '/public-api/content-sub' },
      { method: 'POST', path: '/public-api/content-upload' },
      { method: 'POST', path: '/public-api/content-my-list' },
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

    // 必须返回一个与 defaultAccountability 不同的对象，Directus 才会跳过自身 JWT 校验；
    // 仅对白名单公开路由放行，后续端点仍会调用 Logto JWKS 验证 token。
    return { ...defaultAccountability, user: null, role: null, admin: false, logtoBypass: true };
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

  // 后台/API 读 content_entries：账号脱敏，并附上用户模块资料（不会改数据库原值）
  filter('content_entries.items.read', async (records, _meta, context) => {
    try {
      return await decorateContentEntriesForRead(records, context?.database || database);
    } catch (error) {
      logger?.warn?.(error, 'content_entries 读取脱敏失败');
      return records;
    }
  });

  // 账号只能由登录态/系统写入。Directus 新建时忽略客户端带来的账号。
  filter('content_entries.items.create', async (payload) => {
    const data = asJsonObject(payload?.data);
    if (!data || !Object.prototype.hasOwnProperty.call(data, 'account')) return payload;
    delete data.account;
    payload.data = data;
    return payload;
  });

  // Directus 更新 AI / 后台条目时保留数据库里的原始账号，防止脱敏值被写回覆盖。
  filter('content_entries.items.update', async (payload, meta, context) => {
    const incoming = asJsonObject(payload?.data);
    if (!incoming) return payload;
    const keys = Array.isArray(meta?.keys) ? meta.keys : [];
    if (!keys.length) return payload;
    const db = context?.database || database;
    const rows = await db('content_entries').whereIn('id', keys).select('id', 'data');
    if (!rows.length) return payload;
    const existing = rows.map((row) => {
      const data = asJsonObject(row.data) || {};
      return typeof data.account === 'string' ? data.account.trim() : '';
    });
    const distinct = [...new Set(existing)];
    if (distinct.length > 1) {
      throw new Error('批量更新包含不同账号的内容条目，请逐条保存');
    }
    const raw = distinct[0] || '';
    if (raw) incoming.account = raw;
    else delete incoming.account;
    payload.data = incoming;
    return payload;
  });

  // 新内容类型自动绑定 account 字段
  action('content_types.items.create', async ({ key }) => {
    try {
      const ids = Array.isArray(key) ? key : [key];
      for (const typeId of ids) {
        if (typeId) await bindAccountFieldToType(database, typeId);
      }
    } catch (error) {
      logger?.warn?.(error, '自动绑定 account 字段失败');
    }
  });

  // 账号字段是系统字段：禁止从内容类型里移除绑定
  filter('content_type_fields.items.delete', async (keys, _meta, context) => {
    const db = context?.database || database;
    const field = await db('content_fields').where({ key: 'account' }).first();
    if (!field) return keys;
    const list = Array.isArray(keys) ? keys : [keys];
    const rows = await db('content_type_fields')
      .whereIn('id', list.filter(Boolean))
      .select('field_id');
    if (rows.some((row) => row.field_id === field.id)) {
      throw new Error('account 是系统账号字段，不能从内容类型移除');
    }
    return keys;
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

    // 先单独写入页面布局预设：这一步不依赖其它迁移，失败也不会拖累后续
    try {
      await bootstrapContentLayouts(database, logger);
    } catch (error) {
      logger?.error?.(error, '内容页面布局预设写入失败');
    }

    try {
      await bootstrapStudioFields(database, logger);
    } catch (error) {
      logger?.error?.(error, 'Studio 字段初始化失败');
    }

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

  schedule('5 0 * * *', async () => {
    try {
      await syncSaleorProducts(database, env, logger);
    } catch (error) {
      logger?.error?.(error, 'Saleor 商品定时同步失败');
    }
  });

};
