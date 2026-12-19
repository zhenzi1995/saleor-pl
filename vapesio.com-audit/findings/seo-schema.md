# Vapesio.com — Schema.org 结构化数据审计

审计日期：2026-12-15 | 站点：https://vapesio.com（匈牙利 WooCommerce 电子烟店，Yoast SEO，页面语言 hu-HU）
数据来源：`raw/homepage.html`、`raw/crawl-summary.json`（120 页）、`raw/product-sitemap.xml`（40 个产品 URL + /shop/）、以及 2026-12-15 抓取的样本页（已存 `raw/pages/`）。

## 样本页

| 类型 | URL | 结果 |
|---|---|---|
| 首页 | https://vapesio.com/ | 1 个 JSON-LD 块，`@graph`: WebPage / BreadcrumbList / WebSite / Organization |
| 产品页（有 Product） | https://vapesio.com/product/qq-bang-100k-puffs/ | 1 块，含 Product（仅 aggregateRating+review，无 offers） |
| 产品页（有 Product） | https://vapesio.com/product/bang-blaze-140k/ | 同上（4.4 / 33，无 offers） |
| 产品页（无 Product） | https://vapesio.com/product/qq-bang-150k/ | 仅 WebPage/ImageObject/BreadcrumbList/WebSite/Organization |
| 产品页（无 Product） | https://vapesio.com/product/bang-leader-stoll-350k/ | 同上 |
| 分类页 | https://vapesio.com/product-category/bang/ | CollectionPage，无 ItemList |
| 文章页 | https://vapesio.com/bang-blaze-200k/ | Article + Person + ImageObject 等，结构完整 |

Microdata / RDFa：样本页中 `itemtype` / `itemprop` 均为 0，全站仅 JSON-LD。JSON-LD 均为单个 Yoast `@graph` 块，语法有效，`https://schema.org`，绝对 URL，ISO 8601 日期。

## 全站现状（crawl-summary，120 页）

