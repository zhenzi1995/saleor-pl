import { ContentError } from './content-error.js';
import { DEFAULT_SITE_KEY, defaultSiteKey, normalizeDomain } from './content-schema.js';

/**
 * 后台删除前检查与安全处理。
 *
 * 规则（2026-12-22 方案）：有内容的类型/字段/站点禁止删除，不提供强制删除。
 * 类型删除必须同时清掉遗留 content_fields.type_id，避免共享字段被外键级联误删。
 */

export const PROTECTED_TYPE_KEYS = new Set([
  'product_review',
  'product_summary',
  'merchant_profile',
]);

async function count(query, alias = 'count') {
  const row = await query.count({ [alias]: '*' }).first();
  return Number(row?.[alias] ?? 0) || 0;
}

export async function contentTypeDeletionImpact(database, typeId) {
  const type = await database('content_types').where({ id: typeId }).first();
  if (!type) return null;

  const [entries, slots, jobs, runs, bindings, legacyFields] = await Promise.all([
    count(database('content_entries').where({ type_id: typeId })),
    count(database('content_slots').where({ type_id: typeId })),
    count(database('content_ai_jobs').where({ type_id: typeId })),
    count(
      database('content_ai_runs').whereIn(
        'job_id',
        database('content_ai_jobs').select('id').where({ type_id: typeId }),
      ),
    ),
    count(database('content_type_fields').where({ type_id: typeId })),
    count(database('content_fields').where({ type_id: typeId })),
  ]);

  const reasons = [];
  if (PROTECTED_TYPE_KEYS.has(type.key)) reasons.push('内置类型不能删除，只能停用');
  if (entries > 0) reasons.push(`该类型有 ${entries} 条内容，禁止删除（请停用）`);

  return {
    target: 'type',
    id: type.id,
    key: type.key,
    name: type.name,
    blocked: reasons.length > 0,
    reasons,
    counts: {
      entries,
      slots,
      aiJobs: jobs,
      aiRuns: runs,
      bindings,
      legacyFields,
    },
  };
}

export async function deleteContentType(database, typeId) {
  const impact = await contentTypeDeletionImpact(database, typeId);
  if (!impact) throw new ContentError(404, '内容类型不存在');
  if (impact.blocked) throw new ContentError(409, impact.reasons.join('；'));

  await database.transaction(async (trx) => {
    const row = await trx('content_types').where({ id: typeId }).first();
    if (!row) throw new ContentError(404, '内容类型不存在');
    const entries = await count(trx('content_entries').where({ type_id: typeId }));
    if (entries > 0) throw new ContentError(409, `该类型有 ${entries} 条内容，禁止删除`);
    if (PROTECTED_TYPE_KEYS.has(row.key)) throw new ContentError(409, '内置类型不能删除');
    // 关键：content_fields.type_id 是遗留外键，直接删类型会级联删字段定义。
    // 先解除遗留归属，保留可复用字段，再让类型删除清掉绑定表/内容位/任务。
    await trx('content_fields').where({ type_id: typeId }).update({ type_id: null });
    await trx('content_types').where({ id: typeId }).del();
  });

  return impact;
}

export async function fieldDeletionImpact(database, fieldId) {
  const field = await database('content_fields').where({ id: fieldId }).first();
  if (!field) return null;

  const [bindings, contentValues, aiJobs] = await Promise.all([
    count(database('content_type_fields').where({ field_id: fieldId })),
    count(
      database('content_entries').whereRaw('jsonb_exists(data, ?)', [field.key]),
    ),
    count(
      database('content_ai_jobs').whereRaw(
        "field_config::text LIKE ?",
        [`%"${String(field.key).replace(/"/g, '\\"')}"%`],
      ),
    ),
  ]);

  const reasons = [];
  if (field.is_system || field.key === 'account') reasons.push('系统字段不能删除');
  if (bindings > 0) reasons.push(`字段仍绑定在 ${bindings} 个类型上，请先解除绑定`);
  if (contentValues > 0) reasons.push(`有 ${contentValues} 条内容仍包含该字段，禁止删除`);

  return {
    target: 'field',
    id: field.id,
    key: field.key,
    label: field.label,
    blocked: reasons.length > 0,
    reasons,
    counts: {
      bindings,
      contentValues,
      aiJobs,
    },
  };
}

