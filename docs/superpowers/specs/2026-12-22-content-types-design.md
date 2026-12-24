# 设计文档：内容平台 v2 新增三种内容类型（问答/评测/教程）

日期：2026-12-22 ｜ 状态：待批准

## Intent（为什么做）

内容平台 v2 目前只有三种类型：产品评论（product_review）、产品评论摘要（product_summary）、商户档案（merchant_profile）。要补齐电商内容矩阵：

- **产品问答**：互动式——前台用户提问，运营在后台回答（不是静态 FAQ）
- **产品评测**：结构化多篇评测（评分 + 优缺点 + 长正文），运营撰写
- **使用教程**：全站教程页（global scope）

**前期 AI 只生成摘要和评论**；问答、评测预留给运营手动填，内容为空时区块自动隐藏（前台已实现：无条目则整块不渲染）。

## 已确认的决策（2026-12-22 与用户确认）

1. 问答 = 互动问答（用户提问）；未回答的问题前台显示「**待回复**」
2. 评测 = 评分 + 优缺点 + 正文，**一个产品可有多篇**（列表 + 平均分）
3. 教程 = **全站教程页**（非产品页 tab）
4. AI 前期靠「不配置」约束（新类型字段 ai_enabled=false、不建 AI 任务），**后台不做硬限制**

## Goals / Non-goals / Anti-goals

**Goals**
- 三种新类型可提交、可管理、可渲染，走现有类型/字段/槽位/渲染器机制
- 问答走现有 content-sub（Logto 登录 + Turnstile + 限流 + 审核全继承）
- 评测多篇列表 + 平均分（复用现有 content-stats 按类型聚合）
- 全站教程页（24kvape `/tutorials`，照 trust 页模式）

**Non-goals（明确不做）**
- 不为新类型写新表/新集合/新接口（content-sub、content-list、content-stats 已按类型通用）
- 不做后台 AI 硬限制（后期要开 AI 生成问答/评测时，管线已支持：开 ai_enabled + 建任务即可）
- 不做「我的提问」页面
- 不改老店群用的旧评论系统

**Anti-goals**
- 不能违反铁律：旧列只加不改不删、旧接口行为不变；新渲染器只增不改
- 不能让公开接口外泄新类型的内部字段（沿用 content-schema 白名单）

## Constraints

- pl 仓库：`extensions/directus-extension-comment-system/`，启动引导幂等种子（`ensureGlobalType`/`ensureFields`/`ensureProductSlot`，content-bootstrap.js）；渲染白名单在 content-schema.js `publicContentData` / `GENERIC_PUBLIC_RENDERERS`
- 24kvape 是 v2 唯一前台消费者；渲染器分发在 `src/components/product/ProductContentSections.tsx:199-204`；空区块自动隐藏（engine.ts `page.entries.length ? ... : null`）
- content-sub 已按类型通用（content-v2.js:755 `loadType(body['content-slug'])` → 校验 → `entryStatusFromSettings`）
- 提交身份铁律：user_account 由服务端从 token 填，body 身份忽略（content-sub 已实现）
- 部署：Directus 重启两次（新增类型/字段行经 bootstrap 幂等补种）

## Approaches（考虑过的方案）

1. **【选中】原地加类型（复用现机制）**：新类型 = `ensureGlobalType` 种子行 + 字段 + 槽位；新渲染器只加在 content-schema 白名单与前端分发两处；问答复用 content-sub。改动最小、全部幂等、与现有三类型同构。
2. 全新集合 + 专用接口（如 questions 表 + /public-api/questions）：功能重叠、破坏「字段↔类型多对多」架构，被否。
3. 只建类型不动渲染器（问答用 faq_list、评测用 rich_text 凑合）：前台渲染形态不符（faq 是静态列表、rich_text 无评分/优缺点结构），被否。

## 设计

### 后端（pl）

**三个新类型种子**（加在 content-bootstrap.js seedDefaultContent，与 ensureReviewType 并列）：

