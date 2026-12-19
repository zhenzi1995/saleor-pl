import { syncSaleorProducts } from '../lib/saleor-sync.js';
import { registerContentRoutes } from './content.js';
import { registerContentV2Routes } from './content-v2.js';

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
    // 公开内容接口允许跨域；/content/admin 与 /admin 继续走 Directus 管理员鉴权，不放宽 CORS。
    router.use((req, res, next) => {
      const isAdminPath =
        String(req.path || '').includes('/content/admin') || String(req.path || '').includes('/admin/');
      if (!isAdminPath) {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, X-Logto-Access-Token, X-Logto-Id-Token, X-Captcha-Token',
        );
        res.setHeader('Access-Control-Max-Age', '86400');
        if (req.method === 'OPTIONS') return res.sendStatus(204);
      }
      next();
    });

    // 后台内容管理接口：/public-api/content/admin/*
    registerContentRoutes(router, { database, env, logger, services, getSchema });

    // 内容平台 v2：列表/统计/内容位/上传/我的/预览/提交等公开接口
    registerContentV2Routes(router, { database, env, logger, services, getSchema });

    // 系统配置里的 Saleor 商品同步按钮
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
  },
};
