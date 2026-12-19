# 内容平台 v2 — 公开接口

Base: `/public-api`，除 `captcha-config` 外全部是 `POST` JSON；公开读取不需要登录。
前台通过同域 `/api/pl/*` BFF 访问；本机服务端直接访问 `COMMENTS_API_URL`。
旧的 `/public-api/content/*`（GET）和 `/public-api/comments/*` 已移除，24kvape 前台已全部切到本文件接口。

## 读取

### POST /content-list

按内容类型和 URL 定位读取列表，并带类型/字段元数据（旧前台渲染通用内容位需要）：

```json
{
  "content-slug": "product_review",
  "domain": "24kvape.com",
  "channel": "si-market",
  "slug": "bang-king-twins",
  "page": 1,
  "pageSize": 20
}
```

`content-slug` 必填；`domain`、`channel`、`slug`、`page`、`pageSize` 可选。
响应：

```json
{
  "type": { "key": "product_review", "name": "产品评论", "scope": "product", "renderer": "review_list", "settings": {} },
  "fields": [{ "key": "rating", "label": "评分", "type": "rating" }],
  "items": [{
    "content_uuid": "…",
    "parent_uuid": null,
    "created_at": "…",
    "updated_at": "…",
    "status": "published",
    "slug": "bang-king-twins",
    "likes": 0,
    "user": { "account": "v***t", "email": "v***@example.com", "name": "…", "avatar": null },
    "data": { "rating": 10, "content": "…", "media": [] }
  }],
  "total": 1, "page": 1, "pageSize": 20, "totalPages": 1
}
```

### POST /content-stats

整体统计或按 slug 批量统计：

```json
{
  "content-slug": "product_review",
  "domain": "24kvape.com",
  "channel": "si-market",
  "slugs": ["bang-king-twins", "bang-leader-4"]
}
```

响应 `stats` 是整体统计，`items[]` 每个 slug 一份，结构：

```json
{
  "count": 1, "avg_rating": 8, "rating_scale": 10,
  "rating_distribution": { "5": 0, "4": 1, "3": 0, "2": 0, "1": 0 },
  "first_review_at": "…"
}
```

只统计 published 和到期的 scheduled；请求过 `slugs` 时缺失 slug 返回 count=0。

### POST /content-slots

```json
{ "site": "24kvape", "scope": "product", "productSku": "bang-king-twins", "target": "…" }
```

返回内容位数组（`type/key/label/renderer/position/displayMode/settings`）。

### POST /content-my-list

需要 Logto token（`x-logto-access-token` 或 Bearer），账号由 token 决定，不能伪造；包含自己的待审/草稿：

```json
{ "content-slug": "product_review", "domain": "24kvape.com", "channel": "si-market", "page": 1, "pageSize": 20 }
```

响应结构与 `content-list` 相同。

### POST /content-uuid-list / content-user-list / content-detail

沿用 v2 基础接口；`content-detail` 额外带 `type`、`fields`。

### POST /content-preview

预览 token（见下）读取单条草稿/待审内容，响应结构与 `content-list` 相同，`items` 只有一条。

## 写入与互动

### POST /content-sub

提交内容；需要 Logto token，`account` 由服务端写入。评论提交还需带 `captcha-token`（启用验证码时）。
字段与旧内容 v2 一致：`content-slug`、`domain`、`channel`、`slug`、`data`、可选 `content-uuid`（父级）、`captcha-token`。

### POST /content-upload

需要 Logto token；`multipart/form-data`，文件字段 `file`（jpeg/png/webp/gif，最大 5MB）。
返回 `{ id, url, key, storage }`。

### POST /content-like

公开，无登录；`{ "content-slug": "product_review", "content-uuid": "…", "action": "like|unlike" }`。
返回 `{ id, likes }`，计数存 `content_entries.data.likes`。

## 后台预览

- `POST /public-api/content/admin/preview-link`（Directus 管理员）body `{ entryId }`
- 需要后端 env：`CONTENT_PREVIEW_BASE_URL`（前台地址）和 `CONTENT_PREVIEW_SECRET`
- 返回 `{ token, url }`，`url` 形如 `{CONTENT_PREVIEW_BASE_URL}/preview/content?token=...`
- 前台 `/preview/content` 路由通过 `POST /content-preview` 读取 token 对应条目

## 验证码

`GET /captcha-config` 返回 `{ enabled, siteKey, subLimitPerMinute }`；配置在 Directus `app_settings`
`captcha_site_key` / `captcha_secret_key`，或后端环境变量
`CONTENT_TURNSTILE_SITE_KEY` / `CONTENT_TURNSTILE_SECRET`。
