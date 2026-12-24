# 评论系统（Directus 版）


> ⚠️ 2026-12-18 清理完成：旧评论接口（`/public-api/comments*`）、旧内容 v1 公开接口（`/public-api/content/<type>/...`、`/content/slots`、`/content/taxonomy` 等）、旧评论表与旧账号列已删除。当前公开接口只保留内容平台 v2 的五个接口。本文中后续历史章节仅作背景参考。

基于 [Directus 11](https://github.com/directus/directus) 的评论管理系统：**保留 Directus 基本框架**（Studio 管理后台、REST API、PostgreSQL、Redis），**去掉不需要的平台功能**（GraphQL、OpenAPI、WebSockets 等），业务逻辑通过自定义扩展实现。

## 架构

| 组件 | 作用 |
|------|------|
| **Directus 11** | Studio 图形后台 + 自动 REST API + 用户权限 |
| **PostgreSQL 16** | 业务数据 |
| **Redis 7** | Directus 缓存 |
| **自定义扩展** | 动态建表、Logto OIDC 开放 API、AI 定时任务 |

## 裁剪说明（相对完整 Directus）

| 保留 | 去掉 |
|------|------|
| Studio 管理后台 | GraphQL（`GRAPHQL_INTROSPECTION=false`） |
| REST API / Collection CRUD | OpenAPI 文档（`OPENAPI_ENABLED=false`） |
| 用户权限体系 | WebSockets（`WEBSOCKETS_ENABLED=false`） |
| 文件上传（Directus Assets） | Flows / MCP / 扩展市场 |
| PostgreSQL + Redis | — |

## Studio 里你的功能在哪？

| 你看到的 | 实际用途 |
|----------|----------|
| **扩展信息 / 文件内容 / 工作流 / 用户中心 / 系统配置** | 内容列表、内容类型、内容字段、媒体库、文本库、AI 生成、AI 运行记录、用户管理、OIDC/AI 配置 |
| **设置 → 数据模型** | 表结构配置（开发者用），不是日常操作入口 |
| **设置 → 用户/角色** | Directus 管理员（已从侧边栏隐藏，需要时可在设置里进） |

> 用户资料统一在 **用户中心 → 用户管理**（`comment_users`）；内容条目只保存 `account`，读取时自动匹配用户模块并脱敏。

## 已裁剪的平台功能

**左侧模块栏隐藏**：文件库、洞察、**Directus 管理员用户**、帮助文档  
**设置菜单隐藏**：扩展集市、扩展、流程、AI、翻译、书签、外观、反馈 Bug、功能建议  
**环境变量关闭**：GraphQL、OpenAPI、WebSockets、扩展安装

## 快速启动

```bash
cp .env.example .env
npm start
```

或分步：

```bash
npm run build:ext          # 构建扩展
docker compose up -d       # 启动服务
npm run setup:collections  # 注册 Collection
```

- **Studio 管理后台**: http://localhost:8055
- **默认管理员**: `admin@example.com` / `admin123456`
- **开放 API**: http://localhost:8055/public-api/

## Studio 中的 Collection

| Collection | 用途 |
|------------|------|
| `content_entries` | 内容条目（`data` JSONB；`account` 对应用户模块） |
| `content_types` / `content_fields` | 内容类型与字段（多对多绑定） |
| `comment_users` | 登录用户 / AI 虚拟用户（用户管理） |
| `media_files` / `content_text_assets` | 媒体库 / 文本库 |
| `content_ai_jobs` / `content_ai_runs` | AI 任务与运行记录 |
| `app_settings` | 系统配置 Singleton（OIDC + AI + 验证码） |

## 开放 API

前台对接完整文档：**[docs/public-api.md](docs/public-api.md)**（请求参数、响应示例、JS/curl 示例）

```http
POST /public-api/content-list          # 公开读取列表（带 type/fields 元数据）
POST /public-api/content-stats         # 评分统计（整体或按 slug 批量）
POST /public-api/content-slots         # 产品/分类/全局内容位
POST /public-api/content-uuid-list     # 按内容 ID 读取
POST /public-api/content-user-list     # 按账号读取
POST /public-api/content-user-sync     # 登录后同步用户档案（Logto token）
POST /public-api/content-my-list       # 我的内容（Logto token 决定账号）
POST /public-api/content-detail        # 读取详情
POST /public-api/content-like          # 点赞/取消点赞
POST /public-api/content-upload        # 图片上传（Logto token）
POST /public-api/content-preview       # 预览 token 读单条内容
POST /public-api/content-sub           # 提交（Logto token）
GET  /public-api/captcha-config        # 前台验证码配置
```

后台额外接口：`POST /public-api/content/admin/preview-link`（管理员生成预览链接）。

旧内容 v1 和旧评论接口已移除；24kvape 前台旧读取/写入链路已迁到 v2。详细参数见 [docs/content-api-v2.md](docs/content-api-v2.md)，旧接口文档 [docs/public-api.md](docs/public-api.md) 仅作历史记录。

## 项目结构

```
database/init.sql                              # 业务表初始化
extensions/directus-extension-comment-system/  # 自定义扩展
scripts/setup-collections.mjs                  # Collection 注册 + Studio 裁剪
docker-compose.yml                             # postgres + redis + directus
uploads/                                       # Directus 上传目录
```

## 常用命令

```bash
npm start              # 构建扩展 + 启动 + 注册 Collection
npm stop               # 停止
npm run logs           # 看 Directus 日志
npm run setup:collections  # 重新注册 Collection
```
---

## 内容引擎（Phase 1）

在评论系统上扩展的通用内容模型，评论是第一个内容类型 `product_review`。

### 新增 Collection

| Collection | 用途 |
|------------|------|
| `sites` | 站点：`24kvape` / 各品牌站 |
| `site_channels` | 站点 ↔ Saleor 渠道 |
| `content_types` | 内容类型：产品评论 / 问答 / 教程 / 法规 / 规格 / 文档 |
| `content_fields` | 字段 + 能力：允许提交 / 允许读取 / 需登录 / 允许 AI |
| `content_entries` | 通用内容条目（`data JSONB`） |
| `content_slots` | 产品页内容位：挂哪些类型、顺序、标题 |

默认还会 seed 一个 `merchant_profile`（scope=global）类型，给 24K Trust 弹窗/`/trust` 页提供法定信息；不填则用前台兜底值。

### 评论怎么接

`product_review` 先用**适配器**读现有 `comments_{slug}`，不迁移评论表：

- 现有评论、AI 评论、点赞、评论管理后台都不动
- `/public-api/comments` 继续可用
- 新接口 `/public-api/content/product_review` 返回统一结构
- 支持不带 `productSku` 的站点/渠道聚合（首页评论墙）

### 开放 API

```http
GET  /public-api/content/slots?site=24kvape&scope=product&productSku=BANG-001
GET  /public-api/content/product_review?site=24kvape&channel=jp-market&productSku=BANG-001
GET  /public-api/content/product_review?site=24kvape&channel=          # 聚合
GET  /public-api/content/product_review/stats?site=24kvape
GET  /public-api/content/{typeKey}?site=24kvape&productSku=...
POST /public-api/content/{typeKey}/entries                             # Logto Bearer
```

完整参数/响应见 [docs/public-api.md](docs/public-api.md) 第 5 节。

### 后台导航

Directus 左侧「内容」按分组折叠：**评论运营（遗留）/ 扩展信息 / 文件内容 / 工作流 / 系统配置**。

日常路径：

- **扩展信息**：内容类型、字段、条目都是 Directus 原生集合（`content_types` / `content_fields` / `content_entries`），在这组里直接管理
- **文件内容**：媒体文件（`media_files`）、文本库（`content_text_assets`）
- **工作流 → AI生成**：自定义模块，只做 AI 任务（创建/运行/查看记录）
- **系统配置**：OIDC 设置、AI 日志、评论用户邮箱；站点/渠道从侧栏隐藏

> 看不到「AI生成」时：确认是管理员、已经 `npm run build:ext`，然后执行
> `docker compose restart directus && npm run setup:collections`，再硬刷新后台。
> `content_models` 是承载自定义布局的集合，不是业务表。

> 新建类型后，API 和 Slot 已能返回数据，但前台还需要对应的 renderer 才能展示；FAQ / 教程等 renderer 在 Phase 4。

### 提交风控 / 审核

**限流**：`/public-api/content-sub` 按登录账号全局计数（不区分域名/内容类型），默认 3 次/分钟。后台「系统配置 → OIDC / AI → 每账号每分钟提交上限」可配置，`CONTENT_SUB_PER_MINUTE` 可做环境变量兜底。计数在 PostgreSQL 的 `content_submit_rate_limits` 表里，跨 Directus 进程/重启生效；第 4 次返回 429 + `Retry-After`。

**验证码**：Turnstile 由后台 `captcha_site_key` / `captcha_secret_key` 控制；前台需读取 `/public-api/captcha-config` 并提交 `captcha-token`。

**评论审核**

在内容类型的 `settings` 里加：

```json
{ "moderation": true }
```

- 新评论写入 `status = 'pending'`
- 公开接口 / 统计只返回 `published`
- 后台「评论管理」页可按状态筛选，编辑时改成 `published` / `rejected`
- 旧评论表启动时自动补 `status` 列，历史数据默认 `published`

**已购买校验**

在内容类型 `settings` 里加：

```json
{ "verifiedPurchaseOnly": true }
```

- 服务端用用户 Logto token 换 Saleor token，再查 `me.orders`
- 按产品 slug 匹配已支付且未取消的订单
- 失败返回 `403` / `503`，不会静默放行
- 需要 `SALEOR_API_URL` + `SALEOR_OIDC_PLUGIN_ID`（默认已配）
- 前台提交时额外带 `X-Logto-Id-Token` 请求头
- 查询结果缓存 5 分钟（未购买缓存 1 分钟）
- 只对 `/public-api/content/product_review/entries` 生效；前台要开 `NEXT_PUBLIC_CONTENT_ENGINE=1`

### 新内容类型与前台 renderer（Phase 4）

前台 PDP 会读 `GET /content/slots`，按 `position` 渲染非 `product_review` 的内容位。内置 renderer：

| renderer | 字段约定 | 展示 |
|----------|----------|------|
| `faq_list` | `question` / `answer` | 折叠 FAQ |
| `spec_table` | `key` / `value`，或字段本身 | 规格表 |
| `doc_list` | `title` / `url` / `content` | 文档列表 |
| `tutorial_list` | `title` / `content` | 有序教程 |
| `regulation_list` | `title` / `content` | 法规列表 |
| `rich_text` | `content` / `body` / `text` | 普通段落 |

- 字段名不符合约定也没关系，会落到通用 key/value 渲染
- `display_mode = accordion` 折叠块；`tab` 多个内容位合并成 Tab；`sidebar` 卡片样式
- `product_review` 仍由现有评论组件处理，新组件会跳过
- 前台要开 `NEXT_PUBLIC_CONTENT_ENGINE=1`

所以运营在「内容模型」里新建 `faq` → 加 `question`/`answer` → 配一个 `product` 内容位，不需要改前台代码。

### AI 草稿（Phase 4）

直接调（后台对话框已随字段管理并入原生集合）：

```http
POST /public-api/content/admin/ai-draft
Authorization: <Directus 管理员 Token>
Content-Type: application/json

{
  "site": "24kvape",
  "typeKey": "faq",
  "productSku": "BANG-001",
  "locale": "en",
  "prompt": "语气简洁，不要医疗功效"
}
```

- 只对同时标记 `submit_enabled` + `ai_enabled` 的字段生成；必填字段也要开 AI，否则校验会失败
- 输出经 `validateSubmission` 校验
- 写 `content_entries.status = 'draft'`，**不会发布**
- 需要系统设置里已有 `ai_api_url` / `ai_api_key` / `ai_model`
- `product_review` 拒绝走这里，评论 AI 继续用原任务

### 媒体 / 文本库 / AI 工作流（Phase 5）

- 媒体文件夹 + 上云：见下文「媒体存储」一节
- 文本库：`/public-api/content/admin/texts` CRUD，给前台提供多语言文案
- AI 工作流：`/public-api/content/admin/ai-jobs`（创建/运行）+ `/ai-runs`（运行记录），后台「内容模型」页可管理

### 旧评论已移除

评论系统已切换为 `content_entries` 单向数据源；旧 `comments_*` 表、旧接口和旧评论迁移脚本已移除。扩展启动时会自动清理旧列/旧表。

### 评论双轨与旧 API 状态

两条提交路径现在互相镜像（读源为 entries 时）：

- 旧 `POST /public-api/comments` 写旧表的同时镜像一条到 `content_entries`（`source_ref` 唯一索引防重）
- 新 `POST /content/product_review/entries` 写 entries，`writeComments` 开启时双写旧表
- 点赞双向同步：`/comments/like` 与 `/content/:typeKey/:id/like` 各自主表更新后同步镜像侧

旧 API（`/comments*`）仍被 widget.js 的 stats/like/ai-summaries 使用，退役条件：前台全量切到 `/content/*` 后移除。

安全契约：`rich_text` 字段 `allowHtml` 只留白名单标签；`text` 字段配 `options.raw=true` 时保留原文，**前台渲染必须转义**。

### 初始化

扩展启动时会自动建表 + 写入默认数据（幂等）。也可手工触发：

```bash
node scripts/seed-content-engine.mjs
```

默认站点可用 `DEFAULT_SITE_KEY` / `DEFAULT_SITE_NAME` 覆盖。

---

## 媒体存储：腾讯云 COS / S3 + CDN

评论图默认还在本地 `uploads/`。要上对象存储：

1. 在 `.env` 配 `STORAGE_LOCATIONS=local,s3` + `STORAGE_S3_*`（腾讯 COS 用 S3 兼容端点）
2. 上传默认走 `MEDIA_STORAGE=s3`；`MEDIA_CDN_BASE=https://media.24kvape.com`
3. 存量文件迁移：

```bash
cd scripts && npm install
node scripts/migrate-media-to-s3.mjs --dry-run
node scripts/migrate-media-to-s3.mjs
```

- 评论图用 **public-read**（公开桶 + CDN + 防盗链）
- 旧的 `/assets/{id}` 继续兼容
- 本地 `uploads/` 保留 7 天回滚，`MEDIA_STORAGE=local` 可切回

配置示例见 `.env.1panel.example` 末尾。
