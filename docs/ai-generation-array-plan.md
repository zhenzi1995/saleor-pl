# AI 生成任务：按接口数组逐条生成（计划）

> 日期：2026-12-23  
> 状态：已确认并实现（2026-12-23）  
> 依据：用户确认「AI 任务留在 Directus」「接口返回数组，数组有多长就生成多少」「每条数据的 domain / channel 直接使用」「平台不判断渠道与域名、渠道与产品的对应关系，校验交给插件」「多个渠道共用域名，内容位保持全站通用，只有内容条目带渠道」

## 1. 结论先行

AI 任务继续留在 Directus；但任务不再自己选择站点、渠道、分类、产品，也不再填写抽样数量、每日数量或数据接口 URL。

新的链路是：

1. Directus 的定时 AI 任务发出一次 HTTP 请求。
2. Saleor 插件侧的**唯一数据接口**返回一个数组。
3. 数组有几条，就为这几条各生成一条内容。
4. 每条的 `domain`、`channel`（渠道 slug）、`product`（页面 Slug）直接用作生成内容的归属；不查站点表，不查渠道表，不判断渠道和域名/产品是否匹配。
5. 生成结果直接发布（AI 内容不走用户审核）。

平台只做结构校验（必填字段、类型、长度、数组格式）；渠道、域名、分类、产品组合是否正确由 Saleor 插件负责。

## 2. 按最新口径修正的地方

之前我提的「AI 任务里选择渠道」**取消**。最新口径是接口数组每条自己带渠道，任务本身不做渠道选择。

- `content_ai_jobs` 不再需要按任务绑定 `site_key`、`data_api_url`、`data_api_password`、`sample_count`、`daily_limit` 来发起生成。
- 不再向接口传 `count`、`channels`、分类或产品筛选参数；这些由插件在接口内部组合。
- 不再以 site 表的 domain 覆盖接口返回的 domain；过去 `siteDomain` 作为唯一 domain 的逻辑移除，改用每条自己的 `domain`。
- 内容位不增加渠道维度，继续全站一套；渠道只挂在 `content_entries.channel_slug`。
- AI 生成不依赖“渠道列表/域名清单”做校验；每条 `domain`/`channel` 原样使用。后台筛选若需要渠道名称/选项，再单独同步渠道表现，不参与生成校验。
- 站点管理入口已先下线；`sites` 数据暂时作为兼容层保留，不再扩展新的站点管理功能。

## 3. 建议的数据接口约定 v1

下面是给插件侧的最小契约草案，等实际约定确定后可按实际 URL/header/字段调整。

### 3.1 配置位置

在系统设置或「AI生成」模块里只配置一份：

- 数据接口 URL
- 固定密码

所有 AI 任务共用这一条接口；任务上不放 URL、密码。

固定密码建议放在请求 header，例如 `X-Content-Data-Key`。密码不写进代码，也不写进公开响应。

### 3.2 请求

- 方法：`POST`（如果插件的统一接口是 GET，也可以调整为一个固定方法）
- Body：不需要传数量、渠道、分类、产品筛选。可以把任务类型作为可选项，但默认不依赖。
- 认证：固定密码 header。

### 3.3 响应

支持裸数组 `[...]` 或 `{"items":[...]}`。

每条建议字段：

| 字段 | 必填 | 说明 |
|---|---|---|
| `domain` | 是 | 字符串，平台按原值使用，不做站点/渠道校验 |
| `channel` | 是 | 渠道 slug，平台按原值写入 `content_entries.channel_slug` |
| `product` | 是 | 产品页面 Slug，写入 `product_sku` |
| `id` | 否 | 唯一引用；只用于日志/来源，不依赖它去重 |
| `name` | 否 | 产品名称，用于 AI prompt |
| `description` | 否 | 产品描述，用于 AI prompt |
| `specifications` | 否 | 规格对象，用于 AI prompt |
| `language` / `locale` | 否 | 提示语言 |
| `thumbnail` | 否 | 仅作素材展示 |

约束：

- 平台只读取以上白名单字段；未知字段不参与业务。
- 数组长度就是本次生成目标数；平台**不传 count、不使用 `sample_count` / `daily_limit` 截断**。
- 不按 `id` / `source_ref` 做跨次去重；如果数组里同一个产品出现两次，就按两条处理，避免“数组 10 条但只生成 8 条”。
- 插件的分类、产品、渠道、数量组合以及渠道与域名是否匹配，全部由插件决定；平台不做这层校验。
- 平台仍会做最低限度的结构校验（必填字段是否存在、string/object 类型是否匹配等），避免坏数据直接写库。
- 如某一条生成失败，记录该条的失败，不悄悄重排或截断其他条。

