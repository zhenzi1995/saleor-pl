# 商家运营后台架构对比

> 日期：2026-12-23  
> 前提：不采用 Payload；现有 Directus 内容/评论/AI 平台保持不变。  
> 目标：合作方登录、订单/物流/手动录单、库存列表及接口、结算账单和利润。
>
> 补充确认（2026-12-23）：这些订单是合作方自己的订单，库存也由各自维护，和 Saleor 的订单/仓库不是同一套数据。若确实只有这三块功能，请直接看第 5 节“方案 C：完全自建轻量业务后台”；下面的 Saleor 主数据方案不适用。

## 1. 如果订单和库存以 Saleor 为主

不建议再找一个 CMS 来当业务后台。更合适的是：

> **给 Saleor 做“业务底座”，另外建一层轻量的 Partner Ops（合作方运营/结算服务）。**

如果订单、库存本来就以 Saleor 为主：

- 订单、付款、发货、物流、仓库库存：继续以 Saleor 为准
- 合作方账号、合作方专属 API、成本快照、利润、结算账本：放到新的 Partner Ops
- Directus：只继续管内容、评论、AI，不搬业务数据

这样不用复制一套订单和库存，后面也不会出现“Saleor 库存和 Payload 库存哪个对”的问题。

## 2. 为什么不是让合作伙伴直接用 Saleor Dashboard

Saleor 有用户、组、权限和渠道权限，但它的 channel permissions 是界面可见性限制，不是严格的租户安全边界。官方文档也明确说它不是完整的对象级授权或渠道隔离。

所以外部合作方不建议直接登录 Saleor Dashboard：既做不到可靠的按合作方隔离，也会把内部订单/商品界面暴露出去。

合作方需要单独的登录入口和 API；由 Partner Ops 自己做合作方身份、数据归属和访问控制。

## 3. 方案 A（推荐）：Saleor 为主数据 + Partner Ops 服务

### 3.1 职责划分

| 数据/能力 | 归属 |
|---|---|
| 商品、SKU、渠道 | Saleor |
| 订单、手动订单 | Saleor（DraftOrder） |
| 付款状态、发货、物流单号 | Saleor Order / Fulfillment |
| 仓库、可售库存 | Saleor Warehouse / Stock |
| 合作方账号、租户、API Key | Partner Ops |
| 成本快照、费用、退款、利润 | Partner Ops 账本 |
| 结算周期、账单、结算确认 | Partner Ops 账本 |
| 内容、评论、AI 生成 | Directus，保持现状 |

### 3.2 数据流

```text
合作方插件 ──API Key──▶ Partner Ops API
                            │
                            ├─ 手动订单 → Saleor DraftOrder
                            ├─ 库存调整 → Saleor Stock API
                            └─ 写成本/费用/利润账本 → Ops PostgreSQL

Saleor ──webhooks──▶ Partner Ops
                          ├─ 订单同步（仅引用/镜像）
                          ├─ Fulfillment/物流同步
                          └─ 生成订单成本、费用、退款记录
```

- 不用直接写 Saleor 数据库，只走 Saleor GraphQL / Webhook。
- Ops 里不维护第二套权威订单和库存；只保存订单引用、合作方字段、成本快照和账本。
- Saleor 的 `DraftOrderCreate` 可以用于手动录单，后续继续走 Saleor 的订单/履约流程。
- 发货和跟踪号可写入 Saleor fulfillment，同时把物流事件同步到 Ops 供页面展示。
- 库存若允许合作方改，接口只接收增量，由 Ops 调 Saleor Stock API 更新；平台内部再记录操作流水和审计日志。

### 3.3 技术栈建议

不引入 CMS 框架，采用轻量 TypeScript 服务：

```text
Partner Ops (Node + TypeScript)
  Next.js App Router 或 NestJS
  PostgreSQL + Drizzle/Prisma
  Logto OIDC（合作方登录；可与前台共用 Logto，单独 app/client）
  API Key（每个合作方一个 service user）
  可按需要加 Redis/BullMQ 处理 webhook 重试和定时任务
```

前端后台可以用现有 Next.js 技术栈做：

- 内部运营：用现有 Saleor App 插件加订单/库存页面
- 合作方：单独的 Partner Portal 页面和 API
- 两边共享 Ops 的权限和账本数据库

如果团队熟悉 Directus 扩展，也仍然不建议把订单/账本塞进 Directus 的普通 Collection；复杂事务和账本逻辑需要独立服务。

### 3.4 接口草稿

合作方接口仍建议独立版本前缀，例如 `/api/partner/v1`：

