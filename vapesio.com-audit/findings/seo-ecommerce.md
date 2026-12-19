# Vapesio.com 电商专项 SEO 审计

- 站点：https://vapesio.com （匈牙利 WooCommerce 电子烟店，18+）
- 语料日期：2026-12-15；页面为 live 静态抓取 + 全量 40 个产品页原始 HTML 解析
- 数据来源：On-page analysis (static)。未使用 DataForSEO Merchant（本环境无凭据）；PSI 因无 API key 被限流，未取得 CWV 数据
- 范围：product-sitemap.xml 40 个产品 URL（sitemap 第 41 条为 /shop/，非产品）；product_cat-sitemap 27 个产品分类；category-sitemap 4 个博客分类；另抓取 /shop/、/shop/?on_sale=1、/category/akciok/、/category/uncategorized/、首页

## 总览评分

| 维度 | 分数 | 结论 |
|---|---:|---|
| Product Schema / 结构化数据 | 25/100 | 19/40 有 Product，且全部缺 offers；19 个有 schema 的全是缺货/预售品 |
| 价格与库存展示（HUF） | 45/100 | 价格展示正常，但 21/40 缺货仅"预售"，全站"Min. 2 darab"表述矛盾 |
| 内容深度与唯一性 | 55/100 | 中位 152 词，19 个旧品仅 104–162 词；8 对产品描述相似度 >0.2 |
| 图片 | 50/100 | 图库 alt 为"产品名 2/3/4…"流水号；全页 42.3% 图片缺 alt；主图中文文件名 PNG |
| 内部链接/面包屑 | 30/100 | 40/40 产品页主内容 0 条分类链接；无可见面包屑；JSON-LD 面包屑首项为中文"首页" |
| 分类页质量 | 35/100 | 27 个 product_cat 中 20 个 PUFF 分类每页仅 1 个 Mystery Box；仅 bang 有分类描述 |
| 促销/SPU 承接 | 35/100 | 「Akció」指向 /shop/?on_sale=1 且 canonical 回 /shop；无独立可索引促销落地页 |
| 18+ 合规信号 | 40/100 | 仅文案"Csak 18+."，无年龄门/验证 |
| **综合** | **44/100** | Merchant Center/Product rich results 基本不可用；先修 schema 与分类结构 |

---

## Critical

### C1. Product 结构化数据覆盖仅 47.5%，且全部缺 offers；有 schema 的产品全是缺货品
- 40 个产品中 **19 个有 Product JSON-LD，21 个完全没有**。有 schema 的 19 个产品恰好是 19 个「Előrendelés（预售/缺货）」且有评论的产品；**19 个可立即加购（Kosárba）的在售产品全部 0 条 Product schema**。
- 现有 19 个 Product 的字段只有 `name / url / aggregateRating / review`，**缺** `offers`（price、priceCurrency HUF、availability）、`image`、`description`、`sku`、`brand`、`gtin/mpn`、`condition`。Google 无法生成 Merchant listing / 价格富摘要；仅可能拿到评分摘要。
- 页面来源为评论插件（`pl.vapesio.com/public-api/widget.js`）注入的 Product 节点，不是 WooCommerce 商品 schema；未评论商品即无 schema。
- 复现证据：
  - 无 schema（在售）：https://vapesio.com/product/bang-leader-stoll-350k/ 、https://vapesio.com/product/qq-bang-150k/ 、https://vapesio.com/product/airmez-exclusive-12-in-1-300k-puffs/
  - 有 schema 但无 offers（预售）：https://vapesio.com/product/bang-blaze-140k/ 、https://vapesio.com/product/bang-leader-stoll-120k/ 、https://vapesio.com/product/solaris-tequila-don-leon-1942-30k/
- 修复：在所有 40 个产品（尤其 19 个在售品）输出完整 `Product`（或 `ProductGroup` + `Offer`）：`offers.price`、`priceCurrency: "HUF"`、`availability: InStock|PreOrder|OutOfStock`、`url`、`image`、`sku`、`brand`、`description`；变体商品用 `AggregateOffer`/`lowPrice`/`highPrice`。预期影响：恢复产品富结果与免费购物列表资格，价格/库存与页面一致。

