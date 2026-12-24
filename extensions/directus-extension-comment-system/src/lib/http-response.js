import { ContentError } from './content-error.js';

export function httpError(status, message) {
  return new ContentError(status, message);
}

/** 统一错误响应：ContentError/带 status 的 Error 按其状态码，AiJobError 额外透传 details，其余 500。 */
export function sendError(res, error, logger) {
  if (error instanceof ContentError || error?.status) {
    return res.status(error.status || 400).json({
      error: error.message,
      ...(error?.details !== undefined ? { details: error.details } : {}),
    });
  }
  logger?.error?.(error);
  return res.status(500).json({ error: error.message || '服务器错误' });
}

/** 管理员守卫：已放行返回 true；否则写 403 并返回 false。文案与旧端点逐字一致。 */
export function adminOnly(req, res) {
  if (req.accountability?.admin) return true;
  res.status(403).json({ error: '需要 Directus 管理员权限' });
  return false;
}

/** 路由样板：try/catch + sendError 收敛为一处；返回 true 表示守卫放行。 */
export function route(handler, logger) {
  return async (req, res) => {
    try {
      return await handler(req, res);
    } catch (error) {
      return sendError(res, error, logger);
    }
  };
}

/** 管理员路由：守卫先于 try，与旧端点行为一致（403 不经 sendError）。 */
export function adminRoute(handler, logger) {
  return route(async (req, res) => {
    if (!adminOnly(req, res)) return;
    return handler(req, res);
  }, logger);
}