```text
POST /orders                         手动订单/插件推送
GET  /orders                         合作方自己的订单列表
GET  /orders/:id                     订单、订单行、物流
POST /orders/:id/shipments           发货/物流
GET  /inventory                      库存列表
POST /inventory/adjustments          库存增量调整
GET  /inventory/movements            库存流水
GET  /settlements                    结算单
GET  /settlements/:id                利润明细
```

关键规则不变：

- 合作方身份从 API Key/登录态取，不接受 body 里指定其他 partner。
- 手动订单使用幂等键，防重复。
- 价格、成本、费用在下单时保存快照。
- 利润由账本流水汇总，结算确认后锁账。
- 订单/库存的权威变更尽量回到 Saleor；Ops 的账本不能反过来覆盖 Saleor。

## 4. 方案 B：只扩展现有 Saleor App 插件

适合：**只有内部员工使用，不需要外部合作方自己登录**。

可以继续在 `saleor-app-plugin` 加订单、发货、库存页面，复用现有 Saleor App 的认证和 GraphQL 客户端。它已经有库存表同步模块，也能少一个部署。

但外部合作方登录的问题仍然要解决：

- Saleor Dashboard 的用户和渠道权限不适合做外部租户隔离
- App 插件本身是给内部 staff 用的，不是合作方门户

因此如果要做合作方账号、API Key、利润账本，仍然需要 Partner Ops。区别只是内部员工的页面放在现有插件里，还是放在新服务里。

## 5. 方案 C：完全自建轻量业务后台

适合：订单/库存并不全在 Saleor，或者合作方要独立管理另一套业务。

```text
Next.js + TypeScript
PostgreSQL + Drizzle
Logto 或自建登录
REST API + OpenAPI
Postgres 事务做订单、库存、账本
Refine / React 自建管理页
```

优点：

- 数据模型完全按业务来，不受 CMS 抽象限制
- 事务、锁、幂等、审计日志可以按需要设计

缺点：

- 登录、后台、权限、导入导出、操作日志都要自己搭
- 如果订单/库存来源是 Saleor，先要明确主数据同步，容易做重

如果选择这条，建议把订单和库存的业务规则写清楚后再开始，不要先写 UI。

## 6. 方案 D：ERPNext / Odoo

适合：老板真正想要的是“完整 ERP”，而不只是订单/库存/账单三个模块。

现成能力包括销售订单、采购、库存、发货、发票、会计和报表。但：

- 系统大，配置和学习成本高
- 与 Saleor 的商品/订单/库存同步需要开发
- “每个合作方分别计算利润”的规则往往仍要定制
- 自托管和升级维护也是长期成本

不建议为了三个模块就上 ERP。除非后续确认要管理采购、成本、会计和完整供应链。

## 7. 方案对比

| 方案 | 适合场景 | 粗工作量 | 主要风险 |
|---|---|---:|---|
| Saleor 主数据 + Partner Ops | 订单/库存主要在 Saleor | 约 5～8 周 | Saleor API/webhook 同步、权限边界 |
| 扩展 Saleor App 插件 | 只给内部员工用 | 约 3～5 周 | 不能直接当外部合作方门户 |
| 自建轻量业务后台 | 独立业务、不受 Saleor 限制 | 约 5～8 周 | UI/权限/事务要自己搭 |
| ERPNext / Odoo | 要完整 ERP | 周～月，难估 | 过度设计、定制和集成成本 |
| Payload 独立后台 | 想快速有通用后台 | 约 5～7 周 | 订单/库存容易和 Saleor 形成两套主数据 |

以上工期按 1 名全栈开发估算，不含需求反复、支付接口、发票/PDF、历史数据迁移。

## 8. 建议的下一步

如果你们的订单和库存主要在 Saleor：

1. 先用 2～3 天验证：
   - 通过 Saleor `DraftOrderCreate` 建一个手动订单
   - 用一个 webhook 收到订单/发货事件
   - 通过 Saleor Stock API 调一次库存
   - 在 Ops 里写一条成本和利润账本
2. 验证通过后，再开发合作方登录、API、账本和页面。

如果订单/库存不是以 Saleor 为主，就走方案 C，但也要先把数据源和利润公式定下来。

## 参考资料

- [Saleor Permissions](https://docs.saleor.io/developer/permissions)
- [Saleor 文档：channel permissions 不是安全隔离边界](https://github.com/saleor/saleor-docs/blob/c1bc25502c240a9d2e633adb2c8b1f7dee1b6a84/docs/developer/permissions.mdx)
- [Saleor DraftOrderCreateInput](https://docs.saleor.io/api-reference/orders/inputs/draft-order-create-input)
- [Saleor Webhook Event Types](https://docs.saleor.io/api-reference/webhooks/enums/webhook-event-type-async-enum)