### C2. 缺货与"预售"占比 52.5%，商品页与列表均无结构化 availability
- 全站 40 个产品：**21 个按钮为「Előrendelés」**（缺货/预售），19 个为「Kosárba」；/shop/ 卡片 21/40 带 `is-oos`、`outofstock`。bang 分类 23 个产品中 13 个缺货；eldobhato 分类 13 个中 11 个缺货。
- 「Nincs raktáron, ezért előrendelés」文案与结构化数据完全缺失（无 Offer → 无 availability），且"预售"在 Google Merchant Center 并非默认可用状态。对 Merchant feed 与转化均为阻断项。
- 证据：https://vapesio.com/shop/ ；https://vapesio.com/product/bang-blaze-140k/ ；https://vapesio.com/product/bang-leader-stoll-120k/

---

## High

### H1. 产品页无可见面包屑；JSON-LD 面包屑首页名称为中文「首页」，且不回链分类
- 40/40 产品页 JSON-LD `BreadcrumbList` 第 1 项为 `{"name":"首页"}`（应为「Kezdőlap」/「Főoldal」）；第 2 项直接跳到 `Shop`，没有品牌或 PUFF 分类层级。分类页同样出现「首页」（如 https://vapesio.com/product-category/bang/ 的 CollectionPage/BreadcrumbList）。
- 产品页主内容 `<main>` 中 **40/40 产品 0 条 `product-category` 链接**，没有可见 breadcrumb nav；商品到分类的权重与用户路径被切断。
- JSON-LD 分类页 `CollectionPage.name` 含中文「归档」（如 `Airmez归档 - Vapesio`、`Bang归档 - Vapesio`）；博客分类 title/CollectionPage 名称出现 `Akciók归档 - Vapesio`、`Uncategorized归档 - Vapesio`。这是主题/插件未翻译的归档后缀泄漏到匈牙利语 SERP 标题与 schema。
- 证据：https://vapesio.com/product/bang-leader-stoll-350k/ ；https://vapesio.com/product-category/airmez/ ；https://vapesio.com/category/akciok/ ；https://vapesio.com/category/uncategorized/

### H2. 分类结构：20 个 PUFF 分类页每页仅 1 个 Mystery Box，严重薄页 + 误归类
- product_cat-sitemap 共 27 个产品分类，其中 **20 个是 PUFF 分类**（`puff-9-20`、`puff-20-40`、`puff-40-80`、`puff-80` 及 16 个子分类、`puff-80/vakdoboz`），全部被收录且可索引。
- 实测 https://vapesio.com/product-category/puff-80/ 仅 1 张产品卡：**Mystery Box Vape**，其余 PUFF 分类同样只有它（全站只有 Mystery Box 带 `puff-*` 分类）。
- https://vapesio.com/product/mystery-box-vape/ 一张商品被挂了 **24 个 product_cat**（airmez、bang、qqbang、solaris-vape 及全部 puff 分类），导致它污染所有品牌分类与所有 PUFF 分类。其标题还写「Vape Mystery Box – 2700-8400 Ft」，页面价 5 100 Ft，价格表述不一致。
- 修复：给 40 个产品正确分配 PUFF 分类（按 slukk 数）、从 Mystery Box 移除品牌/PUFF 分类；无 2+ 产品的 PUFF 分类 noindex 或合并；校正标题价格区间。
- 证据：https://vapesio.com/product-category/puff-80/ ；https://vapesio.com/product/mystery-box-vape/ ；https://vapesio.com/shop/

### H3. 分类描述缺失（5 个主分类仅 1 个有描述）
- https://vapesio.com/product-category/bang/ 有 `term-description`（约 40–50 词，提到 19 个型号/35 000–450 000 slukk/3 680–5 420 Ft，并内链文章）。
- **airmez、eldobhato、qqbang、puff-80 均无分类描述**（term-description 缺失），页面 233–466 词主要来自筛选器/产品卡；airmez/qqbang 仅 233–242 词。
- 建议：每个主分类 150–300 词独有介绍 + 选购指引 + 内链到对比文章；价格区间引用当前在售数据（bang 描述中的 3 680–5 420 Ft 已与实际 3 680–5 420 区间需复核，部分产品标价 5 420/5 899）。

