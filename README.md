# 评论系统（Directus 版）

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
| **左侧「内容」→「评论系统」** | ✅ 渠道、产品、用户、**评论**、AI 摘要、媒体、系统配置 |
| **设置 → 数据模型** | 表结构配置（开发者用），不是日常操作入口 |
| **设置 → 用户/角色** | Directus 管理员（已从侧边栏隐藏，需要时可在设置里进） |

> 业务「评论用户」在 **内容 → 评论系统 → 用户**（`comment_users`），不是侧边栏的人形图标。

动态评论表 `comments_{slug}` 不在 Studio 内容列表里，请在左侧 **评论** 模块统一管理（或调用 API：`/public-api/admin/{slug}/comments`）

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
| `channels` | 渠道（创建时自动建评论表） |
| `products` | 产品 SKU |
| `comment_users` | 评论用户 / AI 用户 |
| `ai_summaries` | AI 摘要 |
| `media_files` | 媒体文件 |
| `app_settings` | 系统配置 Singleton（OIDC + AI 合并为一张表） |

> 评论在 **内容 → 评论系统 → 评论** 统一管理。

## 开放 API

前台对接完整文档：**[docs/public-api.md](docs/public-api.md)**（请求参数、响应示例、JS/curl 示例）

```http
POST /public-api/comments              # Bearer Logto Token
GET  /public-api/comments              # 公开查询
POST /public-api/comments/stats
POST /public-api/comments/ai-summaries
```

## 管理员评论 API（需 Directus Token）

```http
GET    /public-api/admin/{slug}/comments
POST   /public-api/admin/{slug}/comments
PATCH  /public-api/admin/{slug}/comments/{id}
DELETE /public-api/admin/{slug}/comments/{id}
POST   /public-api/admin/{slug}/comments/batch-delete
```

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
# saleor-pl
