import { registerContentRoutes } from './content.js';
import { registerContentV2Routes } from './content-v2.js';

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
  },
};