| key | 名称 | scope | renderer | settings | 字段 |
|---|---|---|---|---|---|
| `product_qa` | 产品问答 | product | `qa_list`（新） | `{ moderation: true, source: 'entries', writeComments: false }` | account（account，is_system）、created_at（datetime，is_system）、question（text，必填）、answer（rich_text，选填）——全部 ai_enabled=false |
| `product_evaluation` | 产品评测 | product | `evaluation_list`（新） | `{ moderation: false }`（运营撰写直接发布） | title（text，必填）、rating（rating 1-10，必填）、pros（json，选填）、cons（json，选填）、content（rich_text，必填）、media（media_list，选填）——全部 ai_enabled=false |
| `product_tutorial` | 使用教程 | global | `tutorial_list`（已有渲染器，零改） | `{}` | title（text，必填）、content（rich_text）、url（text，选填）——全部 ai_enabled=false |

槽位：product_qa 与 product_evaluation 各加一条 product scope 槽位（`ensureProductSlot`，label 问答/评测，position 2/3，display_mode tab）；product_tutorial **不建槽位**——教程页按类型直拉（照 trust 页拉 merchant_profile 的模式），避免槽位机制的多余间接层。

**渲染白名单**（content-schema.js `publicContentData`，只增不改）：

- `qa_list` → `{ question, answer }`（account 剥掉，asker 经现有 user 脱敏逻辑附在条目上——沿用 review_list 的 mapListRow 形态：content_uuid/created_at/slug/likes/user/data）
- `evaluation_list` → `{ title, rating, pros, cons, content, media }`

content-v2.js `mapListRow` 加 qa_list / evaluation_list 两个分支（照 review_list 分支写法）。content-stats 已按类型通用，评测平均分无需后端新增。

**content-sub**：零改动（提问 = `content-slug: product_qa` + `data: { question }`，审核/限流/账号写入全继承）。提问进 pending（settings.moderation=true），运营在 Studio 补 answer 并发布。

**AI**：零改动。

### 前端（24kvape）

1. `ProductContentSections.tsx` 加两个渲染器分支：
   - `qa_list` → renderQa：问答卡片列表（question + answer；answer 为空显示「待回复」徽标）+ 提问表单（复用 ReviewComposer 的登录/验证码模式，content-slug 传 product_qa）
   - `evaluation_list` → renderEvaluations：区块头部平均分（复用 content-stats）+ 卡片（星级 + pros/cons 双栏 + 正文）
2. `packages/storefront-core/src/lib/content/client.ts`：加 qa/evaluation 响应类型与提交辅助（QA 提交走现有 postContentV2('content-sub')，参数化 content-slug——检查现函数是否已参数化，未参数化则加一个参数）
3. 教程页 `src/app/[market]/tutorials/page.tsx`：照 trust 页模式，siteWide 拉 `product_tutorial` 条目渲染 tutorial_list；页脚加入口链接
4. 引擎零改：loadContentSections 对任意 slot 类型通用，新渲染器注册后自动生效

### 测试与冒烟

- `test/v2-schema.test.mjs`：加 publicContentData 的 qa_list/evaluation_list 断言（account 不泄漏、白名单键正确）
- 构建 + 重启两次（bootstrap 补种类型/字段/槽位）+ 冒烟：/public-api/content-slots 出现新槽位；content-list 拉 qa/evaluation/tutorial 空列表正常；content-sub 提交 question 进 pending；Studio 补答发布后前台可见
- 24kvape：产品页出现「问答」「评测」tab（有内容才显示）、/tutorials 页、提问流程

## 留给建造者的自主项

- 字段 options 细节（如 pros/cons 的 maxItems、content 的 maxLength）按现有字段模板惯例定
- 教程页文案/SEO 元数据按 trust 页惯例
- qa_list 是否附 user（提问人脱敏）显示——按 review_list 惯例附上

## 风险

- 审核流程细节：entryStatusFromSettings 对 moderation=true 的返回需实现时核对（提问必须确实进 pending，不能直接 published）
- 老铁律：所有改动为增量；公开白名单只加 case 不改旧 case
- 评测多篇导致内容量上涨：content-list 分页已支持，槽位渲染默认 pageSize 沿用
