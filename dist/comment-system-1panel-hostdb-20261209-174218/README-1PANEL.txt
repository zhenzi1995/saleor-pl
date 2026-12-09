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
