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
cp "${ROOT}/database/clear-content.sql" "${STAGE}/database/clear-content.sql"
cp "${ROOT}/database/migrate-content-engine.sql" "${STAGE}/database/migrate-content-engine.sql"
cp "${ROOT}/scripts/setup-collections.mjs" "${STAGE}/scripts/setup-collections.mjs"
cp "${ROOT}/scripts/seed-content-engine.mjs" "${STAGE}/scripts/seed-content-engine.mjs"
cp "${ROOT}/scripts/migrate-media-to-s3.mjs" "${STAGE}/scripts/migrate-media-to-s3.mjs"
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
  ⚠️ 升级前请先备份数据库。本版本首次启动会删除旧评论表（comments_* / comment_manager / ai_summaries）、
     旧评论字段（user_name / avatar）以及 content_entries.user_account / user_id 列。
  1. 解压覆盖到 /opt/comment-system（保留原 .env）
  2. cd /opt/comment-system
  3. docker compose up -d --build
     或 1Panel → 容器 → 编排 → 重新构建 → 启动
  4. 扩展启动时会自动补齐表/字段并清理旧评论结构；历史上首次升级建议完成后重启一次 Directus
  5. 历史评论图片需公开读时执行 database/grant-public-files.sql

首次部署：
  1. 解压到 /opt/comment-system
  2. 复制 .env.example 为 .env，填写 PG/Valkey/域名/管理员密码
  3. docker compose up -d --build
  4. 1Panel 网站 → 反向代理到 127.0.0.1:DIRECTUS_PORT（默认 18055）
  5. PUBLIC_URL 必须与浏览器 HTTPS 地址一致
  6. 首次部署完成后重启一次 Directus；若新增集合/自定义布局未出现，再重启一次
  7. 后台内容详情的“预览”按钮需要在 .env 里填 CONTENT_PREVIEW_BASE_URL（前台地址，
     例如 https://24kvape.com）和 CONTENT_PREVIEW_SECRET（随机串）；不填时按钮会提示未配置
  8. 验证码如无法在后台保存，也可在后端 .env 填 CONTENT_TURNSTILE_SITE_KEY /
     CONTENT_TURNSTILE_SECRET；后台 app_settings 已填时优先后台，为空才用环境变量
  9. 新版前台会在 Logto 登录成功后调用 /public-api/content-user-sync，把用户写入后台
     「用户管理」；这个接口需要本包提供，否则登录账号要等首次打开「我的评论」才出现
 10. 前台 Logto 没指定 API resource 时发的是 opaque access token，扩展会走 OIDC UserInfo
     校验；确保后台 OIDC 配置为真实的 Logto 地址（issuer / jwks / userinfo，见 .env 示例）。
     不要把 your-tenant.logto.app 占位符留在 .env 或后台，否则内容接口会 401。
     未填 UserInfo 或填成占位符时，会按真实 issuer + /me 推断
 11. 公开内容接口返回已收敛：自定义界面（评论/摘要/商户档案）不返回 type/fields 和内部状态字段；
     通用渲染器才返回最小 type 和字段 label/type；content-stats 不再带 type/fields；
     评论/摘要/商户档案的 data/item 只含各自界面使用的字段，隐藏字段在列表/详情都不输出；
     管理员预览（带预览 token）保留完整字段以支持预览页
 12. 社区内容能力（首次启动一次性迁移；标记存 content_engine_migrations）：
     - 自动补齐 product_qa / product_evaluation / usage_tutorial 的字段、绑定和默认内容位；
       usage_tutorial 为全站通用；无内容时移除评测/教程上遗留的 summaries/media 绑定；
       问答、评测、教程字段的 AI 标记关闭；不改动已有内容，问答已有内容保留。
     - 新增管理员删除接口：/public-api/content/admin/types|fields|media|sites；
       有内容禁止删除，不提供强制删除；类型删除先清 content_fields.type_id，保留共享字段定义。
     - media_files 增加 file_id；媒体删除会删除 Directus 文件与存储对象；被内容引用时拒绝删除。
     - 图片上传 5MB、视频上传 50MB；反向代理/Cloudflare 需允许相应请求体大小。
     - 四种删除入口在本包的 Directus 扩展后台；新版前台包用于展示新类型和用户表单。
     - 审核改为按来源：真实用户提交一律待审核，AI 任务直接发布；类型上的“需要审核”开关和 AI 任务的“生成后自动发布”开关已移除。
     - 存量 AI 生成草稿在升级时一次性转为已发布；用户提交不会直接公开。
     - 内容条目 slug 改为系统自动生成的 UUID，页面定位改用 product_sku（页面 Slug）；公开接口的 slug 仍表示页面 Slug，并新增 entry_uuid。
     - 商品评论保留单评限制；产品评测后端接受用户提交并待审核（前台展示仍由前端开关控制）；评论类型移除手填 created_at 字段，统一用系统时间。
     - 内容类型编辑不再显示“显示方式 / 作用域”字段（数据库和前台仍使用原值；新建类型默认 product / rich_text）；单评限制开关保留。
     - 站点管理入口已下线；底层 sites/site_channels 数据暂时保留，供现有域名解析和内容位兼容；AI 任务已不再使用 site_key/domain 归属。
     - AI 任务改为全局唯一数据接口：系统配置 → OIDC / AI 填 AI 数据接口 URL（统一）和固定密码；AI 任务不再填站点/数据 URL/密码/抽样数/每日上限，按接口返回数组逐条生成，数组多长生成多少条，每条 domain/channel/product 原样使用；每天运行时间按北京时间设置（schedule_time）。
     - 内容列表移除站点筛选与站点域名显示，只保留渠道筛选。
     - 系统配置移除“自动同步 Saleor 商品”开关；产品同步不再在启动、每天 00:05、保存系统配置时自动执行。手动同步接口和产品页按钮已移除。旧 products 表保留兼容。
     - 清理无调用旧代码：旧 AI 评论/摘要、采样 helper、旧评论双写 helper；删除 10 个已停用的 app_settings 旧设置列及字段界面元数据（必须同时 DROP 列，否则 Directus 会把旧列重新识别为英文新字段）。
     - 如果部署后几分钟内仍能看到旧的 Saleor/AI 设置字段，是 Directus system cache 尚未过期；管理员 POST /utils/cache/clear?system 清缓存即可（或等缓存过期）。
     - 侧栏界面清理：隐藏左侧模块栏大 logo 和侧栏收合按钮；UI 注入脚本改为 rAF 合并 MutationObserver、删除重复的图标扫描。
     - 验证码配置统一使用 .env 的 CONTENT_TURNSTILE_SITE_KEY / CONTENT_TURNSTILE_SECRET（env 优先）；系统配置里的验证码 Site Key / Secret Key 两个输入框已隐藏，旧后台值仅作 env 未配置时兜底。
     - Saleor 插件 SEO 评分从已删除的 /public-api/comments/stats 迁移到 /public-api/content-stats。
     - AI 接口配置是新增的 app_settings 字段：更新后如果「系统配置 → OIDC / AI」看不到或仍显示未配置，请再重启一次 Directus（扩展 hook 在 schema 快照之后运行）。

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
