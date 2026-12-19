# 评论系统 — 前台开放 API

> ⚠️ 2026-12-18 清理完成：旧评论接口、旧内容 v1 接口、旧评论表与旧账号列已删除。本文旧接口章节仅作历史记录；当前公开接口见 [content-api-v2.md](content-api-v2.md)。


## 基础信息

| 项 | 说明 |
|----|------|
| Base URL | `https://你的域名/public-api` |
| 临时测试 | `http://188.165.254.15:8055/public-api` |
| 数据格式 | `application/json` |
| 字符编码 | UTF-8 |

### 前置条件（后台配置）

1. **渠道**已创建，记下 `slug`（如 `shop-a`）→ 对应参数 `channelSlug`
2. **产品**已创建，记下 `sku`（如 `SKU-001`）→ 对应参数 `productSku`
3. **Logto** 已配置（发评论接口需要用户登录 Token）

### 鉴权说明

| 接口 | 是否需要登录 |
|------|----------------|
| 提交评论 | ✅ 需要 Logto Access Token |
| 查询评论 | ❌ 公开 |
| 批量评分统计 | ❌ 公开 |
| 批量 AI 摘要 | ❌ 公开 |

发评论时在请求头携带：

```http
Authorization: Bearer <Logto Access Token>
```

---

## 1. 提交评论

用户登录后提交商品评论。

```http
POST /comments
Authorization: Bearer <token>
Content-Type: application/json
```

### 请求体

