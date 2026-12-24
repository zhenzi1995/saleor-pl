/**
 * 公开 Logto 端点清单（唯一声明处）。
 * hooks 的 authenticate 白名单（带 /public-api 前缀）与端点路由注册共用；新增公开端点时改这里。
 * 注意：Logto Bearer 会触发 Directus 自身 JWT 校验，这些路径需要跳过。
 */
export const LOGTO_PUBLIC_PATHS = [
  { method: 'POST', path: '/content-sub' },
  { method: 'POST', path: '/content-upload' },
  { method: 'POST', path: '/content-my-list' },
  { method: 'POST', path: '/content-user-sync' },
];
