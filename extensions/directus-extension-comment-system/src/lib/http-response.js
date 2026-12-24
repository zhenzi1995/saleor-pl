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