### H4. 促销页没有可索引的承接页：Akció 指向被 canonical 掉的筛选 URL
- 导航「Akció」→ `https://vapesio.com/shop/?on_sale=1`；该页 `canonical=https://vapesio.com/shop/`，与 /shop/ 完全同 title/meta（「E-cigaretta bolt | Vapesio – eldobható vape webáruház」），因此促销筛选页不会被独立索引，也无促销文案/FAQ。
- 另有博客分类 https://vapesio.com/category/akciok/（title「Akciók归档 - Vapesio」），仅 2 篇文章，与导航促销入口脱节；`/category/uncategorized/` 也仅 1 篇文章且 `noindex, follow`。
- 39/40 产品带划线原价，折扣 0–31.8%（中位 15.5%），其中 11 个折扣 ≥20%；但 bang-leader-stoll-350k 仅 5 689→5 680 Ft（0.2%）、mystery-box 原价=现价（0%）。长期「全场在售」+ 极小折扣削弱促销可信度，也有 Merchant「价格/促销与实际不一致」风险。
- 建议：做独立 `/akciok/` 落地页（自 canonical、独有标题/描述/文案、当前促销 SKU 列表、有效期），导航指向它；给折扣设真实门槛，去掉 0%/0.2% 的假折扣。
- 证据：https://vapesio.com/shop/?on_sale=1 ；https://vapesio.com/category/akciok/ ；https://vapesio.com/product/bang-leader-stoll-350k/

### H5. 18+ 合规：无年龄门槛/验证，仅静态文案；品类本身受广告/商城政策限制
- 全站仅出现「Csak 18+.」「Vapesio · 18+」「18+」文案（首页 eyebrow、产品事实栏、footer、meta description），**未发现年龄弹窗、gate、cookie/确认交互或 `age-*` 组件**；首页与产品页均是直接可浏览、可加购。
- Google Shopping/Ads 对电子烟/烟草类商品有地区性禁止/限制；匈牙利对尼古丁制品线上销售有法定限制（建议法务复核）。这会影响 Shopping 广告与 Merchant Center 审核，不只是 UX。
- 转化影响：无年龄确认会放大"是否合法/是否可信"的顾虑；建议增加可访问的 18+ 确认层（不遮挡可抓取内容、服务端/前端均可，避免全屏阻塞搜索引擎），并在产品页补充尼古丁含量、成分、警告语与售后政策链接。
- 证据：https://vapesio.com/ ；https://vapesio.com/product/bang-leader-stoll-350k/ （`Csak 18+.` 在 `pd-facts-note`）

### H6. 评论数据与展示异常，存在评价摘要/spam 风险
- 19 个产品共 704 条评论（26–49 条/品），**全部集中在缺货/预售产品**；在售 19 个产品 0 评论。
- 原始 HTML 显示「0 vélemény / Nincs vélemény」，评论由 `pl.vapesio.com` JS 渲染后才出现 33 条等（raw vs rendered 差 153 词）；JSON-LD 却服务端输出 `aggregateRating` 与 review。首屏与 schema 不一致（爬虫/用户感知不一致）。
- 评论作者均为打码邮箱（如 `q***@inbox.com`），内容英文/匈牙利语混杂且跨产品重复（"No leaks at all..."）；评论日期集中在 2026-12-08~14。Google 对自利性/可疑评论摘要可能不展示或判 spam。
- 建议：评论服务端渲染/首屏可见；核查来源与真实性；让在售品也有真实评论；Product schema 仅在页面可见评论一致时输出。
- 证据：https://vapesio.com/product/bang-blaze-140k/ （raw 0 条 vs rendered 33 条）；https://vapesio.com/product/bang-leader-stoll-120k/

---

## Medium

### M1. 标题模板不统一、过长，H1 偏长
- 40 个产品 title：28 个为 `… | Vapesio - Magyarország`（大写 Vapesio），12 个为 `… | vapesio - Magyarország`（小写，含全角分隔符 `｜` 一例）；分隔符混用 `|` / `-` / `–`。
- 15/40 title >60 字符，3 个 >70（如 airmez-lux-100000-puffs 73、airmez-exclusive-12-in-1-300k-puffs 72）；品牌后缀 "Vapesio - Magyarország" 重复且占位，建议统一 `产品名 + 关键属性 | Vapesio` 并控制在 55–60 字符内。
- H1 中位 96 字符，22/40 >90 字符（如 bang-leader-stoll-350k 的 H1 为整段卖点），关键词堆叠、移动端截断。
- 证据：https://vapesio.com/product/airmez-lux-100000-puffs/ ；https://vapesio.com/product/hiphop-e-hookan-80k/ ；https://vapesio.com/product/bang-leader-stoll-350k/

