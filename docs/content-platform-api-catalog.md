# 内容平台接口清单（按模块）

> 日期：2026-12-23  
> Base：`https://review.lynkhex.com/public-api`（部署域名可替换）  
> 与 `docs/content-api-v2.md` 配套；这里是按模块整理的一页式清单。

## 0. 先说清楚分工

- **Saleor 插件要提供给内容平台：只有 1 个接口**
  - AI 数据接口，见第 2 节。
  - 渠道和域名不需要单独做接口；每次数组里的每条数据自己带 `domain`、`channel`。
  - 不需要另外给内容平台一个渠道列表接口来做 AI 校验；平台不校验渠道/域名关系。
  - 内容生成任务仍由 Directus 的 AI 任务执行，插件不提供“触发任务”接口。
- **Directus 内容平台给前台/第三方用：第 3～5 节的公开接口。**
- **Directus 管理员后台接口：第 6 节。**

## 1. 公共约定

- 除 `GET /captcha-config` 外都是 `POST` JSON；上传接口是 `multipart/form-data`。
- 公开读取不需要登录。
- 用户接口需要 Logto access token：
  - header `x-logto-access-token: <token>`
  - 或 `Authorization: Bearer <token>`
  - 账号由 token 决定；body 里的账号/身份信息不可信，会被忽略。
- 管理接口需要 Directus 管理员 token：`Authorization: Bearer <directus_admin_token>`。
- 请求站点：可传 `domain`（如 `24kvape.com`）、`channel`（如 `sk-market`）、`storefront-host`，也可通过 header `x-storefront-host`。
- 分页参数：`page`（默认 1）、`pageSize`（默认 10，最大 100）。
- 公共内容接口的 `slug` 是**页面 Slug**，用于定位产品页面；不是数据库中的 UUID。
  - 条目 UUID：响应里的 `entry_uuid`。
  - 条目主键/平台 ID：响应里的 `content_uuid`。
- 内容类型 key（`content-slug`）：
  - `product_review` 产品评论
  - `product_summary` 产品评论摘要
  - `product_qa` 产品问答
  - `product_evaluation` 产品评测
  - `usage_tutorial` 使用教程
  - `merchant_profile` 商户档案
  - 其它通用内容类型共用同一套接口
- 错误格式：`{ "error": "可读错误信息" }`。
  - 常见 HTTP：400 参数不合法，401 未登录，403 无权限，404 不存在，409 重复提交，429 限流，502 上游接口错误。

## 2. Saleor 插件需要提供的唯一接口：AI 数据接口

### 2.1 位置与鉴权

后台位置：`系统配置 → OIDC / AI`

- `AI 数据接口 URL（统一）`
- `AI 数据接口固定密码`

所有 AI 任务共用这一条 URL。请求：

```http
POST <AI 数据接口 URL>
Content-Type: application/json
X-Content-Data-Key: <固定密码>

{}
```

- 不传 `count`、不传渠道、不传分类、不传产品筛选。
- URL 由 Saleor 插件提供；不是现在的 storefront `/api/public/random-products`。
- content 平台运行 AI 任务时调用；插件自己控制返回哪些渠道、分类、产品、数量。

### 2.2 响应

支持裸数组：

```json
[
  { "domain": "24kvape.com", "channel": "sk-market", "product": "airmez-fox-2" }
]
```

或：

```json
{
  "items": [
    { "domain": "24kvape.com", "channel": "sk-market", "product": "airmez-fox-2" }
  ]
}
```

数组有几条就生成几条；空数组也是合法结果（生成 0 条）。

### 2.3 每条字段

| 字段 | 必填 | 类型 | 说明 |
|---|---|---|---|
| `domain` | 是 | string | 写入 `content_entries.domain` |
| `channel` | 是 | string | 渠道 slug，写入 `channel_slug` |
| `product` | 是 | string | 产品页面 Slug，写入 `product_sku` |
| `id` | 否 | string | 仅日志/来源；平台不按它去重 |
| `name` | 否 | string | 产品名；提示词 `{{title}}` / `{{name}}` |
| `description` | 否 | string | 产品描述；`{{des}}` / `{{description}}` |
| `specifications` | 否 | object | 规格；`{{specifications}}` / `{{specs}}` |
| `language` | 否 | string | 提示词语言名；`{{language}}` |
| `locale` | 否 | string | 语言码；`{{locale}}` / `{{lang}}` |
| `thumbnail` | 否 | string | 缩略图，仅展示，不发文字给 AI |
| `category` | 否 | string | 分类；提示词 `{{category}}` |

