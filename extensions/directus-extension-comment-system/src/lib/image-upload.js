import Busboy from 'busboy';
import { ContentError } from './content-error.js';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/ogg'];
const UPLOAD_ALLOWED_TYPES = [...IMAGE_TYPES, ...VIDEO_TYPES];
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
const UPLOAD_MAX_BYTES = Math.max(IMAGE_MAX_BYTES, VIDEO_MAX_BYTES);

function httpUploadError(status, message) {
  return new ContentError(status, message);
}

/** 解析 multipart，只收一个图片或视频（类型/大小受限），返回内存 Buffer */
export function readSingleMedia(req) {
  return new Promise((resolve, reject) => {
    const busboy = Busboy({
      headers: req.headers,
      limits: { files: 1, fileSize: UPLOAD_MAX_BYTES },
      // 浏览器 multipart 文件名是 UTF-8；busboy 默认按 latin1 解析，中文/emoji 会乱码。
      defParamCharset: 'utf8',
    });
    let found = null;
    let failure = null;

    busboy.on('file', (field, stream, info) => {
      if (field !== 'file') {
        stream.resume();
        return;
      }
      if (!UPLOAD_ALLOWED_TYPES.includes(info.mimeType)) {
        failure = httpUploadError(400, '不支持的文件类型');
        stream.resume();
        return;
      }
      const isVideo = VIDEO_TYPES.includes(info.mimeType);
      const limitBytes = isVideo ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES;
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('limit', () => {
        failure = httpUploadError(
          400,
          isVideo ? '视频过大（最大 50MB）' : '图片过大（最大 5MB）',
        );
      });
      stream.on('end', () => {
        if (!failure) {
          const buffer = Buffer.concat(chunks);
          if (buffer.length > limitBytes) {
            failure = httpUploadError(
              400,
              isVideo ? '视频过大（最大 50MB）' : '图片过大（最大 5MB）',
            );
            return;
          }
          found = {
            buffer,
            mimeType: info.mimeType,
            mediaKind: isVideo ? 'video' : 'image',
            filename: String(info.filename || (isVideo ? 'video.mp4' : 'review.jpg')).slice(0, 120),
          };
        }
      });
    });
    busboy.on('error', reject);
    busboy.on('close', () => {
      if (failure) return reject(failure);
      if (!found) return reject(httpUploadError(400, '缺少 file 字段'));
      resolve(found);
    });
    req.pipe(busboy);
  });
}

/** @deprecated 旧名字兼容；现在也允许视频。 */
export const readSingleImage = readSingleMedia;
