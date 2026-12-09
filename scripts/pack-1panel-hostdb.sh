#!/usr/bin/env bash
# 打包 1Panel 部署包（连接宿主机 PG/Valkey，不含 node_modules）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${ROOT}/dist"
STAMP="$(date +%Y%m%d-%H%M%S)"
PKG_NAME="comment-system-1panel-hostdb-${STAMP}"
STAGE="${OUT_DIR}/${PKG_NAME}"
ZIP_FILE="${OUT_DIR}/${PKG_NAME}.zip"

echo "→ 构建扩展（可选，服务器 Docker 构建时也会执行）..."
if [[ -d "${ROOT}/extensions/directus-extension-comment-system/node_modules" ]]; then
  (cd "${ROOT}/extensions/directus-extension-comment-system" && npm run build)
else
  echo "  跳过本地构建（无 node_modules，将在服务器镜像构建时编译）"
fi

echo "→ 清理旧打包目录..."
rm -rf "${STAGE}"
mkdir -p "${STAGE}/database" "${STAGE}/scripts"
mkdir -p "${STAGE}/extensions/directus-extension-comment-system"

echo "→ 复制部署文件..."
cp "${ROOT}/docker-compose.1panel-hostdb.yml" "${STAGE}/docker-compose.yml"
cp "${ROOT}/Dockerfile" "${STAGE}/Dockerfile"
cp "${ROOT}/Dockerfile.setup" "${STAGE}/Dockerfile.setup"
cp "${ROOT}/.dockerignore" "${STAGE}/.dockerignore"
cp "${ROOT}/database/init.sql" "${STAGE}/database/init.sql"
cp "${ROOT}/database/grant-public-files.sql" "${STAGE}/database/grant-public-files.sql"
cp "${ROOT}/database/migrate-prod.sql" "${STAGE}/database/migrate-prod.sql"
cp "${ROOT}/database/migrate-content-engine.sql" "${STAGE}/database/migrate-content-engine.sql"
cp "${ROOT}/database/migrate-content-phase6.sql" "${STAGE}/database/migrate-content-phase6.sql"
cp "${ROOT}/scripts/setup-collections.mjs" "${STAGE}/scripts/setup-collections.mjs"
cp "${ROOT}/scripts/seed-content-engine.mjs" "${STAGE}/scripts/seed-content-engine.mjs"
cp "${ROOT}/scripts/migrate-media-to-s3.mjs" "${STAGE}/scripts/migrate-media-to-s3.mjs"
cp "${ROOT}/scripts/migrate-reviews-to-entries.mjs" "${STAGE}/scripts/migrate-reviews-to-entries.mjs"
cp "${ROOT}/scripts/verify-content-phase6.mjs" "${STAGE}/scripts/verify-content-phase6.mjs"
cp "${ROOT}/scripts/package.json" "${STAGE}/scripts/package.json"
cp "${ROOT}/scripts/package-lock.json" "${STAGE}/scripts/package-lock.json" 2>/dev/null || true
cp "${ROOT}/.env.1panel-hostdb.example" "${STAGE}/.env.example"

rsync -a \
  --exclude 'node_modules' \
  --exclude 'dist' \
  "${ROOT}/extensions/directus-extension-comment-system/" \
  "${STAGE}/extensions/directus-extension-comment-system/"

cat > "${STAGE}/README-1PANEL.txt" <<'EOF'
评论系统 — 1Panel 部署包（连接宿主机数据库版）
============================================

前置（已在服务器完成则跳过）：
  - 1Panel PostgreSQL 已建库 comment_system，并已导入 database/init.sql
  - 1Panel Valkey 可用，PG/Valkey 都在 1panel-network

更新部署（已有环境）：
  1. 解压覆盖到 /opt/comment-system（保留原 .env）
  2. cd /opt/comment-system
  3. docker compose up -d --build
     或 1Panel → 容器 → 编排 → 重新构建 → 启动
  4. 已有库升级依次执行（幂等）：
       database/migrate-prod.sql
       database/migrate-content-engine.sql
       database/migrate-content-phase6.sql
  5. 评论图片需公开读时执行 database/grant-public-files.sql
  6. 可选：node scripts/migrate-reviews-to-entries.mjs --dry-run
            node scripts/verify-content-phase6.mjs

首次部署：
  1. 解压到 /opt/comment-system
  2. 复制 .env.example 为 .env，填写 PG/Valkey/域名/管理员密码
  3. docker compose up -d --build
  4. 1Panel 网站 → 反向代理到 127.0.0.1:DIRECTUS_PORT（默认 18055）
  5. PUBLIC_URL 必须与浏览器 HTTPS 地址一致

容器：
  comment-system-directus  主服务
  comment-system-setup     初始化（跑完 Exited 正常）
  数据在 1Panel PostgreSQL；上传文件在卷 comment_system_uploads

管理后台：https://你的域名/admin
EOF

echo "→ 压缩 zip..."
mkdir -p "${OUT_DIR}"
rm -f "${ZIP_FILE}"
(
  cd "${OUT_DIR}"
  zip -rq "${PKG_NAME}.zip" "${PKG_NAME}"
)

echo ""
echo "✓ 打包完成"
echo "  目录: ${STAGE}"
echo "  压缩: ${ZIP_FILE}"
echo ""
echo "服务器更新："
echo "  scp ${ZIP_FILE} root@服务器:/opt/"
echo "  ssh root@服务器 'cd /opt/comment-system && unzip -o ../${PKG_NAME}.zip -d /tmp && rsync -a /tmp/${PKG_NAME}/ ./ && docker compose up -d --build'"
