import { Readable } from 'node:stream';
import { parseMediaLinks } from './json.js';
import { cleanString, splitCsv } from './content-schema.js';

/**
 * 媒体地址：
 * - 上传默认写 S3/COS（MEDIA_STORAGE）
 * - 读图优先 CDN（MEDIA_CDN_BASE）
 * - 旧的 /assets/{id} 继续兼容
 */

export function getUploadStorage(env = process.env) {
  const explicit = cleanString(env.MEDIA_STORAGE, 32);
  if (explicit) return explicit;

  const locations = splitCsv(env.STORAGE_LOCATIONS);
  if (locations.includes('s3')) return 's3';
  return locations[0] || 'local';
}

function getCdnBase(env = process.env) {
  return cleanString(env.MEDIA_CDN_BASE, 500).replace(/\/+$/, '');
}

function getStorageRoot(env = process.env) {
  return cleanString(env.STORAGE_S3_ROOT || '', 200).replace(/^\/+|\/+$/g, '');
}

function getAssetUrl(env, id) {
  if (!id) return null;
  const base = cleanString(env.PUBLIC_URL, 500).replace(/\/+$/, '');
  return base ? `${base}/assets/${id}` : `/assets/${id}`;
}

function isRemoteStorage(storage) {
  const value = cleanString(storage, 32).toLowerCase();
  return Boolean(value) && value !== 'local';
}

function getMediaKey(env, file) {
  if (!file) return null;
  const disk = cleanString(file.filename_disk, 500);
  const fallback = cleanString(file.id, 100);
  const key = disk || fallback;
  if (!key) return null;

  const root = getStorageRoot(env);
  if (!root) return key;
  return key.startsWith(`${root}/`) ? key : `${root}/${key}`;
}

/** 单个 directus_files 记录 → 公开 CDN 地址；没有 CDN 时回退 /assets/{id} */
export function mediaUrlForFile(env, file) {
  if (!file) return null;
  if (isRemoteStorage(file.storage)) {
    const cdn = getCdnBase(env);
    if (cdn) {
      const key = getMediaKey(env, file);
      if (key) return `${cdn}/${key}`;
    }
  }
  return getAssetUrl(env, file.id);
}

/** 上传管线：readSingleMedia 解析出的单文件写入 Directus Files，返回 id / directus_files 行 / 公开 URL。 */
export async function uploadMediaFile({ database, env, services, getSchema, file }) {
  const filesService = new services.FilesService({
    schema: await getSchema(),
    accountability: null,
  });
  const id = await filesService.uploadOne(Readable.from(file.buffer), {
    filename_download: file.filename,
    type: file.mimeType,
    storage: getUploadStorage(env),
  });
  const fileRow = await database('directus_files').where({ id }).first();
  return { id, fileRow, url: mediaUrlForFile(env, fileRow) };
}

/** 从 /assets/{id} 或 https://host/assets/{id} 里取 file id */
function extractAssetId(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;

  let path = text;
  try {
    path = new URL(text).pathname;
  } catch {
    // 相对路径
  }
  const match = path.match(/\/assets\/([0-9a-fA-F-]{32,40})(?:[/?#.]|$)/);
  return match?.[1] ?? null;
}

async function loadFileMap(database, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const rows = await database('directus_files')
    .whereIn('id', unique)
    .select('id', 'storage', 'filename_disk', 'filename_download', 'type');
  return new Map(rows.map((row) => [row.id, row]));
}

function rewriteLink(env, link, fileMap) {
  if (typeof link !== 'string' || !link.trim()) return link;

  const cdn = getCdnBase(env);
  if (!cdn) return link;

  // 已经是我们的 CDN 域名，保持
  if (link.startsWith(cdn)) return link;

  const id = extractAssetId(link);
  if (!id) return link;

  const file = fileMap.get(id);
  if (!file) return link;

  if (isRemoteStorage(file.storage)) {
    const key = getMediaKey(env, file);
    if (key) return `${cdn}/${key}`;
  }

  // 本地存储 / 迁移未完成：保留原地址，避免裂图
  return link;
}

/** 单条评论/内容的 media_links 转换 */
export async function normalizeMediaLinks(database, env, links) {
  const list = parseMediaLinks(links);
  if (!list.length) return list;

  const ids = list.map(extractAssetId).filter(Boolean);
  if (!ids.length) return list;

  const fileMap = await loadFileMap(database, ids);
  return list.map((link) => rewriteLink(env, link, fileMap));
}

/** 批量转换 rows[key]（默认 media_links），一次 DB 查询 */
export async function normalizeMediaRows(database, env, rows, key = 'media_links') {
  if (!Array.isArray(rows) || !rows.length) return rows ?? [];

  const ids = [];
  for (const row of rows) {
    for (const link of parseMediaLinks(row?.[key])) {
      const id = extractAssetId(link);
      if (id) ids.push(id);
    }
  }
  if (!ids.length) return rows;

  const fileMap = await loadFileMap(database, ids);
  return rows.map((row) => {
    const list = parseMediaLinks(row?.[key]);
    if (!list.length) return row;
    return {
      ...row,
      [key]: list.map((link) => rewriteLink(env, link, fileMap)),
    };
  });
}

/** 内容引擎 entries：data.media 批量转换 */
export async function normalizeEntryMedia(database, env, entries) {
  if (!Array.isArray(entries) || !entries.length) return entries ?? [];

  const ids = [];
  for (const entry of entries) {
    for (const link of parseMediaLinks(entry?.data?.media)) {
      const id = extractAssetId(link);
      if (id) ids.push(id);
    }
  }
  if (!ids.length) return entries;

  const fileMap = await loadFileMap(database, ids);
  for (const entry of entries) {
    const list = parseMediaLinks(entry?.data?.media);
    if (!list.length) continue;
    entry.data = {
      ...(entry.data || {}),
      media: list.map((link) => rewriteLink(env, link, fileMap)),
    };
  }
  return entries;
}
