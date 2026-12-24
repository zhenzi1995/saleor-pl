# 审计报告：评论系统 / 内容平台接口字段暴露

> 日期：2026-12-19 ｜ 范围：pl 仓库 Directus 扩展（`extensions/directus-extension-comment-system/`）对外 HTTP 接口 + 24kvape 前台消费侧 + 老店群依赖。

## 修复状态（2026-12-19，用户确认「只修安全暴露」后实施）

| 修复项 | 状态 |
|---|---|
| ai-jobs 响应 `productSource.password` 透传 | ✅ 已修：`mapJobRow` 返回前 `delete productSource.password`（content-ai-jobs.js:66） |
| 存量旧行明文密码 | ✅ 无需新写：`migrateAiJobPasswords`（content-ai-jobs.js:267-292）已接启动钩子（hooks/index.js:303），重启自动迁到加密列并清原字段 |
| run 响应的 entries | ✅ 已更正审计结论：本就是摘要对象（content-ai-jobs.js:833-839），无需修复 |
| media 内部列 | ✅ 已修：GET items 与 POST item 去掉 `site_key`（date_created UI 显示用，保留）；POST 响应去掉 `key`（filename_disk） |
| texts 内部列 | ✅ 已修：GET/POST/PATCH 去掉 `site_key`、`date_created`（date_updated UI 显示用，保留） |
| sync-saleor-products | ✅ 已修：响应去掉 `apiUrl`、`slugs`（UI 只读 ok/productsCreated/aiCommentSkusAppended） |

公开 v2 接口、24kvape 前端死字段、其余建议项**未动**（用户选择只修安全暴露）。

## 一、架构事实

| 事实 | 说明 |
|---|---|
| pl 仓库只实现内容平台 v2 | 全部端点挂 `/public-api`（`src/endpoints/index.js:14`）；旧 `/public-api/comments/*`、`/public-api/content/*` 路由已删除（dist 与 src 一致） |
| 13 个老店群用**另一套旧系统** | `website01-10`（saleor/）+ `skin-work/website01、website12` + `lynkvape` 调 `https://review.lynkhex.com/public-api/comments*`，**不在 pl 仓库内**。13 份前端代码 md5 完全一致 |
| 24kvape 是 pl v2 唯一消费者 | 浏览器侧走同域 BFF `/api/pl/*` 白名单（10 个 pl 路径 + `/api/pl-file/assets`），SSR 直连 `COMMENTS_API_URL`。鉴权用 `x-logto-access-token` 头（`client.ts:181-188`） |
| 公开 v2 接口已白名单收敛 | `content-schema.js` 的 `publicType`/`publicRenderFields`/`entryData`/`listVisibleData`/`publicContentData` 逐字段挑选，**无 DB 行透传**；透传只发生在管理员端点 |

## 二、公开 v2 接口字段矩阵

代码：`src/endpoints/content-v2.js`，白名单：`src/lib/content-schema.js`。

| 端点 | 方法/鉴权 | 响应字段 | 标注 |
|---|---|---|---|
| `/captcha-config` | GET | `{enabled, siteKey, subLimitPerMinute}` | `subLimitPerMinute` 前端零消费（前端解析了没用） |
| `/content-list` | POST | `type{key,name,scope,renderer}`、`fields{key,label,type}`、`items[]`、`total/page/pageSize/totalPages` | items 按渲染器收敛：review_list→`{content_uuid,created_at,slug,likes,user,data{rating,content,media}}`；summary→`{slug,data{summaries}}`；merchant_profile→`{data}`（去 account）；通用→`{content_uuid,data}`（滤 list_hidden） |
| `/content-stats` | POST | `{stats{count,avg_rating,rating_scale,rating_distribution,first_review_at}, total, items[{slug,stats}]}` | `rating_scale`、`first_review_at` 前端零消费（前端固定按 /2 折算 5 星） |
| `/content-uuid-list` | POST | 同 content-list | — |
| `/content-user-sync` | Logto | `{ok:true}` | 文档多写 `id`（docs 冗余） |
| `/content-my-list` | Logto | 同 content-list | — |
| `/content-user-list` | POST | 同 content-list | 公开：凭 user-account 可枚举他人已发布条目（设计如此） |
| `/content-detail` | POST | 同 content-list 单条 | — |
| `/content-preview` | 管理员签发 token | 同 content-list，但 `fields` 额外含 `required/aiEnabled/listHidden/options`；`data` 不过滤 list_hidden | **实际比文档声明暴露多**（token 门控，风险低） |
| `/content-slots` | POST | `[{type,key,label,renderer,position,displayMode}]` | `key` 前端不读（本地预览才自己构造 key） |
| `/content-like` | POST | `{id,likes}` | `id` 前端声明但从不读 |
| `/content-upload` | Logto | `{id,url}` | 文档多写 `key/storage`（代码不返回，文档冗余） |
| `/content-sub` | Logto+Turnstile | content-list item 形态 + `updated_at` | — |

