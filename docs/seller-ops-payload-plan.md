# 商家运营后台方案：Payload 独立系统

> 日期：2026-12-23  
> 状态：方案草案，待确认后再开始开发  
> 范围：**不改现有 Directus 内容平台**，单独新建一套 Payload + PostgreSQL 的商家运营后台
>
> 补充确认（2026-12-23）：订单是合作方自己的订单，库存各自维护，与 Saleor 订单/仓库无关，且基本只有订单物流、库存、账单这三块。此文档的数据模型和接口草案仍可作为参考；如果不用 Payload，用 Next.js/NestJS + PostgreSQL 的轻量自建后台即可，不要把 Saleor 或 ERP 拉进来。

## 1. 结论

当前 Directus 内容平台（评论、内容类型、AI 生成）保持不动。

新建一个独立的 **Seller Ops** 服务，用 Payload 做：

- 合作方自己登录
- 订单整理、物流信息、手动录入订单
- 合作方库存列表及库存接口
- 结算账单和合作方利润

推荐为独立 Docker 服务、独立 PostgreSQL 数据库，例如 `seller_ops`。  
两边需要关联时只使用 SKU、渠道、订单号、合作方编号，不共享表。

## 2. 角色和权限

### 2.1 角色

| 角色 | 权限 |
|---|---|
| 平台管理员 | 全部数据、合作方、结算规则、账单确认 |
| 平台操作员 | 查看/处理全部订单、库存、物流；不能改成本、不能确认结算 |
| 合作方管理员 | 只看/管理自己合作方的订单、库存、账单；可生成 API Key |
| 合作方员工 | 只处理自己合作方被授权的订单/物流 |

### 2.2 多租户隔离

- 每个合作方是一个 tenant，例如 `24K Vape`、`日本代理`。
- 每笔订单、每条库存、每张账单都带合作方字段。
- 权限在服务端强制过滤：合作方用户只能读取自己 tenant 的数据。
- 不接受客户端传 `partnerId` 决定归属；合作方身份从登录会话/API Key 得到。
- 合作方可以给插件生成 API Key；Key 绑定合作方和一个 service user，可单独吊销。

## 3. 数据模型草案

### 3.1 合作方与用户

```text
partners
  code, name, status, contact, currency, timezone

users
  email, password (Payload auth), role, partner
  active, apiKeyEnabled

partner-terms
  partner, effectiveFrom, effectiveTo, name,
  settlementCycle, profitRule Json
```

`partner-terms` 建议按生效日期保存，不能每次结算都改历史规则。

### 3.2 商品与 SKU

```text
skus
  sku, name, brand, saleorVariantId, channelSlug, status
  defaultCost, currency
```

第一期可先做 SKU 手工维护/CSV 导入，Saleor 自动同步后续再接。

### 3.3 订单与物流

```text
orders
  orderNo                 系统生成，唯一
  partner                 所属合作方
  source                  manual | api | saleor
  externalOrderId         客户/插件侧订单号
  channelSlug, currency
  status                  pending | confirmed | processing | shipped | completed | cancelled
  paymentStatus           unpaid | paid | refunded | partially_refunded
  fulfillmentStatus       unfulfilled | partially_fulfilled | fulfilled
  customerName, customerEmail, customerPhone
  shippingAddress Json
  subtotal, shippingFee, discount, tax, total
  placedAt, notes
  createdBy, idempotencyKey

order-items
  order, sku, skuSnapshot, nameSnapshot
  quantity
  unitPrice, unitCost           下单时快照
  discount, tax, lineTotal
  lineCost, lineProfit
  currency

shipments
  order, partner, warehouse
  carrier, trackingNumber, trackingUrl
  status, shippedAt, deliveredAt
  shippingCost, note

shipment-items
  shipment, order-item, quantity

shipment-events
  shipment, eventAt, status, location, note, source
```

规则：

- `partner + source + externalOrderId` 唯一，防止插件重复推送。
- 手动录单接口必须支持 `Idempotency-Key`，重试不会重复建单。
- 订单行价格、成本、名称、SKU 都保存快照，不能随商品表修改。
- 物流可拆成多次发货；每次发货有独立包裹和跟踪号。
- 合作方不能改订单成本、利润、结算金额。

### 3.4 库存

```text
warehouses
  code, name, partner

inventory-balances
  partner, sku, warehouse
  onHand, reserved, available
  updatedAt
  unique(partner, sku, warehouse)

inventory-movements
  partner, sku, warehouse
  delta                   正数入库，负数出库
  type                    adjustment | order | return | transfer | correction
  refOrder, note
  idempotencyKey
  createdBy, occurredAt
```

库存不能直接覆盖数字：

- 合作方写入库存只调“库存调整/流水接口”，传增减量。
- 订单发货/取消会产生对应的库存流水。
- 高并发时用 PostgreSQL 事务和行锁，避免超卖。
- `inventory-balances` 是查库存用的余额表，真实历史看 `inventory-movements`。
- 每次调整必须记录操作人和原因，支持追溯。

### 3.5 账单与利润

```text
settlement-periods
  partner, startsAt, endsAt, status(open | closed | settled)
  closedAt, closedBy

settlements
  partner, period
  grossSales, totalCost, totalShipping, totalFees,
  totalRefunds, totalAdjustments, profit
  currency
  status                    draft | confirmed | paid | void
  lockedAt, paidAt

settlement-items
  settlement, order, order-item, ledger-entry, amount, description

ledger-entries
  partner, settlement, order, order-item
  type                      sale | cost | shipping | fee | refund | adjustment | payout
  amount                    正/负，使用最小货币单位
  currency
  occurredAt, memo, createdAt
  idempotencyKey

audit-logs
  actor, action, entity, entityId, before, after, createdAt
```

