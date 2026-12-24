# 内容平台 v2 — 公开接口

Base: `/public-api`，除 `captcha-config` 外全部是 `POST` JSON；公开读取不需要登录。
前台通过同域 `/api/pl/*` BFF 访问；本机服务端直接访问 `COMMENTS_API_URL`。
旧的 `/public-api/content/*`（GET）和 `/public-api/comments/*` 已移除，24kvape 前台已全部切到本文件接口。

## 鉴权

需要登录的接口传 Logto token：`x-logto-access-token`（或 `Authorization: Bearer`）。

Logto 在未指定 API resource 时发的 access token 是 opaque token（不是 JWT），后端会用配置的
OIDC UserInfo URL 校验并取用户信息；如果拿到的是三段式 JWT，则继续用 JWKS 验签。
前台正常登录链路的 opaque token 可直接用，不需要改前端。

## 审核与发布规则

- 真实用户通过 `/content-sub` 提交：一律写入 `pending`，后台审核后再发布。问答、商品评论、产品评测都适用。
- AI 任务生成：不走用户审核，直接写入 `published`；后台 AI 任务不再提供“生成后自动发布/草稿”开关。存量 AI 生成草稿在首次升级时一次性转为已发布。
- 内容类型上的“需要审核”开关已移除；审核由提交来源决定。
- 商品评论的“单评限制”仍由内容类型 `settings.onePerUserProduct` 控制；开启时接口拒绝重复提交。商品评论仍需前台购买校验，用户提交后仍待审核。
- 产品评测后端接受登录用户提交，同样进入待审；前台是否显示评测区块仍由前端测试开关决定。

`content-list` / `content-stats` / `content-sub` 里的 `slug` 是**页面 Slug**（数据库 `product_sku`），用于定位商品页面，旧接口行为保持不变。
数据库 `content_entries.slug` 已改为系统自动生成的随机 UUID；公开接口新增 `entry_uuid` 暴露它，旧客户端忽略即可。

## 多站点识别

内容平台按请求 Host 自动解析站点，不再要求前台按站点重新构建：

- BFF 转发浏览器 Host 为 `x-storefront-host`
- 服务端内容预取在 body 里传 `storefront-host`
- 后端用 `sites.domain` 匹配站点；匹配失败回退 `body.domain` / `body.site`
- `content-list` / `content-stats` / `content-my-list` / `content-slots` / `content-sub` 都使用同一套解析
- 旧 `NEXT_PUBLIC_CONTENT_SITE` / `NEXT_PUBLIC_CONTENT_DOMAIN` 仅作兼容兜底

AI 生成任务不再选择站点，也不再使用每任务的 `site_key` / 数据接口 URL；每次按全局唯一接口返回数组逐条生成，每条直接把 `domain` / `channel` / `product` 写入内容条目。渠道与域名、分类与产品是否匹配由 Saleor 插件负责，内容平台不做这层校验。站点的域名配置仍供前台内容读取兼容。

## AI 生成任务接口

- 统一数据接口配置在 `系统配置 → OIDC / AI`：`AI 数据接口 URL（统一）`、`AI 数据接口固定密码`。
- AI 任务只配置内容类型、字段 prompt/字段配置、每天运行时间（北京时间）和启停；不再配置站点、每任务数据接口 URL、接口密码、抽样数量或每日上限。
- 运行方式：`POST` 统一 URL，header `X-Content-Data-Key: <固定密码>`，请求体空 JSON。
- 响应支持裸数组或 `{"items":[]}`。数组有几条就生成几条，不截断、不按 id 去重。
- 每条必填 `domain`、`channel`、`product`；可选 `id`、`name`、`description`、`specifications`、`language`、`locale`、`thumbnail`、`category`。平台只读这些白名单字段；不做渠道/域名/分类/产品的业务关系校验。
- 生成条目的 `site_key` 为空；`domain`/`channel_slug`/`product_sku` 直接取每条数据；AI 生成内容直接发布。
- 调度时间按北京时间每天运行一次；未设置时间的旧任务暂时沿用旧的随机时间，设置后改为固定时间。

## 读取

### POST /content-list

按内容类型和 URL 定位读取列表。请求中的 `slug` 是页面 Slug。评论、AI 摘要、商户档案、问答、评测、使用教程是自定义界面，不返回 `type` / 字段定义；通用内容段落（rich_text/faq/specs 等）才返回最小 `type` 和字段 label/type 元数据。item 统一只含界面使用字段：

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

`content-slug` 必填；`domain`、`channel`、`slug`（页面 Slug）、`page`、`pageSize` 可选。
响应：

```json
{
  "items": [{
    "content_uuid": "…",
    "entry_uuid": "…",
    "created_at": "…",
    "slug": "bang-king-twins",
    "likes": 0,
    "user": { "account": "v***t", "email": "v***@example.com", "name": "…", "avatar": null },
    "data": { "rating": 10, "content": "…", "media": [] }
  }],
  "total": 1, "page": 1, "pageSize": 20, "totalPages": 1
}
```