**公开侧结论**：白名单做得较干净。残余可议点只有 ①`user.email` 脱敏后仍含邮箱域名（`mask-public.js`，设计如此）；②preview 的 `options` 透传；③少量「后端返回了但前端不消费」的字段（subLimitPerMinute、rating_scale、first_review_at、slots.key、like.id）——这些是**前端不需要**，不是敏感。

## 三、管理员端点字段矩阵（主要暴露点）

代码：`src/endpoints/content.js`、`src/endpoints/index.js`。

| 端点 | 响应字段 | 标注 |
|---|---|---|
| `/content/admin/preview-link` | `{token,url}` | token 负载只含 entryId/typeId/siteKey，干净 |
| `/content/admin/bootstrap` | `{ok,siteKey,typeId}` | 干净 |
| `/content/admin/media` GET | items 7 列：`id,url,type,title,folder,site_key,date_created` | **内部**：site_key、date_created |
| `/content/admin/media` POST | `{id,url,key,folder,item}` | **内部**：`key`=directus_files.filename_disk 存储键 |
| `/content/admin/entry-account-ids` | `{ids}` | 干净 |
| `/content/admin/texts` GET/POST/PATCH | 8 列全列 `returning('*')`：`id,site_key,slug,title,body,enabled,date_created,date_updated` | **内部**：site_key、date_updated 等 |
| `/content/admin/ai-jobs` GET/POST/PATCH | ~18 字段：`id,siteKey,name,typeId,enabled,fieldConfig,productSource,dataApiUrl,dataApiPasswordSet,sampleCount,scheduleCron,dailyLimit,autoPublish,lastRunAt,lastError,dateCreated,dateUpdated,lastRun?` | ⚠️ **productSource 整体透传，迁移前旧行可能含明文 password**（见下）；`dataApiUrl` 内部地址；`lastError` 内部细节 |
| `/content/admin/ai-jobs/:id/run`（wait:true） | `{jobId,created,failed,skipped,entries,errors}` | ~~entries = 原始行~~ **已更正**：entries 实为摘要对象 `{id,productSku,channel,domain,aliasId}`（content-ai-jobs.js:833-839），无内部列，无需修复 |
| `/content/admin/ai-runs` | `{items{id,jobId,jobName,status,created,failed,skipped,error,startedAt,finishedAt},total,page,pageSize,totalPages,statusCounts}` | `error` 内部细节 |
| `/admin/sync-saleor-products` | `{ok,apiUrl,channels,perChannel,totalSlugs,productsCreated,productsSkipped,aiCommentSkusAppended,aiCommentSkusTotal,slugs}` | ⚠️ `apiUrl` 内部 Saleor 地址；`slugs` 全量商品列表 |

## 四、敏感暴露点（按风险排序）

1. **【已亲验·最高】ai-jobs 旧明文密码**：`mapJobRow` 把 `product_source` 整个 JSON 放响应（`content-ai-jobs.js:74`）。迁移前旧行的密码存在 `product_source.password`（:193-195 注释「旧明文/旧 product_source.password 透传」），新写入才删掉（:226）。任何能读该管理员接口的人（含浏览器扩展/XSS）可拿到数据接口密码。**建议优先处理**。
2. ~~**ai-jobs/:id/run 的 entries 原始行**~~ **已更正**：entries 实为摘要对象 `{id,productSku,channel,domain,aliasId}`（content-ai-jobs.js:833-839），原始行只在服务端内部使用，**无需修复**。
3. **media/texts 内部列**：`site_key`、`date_created`、`filename_disk`（POST media 的 `key`）。
4. **sync-saleor-products**：`apiUrl` 内部地址 + `slugs` 全量商品列表。
5. **hooks 装饰后的原生 content_entries 读取**：`filter('content_entries.items.read')`（`hooks/index.js:33-77`）只追加脱敏 `user`/`user_matched` 并替换 `data.account`/`author_name`，**其余全表列仍按 Directus 字段权限返回**（author_id、author_admin_id、source_ref、parent_uuid、type_id 等）。最终可见面取决于 Directus 权限配置，不在代码内——**需人工在后台核对字段权限**。
6. **settings.read**：app_settings 其余列（含 `ai_api_key`、`captcha_secret_key`）按 Directus 权限返回，`trimSettings` 只裁 UI 字段。
7. 公开接口的脱敏邮箱仍含域名（`mask-public.js`），可再收紧（如只留首字符+`***`）。