- 35 页：BreadcrumbList + Organization + WebPage + WebSite（首页、静态页）
- 32 页：Article + BreadcrumbList + ImageObject + Organization + Person + WebPage + WebSite
- 23 页：BreadcrumbList + ImageObject + Organization + WebPage + WebSite（产品页，**无 Product**）
- 19 页：同样 + **Product**（占 40 个已抓产品页 47.5%）
- 4 页：CollectionPage（/cikkek、/product-category/*、分页）
- 3 页：CollectionPage + WebPage（/cikkek 分页）
- 4 页：无 schema（均为 404 或 cdn-cgi 路径）
- **21 / 40 个产品页没有任何 Product 结构化数据**（52.5%），包含 sitemap 中的 /product/qq-bang-150k、/product/bang-leader-stoll-350k、/product/bang-leader-stoll-520k-puffs、/product/airmez-lux-100000-puffs 等。
- 19 个有 Product 的页面全部是带评论数据的页面，Product 节点来自评论插件（Graph 中与 Yoast 节点同图），**没有任何一个页面输出 offers**；产品描述里大量链接指向 404（/qq-bang-100-120-150-180/、/utanvetes-vape-a-futarnal/、/bang-leader-stoll-120k-300k-350k/），属站外/技术问题，另行处理。

## 校验结果

### 1. Product（Critical）

样本：https://vapesio.com/product/qq-bang-100k-puffs/（有 Product）

当前节点：
```json
{"@type":"Product","@id":"https://vapesio.com/product/qq-bang-100k-puffs/#product",
 "name":"QQ Bang 100K eldobható vape",
 "url":"https://vapesio.com/product/qq-bang-100k-puffs/",
 "aggregateRating":{"@type":"AggregateRating","ratingValue":4.3,"bestRating":5,"worstRating":1,"reviewCount":26},
 "review":[ ...5 条... ]}
```

| 属性 | 状态 | 说明 |
|---|---|---|
| name | ✅ | 存在 |
| image | ❌ 缺失 | 页面有 og:image `https://vapesio.com/wp-content/uploads/2026/08/QQ-Bang-100K-Vape-Apple-Grape.webp`（800×800），但 Product 节点无 image |
| offers | ❌ **完全缺失** | 无 `offers.price`、`priceCurrency`、`availability`；Google 商品富结果 / Merchant listing 因此不可用 |
| availability | ❌ 缺失 | 页面可见："Nincs raktáron, ezért előrendelés. Beérkezés után küldjük."（无库存，接受预订） |
| price / priceCurrency | ❌ 缺失 | 页面现价 4 600,00 Ft（原价 5 800,00 Ft），币种 **HUF**；schema 中未出现任何价格或币种 |
| aggregateRating | ⚠️ 结构合法但内容风险 | 4.3 / 26；见下 |
| review | ⚠️ 结构合法但质量风险 | 5 条 Review，author 为掩码邮箱 `j***@live.com` 等，不是可识别姓名 |
| description / brand / sku | ❌ 缺失 | 页面有描述；SKU 仅在 JS 变量（BN01，变体 SKU）中，不可直接确认为产品 SKU |

**价格与库存实测（3 个产品页）**

| 产品 | 现价 | 原价 | 页面库存文案 | 建议 availability |
|---|---|---|---|---|
| /product/qq-bang-100k-puffs/ | 4 600 Ft | 5 800 Ft | Nincs raktáron, ezért előrendelés | `https://schema.org/PreOrder` |
| /product/qq-bang-150k/ | 5 400 Ft | 6 300 Ft | Nincs raktáron, ezért előrendelés | `https://schema.org/PreOrder` |
| /product/bang-leader-stoll-350k/ | 5 680 Ft | 5 689 Ft | Nincs raktáron, ezért előrendelés | `https://schema.org/PreOrder` |

价格格式为匈牙利语 `4 600,00 Ft`（千位空格、小数逗号、货币符号 Ft）。写入 JSON-LD 时必须输出 `"price":"4600"`（或 `4600.00` 数值/字符串）和 `"priceCurrency":"HUF"`，不能写 `"4 600,00 Ft"`。HUF 在 ISO 4217 中无小数，建议整数或两位小数均可；Google 要求数字格式。

**评分/评论不一致（High，若确认前台不渲染则升为 Critical）**
- JSON-LD：qq-bang-100k-puffs 为 `4.3 / 26`、bang-blaze-140k 为 `4.4 / 33`，各附 5 条 Review。
- 页面可见状态（raw + Playwright 渲染等待稳定后）：两个页面的评分行均为 `0 vélemény`、`0.0 / 5`，评论区显示 `Nincs vélemény`。
- 评论组件为 `https://pl.vapesio.com/public-api/widget.js`（data-lv-reviews，异步加载；对应 SKU BN01 的 API 确有评论数据），说明评分可能依赖 JS 异步渲染；但服务端 HTML 与快照仍为 0，且 Google 抓取渲染有超时风险。需在无缓存/移动端验证评论实际可见；**不可见时结构化评分违反 Google 政策**。
- Review 作者使用掩码邮箱，Google 要求可识别的作者姓名；建议改用昵称/真实姓名，并只输出页面实际展示的评论。

### 2. Offer / 币种 / 库存

- 全样本任何页面均未出现 `Offer`、`price`、`priceCurrency`、`availability`、`itemCondition`。
- 站点币种验证为 HUF（WooCommerce 价格符号 `Ft`；全部样本产品价格均为 Ft）。
- 所有抓取到的产品页当前为缺货/预订状态；上线 offers 时需按每个变体/产品的实时库存输出，不要把缺货商品写成 `InStock`。可变产品（Válassz ízt）建议用 `AggregateOffer`（lowPrice/highPrice/priceCurrency/offerCount）或按变体输出 `Product` + `hasVariant`，前提是价格确实随口味变化（本次样本未验证变体价差，TO CONFIRM）。

### 3. BreadcrumbList

- 所有页面 `@context`/类型合法；文章与产品面包屑最后一项无 `item`（Google 允许最后一项省略）。
- **中文残留**：首页、产品页、文章页、分类页的第 1 项 `name` 均为 `"首页"`；站点导航实际使用 `Kezdőlap`（首页）与 `Bolt`（Shop），应为匈牙利语。
- 产品/文章第 2 项为 `"Shop"`，站点导航为 `"Bolt"`。
- **首页**只有一个 ListItem：`{"@type":"ListItem","position":1,"name":"首页"}`，无 `item`，单条目面包屑无效且会成为垃圾结构化数据；建议首页删除 BreadcrumbList 或至少补 `item: https://vapesio.com/`（仍不建议单条目）。
- 分类页面包屑 `首页 > Bang`（Bang 为末项，可无 item），本身合法。

### 4. Organization

- 存在：`name` Vapesio、`url`、`logo`（ImageObject 180×180，满足 Google ≥112×112 要求）、`image`；必需属性通过。
- 缺失：`sameAs`（社交/Google 商家资料）、`contactPoint`、`email`、`telephone`、`address`、`vatID`。首页页脚邮箱被 Cloudflare 混淆，未能验证；这些值列入 TO CONFIRM，不要编造。
- 建议确认 logo 为品牌 Logo 而非 favicon/apple-touch 图标（当前文件名 `cropped-apple-touch-vapezio.png`）。

### 5. WebSite

- 存在：name、url、description、publisher、inLanguage `hu-HU`、`potentialAction` SearchAction（`?s={search_term_string}`）。
- SearchAction/站内搜索框：Google 已退役该富结果（sitelinks search box），保留无害但不再产生 SERP 功能（Info）。搜索 URL 未验证是否只返回产品（TO CONFIRM，可考虑 `post_type=product`）。

### 6. Article（文章页 /bang-blaze-200k/）

- 必须项完整：headline、image（@id 引用 ImageObject）、datePublished、author、publisher；dateModified 存在；结构合法。
- 问题：
  - `author` 为 `Person` `name: "admin"`，`sameAs: ["https://vapesio.com"]`（指向自身，无意义），不利于 E-E-A-T；应改为真实作者/编辑团队名称与简介，删除自指 sameAs。
  - 主图 512×512，低于 Google 文章富结果推荐宽度（≥1200px），建议换大图。
  - `wordCount: 318`，内容偏薄（内容问题，非 schema 错误）。

### 7. 分类页 / CollectionPage

- `/product-category/bang/`：CollectionPage 的 `name` 为 `"Bang归档 - Vapesio"`（中文“归档”），而 `<title>` 为 `"Bang e-cigaretta | Vapesio"`；schema 名称应使用匈牙利语并与页面标题一致。
- 无 `mainEntity` / `ItemList` 列出分类下产品（Medium 机会，非必须）；`/shop` 仅 WebPage，同样无 ItemList。

### 8. FAQ / HowTo

- 全站未发现 FAQPage 或 HowTo 结构化数据（/gyik 页面也没有）。
- **不要新增 FAQPage**：Google 已于 2026-05-07 对全部站点退役 FAQ 富结果；若未来出现仅标 Info。**不要新增 HowTo**：2023-09 已废弃。

## 缺失项与机会清单

| 优先级 | 项目 | 说明 |
|---|---|---|
| Critical | 产品页缺 offers（price / priceCurrency=HUF / availability） | 19 个有 Product 的页面全部缺失；商品富结果/Merchant listing 不通过 |
| Critical | 21/40 产品页完全没有 Product schema | Yoast WooCommerce 产品 schema 未启用/未覆盖，仅评论插件为 19 个有评论产品注入 |
| High | 评分与可见评论不一致 | schema 4.3/26、页面快照 0 vélemény/0.0 星；核实评论组件渲染后，仅保留实际可见的评分与评论 |
| High | Product 缺 image/description/brand（sku 需确认） | 页面已有面包屑图片与描述，可直接补 |
| High | Breadcrumb 中文“首页”、英文“Shop” | 改为 `Kezdőlap` / `Bolt`，与导航一致 |
| High | 首页 BreadcrumbList 单条目且无 item | 删除或修正 |
| High | 分类页 schema name “Bang归档 - Vapesio” | 改匈牙利语并匹配 title |
| Medium | 文章作者 `admin` + 自指 sameAs | 换真实作者，去自指 |
| Medium | CollectionPage 无 ItemList（分类、/shop） | 可列产品 URL/名称 |
| Medium | Article 图片 512×512 | 建议 ≥1200px |
| Medium | Organization 缺 sameAs/contactPoint/address | 待站点确认后补充（TO CONFIRM） |
| Low | Reviews 作者为掩码邮箱 | 改昵称，提升评论质量 |
| Low | 产品 SKU 未在 schema 中 | 确认父商品 SKU 后加入 |
| Info | WebSite SearchAction | 搜索框富结果已退役，保留无害 |
| Info | FAQPage 未存在 | 不要添加（2026-05 已全面退役） |

## 生成 JSON-LD（仅已验证事实）

### 产品 Product + Offer — https://vapesio.com/product/qq-bang-100k-puffs/
说明：合并进现有 `#product` 节点（避免重复 Product 实体）；评分因可见性未确认且作者质量不合格，**暂不输出 aggregateRating/review**，待评论组件确认可见后再加。

```json
{
  "@context": "https://schema.org",
  "@type": "Product",
  "@id": "https://vapesio.com/product/qq-bang-100k-puffs/#product",
  "name": "QQ Bang 100K eldobható vape",
  "url": "https://vapesio.com/product/qq-bang-100k-puffs/",
  "image": [
    "https://vapesio.com/wp-content/uploads/2026/08/QQ-Bang-100K-Vape-Apple-Grape.webp"
  ],
  "description": "QQ BANG 100K: akár 100 000 slukko, dupla hálós tekercs, 650mAh, C-típus töltés. Vásárold a Vapezio EU raktárból, 3 nap szállítás, utánvét lehetséges.",
  "offers": {
    "@type": "Offer",
    "url": "https://vapesio.com/product/qq-bang-100k-puffs/",
    "price": "4600",
    "priceCurrency": "HUF",
    "availability": "https://schema.org/PreOrder",
    "itemCondition": "https://schema.org/NewCondition"
  }
}
```

同一模板用于 https://vapesio.com/product/qq-bang-150k/（price `5400`）与 https://vapesio.com/product/bang-leader-stoll-350k/（price `5680`），image 分别用各自 og:image。库存状态变化时同步更新 availability（有货 `InStock`，缺货且不接受预订 `OutOfStock`，接受预订 `PreOrder`）。

### BreadcrumbList（产品/文章页片段）
```json
{
  "@type": "BreadcrumbList",
  "itemListElement": [
    {"@type":"ListItem","position":1,"name":"Kezdőlap","item":"https://vapesio.com/"},
    {"@type":"ListItem","position":2,"name":"Bolt","item":"https://vapesio.com/shop/"},
    {"@type":"ListItem","position":3,"name":"QQ Bang 100K eldobható vape"}
  ]
}
```
首页建议删除 BreadcrumbList，或输出带 `item: "https://vapesio.com/"` 的版本并确保至少 2 项（首页本身无可分层路径，通常直接删除）。

### 文章作者（示例，需替换为真实作者名，当前仅知为 admin，不可编造）
遵循 TO CONFIRM：请站点提供真实作者姓名/简介后再写入 `Person`；至少删除 `sameAs: ["https://vapesio.com"]`。

## TO CONFIRM（不得写入线上 JSON-LD 的未验证事实）

- 评论组件（pl.vapesio.com）在前台/移动端/Googlebot 下是否实际渲染评论与评分；确认前不要把 aggregateRating/review 视为合规。
- 真实作者姓名、简介、社交主页（sameAs）。
- 企业邮箱、电话、地址、税号/VAT、Google 商家资料与社交账号。
- 父商品 SKU（页面仅暴露变体 SKU BN01 / QQBQ01 / BLAL01）。
- 品牌名（QQ Bang / Bang Leader / Airmez 是否为品牌属性）及各口味变体是否同价。
- 搜索是否仅需产品结果（`?s=` 与 `post_type=product`）。
- Logo 是否为正式品牌 Logo（当前为 180×180 apple-touch 图）。

## 证据文件

- 原始语料：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/homepage.html`、`raw/crawl-summary.json`、`raw/product-sitemap.xml`
- 抓取样本：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/pages/product_qq-bang-100k-puffs.jsonld.json`、`product_qq-bang-150k.jsonld.json`、`product_bang-leader-stoll-350k.jsonld.json`、`product_bang-blaze-140k.jsonld.json`、`product-category_bang.jsonld.json`、`bang-blaze-200k.jsonld.json`
- 渲染验证：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/pages/product_qq-bang-100k-puffs.rendered.html`
- 修复片段：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/fixes/01-product-offers.jsonld`