约束：

- 平台只读取上述白名单字段；未知字段不进入提示词上下文。
- 平台**不校验**渠道是否存在、渠道与域名是否匹配、分类/产品是否属于该渠道；这些由 Saleor 插件负责。
- 数组长度是唯一数量来源；不设 `sample_count` / `daily_limit` 截断。
- 不按 `id` / `source_ref` 去重；数组里同一个产品出现两次，就生成两条。
- 缺少必填字段会整体报错，不会生成半批。
- 生成的条目 `site_key` 为空；`domain`/`channel`/`product` 直接取每条数据；AI 内容直接发布。
- 平台做最低限度的结构校验（必填字段、字符串/对象类型）。

### 2.4 提示词如何拿到字段

AI 任务仍在 Directus 里配置内容类型和字段 prompt。每条数组单独进入生成上下文，常用标签替换：

```text
{{title}} / {{name}}         → name
{{des}} / {{description}}    → description
{{sku}} / {{product}} / {{productSku}} → product
{{channel}}                  → channel
{{domain}}                   → domain
{{language}} / {{locale}}    → language / locale
{{specifications}} / {{specs}} → specifications（JSON）
{{category}}                 → category
```

例如字段 prompt：

```text
为 {{title}} 写一条 {{language}} 的评测，参考 {{des}}，分类 {{category}}
```

会按每条数据的值替换后发给 AI。系统还会把产品名、页面 Slug、渠道、域名、语言、规格放进上下文；`thumbnail` 只用于展示。

### 2.5 不需要的接口

- 不需要单独的渠道列表/域名清单接口来驱动 AI。
- 不需要 Saleor 插件调用 Directus 触发 AI 任务；任务和定时都在 Directus。
- 不需要为每个站点各做一个 URL。

## 3. 内容读取接口

### 3.1 内容列表 `POST /content-list`

请求：

```json
{
  "content-slug": "product_review",
  "domain": "24kvape.com",
  "channel": "sk-market",
  "slug": "airmez-fox-2",
  "page": 1,
  "pageSize": 10
}
```

- `content-slug` 必填。
- `domain`、`channel`、`slug`（页面 Slug）、`page`、`pageSize` 可选。
- 返回 `items`，以及 `total`、`page`、`pageSize`、`totalPages`。
- 通用内容类型会额外返回 `type` 和最小 `fields`；`product_review` / `product_summary` / `product_qa` / `product_evaluation` / `usage_tutorial` / `merchant_profile` 是自定义界面，不返回 `type`、`fields`。

`product_review` 返回示例：

```json
{
  "items": [{
    "content_uuid": "…",
    "entry_uuid": "…",
    "created_at": "2026-12-22T10:00:00.000Z",
    "slug": "airmez-fox-2",
    "likes": 0,
    "user": { "account": "p***@example.com", "email": "p***@example.com", "name": "…", "avatar": null },
    "data": { "rating": 9, "content": "…", "media": [] }
  }],
  "total": 1, "page": 1, "pageSize": 10, "totalPages": 1
}
```

### 3.2 评分统计 `POST /content-stats`

请求：

```json
{
  "content-slug": "product_review",
  "domain": "24kvape.com",
  "channel": "sk-market",
  "slugs": ["airmez-fox-2", "qqbang-2"]
}
```

返回：

```json
{
  "stats": {
    "count": 12, "avg_rating": 8.6, "rating_scale": 10,
    "rating_distribution": {"5": 1, "4": 2, "3": 0, "2": 0, "1": 0},
    "first_review_at": "…"
  },
  "total": 12,
  "items": [
    { "slug": "airmez-fox-2", "stats": { "count": 8, "avg_rating": 8.8, "rating_scale": 10, "rating_distribution": {}, "first_review_at": "…" } }
  ]
}
```

只统计 published 和已到期 scheduled。

### 3.3 内容位 `POST /content-slots`

请求：