### 3.4 建议的示例

```json
{
  "items": [
    {
      "id": "pl-12345-airmez-fox-2",
      "domain": "24kvape.com",
      "channel": "pl-market",
      "product": "airmez-fox-2",
      "name": "Airmez Fox 4-in-1 120K",
      "description": "…",
      "specifications": { "Flavor": "mango peach watermelon" },
      "language": "Polish",
      "locale": "pl",
      "thumbnail": "https://…"
    }
  ]
}
```

## 4. 要改的代码 / 后台

### 4.1 AI 任务界面

删除：

- 站点选择
- 数据接口 URL
- 数据接口密码
- 每次抽样数量 `sampleCount`
- 每日上限 `dailyLimit`（如严格按数组长度生成，不再用每日上限截断）
- 旧列表卡片上的站点、数据接口、抽样数量显示

保留：

- 任务名称
- 内容类型
- 启停 / 定时运行
- AI 字段配置（哪些字段允许 AI 生成、prompt 等现有内容类型配置）
- 运行状态和日志

页面提示改为：**“接口返回多少条数组数据，就生成多少条内容。数量、渠道、分类、产品由插件接口决定。”**

### 4.2 后端生成流程

- 在一个事务外发起一次 HTTP 请求（超时/错误处理沿用）。
- 解析数组；遍历每条：
  - `domain` 直接用当条值
  - `channel` 直接写 `channel_slug`
  - `product` 直接写 `product_sku`
  - `product` 字段（名称/描述/规格/语言）用于 AI prompt
  - 生成状态直接 `published`
  - `site_key` 不再作为生成前置条件；新 AI 条目的旧 `site_key` 可以为 NULL
- 删除旧逻辑：
  - “任务未绑定站点”报错
  - 用 job 的 `siteDomain` 覆盖产品 domain
  - 用 sampleCount 请求 `count`
  - 以 dailyLimit / 当日已生成数截断
  - 通过 source_ref 对 AI 内容去重
- 已生成条目的 `content_entries.slug` 继续系统生成 UUID；`product_sku` 是页面 Slug。
- AI 生成仍直接发布，用户提交仍待审核（上一轮规则不变）。

### 4.3 数据库

- 系统级新增统一数据接口配置（URL、固定密码）；如用 app_settings，走现有设置集合。
- 旧的 `content_ai_jobs.site_key`、`data_api_url`、`data_api_password`、`sample_count`、`daily_limit` 列按“旧列不改不删”保留，但代码和界面停用。
- 不删 `sites`/`site_channels` 数据；它们退为域名兼容层。
- 内容位表不新增 channel 维度，保持全站通用。

### 4.4 内容列表与站点

- “站点管理”入口已下线。
- AI 生成条目按每条自己的 domain/channel 写库；后台内容列表仍然按 channel 筛选即可，不再要求把 domain 落到站点记录里。
- 内容列表的站点筛选项/站点域名是否一并去掉，需要再确认；内容位维度不动（全站通用）。

## 5. 上线步骤与兼容

1. 先让插件提供统一的 AI 数据接口（URL、固定密码、响应字段）。
2. Directus 侧上线全局接口配置和简化后的 AI 任务 UI。
3. 设置全局接口 URL/密码；已有 AI 任务保留名称、类型、定时、字段配置，但必须等新接口配置后才可运行。
4. 跑一次 mock 数组测试，确认每条 domain/channel/product 独立生效。
5. 之后再清理站点旧字段/旧接口；本轮不直接删 sites。

建议上线顺序：**先配置接口 → 再启用任务**，避免旧任务仍以为有 per-job URL/site 而报错。

## 6. 已确认的决定（2026-12-23）

1. 接口方法：`POST`，固定密码放 `X-Content-Data-Key`。
2. 数量：完全按数组长度生成，不设数量上限、不截断。
3. 内容列表只保留渠道筛选；移除站点筛选和站点域名显示。
4. 定时：增加每天具体运行时间，按北京时间执行。
5. 接口可额外传可选的 `category` 字段；平台将其放入生成上下文。

实现入口：
- `app_settings.ai_data_api_url` / `ai_data_api_password`：系统配置 → OIDC / AI
- `content_ai_jobs.schedule_time`：每天北京时间 HH:MM
- AI 任务、调度、数据接口客户端：`src/lib/content-ai-jobs.js`、`src/lib/content-data-api.js`
- 后台内容列表：`src/layouts/filter-table/layout.vue`