通用渲染器响应才额外带：

```json
{
  "type": { "key": "faq", "name": "常见问题", "scope": "product", "renderer": "faq_list" },
  "fields": [{ "key": "question", "label": "问题", "type": "text" }, { "key": "answer", "label": "回答", "type": "rich_text" }]
}
```

`type` 只保留 `key/name/scope/renderer`，不再返回 `settings`；`fields` 只保留 `key/label/type`，不返回隐藏字段。

自定义渲染器的 item 形态（不再带通用 envelope）：

- `product_review`：`content_uuid / entry_uuid / created_at / slug(页面 Slug) / likes / user / data(rating,content,media)`
- `product_summary`：`slug(页面 Slug) / entry_uuid / data(summaries)`
- `merchant_profile`：`data`（不含 account）
- `product_qa`：`content_uuid / data(question,answer)`；不返回 `type/fields`
- `product_evaluation`：`content_uuid / entry_uuid / created_at / user / data(evaluation_title,evaluation_rating,evaluation_content,evaluation_pros,evaluation_cons,evaluation_media)`；不返回 `type/fields`
- `usage_tutorial`：`content_uuid / data(tutorial_title,tutorial_content,tutorial_media)`；不返回 `type/fields`
- 通用渲染器：`content_uuid / data`，并带 `type` 和字段 label/type

### POST /content-stats

整体统计或按页面 Slug 批量统计（请求字段仍叫 `slug`/`slugs`）：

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

返回内容位数组（`type/key/label/labelI18n/renderer/position/displayMode`）。`labelI18n` 是后台为每个语言配置的标题；前台按当前语言取用，缺省回退 `label`。公开接口不再返回类型 settings。

### POST /content-user-sync

前台 Logto 登录成功后调用一次，只做 token 校验并把用户 upsert 到 `comment_users`（后台「用户管理」）；不读取评论、不需要 body。需要 Logto token：

```http
POST /public-api/content-user-sync
x-logto-access-token: <Logto access token>
```

返回 `{ "ok": true }`。幂等，重复调用只会更新用户档案，不会重复建人。

### POST /content-my-list

需要 Logto token（`x-logto-access-token` 或 Bearer），账号由 token 决定，不能伪造；包含自己的待审/草稿：

```json
{ "content-slug": "product_review", "domain": "24kvape.com", "channel": "si-market", "page": 1, "pageSize": 20 }
```

响应结构与 `content-list` 相同。

### POST /content-uuid-list / content-user-list / content-detail

沿用 v2 基础接口；`content-detail` 只读取公开可见（published 或已到期 scheduled）条目；列表隐藏字段会在详情返回，`type`/`fields` 也按详情可见字段给出。

### POST /content-preview

预览 token（见下）读取单条草稿/待审内容，响应结构与 `content-list` 相同，`items` 只有一条。

## 写入与互动

### POST /content-sub

提交内容；需要 Logto token，`account` 由服务端写入。评论提交还需带 `captcha-token`（启用验证码时）。
字段与旧内容 v2 一致：`content-slug`、`domain`、`channel`、`slug`（页面 Slug）、`data`、可选 `content-uuid`（父级）、`captcha-token`。

- 提交成功返回 `201`，但用户内容状态固定为 `pending`，不会立即出现在公开列表。
- `product_evaluation` 同样接受登录用户提交；不再返回“仅后台可发布”的 403。
- 账号由 Logto token 写入；`onePerUserProduct` 开启时重复提交返回 `409`。

### POST /content-upload

> 上传支持图片（jpg/png/webp/gif，最大 5MB）和视频（mp4/webm/ogg，最大 50MB）；仍需要 Logto token 和账号限流。

需要 Logto token；`multipart/form-data`，文件字段 `file`（jpg/png/webp/gif 或 mp4/webm/ogg）。
返回 `{ id, url }`。

### POST /content-like

公开，无登录；`{ "content-slug": "product_review", "content-uuid": "…", "action": "like|unlike" }`。
返回 `{ id, likes }`，计数存 `content_entries.data.likes`。

## 后台预览

- `POST /public-api/content/admin/preview-link`（Directus 管理员）body `{ entryId }`
- 需要后端 env：`CONTENT_PREVIEW_BASE_URL`（前台地址）和 `CONTENT_PREVIEW_SECRET`
- 返回 `{ token, url }`，`url` 形如 `{CONTENT_PREVIEW_BASE_URL}/preview/content?token=...`
- 前台 `/preview/content` 路由通过 `POST /content-preview` 读取 token 对应条目

## 验证码

`GET /captcha-config` 返回 `{ enabled, siteKey, subLimitPerMinute }`。验证码配置统一优先读环境变量 `CONTENT_TURNSTILE_SITE_KEY` / `CONTENT_TURNSTILE_SECRET`；Directus `app_settings` 里旧的 `captcha_site_key` / `captcha_secret_key` 仅作 env 未配置时的兜底，后台两个输入框已隐藏，避免公用系统被误改。