## 五、24kvape 前端死字段清单

**关键结论：其中大部分后端公开接口本来就不返回——是前端类型声明冗余，不是后端泄露。** 类型集中定义在 `packages/storefront-core/src/lib/content/client.ts` 与 `lib/comments/types.ts`。

| 字段 | 声明处 | 状态 |
|---|---|---|
| `ContentField.required/submit/loginRequired/readLoginRequired/aiEnabled/options` | client.ts:17-24 | 声明+透传，全仓库零读取；`readLoginRequired` 的「登录后补拉」流程从不按该标记过滤 |
| `ContentV2Type.scope/settings` | client.ts:56-57 | normalize 复制但渲染零读取 |
| `ContentStats.rating_scale/first_review_at` | client.ts:130-132 | normalize 后无消费方 |
| `ContentSlot.key/settings` | client.ts:159,164 | 响应不读 |
| `ContentUploadResult.key/storage` | client.ts:91-92 | 无消费方 |
| `captcha-config.subLimitPerMinute` | client.ts:35 | 解析（:371）但无消费方 |
| `ContentV2User.avatar/ContentAuthor.avatar/kind` | client.ts:42,106-109 | 映射后从不渲染（头像用本地 ReviewAvatar） |
| content-like 响应 `id` | client.ts:529 | 只读 likes |
| content-user-sync 响应整体 | client.ts:463 | 不读 |
| `fetchContentStats` 返回的 type/total | client.ts:402-407 | 调用方只取 `.stats` |
| `CommentAiSummary.avgScore` | types.ts:30 | engine.ts:163 恒赋 0，实际由 stats 重算 |
| `CommentItem.product_id` | types.ts:3 | 恒空串（engine.ts:49） |
| `ContentEntry.status/published_at/publish_at/locale` | client.ts:115-121 | 非 v2 响应字段，前端本地硬编码 |

其他前端发现：

- **BFF 死端点**：`src/app/api/sf/stock/[...path]/route.ts:12-13` allowlist 里 `sitemap`、`deal-lookup` 前台从不调用（deal 数据来自 storefront-config 的 `deals` 字段）。
- **locale/lang 从未发给 pl 后端**：`contentV2ListBody`（client.ts:353-363）无 locale——后端若按 locale 过滤，前端永远不会触发。
- payment eligibility 的 `estimatedDiscount/userKind/evaluatedAmount/amountRange` 未发现渲染消费（只 grep 了 cart/pay 目录，未全局穷尽）。

## 六、老店群（旧系统）依赖

- 13 个项目（website01-10 + skin-work/website01、website12 + lynkvape）代码同一份（`lib/comments/*.ts` md5 一致），端点：`GET /comments`、`POST /comments(stats|ai-summaries|like|提交|upload)`、`GET /comments/mine`。
- 依赖字段：`CommentItem` 全 10 字段（id、product_id、user_id、rating、content、media_links、likes、date_created、product_sku、user_email）、分页 5 字段、stats(avgRating,count)、aiSummary(avgScore,summaries)、like{id,likes}、upload{id}。
- 该旧系统在 **review.lynkhex.com**，不在 pl 仓库内，本轮不审计。
- `storefront-skin/store/javascript_ios/storefront-template-diff`：未发现调用。

## 七、建议收缩方向（只建议，未执行）

1. **优先**：ai-jobs 响应从 `productSource` 剥掉 `password`；顺手清理存量旧行的明文密码（迁到加密列或置空）。
2. 管理员端点收敛：media/texts 去掉 site_key/date_created/filename_disk；~~run（wait）的 `entries` 改摘要化~~（已核实本就是摘要对象，无需改）；sync 去掉 apiUrl、slugs 或改分页摘要。
3. 前端：删 ~15 个死类型字段（纯前端改动，无兼容风险）。
4. 原生 content_entries 字段权限：人工在 Directus 后台核对。
5. 收缩 pl v2 公开字段只会影响 24kvape（唯一消费者），决策前无需再查其他前台。

## 八、未覆盖 / 风险

- Saleor GraphQL 十几个 query 文件只定位了调用入口，未逐字段核对「字段 vs 渲染」。
- 原生 `/items/content_entries` 的实际可见字段取决于 Directus 权限配置（代码外），需人工确认。
- 老店群只验证了 comments 模块 md5 一致，未 diff 全部 UI 组件；未查编译产物里的内联请求。
- 旧评论系统（review.lynkhex.com）不在本仓库，其字段暴露面未知。
