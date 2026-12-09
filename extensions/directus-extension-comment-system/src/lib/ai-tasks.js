import { generateComment, generateSummaries } from './ai.js';
import { ensureAiUserPool, pickRandomAiUser } from './ai-users.js';
import { defaultLangForChannel, pickLangForChannel } from './channel-lang.js';
import { ensureChannelTable } from './comment-table.js';
import { parseJsonArray } from './json.js';
import { getAppSettings } from './settings.js';
import { resolveSkusForCommentChannel } from './saleor-sync.js';
import { mirrorLegacyCommentToEntries } from './content-review.js';
import { deleteMirroredEntries } from './content-store.js';

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/** 每个 SKU 稳定目标评论数（2～25），各商品互不相同 */
function targetCommentCountForSku(sku) {
  const seed = hashString(String(sku));
  return 2 + (seed % 24);
}

/**
 * 解析 ai_comment_channel_slug 为渠道列表。
 * 支持：单个 "eu-market"、逗号分隔 "jp-market,eu-market"、
 * 显式语言 "jp-market:ja,eu-market:de"（显式时固定该语言，不随机）。
 */
function parseChannelTargets(raw) {
  if (!raw) return [];
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [slug, langPart] = entry.split(':').map((x) => x.trim());
      const langPinned = Boolean(langPart);
      return {
        slug,
        lang: langPart || defaultLangForChannel(slug),
        langPinned,
      };
    });
}

async function resolveDefaultSlug(database) {
  const first = await database('channels').orderBy('date_created', 'asc').first();
  return first?.slug ?? null;
}

async function countProductComments(database, table, productId) {
  const result = await database.raw(
    `SELECT COUNT(*)::int AS count FROM "${table}" WHERE product_id = ?`,
    [productId],
  );
  return result.rows?.[0]?.count ?? 0;
}

async function insertOneAiComment(
  database,
  env,
  table,
  productId,
  sku,
  channelSlug,
  langPinned,
  pinnedLang,
  aiUsers,
  recentUserIds,
  logger,
) {
  const lang = langPinned ? pinnedLang : pickLangForChannel(channelSlug);
  const content = await generateComment(database, sku, lang);
  const rating = Math.floor(Math.random() * 4) + 7;
  const aiUser = pickRandomAiUser(aiUsers, recentUserIds);
  if (!aiUser) return false;

  recentUserIds.push(aiUser.id);
  if (recentUserIds.length > 5) recentUserIds.shift();

  const result = await database.raw(
    `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links, lang)
     VALUES (?, ?, ?, ?, '[]'::jsonb, ?)
     RETURNING id, rating, content, media_links, lang, status, date_created`,
    [productId, aiUser.id, rating, content, lang],
  );
  const row = result.rows?.[0];
  if (row) {
    await mirrorLegacyCommentToEntries(database, env, logger, {
      channelSlug,
      productSku: sku,
      user: aiUser,
      row,
    });
  }
  return true;
}

async function trimProductComments(database, table, productId, removeCount) {
  if (removeCount <= 0) return 0;
  const result = await database.raw(
    `DELETE FROM "${table}"
     WHERE id IN (
       SELECT id FROM "${table}"
       WHERE product_id = ?
       ORDER BY random()
       LIMIT ?
     )
     RETURNING id`,
    [productId, removeCount],
  );
  const removed = result.rows?.length ?? 0;
  await deleteMirroredEntries(database, (result.rows ?? []).map((r) => r.id));
  return removed;
}

