/**
 * 进程内固定窗口限流。
 *
 * 单实例足够挡住脚本刷评论；多实例部署时每个实例独立计数，
 * 需要全局严格限流再换 Redis。这里不引入新服务。
 */

const buckets = new Map();
const MAX_BUCKETS = 5000;

function cleanup(now) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function requestIp(req) {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (forwarded) {
    const first = String(forwarded).split(',')[0].trim();
    if (first) return first;
  }
  return (
    req?.ip ||
    req?.socket?.remoteAddress ||
    req?.connection?.remoteAddress ||
    'unknown'
  );
}

export function rateLimitConfig(env = process.env) {
  const limit = Math.max(Number(env.CONTENT_RATE_LIMIT) || 12, 1);
  const windowMs = Math.max(Number(env.CONTENT_RATE_WINDOW_MS) || 10 * 60 * 1000, 1000);
  return { limit, windowMs };
}

/**
 * @returns {{allowed: boolean, remaining: number, retryAfter: number}}
 */
export function checkRateLimit(key, { limit, windowMs }) {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  cleanup(now);

  if (bucket.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.max(Math.ceil((bucket.resetAt - now) / 1000), 1),
    };
  }
  return {
    allowed: true,
    remaining: Math.max(limit - bucket.count, 0),
    retryAfter: 0,
  };
}

export function rateLimitKey(req, scope, user) {
  const actor = user?.id || requestIp(req);
  return `${scope}:${actor}`;
}