利润不是报表上的一个可随便改的字段，而是账本流水汇总：

```text
行利润 = 行实收 - 商品成本 - 分摊运费 - 分摊费用 - 分摊退款 - 税费
```

具体公式需要业务确认，特别是：

- 运费、平台费、渠道费、折扣由谁承担
- 退款/取消/补发/坏件怎么分摊
- 不同合作方是否采用不同分成比例
- 结算后出现的退款放回原账期，还是记到下一开放账期

建议规则：

- 金额用整数最小货币单位或 Decimal，不能直接用 JS 浮点。
- 订单下单时保存成本/价格快照；结算时从账本流水生成账单。
- 结算确认后锁定账单；后续退款记到下一个开放账期，不改历史利润。
- 人工调整账本必须填原因并记录操作人，必要时双人确认。

## 4. 对外接口草案

建议前缀：`/api/partner/v1`

API 使用合作方专属 API Key；后台登录使用 Payload 用户会话。  
接口只返回 API Key 所属合作方的数据。

### 订单

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/orders` | 订单分页、状态/日期筛选 |
| POST | `/orders` | 手动录入/插件推送订单 |
| GET | `/orders/:id` | 订单详情、订单行、物流 |
| PATCH | `/orders/:id` | 允许修改备注/收货信息等有限字段 |
| POST | `/orders/:id/shipments` | 新增发货包裹 |
| POST | `/shipments/:id/events` | 追加物流轨迹事件 |

手动录单请求示例：

```json
{
  "externalOrderId": "shop-2026-0001",
  "channelSlug": "pl-market",
  "currency": "PLN",
  "customerName": "Jan Kowalski",
  "customerEmail": "jan@example.com",
  "shippingAddress": {
    "name": "Jan Kowalski",
    "line1": "Main Street 1",
    "city": "Warsaw",
    "postalCode": "00-001",
    "country": "PL"
  },
  "items": [
    { "sku": "airmez-fox-2", "quantity": 2, "unitPrice": 12000 }
  ],
  "shippingFee": 1500,
  "discount": 0,
  "tax": 0,
  "note": "手动补录"
}
```

请求头：`Idempotency-Key: <客户端唯一键>`。

服务端根据 SKU/合作方规则取得成本，自己计算 total 和 profit；客户端传的利润字段会被忽略。

### 库存

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/inventory` | 库存列表；按仓库/SKU 筛选 |
| POST | `/inventory/adjustments` | 批量库存调整（增量） |
| GET | `/inventory/movements` | 库存流水 |

调整示例：

```json
{
  "items": [
    { "sku": "airmez-fox-2", "warehouse": "PL-01", "delta": 20, "reason": "到货" }
  ]
}
```

### 账单

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/settlements` | 我的结算单列表 |
| GET | `/settlements/:id` | 账单明细、利润构成 |
| GET | `/settlements/current` | 当前开放账期汇总（可选） |

账单由平台管理员确认，合作方只读。

## 5. 后台页面

### 合作方登录后

- 我的订单：列表/详情/手动录入
- 物流：发货、跟踪号、轨迹
- 我的库存：库存列表、调整、流水
- 我的账单：结算单、利润明细
- API Key：生成/吊销/查看最后使用时间

### 平台管理员

- 合作方、用户、合作方结算规则
- 全部订单、全部库存
- 结算周期、确认账单、人工调整账本
- 审计日志

第一期优先用 Payload Admin 的标准列表/编辑界面 + 少量自定义页面。  
不马上做一套独立的前端门户。

## 6. 工期粗估

按 1 名全栈开发全职，不含需求反复和验收等待：

| 阶段 | 工作 | 粗估 |
|---|---|---:|
| 0 | 规则确认、字段/接口定稿 | 2～3 天 |
| 1 | Payload 服务、数据库、部署、用户/合作方/权限/API Key | 3～5 天 |
| 2 | 订单、订单行、物流、手动录入接口 | 5～8 天 |
| 3 | 库存余额、流水、调整接口、并发保护 | 4～6 天 |
| 4 | 结算规则、账单、利润、账本锁定 | 5～8 天 |
| 5 | 后台页面、联调、权限测试、部署 | 3～5 天 |
| | **合计** | **约 5～7 周** |

不含：

- Saleor 订单自动同步（可另加 1～2 周）
- 发票 PDF / 复杂报表 / 导出（另加 2～4 天）
- 顾客端订单页面
- 旧的 Directus 内容平台迁移
- 对接现有 Saleor 插件库存体系的迁移

## 7. 开始开发前需要确认

1. “他们”具体是分销商、销售员、合作公司还是仓库？大概多少账号？
2. 订单是否全部手动/API 推送，还是也要自动同步 Saleor 订单？
3. 库存的最终真相是什么：Payload 里的独立库存、Saleor 仓库库存，还是现有 Saleor 插件同步的库存表？
4. 手动录入的订单是否要回写 Saleor 履约/扣 Saleor 库存？
5. 利润公式和结算周期具体是什么？退款、运费、税费和平台费怎么承担？
6. 合作方只需要一个通用 API，还是必须能在页面上登录并手动建单/改库存？

## 8. 建议下一步

先用 2～4 天做一个 Payload PoC：

- 两个合作方账号 + 多租户隔离
- 一个手动订单 + 订单行 + 物流记录
- 两条库存流水 + 库存余额
- 一个账期 + 一张结算单

PoC 通过后，再正式开发。现有 Directus 内容平台在此过程中不动。