```json
{ "site": "24kvape", "scope": "product", "productSku": "airmez-fox-2" }
```

`scope` 可选 `product` / `category` / `global`；`target` 可传分类/页面目标。
返回内容位数组，每项包含：

```text
type, key, label, labelI18n, renderer, position, displayMode, onePerUserProduct
```

内容位全站通用，不按渠道拆分。

### 3.4 内容详情 `POST /content-detail`

请求：`{ "content-uuid": "<主键>" }`，只能读取公开可见条目。  
返回单条：`content_uuid`、`entry_uuid`、`created_at`、`slug`、`likes`、`user`、`data`、`type`、`fields`（字段可见范围按详情）。

### 3.5 子内容列表 `POST /content-uuid-list`

请求：`{ "content-uuid": "<父级UUID>", "content-slug": "product_evaluation", "page": 1, "pageSize": 10 }`。  
按 `parent_uuid` 返回分页列表，结构与 `content-list` 相同。

### 3.6 按用户账号列表 `POST /content-user-list`

请求：`{ "user-account": "用户账号", "content-slug": "product_review", "page": 1, "pageSize": 10 }`。  
按账号字段匹配并返回分页列表，结构与 `content-list` 相同。该接口公开，不需要登录。

## 4. 用户提交、上传、我的内容

### 4.1 同步登录用户 `POST /content-user-sync`

需要 Logto token；无请求 body。返回：

```json
{ "ok": true }
```

### 4.2 我的内容 `POST /content-my-list`

需要 Logto token。请求示例：

```json
{ "content-slug": "product_review", "domain": "24kvape.com", "channel": "sk-market", "page": 1, "pageSize": 20 }
```

响应结构与 `content-list` 相同，可包含自己的待审核、草稿等内容；账号由 token 决定。

### 4.3 用户提交 `POST /content-sub`

需要 Logto token（账号由服务端从 token 写入）。请求字段：

```json
{
  "content-slug": "product_evaluation",
  "domain": "24kvape.com",
  "channel": "sk-market",
  "slug": "airmez-fox-2",
  "data": {
    "evaluation_title": "…",
    "evaluation_rating": 9,
    "evaluation_content": "…",
    "evaluation_pros": "…",
    "evaluation_cons": "…",
    "evaluation_media": ["/api/pl-file/assets/…"]
  },
  "captcha-token": "…"
}
```

- `domain`、`channel`、`slug`（页面 Slug）、`data` 必填。
- 可传 `content-uuid` 作为父级（评论回复等）。
- 启用验证码时传 `captcha-token`。
- 用户提交固定写入 `pending`，待审核后才公开；返回 201（`content_uuid`、`entry_uuid`、`created_at` 等）。
- `product_review` 重复提交受“单评限制”约束并返回 409；`product_qa` / `product_evaluation` 各自的字段使用对应 key。
- `product_evaluation` 后端接受登录用户提交，前台展示开关另由前端控制。

### 4.4 上传媒体 `POST /content-upload`

需要 Logto token；`multipart/form-data`，文件字段名 `file`。

- 图片：jpg/png/webp/gif，最大 5MB
- 视频：mp4/webm/ogg，最大 50MB

返回：

```json
{ "id": "directus-file-uuid", "url": "/assets/…" }
```

### 4.5 点赞 `POST /content-like`

公开，无需登录：

```json
{ "content-slug": "product_review", "content-uuid": "…", "action": "like" }
```

返回 `{ "id": "…", "likes": 3 }`；`action` 可 `like` / `unlike`。

### 4.6 验证码配置 `GET /captcha-config`

返回：

```json
{ "enabled": true, "siteKey": "…", "subLimitPerMinute": 3 }
```

### 4.7 预览 `POST /content-preview`

请求：`{ "token": "<管理员签发的预览 token>" }`。返回结构同 `content-list`，`items` 只有一条，可读草稿/待审。

## 5. 内容类型返回形状

