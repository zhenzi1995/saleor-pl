/**
 * 内容提交限流：PostgreSQL 固定窗口。
 *
 * 按账号全局计数（不区分域名/内容类型），多 Directus 进程与重启共享同一窗口。
 * 表 content_submit_rate_limits 由扩展启动时自动创建。
 */

/**
 * @returns {Promise<{allowed: boolean, remaining: number, retryAfter: number}>}
 */
export async function checkPersistentRateLimit(database, key, { limit, windowMs = 60 * 1000 }) {
  const safeLimit = Math.max(Number(limit) || 1, 1);
  const safeWindow = Math.max(Number(windowMs) || 60 * 1000, 1000);
  const result = await database.raw(
    `INSERT INTO content_submit_rate_limits (limit_key, window_started_at, count)
     VALUES (?, NOW(), 1)
     ON CONFLICT (limit_key) DO UPDATE
       SET count = CASE
             WHEN content_submit_rate_limits.window_started_at <= NOW() - (? * INTERVAL '1 millisecond') THEN 1
             ELSE content_submit_rate_limits.count + 1
           END,
           window_started_at = CASE
             WHEN content_submit_rate_limits.window_started_at <= NOW() - (? * INTERVAL '1 millisecond') THEN NOW()
             ELSE content_submit_rate_limits.window_started_at
           END
     RETURNING count,
               GREATEST(EXTRACT(EPOCH FROM (window_started_at + (? * INTERVAL '1 millisecond') - NOW())), 0) AS retry_after_seconds`,
    [key, safeWindow, safeWindow, safeWindow],
  );
  const row = result.rows?.[0] || {};
  const count = Number(row.count) || 1;
  if (count > safeLimit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.max(Math.ceil(Number(row.retry_after_seconds) || 0), 1),
    };
  }
  return { allowed: true, remaining: safeLimit - count, retryAfter: 0 };
}
