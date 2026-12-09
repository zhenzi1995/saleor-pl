import { asObject, cleanString } from './content-schema.js';

function normalizeFolder(value) {
  let folder = cleanString(value || '/', 255) || '/';
  if (!folder.startsWith('/')) folder = `/${folder}`;
  folder = folder.replace(/\/{2,}/g, '/');
  if (folder.length > 1 && folder.endsWith('/')) folder = folder.slice(0, -1);
  return folder || '/';
}

function pickRandom(arr) {
  if (!arr?.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

/** 媒体库：按站点/文件夹列出 */
export async function listMediaFiles(
  database,
  { siteKey, folder, search, limit = 60 } = {},
) {
  let q = database('media_files')
    .select('id', 'url', 'type', 'title', 'folder', 'site_key', 'date_created')
    .orderBy('date_created', 'desc')
    .limit(Math.min(Math.max(Number(limit) || 60, 1), 200));

  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  if (folder) q = q.where('folder', normalizeFolder(folder));
  if (search) q = q.where('title', 'ilike', `%${cleanString(search, 120)}%`);
  return q;
}

/** 媒体库已有文件夹（去重） */
export async function listMediaFolders(database, { siteKey } = {}) {
  let q = database('media_files').distinct('folder').orderBy('folder', 'asc');
  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  const rows = await q;
  const folders = rows.map((row) => row.folder || '/');
  // 默认 COS 素材目录
  if (!folders.includes('/Media')) folders.unshift('/Media');
  if (!folders.includes('/')) folders.unshift('/');
  return [...new Set(folders)];
}

export async function insertMediaFile(
  database,
  { url, type = 'image', title, folder = '/Media', siteKey = null },
) {
  const result = await database('media_files')
    .insert({
      url,
      type,
      title: title || null,
      folder: normalizeFolder(folder),
      site_key: siteKey || null,
    })
    .returning(['id', 'url', 'type', 'title', 'folder', 'site_key', 'date_created']);
  return result[0] || null;
}

/** 从媒体文件夹随机抽一张 */
export async function pickRandomMedia(database, { siteKey, folder }) {
  const normalized = normalizeFolder(folder || '/');
  let q = database('media_files').where('folder', normalized);
  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  const row = await q.orderByRaw('random()').first();
  return row?.url || null;
}

/** 文本库列表 */
export async function listTextAssets(
  database,
  { siteKey, folder, search, limit = 100 } = {},
) {
  let q = database('content_text_assets')
    .select('id', 'site_key', 'folder', 'title', 'body', 'enabled', 'date_created', 'date_updated')
    .orderBy('date_updated', 'desc')
    .limit(Math.min(Math.max(Number(limit) || 100, 1), 500));

  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  if (folder) q = q.where('folder', normalizeFolder(folder));
  if (search) {
    const term = `%${cleanString(search, 120)}%`;
    q = q.andWhere(function whereSearch() {
      this.where('title', 'ilike', term).orWhere('body', 'ilike', term);
    });
  }
  return q;
}

export async function listTextFolders(database, { siteKey } = {}) {
  let q = database('content_text_assets').distinct('folder').orderBy('folder', 'asc');
  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  const rows = await q;
  const folders = rows.map((row) => row.folder || '/');
  if (!folders.includes('/')) folders.unshift('/');
  return [...new Set(folders)];
}

export async function upsertTextAsset(
  database,
  { id, siteKey, folder = '/', title, body, enabled = true },
) {
  const payload = {
    site_key: siteKey || null,
    folder: normalizeFolder(folder),
    title: cleanString(title, 255) || null,
    body: String(body ?? ''),
    enabled: enabled !== false,
    date_updated: database.fn.now(),
  };
  if (!payload.body.trim()) {
    throw new Error('文本内容不能为空');
  }
  if (id) {
    await database('content_text_assets').where({ id }).update(payload);
    return database('content_text_assets').where({ id }).first();
  }
  const result = await database('content_text_assets')
    .insert({
      ...payload,
      date_created: database.fn.now(),
    })
    .returning('*');
  return result[0];
}

export async function deleteTextAsset(database, id) {
  await database('content_text_assets').where({ id }).del();
}

/**
 * 从文本库随机抽一段账号名。
 * body 可多行：优先按行拆；否则整段作为一个值。
 */
export async function pickRandomAccountText(database, { siteKey, folder }) {
  const normalized = normalizeFolder(folder || '/');
  const row = await database('content_text_assets')
    .where({ folder: normalized, enabled: true })
    .andWhere(function whereSite() {
      if (siteKey) this.where('site_key', siteKey).orWhereNull('site_key');
    })
    .orderByRaw('random()')
    .first();
  if (!row?.body) return null;
  const lines = String(row.body)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return pickRandom(lines.length ? lines : [String(row.body).trim()]);
}

/** 时间抖动：now - random([minSec, maxSec]) */
export function jitteredTimestamp({ minSec = 3600, maxSec = 86400 } = {}) {
  const min = Math.max(0, Number(minSec) || 0);
  const max = Math.max(min, Number(maxSec) || min);
  const offset = min + Math.floor(Math.random() * (max - min + 1));
  return new Date(Date.now() - offset * 1000).toISOString();
}

export { normalizeFolder, asObject };
