# 旧链路审计（2026-12-24）

> 范围：当前 Directus 扩展代码、本地开发库、生产公开接口探测。  
> 状态：清理前审计快照。后续已按第 7 节执行清理：删除手动 Saleor 同步接口/按钮/模块、旧 AI 评论/摘要和 sampling/旧评论 helper；第二轮把 app_settings 的 10 个旧设置列也 DROP 了（只删字段元数据会被 Directus 重新识别为英文新字段）。其余旧列和值保留。

## 结论

“自动同步 Saleor 商品”已经不再是定时/启动自动任务，但**旧链路还没有彻底清完**：

- 仍有管理员可手动调用的 Saleor 商品同步接口和产品页按钮
- 旧 AI 自动评论/摘要的代码、设置字段、表数据还留着，但已没有调用入口
- 旧评论 HTTP 接口和旧评论数据表已经清掉
- Saleor 插件的 SEO 评分仍在调用已经删除的旧 `/comments/stats`
- 一批旧列/旧值按兼容规则留在数据库里

## 1. 仍能被触发的旧链路

### 1.1 手动 Saleor 商品同步

代码还在：

- `POST /public-api/admin/sync-saleor-products`：`src/endpoints/index.js`
- 产品列表页的“Saleor 同步”按钮：`src/lib/studio-trim.js`
- 同步实现：`src/lib/saleor-sync.js`

调用后会：

1. 从 `SALEOR_API_URL` / `SALEOR_CHANNELS` 拉商品 slug
2. 写入旧 `products` 表
3. 写入 `app_settings.saleor_skus_by_channel`
4. 追加旧 `app_settings.ai_comment_skus`

生产探测结果：接口仍存在（未登录返回 403），说明这个旧入口还在。

建议：确认没人在用后，删产品和同步按钮、`/sync-saleor-products` 路由以及旧同步代码。

### 1.2 旧 AI 自动评论/摘要

旧函数还在：

- `src/lib/ai.js`：`generateComment()`、`generateSummaries()`
- 只有 `langName()` 仍被新 AI 任务和内容数据接口使用

旧设置字段还在 `app_settings` 中，但全是 `hidden=true`：

- `ai_comment_enabled`
- `ai_comment_daily_count`
- `ai_comment_channel_slug`
- `ai_comment_skus`
- `comment_prompt`
- `ai_summary_enabled`
- `ai_summary_times`
- `summary_prompt`

启动/定时任务里已经没有旧 AI 评论和摘要的调度，旧函数也没有 import 调用。

但手动 Saleor 同步仍会更新 `ai_comment_skus`，所以这条旧 AI 链路还有一条“入口”存在。

### 1.3 旧的 product sampling 代码

- `src/lib/content-products.js` 的 `sampleProducts()` 已无调用
- 同文件的 `buildProductAliasId()` 仍被新的 AI 数据接口使用，不能整文件删除

## 2. 已经没有的旧东西

- 旧评论表 `comments_%` / `ai_summaries` / `ai_comment_runs` / `comment_manager`：本地库已不存在
- 旧评论相关集合元数据、字段、关系：启动清理逻辑会删除
- 旧 `/public-api/comments/*`：当前扩展已经没有路由
- 旧 AI 自动评论/摘要没有启动或定时调用
- 自动 Saleor 同步：启动、保存配置、每天 00:05 三个触发点已移除

本地验证：

```text
SELECT tablename FROM pg_tables WHERE tablename LIKE 'comments_%' ...;
→ 0 行
```

## 3. 生产外部仍存在的旧调用

Saleor 插件的 SEO 评分仍调用旧路径：

```text
POST /public-api/comments/stats
```

生产探测返回 404；当前正确的接口是：

```text
POST /public-api/content-stats
```

Saleor 插件里 `src/modules/seo/listing/details.ts` 的 `fetchRating()` 还在使用旧路径，需要改成 `content-stats` 并按新返回结构解析。

## 4. 只留下代码、没有调用的辅助逻辑

以下 `content-schema.js` helper 已没有调用：

- `reviewWritesComments()`
- `usesEntriesStore()`
- `typeRequiresVerifiedPurchase()`
- `isReviewType()` 只被 `usesEntriesStore()` 调用

保留的旧环境变量说明：

- `CONTENT_REVIEW_DUAL_WRITE`
- `CONTENT_REVIEW_READ_FROM_ENTRIES`
- `SALEOR_SYNC_ON_START`

这些变量现在不再控制有效的自动流程。

## 5. 本地数据库里仍有的旧数据

以下是本地开发库的实测结果，不代表生产数量，但说明这些旧值仍在：

| 位置 | 残留 |
|---|---|
| `app_settings` | 8 个旧 AI 设置字段、`saleor_sync_enabled`、`saleor_skus_by_channel` |
| `app_settings` | `ai_comment_skus` 还有 19 个 SKU；`saleor_skus_by_channel` 有欧/日/枢纽 3 个渠道 |
| `content_ai_jobs` | 旧列 `site_key/data_api_url/data_api_password/product_source/sample_count/daily_limit/schedule_cron/auto_publish` 仍在；3 个任务里还存着旧数据接口 URL 和旧抽样/每日上限值 |
| `products` | 仍存在，约 19 条旧商品记录；集合隐藏 |
| `content_entries` | 旧列 `site_key/source_ref/author_*` 等仍在；98 条有旧 `source_ref`，`site_key` 全为 NULL |
| `content_ai_logs` | 旧表/集合还在，隐藏、空表；当前记录在 `content_ai_runs` |
| `content_fields` | 遗留 `type_id` 列仍在；绑定实际走 `content_type_fields` |
| `content_types.settings` | `source/moderation/submitPolicy/writeComments/communityContentVersion/verifiedPurchaseOnly/aiPrompt` 等历史键仍在；其中部分仍被旧代码或迁移读取，不等同于当前审核规则 |

按项目“旧列只加不改不删”的规则，这些列建议不要直接 DROP。  
可以后续清理的是：已经没有用的代码、旧的隐藏 UI、旧数据和旧文档。

## 6. 站点相关仍然保留的部分

这些不是死链路，因为还在影响功能：

- `sites` / `site_channels` / `content_slots` 仍存在，导航隐藏
- `内容位`、`captcha` 的 `captcha_site_key` 等字段与站点变量无关，不能按名字误删
- 站点管理页面仍然可以直接访问 `/admin/content/sites`
- 内容列表早已移除站点筛选，但底层 `site_key` 兼容字段保留

## 7. 建议清理顺序

1. 确认没人手动用“Saleor 同步”后，删除：
   - `POST /public-api/admin/sync-saleor-products`
   - products 列表页按钮
   - `src/lib/saleor-sync.js`
2. 删除 `content-products.js` 里已死的 `sampleProducts()`，保留 `buildProductAliasId()`
3. 删除 `ai.js` 里旧的评论/摘要函数，保留 `langName()`
4. 清理 `content-schema.js` 中已死的旧评论读写 helper
5. 清理旧的环境变量示例和文档中的 `SALEOR_SYNC_ON_START` / 旧 AI 评论说明
6. 旧列、旧 `products`、旧 `ai_comment_skus` 等是否清空，需要单独确认；不建议直接删列
7. 修 Saleor 插件 SEO 评分的 `/comments/stats` → `/content-stats`

## 8. 本次没有改代码

本次只做了代码审计和公开接口探测；没有删除任何路由、字段或数据。