```json
{
  "channelSlug": "shop-a",
  "productSku": "SKU-001",
  "rating": 8,
  "content": "很好用，推荐购买",
  "mediaLinks": [
    "https://cdn.example.com/review-1.jpg",
    "https://cdn.example.com/review-2.mp4"
  ]
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| channelSlug | string | ✅ | 渠道标识（后台「渠道」里的 Slug） |
| productSku | string | ✅ | 产品 SKU |
| rating | number | ✅ | 评分，整数 **1～10**（10 分制，非 5 星） |
| content | string | ✅ | 评论正文，纯文本 |
| mediaLinks | string[] | ❌ | 媒体 URL 数组，可传 `[]` 或不传 |

### 成功响应 `200`

```json
{
  "id": "82e42377-52a8-4603-923a-1cff721f8c9d",
  "product_id": "78237baf-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "user_id": "032e8a61-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "rating": 8,
  "content": "很好用，推荐购买",
  "media_links": ["https://cdn.example.com/review-1.jpg"],
  "date_created": "2026-06-23T06:16:57.074Z"
}
```

### 错误响应

| HTTP | body 示例 | 原因 |
|------|-----------|------|
| 401 | `{ "error": "缺少 Bearer Token" }` | 未带 Token |
| 401 | `{ "error": "..." }` | Token 无效 / 过期 |
| 400 | `{ "error": "参数不完整" }` | 缺少必填字段 |
| 404 | `{ "error": "渠道不存在" }` | channelSlug 错误 |
| 404 | `{ "error": "产品不存在" }` | productSku 错误 |
| 500 | `{ "error": "..." }` | 服务器错误 |

> 首次评论会自动根据 Logto Token 创建评论用户（按邮箱）。

---

## 2. 查询评论列表

商品详情页展示评论，**无需登录**。

```http
GET /comments?channelSlug=shop-a&productSku=SKU-001&page=1&pageSize=20&sortBy=date_created&sortOrder=desc
```

### Query 参数

| 参数 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| channelSlug | ✅ | — | 渠道 Slug |
| productSku | ✅ | — | 产品 SKU |
| page | ❌ | 1 | 页码，从 1 开始 |
| pageSize | ❌ | 20 | 每页条数，最大 **100** |
| sortBy | ❌ | date_created | `date_created` 或 `rating` |
| sortOrder | ❌ | desc | `asc` 或 `desc` |

### 成功响应 `200`

```json
{
  "items": [
    {
      "id": "uuid",
      "product_id": "uuid",
      "user_id": "uuid",
      "rating": 8,
      "content": "很好用，推荐购买",
      "media_links": ["https://cdn.example.com/a.jpg"],
      "date_created": "2026-06-23T06:16:57.074Z"
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 20,
  "totalPages": 1
}
```

### 错误响应

| HTTP | 原因 |
|------|------|
| 400 | `{ "error": "channelSlug 与 productSku 必填" }` |
| 404 | 渠道或产品不存在 |

> 当前列表**不返回用户昵称/邮箱**，仅 `user_id`。如需展示用户名需另行约定。

---

## 3. 批量评分统计

商品列表页展示平均分、评论数，**无需登录**。

```http
POST /comments/stats
Content-Type: application/json
```

### 请求体

```json
{
  "channelSlug": "shop-a",
  "skus": ["SKU-001", "SKU-002", "SKU-003"]
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| channelSlug | string | ✅ | 渠道 Slug |
| skus | string[] | ✅ | SKU 数组 |

### 成功响应 `200`

```json
[
  { "sku": "SKU-001", "avgRating": 8.5, "count": 12 },
  { "sku": "SKU-002", "avgRating": 0, "count": 0 },
  { "sku": "SKU-003", "avgRating": 9.0, "count": 3 }
]
```

| 字段 | 说明 |
|------|------|
| avgRating | 平均评分（1～10），无评论时为 `0` |
| count | 评论条数 |

---

## 4. 批量 AI 摘要

商品详情页展示 AI 生成的购买摘要，**无需登录**。

```http
POST /comments/ai-summaries
Content-Type: application/json
```

### 请求体

```json
{
  "skus": ["SKU-001", "SKU-002"]
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| skus | string[] | ✅ | SKU 数组 |

### 成功响应 `200`

```json
[
  {
    "sku": "SKU-001",
    "avgScore": 8.2,
    "summaries": [
      "80% 用户觉得物超所值",
      "多数用户会回购"
    ]
  },
  {
    "sku": "SKU-002",
    "avgScore": 0,
    "summaries": []
  }
]
```

| 字段 | 说明 |
|------|------|
| avgScore | 综合平均分 |
| summaries | 中文摘要文案数组，无数据时 `[]` |

> 摘要由后台 AI 定时任务生成，需开启「系统配置」中的 AI 摘要任务。

---

## 5. 内容引擎 API（/content）

内容类型与字段**全局共享**（`content_types.site_key = NULL`）；条目 / 内容位 / 素材按 `site` 隔离。

**渠道口径（与前台约定）**：Next.js 从 URL 解析站 / 市场 → 渠道，调用本 API 时只把解析结果当查询条件带上；服务端按 `site` / `channel` / `productSku` 过滤数据，**不再**做「渠道是否属于该站点」二次判断，也**不维护**站点↔渠道白名单。`site_channels` 仅作可选映射/聚合提示，缺省时回退全部渠道。

**类型口径**：内容类型 / 字段全局一份（不绑站渠）。评论 Key 可用 `product_review` 或别名 `pinglun`。简写写入：`POST /neirong` 或 `POST /content/neirong`，body 带 `key` + 字段 JSON。默认**不再**双写旧 `comments_{slug}`（`settings.writeComments=true` 或 `CONTENT_REVIEW_DUAL_WRITE=1` 才开）。

`product_review` 与 `faq` / `tutorial` 等走同一套 API，数据在 `content_entries.data`（过渡期可双写旧 `comments_{slug}`）。

### 通用参数

| 参数 | 说明 |
|------|------|
| `site` | 站点 key，默认 `24kvape` |
| `channel` | Saleor 渠道 slug（如 `jp-market`） |
| `productSku` | 产品 SKU；`product_review` 可不传（站点/渠道聚合） |
| `locale` | 内容语言（通用内容用） |
| `lang` | 评论语言过滤（可选；不传包含所有语言） |
| `page` / `pageSize` | 默认 1 / 20，最大 100 |
| `siteWide` | `1` 只取站点级内容（`product_sku IS NULL`），首页/分类页用 |
| `target` | category scope 的目标分类 slug |

### 5.1 产品页内容位

```http
GET /content/slots?site=24kvape&scope=product&productSku=BANG-001
```

```json
[
  { "type": "product_review", "label": "评论", "renderer": "review_list", "position": 1 },
  { "type": "spec", "label": "规格", "renderer": "spec_table", "position": 2 }
]
```

### 5.2 读评论（统一结构）

```http
GET /content/product_review?site=24kvape&channel=jp-market&productSku=BANG-001&page=1&pageSize=10
```

```json
{
  "type": { "key": "product_review", "name": "产品评论", "renderer": "review_list", "settings": { "source": "entries", "writeComments": true, "ratingScale": 10, "moderation": true } },
  "fields": [
    { "key": "user_name", "label": "用户名", "type": "text", "read": true, "readLoginRequired": false },
    { "key": "rating", "label": "评分", "type": "rating", "read": true, "loginRequired": true },
    { "key": "content", "label": "评论内容", "type": "rich_text", "read": true, "loginRequired": true },
    { "key": "media", "label": "媒体文件", "type": "media_list", "read": true, "loginRequired": true }
  ],
  "entries": [
    {
      "id": "uuid",
      "type": "product_review",
      "status": "published",
      "created_at": "2026-12-01T10:00:00.000Z",
      "channel": "jp-market",
      "productSku": "BANG-001",
      "author": { "id": "uuid", "name": "a***@gmail.com", "avatar": null },
      "data": {
        "user_name": "a***@gmail.com",
        "avatar": null,
        "created_at": "2026-12-01T10:00:00.000Z",
        "rating": 9,
        "content": "Flavour is great…",
        "media": ["https://media.24kvape.com/media/xxx.webp"]
      },
      "likes": 3
    }
  ],
  "stats": { "count": 128, "avg_rating": 9.2, "rating_scale": 10 },
  "total": 128,
  "page": 1,
  "pageSize": 10,
  "totalPages": 13
}
```

不带 `productSku` 时返回站点/渠道级聚合，可用于首页评论墙：

```http
GET /content/product_review?site=24kvape&channel=
```

### 5.3 评论统计

```http
GET /content/product_review/stats?site=24kvape&channel=jp-market&productSku=BANG-001
```

```json
{ "type": { "key": "product_review" }, "stats": { "count": 128, "avg_rating": 9.2, "rating_scale": 10 } }
```

### 5.4 读通用内容

```http
GET /content/faq?site=24kvape&productSku=BANG-001&locale=en
```

返回结构同上，`entries[].data` 只包含启用的字段（读取不需要登录；
字段级 `read_enabled / read_login_required` 已下线，列表接口会按 `list_hidden` 过滤）。

### 5.5 提交内容 / 评论

```http
POST /content/product_review/entries
Authorization: Bearer <Logto Access Token>
Content-Type: application/json
```

```json
{
  "site": "24kvape",
  "channel": "jp-market",
  "productSku": "BANG-001",
  "locale": "en",
  "data": {
    "rating": 9,
    "content": "Flavour is great…",
    "media": ["https://media.24kvape.com/media/xxx.webp"]
  }
}
```

校验规则：

- 所有启用字段都可提交（字段级提交开关已下线）；未知字段直接拒绝
- `required` 必填
- 提交必须登录（Logto Token）或带有效 API Key
- 类型级 `submitPolicy` / `onePerUser` / `moderation` / `verifiedPurchaseRequired`（兼容旧 `verifiedPurchaseOnly`）
- 评论评分 1～10；媒体最多 6 个；默认写 `content_entries`，`writeComments` 开启时双写旧评论表

成功 `201`：

```json
{ "entry": { "id": "uuid", "status": "published", "data": { "rating": 9, "content": "…" } } }
```

### 5.6 字段能力

| 能力 | 含义 |
|------|------|
| `submit` | 允许通过接口提交 |
| `read` | 允许读取 |
| `loginRequired` | 提交必须登录 |
| `readLoginRequired` | 读取必须登录（匿名响应剥离该字段） |
| `aiEnabled` | 允许 AI 生成 |

后台在「内容 → 内容模型」里开关。

### 5.7 媒体地址

- 上传接口 `POST /comments/upload` 返回 `{ id, url, key }`
- 配了 COS + CDN 时 `url` 是 CDN 地址；旧 `/assets/{id}` 继续兼容
- 评论图 public-read；`media` 里只存公开可访问地址

### 5.8 AI 生成草稿（管理员）

```http
POST /content/admin/ai-draft
Authorization: <Directus 管理员 Token>
Content-Type: application/json

{
  "site": "24kvape",
  "typeKey": "faq",
  "productSku": "BANG-001",
  "channel": "jp-market",
  "locale": "en",
  "prompt": "语气简洁，不要医疗功效"
}
```

返回：

```json
{
  "entry": { "id": "uuid", "status": "draft", "data": { "question": "…", "answer": "…" } },
  "type": { "key": "faq", "name": "常见问题" },
  "fields": [],
  "ai": { "model": "gpt-4o-mini" }
}
```

- 只写 `status = draft`，公开列表不会返回
- 字段由 `validateSubmission` 校验；失败返回 `422` + `details`
- 需要系统设置里的 AI 配置；未配置返回 `503`
- `product_review` 也可走此接口（只写 draft）

### 5.9 管理员：评论回填

```http
POST /content/admin/migrate-reviews
Authorization: <Directus 管理员 Token>
Content-Type: application/json

{ "site": "24kvape", "dryRun": false, "switchSource": true }
```

把 `comments_{slug}` 幂等写入 `content_entries`（`data.legacy_comment_id` 去重），并可将 `settings.source` 切到 `entries`。
CLI：`npm run migrate:reviews`（`DRY_RUN=1` / `SITE_KEY=` / `SWITCH_SOURCE=0`）。

回滚读路径：`settings.source = "comments"` 或环境变量 `CONTENT_REVIEW_READ_FROM_ENTRIES=0`。
停双写：`settings.writeComments = false` 或 `CONTENT_REVIEW_DUAL_WRITE=0`。

### 5.10 错误码

| HTTP | 场景 |
|------|------|
| 400 | 参数/字段校验失败 |
| 401 | 需要登录 / Token 无效 |
| 403 | 未购买该产品（开启已购买校验时）；内容 API **不做**站点↔渠道白名单校验 |
| 404 | 站点/类型/产品不存在 |
| 422 | AI 草稿字段校验失败（`details`） |
| 409 | 重复提交 |
| 429 | 提交/上传太频繁（`Retry-After` 头） |
| 503 | 已购买校验时 Saleor 暂不可用 |
| 500 | 服务器错误 |

> 评论类型 `settings.moderation = true` 时，提交成功但 `entry.status = "pending"`，公开列表/统计只返回 `published`；后台「评论管理」可按状态筛选并改为 `published` / `rejected`。

---

## 前台对接示例

### JavaScript / Fetch

```javascript
const API_BASE = 'https://你的域名/public-api';

// 查询评论（公开）
async function getComments(channelSlug, productSku, page = 1) {
  const params = new URLSearchParams({
    channelSlug,
    productSku,
    page: String(page),
    pageSize: '20',
    sortBy: 'date_created',
    sortOrder: 'desc',
  });
  const res = await fetch(`${API_BASE}/comments?${params}`);
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}

// 提交评论（需 Logto Token）
async function postComment(logtoAccessToken, payload) {
  const res = await fetch(`${API_BASE}/comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${logtoAccessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}

// 列表页批量统计
async function getStats(channelSlug, skus) {
  const res = await fetch(`${API_BASE}/comments/stats`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channelSlug, skus }),
  });
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}
```

### curl 自测

```bash
# 查评论
curl "http://188.165.254.15:8055/public-api/comments?channelSlug=shop-a&productSku=SKU-001"

# 批量统计
curl -X POST "http://188.165.254.15:8055/public-api/comments/stats" \
  -H "Content-Type: application/json" \
  -d '{"channelSlug":"shop-a","skus":["SKU-001","SKU-002"]}'

# 发评论（TOKEN 换成 Logto 登录后拿到的真实 Access Token）
curl -X POST "http://188.165.254.15:8055/public-api/comments" \
  -H "Authorization: Bearer eyJhbGciOiJSUzI1NiIs..." \
  -H "Content-Type: application/json" \
  -d '{"channelSlug":"shop-a","productSku":"SKU-001","rating":9,"content":"很好","mediaLinks":[]}'
```

> **注意**：`Bearer` 后面必须是 Logto 返回的真实 JWT，不能写 `<Logto_Access_Token>` 占位符。

---

## 接口一览

| 方法 | 路径 | 鉴权 | 用途 |
|------|------|------|------|
| POST | `/comments` | Logto Token | 提交评论 |
| GET | `/comments` | 无 | 分页查评论 |
| POST | `/comments/stats` | 无 | 批量平均分/条数 |
| POST | `/comments/ai-summaries` | 无 | 批量 AI 摘要 |
| GET | `/content/slots` | 无 | 产品页内容位 |
| GET | `/content/:typeKey` | 无 | 读内容 / 评论 |
| GET | `/content/:typeKey/stats` | 无 | 内容统计 |
| POST | `/content/:typeKey/entries` | 按字段 | 提交内容 / 评论 |
| POST | `/content/admin/ai-draft` | Directus 管理员 | AI 生成草稿 |

---

## 评分换算参考（前台展示）

后台存 **1～10** 分。若页面要显示 5 星：

```
星级 = rating / 2   // 例如 8 分 → 4 星
```

---

## 常见问题

**Q：channelSlug 和 productSku 从哪来？**  
A：后台「内容 → 评论系统 → 渠道 / 产品」里配置，发给前台写死或跟商品数据一起下发。

**Q：跨域怎么办？**  
A：推荐前台与 API 同域（Nginx 反代 `/public-api`）。若跨域需服务端配置 CORS。

**Q：评论接口 401？**  
A：检查 Logto Access Token 是否过期、后台 OIDC 是否配置正确。

---

## 6. 分类 / 标签 / 内容位 / 预览 / API Key

### 6.1 分类与标签

```http
GET /content/taxonomy?site=24kvape&kind=category
GET /content/taxonomy?site=24kvape&kind=tag
```

分类按 `site_key` 隔离，`parent_id` 为树形；标签扁平。字段类型：

```text
category  存分类 slug
tags      存标签 slug 数组
```

提交时服务端会校验分类/标签必须存在且启用。

### 6.2 首页 / 分类页内容位

```http
GET /content/slots?site=24kvape&scope=global
GET /content/slots?site=24kvape&scope=category&target=guides
GET /content/slots?site=24kvape&scope=product&productSku=qqbang-2
```

| scope | target |
| --- | --- |
| `global` | 空，首页 |
| `category` | 分类 slug |
| `product` | 产品 SKU；空=所有产品 |

读通用内容时，首页/分类页传：

```http
GET /content/faq?site=24kvape&siteWide=1&locale=pl
```

`siteWide=1` 只返回 `product_sku IS NULL` 的站点级内容，避免把某个产品的内容带到首页。

### 6.3 预览

后台管理员生成短期 token：

```http
POST /content/admin/preview-link
Authorization: Bearer <Directus Admin Token>
Content-Type: application/json

{ "entryId": "uuid" }
```

返回：

```json
{ "url": "https://lynkvape.com/preview/content?token=...", "token": "..." }
```

读取：

```http
GET /content/preview?token=...
```

规则：

- HMAC-SHA256，1 小时过期
- 只返回该条 entry
- 不写库
- 预览页 `noindex,nofollow`

`CONTENT_PREVIEW_BASE_URL` 配置前台地址；`CONTENT_PREVIEW_SECRET` 可选，不配则用 Directus `SECRET`。

### 6.4 第三方 API Key

后台「内容模型 → 第三方 API Keys」创建。Key 只显示一次：

```text
ck_live_<base64url>
```

请求：

```http
POST /content/faq/entries
X-API-Key: ck_live_...
Content-Type: application/json
```

```json
{
  "site": "24kvape",
  "data": {
    "title": "Shipping guide",
    "body": "..."
  }
}
```

限制：

- Key 必须启用，且属于对应 site
- `type_keys` 必须包含目标类型；空数组不允许写
- scope 必须包含 `content:write`
- API Key 不能管理模型/分类/Key
- 按请求限频

创建响应只显示一次完整 Key；数据库只存 SHA-256。

### 6.5 媒体库（支持文件夹）

```http
GET /content/admin/media?site=24kvape&folder=/covers&search=&limit=80
POST /content/admin/media?site=24kvape&folder=/covers
Content-Type: multipart/form-data
```

均为 Directus 管理员接口。上传成功后写入 `media_files`（含 `folder`），返回 `url`，可直接放进 `media` / `media_list` 字段。AI 工作流可按文件夹随机抽图。

### 6.6 文本库（仅管理员，不公开）

```http
GET  /content/admin/texts?site=24kvape&search=
POST /content/admin/texts?site=24kvape
PATCH /content/admin/texts/:id
DELETE /content/admin/texts/:id
```

正文直接存 PostgreSQL，不进对象存储。文本库不再分文件夹，创建接口也不再接收 `folder`。
用户账号字段改为匹配用户模块的 `user_account`，不再从文本库抽取账号。

### 6.7 AI 工作流

```http
GET  /content/admin/ai-jobs?site=24kvape
POST /content/admin/ai-jobs?site=24kvape
PATCH /content/admin/ai-jobs/:id
DELETE /content/admin/ai-jobs/:id
POST /content/admin/ai-jobs/:id/run   # 立即运行（force 可跑未启用任务）
```

`fieldConfig` 示例：

```json
{
  "title": { "prompt": "写标题，语言 {{language}}，产品 {{title}}" },
  "cover": { "mediaFolder": "/covers" },
  "published_at": { "jitter": { "minSec": 3600, "maxSec": 86400 } }
}
```

执行结果一律写入 `content_entries.status = draft`，`author_kind = workflow`，**不会自动 published**。
后台「AI 工作流」按字段类型渲染提示词 / 媒体夹 / 抖动，无需手写 JSON（仍可展开高级 JSON）；用户账号由用户模块自动分配。

**任务不绑站/渠**：每个任务配置 `dataApiUrl` + `dataApiPassword`，运行时向数据接口 `POST { "count": N }`（头 `X-Internal-Key`），用返回的产品 JSON 替换提示词标签后再调 AI。  
前台站示例：`POST /api/public/random-products`（返回 `id/domain/channel/product/language/Specifications/...`）。

### 6.8 产品抽样（遗留：本地 Saleor 缓存）

```http
GET /content/products/sample?site=24kvape&n=5&channels=jp-market,pl-market
X-API-Key: ck_live_...   # scope 需含 products:sample；管理员可免 Key
```

```json
{
  "items": [
    {
      "id": "24kvape.com-jp-market-bang-001",
      "entryKey": {
        "site": "24kvape",
        "channel": "jp-market",
        "productSku": "bang-001",
        "locale": "ja"
      },
      "domain": "24kvape.com",
      "Specifications": {},
      "language": "Japanese"
    }
  ],
  "count": 1
}
```

`id` 只是对接别名；入库与查询仍用 `entryKey`。数据来自 Saleor 同步缓存。