export async function runDailyAiComments(database, logger, env = process.env) {
  const settings = await getAppSettings(database);
  if (!settings.ai_comment_enabled) {
    return { ok: false, generated: 0, reason: 'AI 评论功能未启用' };
  }

  const skus = parseJsonArray(settings.ai_comment_skus);
  if (!skus.length) {
    return { ok: false, generated: 0, reason: '未配置 AI Comment Skus' };
  }

  let targets = parseChannelTargets(settings.ai_comment_channel_slug);
  if (!targets.length) {
    const slug = await resolveDefaultSlug(database);
    if (slug) {
      targets = [{ slug, lang: defaultLangForChannel(slug), langPinned: false }];
    }
  }
  if (!targets.length) {
    logger?.warn?.('没有渠道，跳过 AI 评论任务');
    return { ok: false, generated: 0, reason: '没有可用渠道' };
  }

  const aiUsers = await ensureAiUserPool(database);
  if (!aiUsers.length) {
    logger?.warn?.('没有 AI 用户，跳过 AI 评论任务');
    return { ok: false, generated: 0, reason: '没有 AI 用户（请在「用户」里勾选 AI 用户）' };
  }
  const products = await database('products').whereIn('sku', skus).select('id', 'sku');
  const productMap = new Map(products.map((p) => [p.sku, p.id]));

  const count = Math.max(Number(settings.ai_comment_daily_count) || 10, 1);

  let generated = 0;
  const perChannel = [];
  const recentUserIds = [];

  for (const { slug, lang: pinnedLang, langPinned } of targets) {
    let table;
    try {
      table = await ensureChannelTable(database, slug);
    } catch (e) {
      logger?.warn?.(`渠道 ${slug} 不存在或评论表未初始化，跳过`);
      continue;
    }

    const channelSkus = await resolveSkusForCommentChannel(database, env, slug);
    const validSkus = channelSkus.filter((sku) => productMap.has(sku));
    if (!validSkus.length) {
      logger?.warn?.(`渠道 ${slug} 无可用 SKU（Saleor 与产品表）`);
      continue;
    }

    let channelGenerated = 0;
    for (let i = 0; i < count; i += 1) {
      const sku = pickRandom(validSkus);
      const inserted = await insertOneAiComment(
        database,
        env,
        table,
        productMap.get(sku),
        sku,
        slug,
        langPinned,
        pinnedLang,
        aiUsers,
        recentUserIds,
        logger,
      );
      if (!inserted) continue;
      generated += 1;
      channelGenerated += 1;
      logger?.info?.(`AI 评论已生成 [${slug}]: ${sku}`);
    }
    perChannel.push({ slug, lang: langPinned ? pinnedLang : 'random', count: channelGenerated });
  }

  return { ok: true, generated, channels: perChannel };
}

function dedupeTargetsBySlug(targets) {
  const seen = new Map();
  for (const target of targets) {
    if (!seen.has(target.slug)) seen.set(target.slug, target);
  }
  return [...seen.values()];
}

async function removeOrphanChannelComments(database, env, channelSlug, logger) {
  const channelSkus = await resolveSkusForCommentChannel(database, env, channelSlug);
  const allowed = new Set(channelSkus);
  if (!allowed.size) return 0;

  let table;
  try {
    table = await ensureChannelTable(database, channelSlug);
  } catch {
    return 0;
  }

  const products = await database('products').select('id', 'sku');
  const orphanIds = products.filter((p) => !allowed.has(p.sku)).map((p) => p.id);
  if (!orphanIds.length) return 0;

  const placeholders = orphanIds.map(() => '?').join(',');
  const result = await database.raw(
    `DELETE FROM "${table}" WHERE product_id IN (${placeholders}) RETURNING id`,
    orphanIds,
  );
  const removed = result.rows?.length ?? 0;
  if (removed > 0) {
    logger?.info?.(`渠道 ${channelSlug} 已清理非本渠道商品评论 ${removed} 条`);
  }
  return removed;
}

/**
 * 将各 SKU 评论数调整到稳定随机目标（2～25），解决「全部一样」的平分问题。
 */
export async function rebalanceAiCommentCounts(database, logger, env = process.env) {
  const settings = await getAppSettings(database);
  const skus = parseJsonArray(settings.ai_comment_skus);
  if (!skus.length) {
    return { ok: false, reason: '未配置 AI Comment Skus' };
  }

  let targets = parseChannelTargets(settings.ai_comment_channel_slug);
  if (!targets.length) {
    const slug = await resolveDefaultSlug(database);
    if (slug) {
      targets = [{ slug, lang: defaultLangForChannel(slug), langPinned: false }];
    }
  }
  if (!targets.length) {
    return { ok: false, reason: '没有可用渠道' };
  }

  const aiUsers = await ensureAiUserPool(database);
  if (!aiUsers.length) {
    return { ok: false, reason: '没有 AI 用户' };
  }

  const products = await database('products').select('id', 'sku');
  const productMap = new Map(products.map((p) => [p.sku, p.id]));

  const recentUserIds = [];
  const details = [];
  let added = 0;
  let removed = 0;
  let orphansRemoved = 0;

  for (const { slug, lang: pinnedLang, langPinned } of dedupeTargetsBySlug(targets)) {
    orphansRemoved += await removeOrphanChannelComments(database, env, slug, logger);

    let table;
    try {
      table = await ensureChannelTable(database, slug);
    } catch {
      continue;
    }

    const channelSkus = await resolveSkusForCommentChannel(database, env, slug);
    const validSkus = channelSkus.filter((sku) => productMap.has(sku));
    if (!validSkus.length) continue;

    for (const sku of validSkus) {
      const productId = productMap.get(sku);
      const target = targetCommentCountForSku(sku);
      const current = await countProductComments(database, table, productId);

      if (current > target) {
        const deleted = await trimProductComments(database, table, productId, current - target);
        removed += deleted;
        details.push({ slug, sku, before: current, after: current - deleted, target });
        continue;
      }

      if (current < target) {
        let after = current;
        for (let i = current; i < target; i += 1) {
          const inserted = await insertOneAiComment(
            database,
            table,
            productId,
            sku,
            slug,
            langPinned,
            pinnedLang,
            aiUsers,
            recentUserIds,
          );
          if (!inserted) break;
          added += 1;
          after += 1;
        }
        details.push({ slug, sku, before: current, after, target });
        continue;
      }

      details.push({ slug, sku, before: current, after: current, target });
    }
  }

  logger?.info?.(`评论数 rebalance 完成：新增 ${added}，删除 ${removed}，清理非本渠道 ${orphansRemoved}`);
  return { ok: true, added, removed, orphansRemoved, products: details.length, details };
}

