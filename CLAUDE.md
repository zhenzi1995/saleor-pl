# 项目规矩（每次会话自动加载）

## 工作方式
- 动手前先问：新功能/大改动先盘需求（brainstorming 自动触发，或用户喊 /grill-me），给出方案，用户批准后再改代码（全局默认 Plan 模式）。
- 用中文沟通；每轮结束报告「跳过什么 / 风险」。
- 改动遵循最小可用（ponytail 风格）：旧列只加不改不删，旧接口行为保持不变。

## 项目结构
- 本仓库：Directus 11 扩展 `extensions/directus-extension-comment-system`（评论系统 + 内容平台 v2）+ Saleor 相关。
- 前台店群在 `/Users/le/Desktop/saleor/website01-12`、`/Users/le/Desktop/skin-work/`（Next.js，Logto 登录）。
- 本地环境：docker compose（pl-directus-1 :8055、pl-postgres-1、pl-redis-1），后台 admin@example.com / admin123456（仅本地）。

## 内容平台 v2 铁律（改代码必守）
- `content_entries` 的旧列（site_key、product_sku、locale、author_*、source_ref）**只加不改不删**——线上评论挂件还在读写。
- 提交接口（/content-sub 等）一律要求 Logto token；`user_account` 由服务端从 token sub 查 `content_users` 填入，**body 里的身份信息不可信、忽略**。
- 字段标志只剩 `ai_enabled` + `list_hidden`；旧标志（submit/read/login_required×2）代码停用但 DB 列保留，旧接口逻辑不删。
- 生产 OIDC 端点 = `https://auth.lynkhex.com/oidc`（jwks/userinfo 同域名），client_id = `bxppgfiek3jsjtmadbj5k`；`.env` 里占位符部署时必须替换。
- 扩展 bootstrap 注册新集合后，Directus 首次部署要**重启两次**（schema 快照在扩展 hook 之前构建）。
- 字段↔类型是多对多：新字段 `type_id` 留空，绑定走 `content_type_fields` 表。

## 提交前自检
- 改了纯函数 → `node extensions/directus-extension-comment-system/test/v2-schema.test.mjs`
- 改了扩展代码 → `cd extensions/directus-extension-comment-system && npm run build`
- 动了表结构 → 重启 pl-directus-1 并冒烟测试 `/public-api/content-list`
- 不提交 .env、密钥；不在代码里写死密钥。