export async function deleteContentField(database, fieldId) {
  const impact = await fieldDeletionImpact(database, fieldId);
  if (!impact) throw new ContentError(404, '内容字段不存在');
  if (impact.blocked) throw new ContentError(409, impact.reasons.join('；'));
  await database.transaction(async (trx) => {
    const row = await trx('content_fields').where({ id: fieldId }).first();
    if (!row) throw new ContentError(404, '内容字段不存在');
    if (row.is_system || row.key === 'account') throw new ContentError(409, '系统字段不能删除');
    const bindings = await count(trx('content_type_fields').where({ field_id: fieldId }));
    if (bindings > 0) throw new ContentError(409, '字段仍绑定在内容类型上');
    const values = await count(trx('content_entries').whereRaw('jsonb_exists(data, ?)', [row.key]));
    if (values > 0) throw new ContentError(409, '字段仍被内容使用');
    await trx('content_fields').where({ id: fieldId }).del();
  });
  return impact;
}

export async function siteDeletionImpact(database, env, siteId) {
  const site = await database('sites').where({ id: siteId }).first();
  if (!site) return null;

  const domain = normalizeDomain(site.domain || '');
  const entryQuery = database('content_entries').where(function whereSiteEntries() {
    this.where('site_key', site.key);
    if (domain) this.orWhere('domain', domain);
  });

  const [entries, slots, channels, textAssets, mediaFiles, aiJobs, siteTypes] = await Promise.all([
    count(entryQuery),
    count(database('content_slots').where({ site_key: site.key })),
    count(database('site_channels').where({ site_key: site.key })),
    count(database('content_text_assets').where({ site_key: site.key })),
    count(database('media_files').where({ site_key: site.key })),
    count(database('content_ai_jobs').where({ site_key: site.key })),
    count(database('content_types').where({ site_key: site.key })),
  ]);

  const reasons = [];
  if (site.key === defaultSiteKey(env) || site.key === DEFAULT_SITE_KEY) {
    reasons.push('默认主站点不能删除，只能停用');
  }
  if (entries > 0) reasons.push(`该站点有 ${entries} 条内容，禁止删除（请停用）`);
  if (textAssets > 0) reasons.push(`该站点有 ${textAssets} 条文本库内容，禁止删除`);
  if (mediaFiles > 0) reasons.push(`该站点有 ${mediaFiles} 个媒体文件，禁止删除`);
  if (aiJobs > 0) reasons.push(`该站点仍绑定 ${aiJobs} 个 AI 任务，请先处理任务`);
  if (siteTypes > 0) reasons.push(`该站点仍关联 ${siteTypes} 个站点级内容类型，请先迁移`);

  return {
    target: 'site',
    id: site.id,
    key: site.key,
    name: site.name,
    blocked: reasons.length > 0,
    reasons,
    counts: {
      entries,
      slots,
      channels,
      textAssets,
      mediaFiles,
      aiJobs,
      siteTypes,
    },
  };
}

export async function deleteContentSite(database, env, siteId) {
  const impact = await siteDeletionImpact(database, env, siteId);
  if (!impact) throw new ContentError(404, '站点不存在');
  if (impact.blocked) throw new ContentError(409, impact.reasons.join('；'));

  await database.transaction(async (trx) => {
    const site = await trx('sites').where({ id: siteId }).first();
    if (!site) throw new ContentError(404, '站点不存在');
    if (site.key === defaultSiteKey(env) || site.key === DEFAULT_SITE_KEY) {
      throw new ContentError(409, '默认主站点不能删除');
    }
    const entries = await count(
      trx('content_entries').where(function whereSiteEntries() {
        this.where('site_key', site.key);
        const domain = normalizeDomain(site.domain || '');
        if (domain) this.orWhere('domain', domain);
      }),
    );
    if (entries > 0) throw new ContentError(409, '站点仍有内容，禁止删除');
    await trx('sites').where({ id: siteId }).del();
  });

  return impact;
}

