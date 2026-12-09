# 构建评论系统 Directus 扩展（镜像内完成，宿主机无需 npm）
FROM node:20-alpine AS ext-build
WORKDIR /build
COPY extensions/directus-extension-comment-system/package.json extensions/directus-extension-comment-system/package-lock.json* ./
RUN npm ci --omit=dev 2>/dev/null || npm install --omit=dev
COPY extensions/directus-extension-comment-system/ ./
RUN npm install --include=dev && npm run build

FROM directus/directus:11
USER root
COPY --from=ext-build /build/dist /directus/extensions/directus-extension-comment-system/dist
COPY extensions/directus-extension-comment-system/package.json /directus/extensions/directus-extension-comment-system/package.json
RUN mkdir -p /directus/uploads && chown -R node:node /directus/extensions /directus/uploads
USER node