- `product_review`：`content_uuid / entry_uuid / created_at / slug(页面 Slug) / likes / user / data(rating,content,media)`
- `product_summary`：`slug(页面 Slug) / entry_uuid / data(summaries)`
- `merchant_profile`：`data`（不含 account）
- `product_qa`：`content_uuid / data(question,answer)`
- `product_evaluation`：`content_uuid / entry_uuid / created_at / user / data(evaluation_title,evaluation_rating,evaluation_content,evaluation_pros,evaluation_cons,evaluation_media)`
- `usage_tutorial`：`content_uuid / data(tutorial_title,tutorial_content,tutorial_media)`
- 通用渲染器：`content_uuid / data` + `type` + `fields`（只给 label/type 最小元数据）

## 6. AI 任务管理（Directus 管理员）

- `GET /public-api/content/admin/ai-jobs`
  - 返回 `{ "items": [AiJob] }`
- `POST /public-api/content/admin/ai-jobs`
  - body：`{ "name": "…", "typeId": "<内容类型UUID>", "enabled": true, "fieldConfig": {}, "scheduleTime": "09:30" }`
  - 返回 201 `{ "item": AiJob }`
- `PATCH /public-api/content/admin/ai-jobs/:id`
  - 可改 `name` / `typeId` / `enabled` / `fieldConfig` / `scheduleTime`，返回 `{ "item": AiJob }`
- `DELETE /public-api/content/admin/ai-jobs/:id`
  - 返回 `{ "ok": true }`
- `POST /public-api/content/admin/ai-jobs/:id/run`
  - body 可选 `{ "force": true, "wait": true }`
  - `wait:true` 返回：`{ jobId, created, failed, skipped, entries, errors }`
  - 不传 wait 返回 202 后台执行
- `GET /public-api/content/admin/ai-runs?job=<jobId>&status=<status>&page=1&limit=50`
  - 返回运行记录分页

`AiJob` 字段：

```json
{
  "id": "…", "name": "…", "typeId": "…", "enabled": true,
  "fieldConfig": {}, "scheduleTime": "09:30", "autoPublish": true,
  "lastRunAt": null, "lastError": null, "dateCreated": "…", "dateUpdated": "…"
}
```

- `scheduleTime` 是北京时间每天运行时间；启用的任务必须设置。
- `fieldConfig` 是各字段的 prompt / 媒体文件夹 / 日期抖动配置。
- 响应里的旧 per-job 字段（siteKey/dataApiUrl/sampleCount/dailyLimit/需审核等）已不再使用；旧 DB 列保留兼容。

## 7. 后台内容管理接口（Directus 管理员，摘要）

- 内容类型删除：`GET /content/admin/types/:id/delete-impact`、`DELETE /content/admin/types/:id`
- 内容字段删除：`GET /content/admin/fields/:id/delete-impact`、`DELETE /content/admin/fields/:id`
- 站点删除：`GET /content/admin/sites/:id/delete-impact`、`DELETE /content/admin/sites/:id`
- 媒体删除：`GET /content/admin/media/:id/delete-impact`、`DELETE /content/admin/media/:id`
- 媒体库：`GET /content/admin/media?folder=&search=&limit=`、`POST /content/admin/media`（multipart `file`）
- 文本库：`GET /content/admin/texts`、`POST /content/admin/texts`、`PATCH /content/admin/texts/:id`、`DELETE /content/admin/texts/:id`
- 账号搜索：`GET /content/admin/entry-account-ids?keyword=`
- 预览链接：`POST /content/admin/preview-link`，body `{ "entryId": "…" }`
- 手工 bootstrap：`POST /content/admin/bootstrap`

有内容的类型/字段/站点/被引用媒体删除会返回 409 或阻断原因；不提供强制删除。

## 8. Saleor 插件现有调用注意

目前 Saleor 插件 `seo/listing/details.ts` 的 `fetchRating` 还在调用：

```text
POST {reviewsApi}/comments/stats
```

这个旧路径在当前 Directus 内容平台已不存在。评分应改为：

```http
POST {reviewsApi}/content-stats
Content-Type: application/json

{
  "content-slug": "product_review",
  "domain": "24kvape.com",
  "channel": "sk-market",
  "slugs": ["airmez-fox-2"]
}
```

新返回是：

```text
{ stats, total, items: [{ slug, stats: { count, avg_rating, rating_scale, rating_distribution, first_review_at } }] }
```

Saleor 插件需要按这个结构取 `items[].stats.avg_rating` / `count`，不再按旧的 `[{sku,avgRating,count}]` 数组解析。
