import { Readable } from 'node:stream';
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