async function collectProductLangs(database, productId, channels) {
  const langs = new Set(['zh', 'en']);

  for (const { slug } of channels) {
    const table = await ensureChannelTable(database, slug).catch(() => null);
    if (!table) continue;

    const langRows = await database.raw(
      `SELECT DISTINCT lang FROM "${table}" WHERE product_id = ? AND lang IS NOT NULL`,
      [productId],
    );
    for (const row of langRows.rows ?? []) {
      if (!row.lang) continue;
      langs.add(String(row.lang).split('-')[0]);
    }
  }

  return [...langs];
}

export async function runSummaryTasks(database, logger) {
  const settings = await getAppSettings(database);
  if (!settings.ai_summary_enabled) return;

  const channels = await database('channels').select('slug');
  const products = await database('products').select('id', 'sku');

  for (const product of products) {
    let totalRating = 0;
    let totalCount = 0;
    const samples = [];

    for (const { slug } of channels) {
      const table = await ensureChannelTable(database, slug).catch(() => null);
      if (!table) continue;

      const statRows = await database.raw(
        `SELECT AVG(rating)::float AS avg_rating, COUNT(*)::int AS count
         FROM "${table}" WHERE product_id = ?`,
        [product.id],
      );
      const stat = statRows.rows?.[0];
      if (!stat?.count) continue;

      totalRating += Number(stat.avg_rating) * Number(stat.count);
      totalCount += Number(stat.count);

      const commentRows = await database.raw(
        `SELECT content FROM "${table}" WHERE product_id = ?
         ORDER BY date_created DESC LIMIT 5`,
        [product.id],
      );
      samples.push(...(commentRows.rows ?? []).map((r) => r.content));
    }

    if (!totalCount) continue;

    const avgScore = Math.round((totalRating / totalCount) * 10) / 10;
    const langs = await collectProductLangs(database, product.id, channels);
    const existing = await database('ai_summaries')
      .where({ product_id: product.id })
      .first();
    const summariesByLang = {};

    if (existing?.summaries) {
      let parsed = existing.summaries;
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed);
        } catch {
          parsed = null;
        }
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        Object.assign(summariesByLang, parsed);
      }
    }

    for (const lang of langs) {
      summariesByLang[lang] = await generateSummaries(
        database,
        avgScore,
        samples.slice(0, 10),
        lang,
      );
    }

    if (existing) {
      await database('ai_summaries')
        .where({ id: existing.id })
        .update({
          avg_score: avgScore,
          summaries: JSON.stringify(summariesByLang),
          date_updated: new Date(),
        });
    } else {
      await database('ai_summaries').insert({
        product_id: product.id,
        avg_score: avgScore,
        summaries: JSON.stringify(summariesByLang),
      });
    }
  }

  logger?.info?.('AI 摘要任务完成');
}

export async function runSummaryTasksIfDue(database, logger, summaryRunMarks) {
  const settings = await getAppSettings(database);
  if (!settings.ai_summary_enabled) return;

  const times = parseJsonArray(settings.ai_summary_times, ['09:00', '18:00']);
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const mark = `${now.toISOString().slice(0, 10)} ${hh}:${mm}`;

  for (const time of times) {
    if (time === `${hh}:${mm}` && !summaryRunMarks.has(`${mark}:${time}`)) {
      summaryRunMarks.add(`${mark}:${time}`);
      await runSummaryTasks(database, logger);
    }
  }

  if (summaryRunMarks.size > 200) summaryRunMarks.clear();
}
