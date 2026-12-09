#!/usr/bin/env bash
# 打包 1Panel Compose 部署包（不含 node_modules，无需宿主机 npm）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${ROOT}/dist"
STAMP="$(date +%Y%m%d-%H%M%S)"
PKG_NAME="comment-system-1panel-${STAMP}"
STAGE="${OUT_DIR}/${PKG_NAME}"
ZIP_FILE="${OUT_DIR}/${PKG_NAME}.zip"

echo "→ 清理旧打包目录..."
rm -rf "${STAGE}"
mkdir -p "${STAGE}/database"
mkdir -p "${STAGE}/scripts"
mkdir -p "${STAGE}/extensions/directus-extension-comment-system/src/lib"

echo "→ 复制部署文件..."
cp "${ROOT}/docker-compose.1panel.yml" "${STAGE}/docker-compose.yml"
cp "${ROOT}/Dockerfile" "${STAGE}/Dockerfile"
cp "${ROOT}/Dockerfile.setup" "${STAGE}/Dockerfile.setup"
cp "${ROOT}/.dockerignore" "${STAGE}/.dockerignore"
cp "${ROOT}/database/init.sql" "${STAGE}/database/init.sql"
cp "${ROOT}/database/migrate-prod.sql" "${STAGE}/database/migrate-prod.sql"
cp "${ROOT}/database/migrate-content-engine.sql" "${STAGE}/database/migrate-content-engine.sql"
cp "${ROOT}/scripts/setup-collections.mjs" "${STAGE}/scripts/setup-collections.mjs"
cp "${ROOT}/scripts/seed-content-engine.mjs" "${STAGE}/scripts/seed-content-engine.mjs"
cp "${ROOT}/scripts/migrate-media-to-s3.mjs" "${STAGE}/scripts/migrate-media-to-s3.mjs"
cp "${ROOT}/scripts/package.json" "${STAGE}/scripts/package.json"
cp "${ROOT}/scripts/package-lock.json" "${STAGE}/scripts/package-lock.json" 2>/dev/null || true
cp "${ROOT}/scripts/batch-update-ai-emails.mjs" "${STAGE}/scripts/batch-update-ai-emails.mjs"
cp "${ROOT}/scripts/seed-ai-users.mjs" "${STAGE}/scripts/seed-ai-users.mjs"
cp "${ROOT}/scripts/rebalance-ai-comments.mjs" "${STAGE}/scripts/rebalance-ai-comments.mjs"
cp "${ROOT}/extensions/directus-extension-comment-system/src/lib/mask-email.js" \
  "${STAGE}/extensions/directus-extension-comment-system/src/lib/mask-email.js"
cp "${ROOT}/.env.1panel.example" "${STAGE}/.env.example"

# 扩展源码（排除 node_modules / dist，由 Dockerfile 构建）
rsync -a \
  --exclude 'node_modules' \
  --exclude 'dist' \
  "${ROOT}/extensions/directus-extension-comment-system/" \
  "${STAGE}/extensions/directus-extension-comment-system/"

cat > "${STAGE}/README-1PANEL.txt" <<'EOF'
评论系统 — 1Panel 部署包
========================

1. 解压到服务器目录（例如 /opt/comment-system）
2. 复制 .env.example 为 .env，填写域名、密码、Logto 等
   ⚠️ 必须改 DIRECTUS_KEY / DIRECTUS_SECRET（openssl rand -hex 24 生成两个随机值）
   ⚠️ 必须改 ADMIN_PASSWORD 为强密码；否则任何人可用公开默认值登录/伪造签名
3. 1Panel → 容器 → Compose → 创建/导入
   - Compose 文件选 docker-compose.yml
   - 环境变量可上传 .env 或逐项填写
   - 保存后先点「构建」，再点「启动」（不要勾选「强制拉取镜像」）
5. 1Panel 网站 → 反向代理到 .env 里的 DIRECTUS_PORT（默认 18055）
6. PUBLIC_URL 必须与浏览器访问地址一致（含 https://）

容器说明：
  comment-system-directus  主服务
  comment-system-postgres  数据库（卷 comment_system_pg，勿删）
  comment-system-redis     缓存
  comment-system-setup     初始化（Exited 正常）

管理后台：https://你的域名/admin
默认账号见 .env 中 ADMIN_EMAIL / ADMIN_PASSWORD

更新：覆盖文件后在 1Panel 对该 Compose「重新构建」即可。

更新后执行增量 SQL（幂等，可重复）：
  docker exec -i comment-system-postgres psql -U postgres -d comment_system < database/migrate-prod.sql

批量更新 AI 用户旧邮箱（可选）：
  node scripts/batch-update-ai-emails.mjs --dry-run
  node scripts/batch-update-ai-emails.mjs

补足 AI 用户池至 250（多样化假邮箱，空库时推荐）：
  node scripts/seed-ai-users.mjs
  （Directus 启动时也会自动补足至 250）
EOF

echo "→ 压缩 zip..."
mkdir -p "${OUT_DIR}"
rm -f "${ZIP_FILE}"
(
  cd "${OUT_DIR}"
  zip -rq "${PKG_NAME}.zip" "${PKG_NAME}"
)

rm -rf "${STAGE}"

echo ""
echo "✓ 打包完成: ${ZIP_FILE}"
echo "  上传到 1Panel，解压后配置 .env，导入 docker-compose.yml 即可。"