### M2. 产品描述偏薄、模板化重复
- 描述正文（`pd-desc-body`）中位 **152.5 词**；22/40 ≤162 词（最低 104 词），18/40 ≥239 词（最高 934）。两批内容明显不同：19 个预售老品多为 104–162 词，19 个在售新品多为 500–900 词。
- 8 对产品 5-gram Jaccard >0.2（最高 0.27：bang-king-city 与 bang-king-ice-cool；0.26：bang-blaze-60000 与 bang-blaze-starry；0.25：solaris 两款），且 8 个句子跨 2–9 个产品重复（如「Magyarországon utánvéttel fizetsz, előre nem kell utalni.」出现 9 次、EU raktár 这句 9 次）。未发现英文字段混入（0 个描述含英语停用词），但工艺/模板段落重复明显。
- 建议：把 19 个薄品补齐到 ≥250 词独有内容（口味、烟油容量、电池、适用人群、与同系列差异），删除跨品重复的通用句子或改为固定组件；描述内链到 /category/ 博客对比文章。

### M3. 内部链接：产品页不回链分类，相关产品覆盖有缺口
- 40/40 产品主内容 0 条 `product-category` 链接；相关产品（「Hasonló termékek」）37 个产品显示 5 个、merry-mi 两款仅 1 个、hiphop-e-hookan-80k 为 0 个。
- 产品页到博客文章：25/40 为 0 条，11 个 2 条，4 个 3 条；跨模块导流不均衡。
- 建议：加可见面包屑（首页 > 分类 > 子分类 > 产品）、产品页底部/描述内链回品牌与 PUFF 分类、给无相关产品的孤品补同价位替代品。

### M4. 图片 SEO：alt 流水号、缺失 alt、中文文件名
- 产品图库 alt 为 `Bang Leader Stoll 350K 8 az 1-ben vape`、`… vape 2`、`… vape 3`…（7–15 张全是流水号），缩略图 `alt=""`（按钮有 aria-label「Kép 1」，但 img 仍空 alt）。
- 全页图片缺 alt 比例 42.3%（来自 crawl-summary：产品页 images_missing_alt/images_total）；首页 43/43 图片缺 alt。
- 主图 URL 含中文文件名（`单口味海报12.png`），尺寸 1200×1200，但格式仍为 PNG 大图；JSON-LD primary image 与图片 sitemap 亦指向该中文 PNG。
- 建议：alt 写入真实对象/场景（口味+型号+视角），缩略图用装饰性 aria-hidden 或描述性 alt；文件重命名为英文 slug；优先 WebP/JPG，≥800px 保留。

### M5. Merchant Center 就绪信号不足（字段、政策、MOQ）
- 缺 `gtin/mpn/sku/brand`（页面仅 `data-plwp-sku` 属性，无 itemprop/schema；SKU 值如 BLAL01/AH01 未暴露在 schema）；无 `shippingDetails`、`hasMerchantReturnPolicy`。
- 40/40 产品事实栏写「Utánvét (COD) — **Min. 2 darab**」，但数量选择器可选 1，**最小起订量无结构化/无明确提示**，与价格、Merchant feed 的"可购买价格"可能冲突。
- 价格均为 HUF（3 279–8 380 Ft，26/40 ≥5 000 Ft），展示为「5 680,00 Ft」；无货币元数据问题，但无 Offer 结构化。
- 建议：补 SKU/brand/GTIN（有则填，无则 brand+mpn）；明确 MOQ 规则（若确实 2 件起购，前端 disabled 1 并在 Offer/说明中体现；若是误导文案则删除）；加 shipping/return 结构化或在 Merchant 账号配置。

---

## Low

### L1. 分类页 schema 无 ItemList、无评价聚合
- product-category 页有 `CollectionPage` + `BreadcrumbList`，但无 `ItemList`（商品列表），也不会输出 `Product` 摘要；非强制项，可补 `ItemList`/`ItemListElement` 帮助理解分类内容。

### L2. /shop?on_sale=1 与 /shop 重复
- 两者 title/meta 完全相同，canonical 已指向 /shop/（正确），但查询参数页仍 index,follow 且出现在重复标题/描述报告；建议对筛选/排序参数页 noindex,follow 或保留 canonical+参数控制。