/** 从 /assets/{id} 取 Directus 文件 ID。 */
function extractAssetId(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  try {
    const pathname = new URL(text).pathname;
    const match = pathname.match(/\/assets\/([0-9a-fA-F-]{32,40})(?:[/?#.]|$)/);
    return match?.[1] || null;
  } catch {
    const match = text.match(/\/assets\/([0-9a-fA-F-]{32,40})(?:[/?#.]|$)/);
    return match?.[1] || null;
  }
}

function baseName(value) {
  try {
    return new URL(value).pathname.split('/').filter(Boolean).pop() || '';
  } catch {
    return String(value || '').split(/[?#]/)[0].split('/').filter(Boolean).pop() || '';
  }
}

/** 旧 media_files 没有 file_id：优先按 URL 里的 /assets/{id}，否则按文件名回查 Directus。 */
export async function resolveMediaDirectusFile(database, row) {
  if (!row) return null;
  if (row.file_id) {
    const byId = await database('directus_files').where({ id: row.file_id }).first();
    if (byId) return byId;
  }
  const assetId = extractAssetId(row.url);
  if (assetId) {
    const byId = await database('directus_files').where({ id: assetId }).first();
    if (byId) return byId;
  }
  const name = baseName(row.url);
  if (!name) return null;
  const byName = await database('directus_files')
    .where({ filename_disk: name })
    .orWhere({ filename_download: name })
    .first();
  if (byName) return byName;
  const idPart = name.replace(/\.[a-z0-9]+$/i, '');
  if (/^[0-9a-fA-F-]{32,40}$/.test(idPart)) {
    return (await database('directus_files').where({ id: idPart }).first()) || null;
  }
  return null;
}

function mediaReferenceVariants(row, file) {
  const variants = new Set();
  if (row?.url) variants.add(String(row.url));
  if (row?.file_id) variants.add(String(row.file_id));
  if (file?.id) {
    variants.add(String(file.id));
    variants.add(`/assets/${file.id}`);
  }
  if (file?.filename_disk) variants.add(String(file.filename_disk));
  return [...variants].filter(Boolean);
}

async function mediaReferenceCount(database, variants) {
  if (!variants.length) return 0;
  const matchAny = function matchAnyVariant() {
    variants.forEach((variant, index) => {
      const method = index === 0 ? 'whereRaw' : 'orWhereRaw';
      this[method]('data::text LIKE ?', [`%${variant}%`]);
    });
  };
  const matchTextField = function matchAnyVariant() {
    variants.forEach((variant, index) => {
      const method = index === 0 ? 'whereRaw' : 'orWhereRaw';
      this[method]('body LIKE ?', [`%${variant}%`]);
    });
  };
  // 每条内容/文本只计一次，避免同一 URL 被 ID、路径等多个变体重复匹配。
  const [entries, texts] = await Promise.all([
    count(database('content_entries').where(matchAny)),
    count(database('content_text_assets').where(matchTextField)),
  ]);
  return entries + texts;
}

export async function mediaDeletionImpact(database, mediaId) {
  const row = await database('media_files').where({ id: mediaId }).first();
  if (!row) return null;
  const file = await resolveMediaDirectusFile(database, row);
  const variants = mediaReferenceVariants(row, file);
  const references = variants.length ? await mediaReferenceCount(database, variants) : 0;
  const otherLibraryRows = await queryOtherMediaRows(database, mediaId, row, file);

  const reasons = [];
  if (references > 0) reasons.push(`媒体仍被 ${references} 处内容引用，禁止删除`);
  if (otherLibraryRows > 0) reasons.push(`同一文件仍被媒体库 ${otherLibraryRows} 条记录使用`);

  return {
    target: 'media',
    id: row.id,
    url: row.url,
    title: row.title,
    type: row.type,
    fileId: file?.id || row.file_id || null,
    fileFound: Boolean(file),
    fileIdStored: Boolean(row.file_id),
    blocked: reasons.length > 0,
    reasons,
    counts: {
      contentReferences: references,
      otherLibraryRows,
    },
  };
}

async function queryOtherMediaRows(database, mediaId, row, file) {
  const query = database('media_files').whereNot('id', mediaId);
  if (row.file_id || file?.id) {
    query.andWhere(function sameFile() {
      this.where('file_id', row.file_id || file.id);
      if (row.url) this.orWhere('url', row.url);
    });
  } else if (row.url) {
    query.where('url', row.url);
  } else {
    return 0;
  }
  return count(query);
}
