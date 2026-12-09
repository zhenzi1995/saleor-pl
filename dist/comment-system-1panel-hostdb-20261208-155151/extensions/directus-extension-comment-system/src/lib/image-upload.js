import Busboy from 'busboy';

export const UPLOAD_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

export function httpUploadError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/** 解析 multipart，只收一张图片（类型/大小受限），返回内存 Buffer */
export function readSingleImage(req) {
  return new Promise((resolve, reject) => {
    const busboy = Busboy({
      headers: req.headers,
      limits: { files: 1, fileSize: UPLOAD_MAX_BYTES },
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
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('limit', () => {
        failure = httpUploadError(400, '文件过大（最大 5MB）');
      });
      stream.on('end', () => {
        if (!failure) {
          found = {
            buffer: Buffer.concat(chunks),
            mimeType: info.mimeType,
            filename: String(info.filename || 'review.jpg').slice(0, 120),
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