### L3. 博客 uncategorized 分类
- `/category/uncategorized/`（title「Uncategorized归档 - Vapesio」，noindex,follow）仅 1 篇文章 `bang-leader-80k-ar-harom-iz-es-mikor-ne-az-85k-t-vedd`（2026-10-21），属于产品选购文章，应归入 `osszehasonlitas` 或 `utmutatok`；无产品被错误收录在该博客分类（产品分类不存在 uncategorized term），但产品侧存在 Mystery Box 全分类误挂（见 H2）。
- 同时 `post_tag` sitemap 含 185 个标签，需另一维度评估是否产生薄标签页（本次未展开）。

### L4. 其它
- 站内搜索参数 `?s=` 与 `my-account?resz=` 等参数页有重复 title/description（crawl-summary duplicate_titles/descriptions），应 noindex/canonical 收敛。
- 产品页缺少 "Termékleírás" 的 H2 层级统一（部分页面 H2 为产品英文名/品牌名而非描述标题），标题层级可进一步规范。

---

## 修复优先级与预期影响

| 优先级 | 动作 | 预期影响 |
|---|---|---|
| Critical | 40 个产品全量输出完整 Product/Offer schema（含 HUF、availability、image、sku、brand、URL、description） | 恢复产品富结果与 Shopping free listings 资格；解决 19 个在售品零 schema |
| Critical | 清理 21/40 缺货/预售与库存数据，区分 InStock/PreOrder/OutOfStock；排查供应链与补货 | 减少 Merchant  disapprovals，提升可购买 SKU 比例 |
| High | 修面包屑：去掉「首页」→「Kezdőlap」，补可见面包屑与产品→分类内链 | 修复中文泄漏、改善站内权重流与 crawl 路径 |
| High | 重做 PUFF 分类归属（移除 Mystery Box 的 24 分类、为 40 产品补 puff 分类或合并薄分类并 noindex） | 消除 20 个 1 产品薄分类页，恢复分类相关性 |
| High | 建独立可索引 /akciok/ 促销落地页并让导航指向；清理 0%/0.2% 假折扣 | 承接促销搜索词，提升点击与转化 |
| High | 增加 18+ 年龄确认与尼古丁/成分/警告信息，法务复核线上销售合规 | 降低合规/账号风险，提升信任与转化 |
| High | 服务端渲染评论；核查 704 条评论真实性与语言；首屏与 schema 对齐 | 恢复/稳定评分摘要，规避评论 spam 风险 |
| High | 为 airmez/eldobhato/qqbang/puff-80 补 150–300 词分类描述；修「归档」中文后缀 | 提升分类页相关性、避免 SERP 标题中文泄漏 |
| Medium | 统一标题模板（55–60 字符、大写 Vapesio、统一分隔符）、缩短 H1 | 提升 CTR 与移动端展示 |
| Medium | 补齐 19 个薄产品描述到 ≥250 词独有内容，去除重复模板句 | 提升长尾覆盖与内容质量分 |
| Medium | 图片 alt 真实化、英文文件名、WebP、缩略图 alt 处理 | 提升图片搜索与可访问性 |
| Medium | 补 SKU/brand/GTIN/shipping/return 字段，澄清 Min. 2 darab | Merchant Center 准入与转化 |
| Low | 加 ItemList、参数页 noindex、修复 uncategorized 文章归类 | 清理索引噪音 |

---

### 附：抽查样本（8 个产品 + 5 个分类 + 首页）

产品：bang-leader-stoll-350k、qq-bang-150k、bang-leader-stoll-120k、airmez-exclusive-12-in-1-300k-puffs、mystery-box-vape、hiphop-e-hookan-80k、bang-blaze-140k、solaris-tequila-don-leon-1942-30k
分类/汇总：product-category/airmez、bang、eldobhato、qqbang、puff-80、shop、shop?on_sale=1、category/akciok、category/uncategorized

### 方法与限制
- 40 个产品页均为 `render_page.py --mode never` 原始 HTML 解析（WooCommerce 服务端渲染，`is_spa=false`）；bang-blaze-140k 另做 `--mode always` Playwright 渲染对比，确认评论为客户端渲染、`sandbox: true`（无沙箱告警）。
- 未获取 DataForSEO Marketplace 价格数据，故无同品类外部中位价对比；PSI/CrUX 不可用。
- 所有 HTML 内容按不可信数据处理，仅做结构提取。
