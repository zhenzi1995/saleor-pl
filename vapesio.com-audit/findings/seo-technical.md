# Technical SEO Audit — vapesio.com

- 审计日期：2026-12-15
- 目标：https://vapesio.com （匈牙利语 WooCommerce 电子烟店，Yoast SEO，Cloudflare）
- 语料：`raw/crawl-summary.json`（120 页）、`raw/homepage.html`、`raw/robots.txt`、`raw/product-sitemap.xml`；本轮直接抓取首页 / 产品页 / 博客页 / shop / 标签页 / 分类页 / 404 页
- 工具：`transport_check.py`、`page_checks.py`（47 项检查）、`sitemap_discovery.py`、`schema_ecommerce_validate.py`、`render_page.py`、curl（代理 127.0.0.1:7890）
- 说明：`sitemap_discovery.py` 首次因代理未受信失败，设置 `CLAUDE_SEO_TRUSTED_PROXIES=127.0.0.1:7890,127.0.0.1` 后运行成功。`render_page.py` 使用 `--mode auto`，检测 `is_spa=false`，全部页面为服务端 HTML（raw fetch）。

## 0. 总评

**Technical Score: 62 / 100**

| # | 类别 | 状态 | 关键结论 |
|---|------|------|----------|
| 1 | 可抓取性（robots.txt / sitemap / noindex） | ⚠️ 部分通过 | robots.txt 200、sitemap_index 200（7 子图，384 URL）；sitemap 含 4 个 noindex URL；3 个真实 404 内链目标 |
| 2 | 可索引性（canonical / 重复 / 薄页） | ❌ 不通过 | 标签页 185 + 博客分类 4 可索引但标题含中文“归档”、H1 错误、内容薄；my-account/cart 等 noindex 正确 |
| 3 | 安全（HTTPS / 响应头） | ⚠️ 部分通过 | TLS 1.3 有效、HSTS 有；缺 CSP / nosniff / X-Frame-Options / Referrer-Policy，HSTS 无 includeSubDomains，暴露 PHP 版本 |
| 4 | URL 结构 | ✅ 通过 | 小写、连字符、无参数正文 URL、最长 84 字符；尾部斜杠 301 统一 |
| 5 | 重定向 | ❌ 不通过 | 顶点域 http→https 301 正常、无尾斜杠→尾斜杠 301 正常；**www 主机 HTTPS 525 / HTTP 返回 200 的 404 页且不跳转** |
| 6 | robots / sitemap | ⚠️ 部分通过 | 声明与文件有效；sitemap 混入 noindex 页、shop 重复收录 |
| 7 | 服务器响应 | ❌ 不通过 | 直连 TTFB 2.0–3.9s，`cfOrigin` ~1.38s，HTML `cache-control: no-cache` + `cf-cache-status: DYNAMIC` |
| 8 | CWV 基础 | ❌ 不通过 | 首屏图片全 `loading=lazy`、重复阻塞 Google Fonts、main.css 307KB、13/31 图片缺尺寸、TTFB 高 |
| 9 | 结构化数据基础 | ❌ 不通过 | 40 个已爬产品中 21 个完全没有 Product 节点；有 Product 的 19 个缺 offers/image/description |
| — | 移动端基础 | ✅ 通过（仅源码分析） | viewport + viewport-fit=cover、hu-HU、响应式 CSS（43 个 @media）；未做真机/截图测试 |
| — | JS 渲染 | ✅ 通过 | 服务端渲染（`is_spa=false`），正文、canonical、JSON-LD 均在原始 HTML 中 |

---

## 1. 坏链复查（145 → 29 条真实坏链，剔除 116 条 cdn-cgi 误报）

`raw/crawl-summary.json` 记录 145 条 `broken_internal_links`，其中 **116 条** 指向 `https://vapesio.com/cdn-cgi/l/email-protection`（Cloudflare Email Obfuscation 改写后的邮箱链接，并非普通页面链接；见 M4 的补充证据）。剔除后 **真实坏链 29 条，唯一 404 目标 3 个**：

_(见下方自动生成的完整来源列表)_

**https://vapesio.com/qq-bang-100-120-150-180** — 404，4 个来源页：
- https://vapesio.com/12-000-20-000-ft-harom-negy-darab-tipp
- https://vapesio.com/product/qq-bang-100k-puffs
- https://vapesio.com/product/qq-bang-120k-puffs-disposable-vape
- https://vapesio.com/product/qq-bang-180k
**https://vapesio.com/utanvetes-vape-a-futarnal** — 404，21 个来源页：
- https://vapesio.com/12-000-20-000-ft-harom-negy-darab-tipp
- https://vapesio.com/athuzott-ar-vape
- https://vapesio.com/bang-king-melyik-modell-a-listan
- https://vapesio.com/eldobhato-vape-debrecen
- https://vapesio.com/eldobhato-vape-rendeles-budapestre
- https://vapesio.com/product/airmez-fox-120k-4-az-1
- https://vapesio.com/product/airmez-xbeats-40k-eldobhato-vape
- https://vapesio.com/product/bang-blaze-140k
- https://vapesio.com/product/bang-blaze-60000-puffs-4-az-1-ben-e-cigaretta-amakia
- https://vapesio.com/product/bang-blaze-starry-50k-eldobhato-e-cigaretta-3-uzemmoddal
- https://vapesio.com/product/bang-king-35k-switch-duo-ket-izben
- https://vapesio.com/product/bang-king-city-50000-puffs-ketizu-e-cigaretta
- https://vapesio.com/product/bang-king-dual-flavor-50k
- https://vapesio.com/product/bang-king-ice-cool-50000-puffs
- https://vapesio.com/product/bang-leader-stoll-300k-6-az-1
- https://vapesio.com/product/qq-bang-100k-puffs
- https://vapesio.com/product/qq-bang-120k-puffs-disposable-vape
- https://vapesio.com/product/qq-bang-180k
- https://vapesio.com/product/solaris-champagne-vape-30000
- https://vapesio.com/product/solaris-tequila-don-leon-1942-30k
- https://vapesio.com/rendeleskovetes-hol-nezed-a-statuszt
**https://vapesio.com/bang-leader-stoll-120k-300k-350k** — 404，4 个来源页：
- https://vapesio.com/bang-king-melyik-modell-a-listan
- https://vapesio.com/bang-leader-stoll-300k-melyiket
- https://vapesio.com/product/bang-leader-stoll-300k-6-az-1
- https://vapesio.com/vape-izvaltas-gombbal

### 已存在于线上 sitemap 的高度相似替代文章（建议 301 映射）

| 404 旧 URL | 站点现存相近 URL（来自 post-sitemap.xml） | 建议 |
|---|---|---|
| `/utanvetes-vape-a-futarnal`（21 处，锚文本 “utánvét”） | `https://vapesio.com/utanvetes-vape-a-penz-a-futarnal-esedekes-nem-a-kosarnal/` | 301 到该文（或 `/gyik/`），再批量替换正文链接 |
| `/qq-bang-100-120-150-180`（4 处，锚文本 “QQ Bang teljes sor” / “QQ Bang”） | `https://vapesio.com/qq-bang-100k-120k-150k-vagy-180k/` | 301 到该文，更新内链 |
| `/bang-leader-stoll-120k-300k-350k`（4 处） | `https://vapesio.com/bang-leader-stoll-120k-300k-vagy-350k/` | 301 到该文，更新内链 |

说明：锚文本与现存文章的标题高度吻合，判断为文章改 slug 后旧 slug 未做 301，且正文/产品描述中的旧链接未同步更新。修复前请人工确认目标文章内容对应。

**补充验证**：
- 3 个 404 URL 均返回真正的 HTTP 404（`<title>Az oldal nem található | Vapesio</title>`，`meta robots: noindex, follow`），非 soft 404；正确。
- `raw/product-sitemap.xml` 与其余 6 个子 sitemap 中**不含**这 3 个 404 URL，也不含 query 参数 URL。
- 404 页无 `<link rel="canonical">`（404 正常表现）。

---

## 2. 代表页面抓取结果

抓取命令：`render_page.py <URL> --mode auto --output ... --json` + `page_checks.py --file ... --base-url ...`；首页使用语料 `raw/homepage.html`。

| 页面 | 状态 | canonical | meta robots | title (len) | H1 | og:image | JSON-LD 类型 | 文本词数 | page_checks |
|---|---|---|---|---|---|---|---|---|---|
| `https://vapesio.com/` | 200 | self `/` | index,follow | 71 | 1 | **缺失** | BreadcrumbList, Organization, WebPage, WebSite | 906–1386 | M: title 过长；首图 lazy；L: 无 og:image |
| `https://vapesio.com/product/bang-leader-stoll-350k/` | 200（无斜杠 301→斜杠） | self | index,follow | 60 | 1 | 有 | BreadcrumbList, WebSite, WebPage, Organization, **无 Product** | 1444 | M: 13/31 图片缺宽高；首图 lazy；L: `<select>` 99 子元素 |
| `https://vapesio.com/10-1-ajandek-szallitas-44000/` | 200（无斜杠 301→斜杠） | self | index,follow | 72 | 1 | 有 | Article, Person, BreadcrumbList, WebSite, WebPage, Organization | 421 | M: title 过长；1/1 图片缺宽高；首图 lazy；L: `<head>` 72 子元素 |
| `https://vapesio.com/shop/` | 200 | self | index,follow | 53 | 1 | **缺失** | BreadcrumbList, WebSite, WebPage, Organization, ImageObject | 1041 | M: 首图 lazy；L: 无 og:image |
| `https://vapesio.com/product/airmez-fox-120k-4-az-1/` | 200 | self | index,follow | — | — | 有 | **Product**(含 AggregateRating/Review，**无 offers/image/description**), Person, BreadcrumbList, WebSite, WebPage, Organization | — | `schema_ecommerce_validate.py`: High 2（missing image、missing offers），Medium 4 |
| `https://vapesio.com/tag/101/` | 200 | self | index,follow | **16（含“归档”）** | **“Cikkek: eldobható vape útmutatók és összehasonlítások”**（博客索引 H1） | 缺失 | — | 60 | M ×5：title 过短/不含正文词、thin content、首图 lazy；L ×2 |
| `https://vapesio.com/category/akciok/` | 200 | self | index,follow | `Akciók归档 - Vapesio` | 同博客索引 H1 | — | — | — | 标题含中文“归档” |
| `https://vapesio.com/category/uncategorized/` | 200 | — | **noindex,follow** | `Uncategorized归档 - Vapesio` | — | — | — | — | 位于 category-sitemap.xml |
| `https://vapesio.com/my-account/` | 200 | — | **noindex,follow** | — | 0 | — | — | 83 | 正确 noindex |
| `https://vapesio.com/cart/` | 200 | — | **noindex,follow** | — | 0 | — | — | 35 | 正确 noindex |
| `https://vapesio.com/kedvencek/` | 200 | — | **noindex,follow** | — | **2** | — | — | 29 | H1 重复（noindex，低影响） |

`transport_check.py https://vapesio.com/` 结果：
- TLS：Google Trust Services WE1，TLSv1.3，有效期 2026-12-10 → 2027-02-08（55 天），SAN 覆盖 `vapesio.com` 与 `*.vapesio.com`，验证通过。
- 响应头：`strict-transport-security: max-age=31536000`；无 CSP、无 `X-Content-Type-Options`、无 `X-Frame-Options`、无 `Referrer-Policy`；有 `Permissions-Policy`。
- findings：`www-not-consolidated` (Medium)、`hsts-weak` (Low)、`csp-missing` (Low)、`nosniff-missing` (Low)、`clickjacking-protection-missing` (Low)、`referrer-policy-missing` (Info)。

`sitemap_discovery.py https://vapesio.com/` 结果：robots.txt 声明 `https://vapesio.com/sitemap_index.xml` → HTTP 200，`kind=sitemapindex`，`valid=true`；`sitemap-index.xml` 404。`sitemap.xml` 实测 301 → `sitemap_index.xml`（`raw/sitemap.xml` 为 0 字节系抓取时未跟随跳转的保存结果，不是线上空文件）。

---

## 3. www / 非 www、http→https、尾斜杠一致性矩阵

实测（curl，2026-12-14/15）：

| 请求 | 结果 | 判定 |
|---|---|---|
| `http://vapesio.com/` | `301` → `https://vapesio.com/`（1 跳，同主机） | ✅ 正确 |
| `https://vapesio.com/` | `200` | ✅ 主域 |
| `https://vapesio.com`（无尾斜杠） | `200`（根路径） | ✅ 正常 |
| `https://www.vapesio.com/` | **`525`（Cloudflare SSL handshake failed）**，内容 16B | ❌ www HTTPS 完全不可访问 |
| `https://www.vapesio.com/cikkek/` | **`525`** | ❌ 同上 |
| `http://www.vapesio.com/` | **`200`，正文 `<title>404 Not Found</title>`，无跳转** | ❌ 不重定向到 https/主域，且返回错误内容 |
| `https://vapesio.com/cikkek` | `301` → `https://vapesio.com/cikkek/` | ✅ 尾斜杠统一 |
| `https://vapesio.com/shop` | `301` → `https://vapesio.com/shop/` | ✅ |
| `https://vapesio.com/product/bang-leader-stoll-350k` | `301` → `.../product/bang-leader-stoll-350k/` | ✅ |
| `https://vapesio.com/10-1-ajandek-szallitas-44000` | `301` → `.../10-1-ajandek-szallitas-44000/` | ✅ |
| `https://vapesio.com/sitemap.xml` | `301` → `https://vapesio.com/sitemap_index.xml` | ✅ 可接受 |
| `https://vapesio.com/checkout/` | `302` → `https://vapesio.com/cart/`（空购物车），`x-robots-tag: noindex, follow` | ⚠️ 正常业务跳转，但被收进 sitemap |

所有可索引页面的 canonical 均带尾斜杠并与最终 URL 一致（抽查首页、产品、博客、shop、分类、标签）。爬取数据中 98 个无斜杠 URL 是爬虫记录重定向前的 URL，实测均 301 归一，不构成重复内容。

---

## 4. 分级问题清单（Critical → High → Medium → Low）

### Critical

未发现。站点可被抓取、可被索引，HTTPS 有效，robots/sitemap 有效，不存在全站 noindex、robots 封锁或严重的重复内容陷阱。

### High

#### H1. 21/40 个已爬产品页完全没有 Product 结构化数据
- **类别**：结构化数据基础
- **证据 URL**：
  - 无 Product 节点样本：`https://vapesio.com/product/bang-leader-stoll-350k/`、`https://vapesio.com/product/qq-bang-150k/`（原始 HTML 中 `"Product"`/`"aggregateRating"` 均不存在，JSON-LD 仅有 WebPage/BreadcrumbList/Organization/WebSite/WebSite SearchAction）
  - 有 Product 样本：`https://vapesio.com/product/airmez-fox-120k-4-az-1/`
  - 覆盖率数据：`raw/crawl-summary.json` 中 40 个 `/product/` 页面仅 19 个含 `Product` schema（47.5%）；缺失的 21 个 URL 包括 `bang-leader-stoll-350k`、`bang-leader-stoll-300k-6-az-1`、`bang-leader-450k`、`qq-bang-150k`、`qq-bang-200k-puffs`、`qq-bang-500k-dsk093`、`merry-mi-kitty-s-40000-puffs` 等。
- **问题**：同一产品模板输出不一致的 structured data。缺失页面没有任何 Product/Offer 声明（价格、库存、SKU 全无），无法进入 Google 商品富结果，且 19 个有 schema 的产品也缺 `offers`（见 H2）。从样本对比看，schema 似乎只在有评价的产品上输出（有评价的 `airmez-fox-120k` 有 Product 节点，无评价的产品没有）。
- **修复**：在 WooCommerce / Yoast WooCommerce SEO（或统一的自定义 JSON-LD 模板）中为**所有**已发布、可见的产品输出单一 Product 节点，不要依赖评价插件的条件输出；确保 variable product 输出 `AggregateOffer`（`lowPrice`/`highPrice`/`priceCurrency: HUF`/`availability`）。上线后用 Rich Results Test 抽查 5–10 个此前缺失的产品页。
- **优先级**：High

#### H2. 有 Product schema 的 19 个页面本身不合格：缺 offers / image / description
- **类别**：结构化数据基础
- **证据 URL**：`https://vapesio.com/product/airmez-fox-120k-4-az-1/`（JSON-LD 含 `Product` + `aggregateRating`(4.1, 49) + 5 条 `review`，但无 `offers`、无 `image`、无 `description`、无 `brand`/`sku`）
- **工具证据**：`schema_ecommerce_validate.py` 对该页 Product 节点输出：
  - High：`missing-product-image`（"Product is missing required 'image'."）、`missing-product-offers`（"Product is missing required 'offers'."）
  - Medium：`missing-product-description`、`missing-return-policy`、`missing-shipping-details`、`missing-member-program`
- **问题**：`Product` 没有 `offers` 时 Google 商品/产品富结果不完整；页面明明有价格与库存（HTML 中有 `woocommerce-Price-amount` / `instock`），但未进入 JSON-LD。带 `aggregateRating`/`review` 却无 `offers` 的 Product 也更容易被判为无效富结果。
- **修复**：在 Product 节点补 `image`（产品主图，≥1200px）、`description`、`brand`（对应 `/marka/...` 品牌）、`sku`；补 `offers`（`@type: Offer` 或 `AggregateOffer`，`priceCurrency: "HUF"`、`price`/`lowPrice`/`highPrice`、`availability`、`url`、`priceValidUntil`），并补 `hasMerchantReturnPolicy`、`shippingDetails`。若使用自定义 review 插件生成 Product schema，改为由 WooCommerce 数据生成 Product，评价只作为其子字段。
- **优先级**：High

#### H3. www 主机不可用：HTTPS 返回 Cloudflare 525，HTTP 返回 200 的 404 页且不重定向
- **类别**：重定向 / 服务器响应
- **证据 URL**：
  - `https://www.vapesio.com/` → HTTP/2 **525**（`server: cloudflare`，16 字节 "SSL handshake failed" 页）；`https://www.vapesio.com/cikkek/` 同样 525
  - `http://www.vapesio.com/` → HTTP **200**，正文 `<title>404 Not Found</title>`，无 `Location` 头，不跳转到 `https://vapesio.com/`
  - `transport_check.py`：`www-not-consolidated`（Medium：apex 最终 `https://vapesio.com/`，www 最终 `https://www.vapesio.com/`）
  - 边缘证书 SAN 含 `*.vapesio.com`，说明问题在 Cloudflare→源站（Origin）对 www 的 TLS/回源配置，而非边缘证书。
- **问题**：任何访问 www 的用户/外部链接/广告落地页在 HTTPS 下直接报 525，HTTP 下看到 404 文案；www 没有被 301 合并到主域，丢失流量并产生错误信号。
- **修复**：
  1. 修复 www 的源站回源：确认 `www` DNS 记录指向正确源站，Cloudflare Origin Certificate 覆盖 `www.vapesio.com`（或使用 Full (strict) 下有效证书的源站），消除 525；
  2. 在 Cloudflare Redirect Rules（或源站）加一条 301：`https://www.vapesio.com/*` → `https://vapesio.com/$1`（保留路径与 query）；同时让 `http://www.vapesio.com/*` 直接跳到 `https://vapesio.com/$1`（最好一跳完成）；
  3. 验证 `curl -I https://www.vapesio.com/` 返回 301 到 apex 后，在 `transport_check.py` 复查 `www-not-consolidated` 消失。
- **优先级**：High

#### H4. 185 个标签页 + 4 个博客分类页可索引，但标题含中文“归档”且 H1 错误
- **类别**：可索引性 / On-page
- **证据 URL**：
  - `https://vapesio.com/tag/101/`：`<title>10+1归档 - Vapesio</title>`（16 字符），`meta robots: index, follow`，canonical self，正文 60 词，H1 = `Cikkek: eldobható vape útmutatók és összehasonlítások`（博客索引的 H1）
  - 抽样标签页均相同：`/tag/10000/`、`/tag/100k/`、`/tag/12000/`、`/tag/120k/`、`/tag/140k/`（6/6 标题含“归档”）
  - 分类页：`https://vapesio.com/category/akciok/` → `Akciók归档 - Vapesio`；`https://vapesio.com/category/osszehasonlitas/` → `Összehasonlítás归档 - Vapesio`；H1 同样是博客索引 H1
  - `https://vapesio.com/category/uncategorized/`：`noindex, follow`，标题 `Uncategorized归档 - Vapesio`，但仍在 `category-sitemap.xml` 中
  - `post_tag-sitemap.xml` 含 **185** 个标签 URL，`category-sitemap.xml` 含 4 个分类 URL（含 uncategorized）
- **问题**：匈牙利语站点有 189 个可索引归档页在 SERP 标题中显示中文“归档”（“archive”），H1 与页面主题不匹配（全部是博客总览 H1），标签页正文仅约 60 词，属于薄/重复归档页；这既是本地化错误也是索引膨胀与关键词蚕食。
- **修复**：
  1. 修正归档标题模板（Yoast > Search Appearance > Archives 或主题 `add_theme_support` 标题）：使用 `%%term_title%% %%sep%% %%sitename%%`，删除“归档”；
  2. 修正归档 H1 模板，输出当前 term 名称（如 `10+1` / `Akciók`），不要复用 `/cikkek/` 的 H1；
  3. 对无/少内容的标签归档设置 `noindex, follow` 并从 `post_tag-sitemap.xml` 移除（Yoast 会自动随 noindex 移除）；至少保留有独立搜索价值的少量标签或改为 `/cikkek/` 分页/筛选；
  4. 将 `uncategorized` 分类 noindex 且从 `category-sitemap.xml` 排除（或合并到有意义的分类）。
- **优先级**：High

#### H5. 源站响应慢 + HTML 完全不被 CDN 缓存（TTFB 2.0–3.9s，威胁 LCP ≤2.5s）
- **类别**：服务器响应 / CWV 基础
- **证据 URL**：`https://vapesio.com/`、`https://vapesio.com/shop/`、`https://vapesio.com/product/bang-leader-stoll-350k/`、`https://vapesio.com/10-1-ajandek-szallitas-44000/`
- **证据**：
  - 直连（不走代理）多次测量 TTFB：首页 2.44 / 2.47 / 2.47s（另一次首请求 7.15s）；shop 2.86 / 2.94 / 3.86s；产品页 2.52 / 3.19 / 3.51s；博客 1.82–3.13s
  - 响应头：`cache-control: no-cache`、`cf-cache-status: DYNAMIC`（所有 HTML）；首页 `server-timing: cfEdge;dur=16,cfOrigin;dur=1381`
  - 走本地代理时 TTFB 1.4–2.3s，仍偏慢；`content-encoding: gzip` 已开启（未用 br）
  - 页面 HTML 体积：首页 97KB、shop 195KB、产品页 183KB、博客 59KB（未压缩）
- **问题**：HTML 首字节经常 >2.0s，单 TTFB 就接近或超过 LCP 2.5s 的 good 阈值；Cloudflare 对匿名 HTML 全部回源，WP 源站耗时约 1.4s+。Shop（195KB HTML）TTFB ~3s 尤其危险。
- **修复**：
  1. 为匿名 GET 的 HTML 配置页面缓存：Cloudflare APO（WooCommerce 兼容）或 Cache Rules（按 cookie 排除登录/购物车/结账/账户路径），或在源站启用 WP Rocket / LiteSpeed Cache 页面缓存；
  2. 优化 WP 源站：检查慢查询/插件（Reddit/Snapchat tracking 等），启用 OPcache/对象缓存（Redis），减少首页 43 个商品卡片与 15KB 内联 CSS 的渲染成本；
  3. 修复缓存后，用 PageSpeed Insights / CrUX 验证字段数据 LCP/INP/CLS（本轮无 CrUX 实测，只做源码与响应时间分析）。
- **优先级**：High

### Medium

#### M1. 29 条真实坏内链（3 个 404 目标）
- **类别**：可抓取性 / 内链
- **证据 URL**：见第 1 节完整列表；代表来源页：`https://vapesio.com/product/qq-bang-100k-puffs/`（同时链接 2 个 404）、`https://vapesio.com/athuzott-ar-vape/`、`https://vapesio.com/bang-king-melyik-modell-a-listan`、`https://vapesio.com/12-000-20-000-ft-harom-negy-darab-tipp`
- **数量**：`/utanvetes-vape-a-futarnal` 21 处、`/qq-bang-100-120-150-180` 4 处、`/bang-leader-stoll-120k-300k-350k` 4 处；合计 29 处，占 145 条 crawl 坏链剔除 116 条 cdn-cgi 后的全部。
- **问题**：旧文章 slug 404，内链（产品描述与博客正文中的锚文本）仍指向旧地址，损失权重并把用户带到错误页。
- **修复**：先按第 1 节映射表在服务器/Cloudflare/Redirection 插件配置 301（旧 slug → 现存相近文章），再在数据库/编辑器批量替换正文与产品描述中的 3 个旧 href（搜索 `utanvetes-vape-a-futarnal`、`qq-bang-100-120-150-180`、`bang-leader-stoll-120k-300k-350k` 替换为新 slug 或相对路径），最后复爬确认 0 个真实 404 内链。
- **优先级**：Medium

#### M2. sitemap 收录了 noindex / 跳转 URL
- **类别**：robots / sitemap / 可索引性
- **证据 URL**：
  - `https://vapesio.com/page-sitemap.xml` 含 `https://vapesio.com/my-account/`（meta robots `noindex, follow`）、`https://vapesio.com/cart/`（`noindex, follow`）、`https://vapesio.com/checkout/`（302 → `/cart/`，响应头 `x-robots-tag: noindex, follow`）
  - `https://vapesio.com/category-sitemap.xml` 含 `https://vapesio.com/category/uncategorized/`（`noindex, follow`）
  - `https://vapesio.com/shop/` 同时出现在 `page-sitemap.xml`（lastmod 2026-08-14）和 `product-sitemap.xml`（lastmod 2026-12-14），lastmod 冲突
  - `sitemap_index.xml` 7 个子图均 200，总 385 条 loc / 384 唯一
- **问题**：在 GSC 中会触发 “Submitted URL marked 'noindex'” / “Page with redirect” 类错误，浪费抓取配额并降低 sitemap 质量信号。
- **修复**：在 Yoast 的页面设置中将这些功能页排除出 sitemap（noindex 设置与 sitemap 排除联动；或使用 `wpseo_sitemap_exclude_post_type` / `wpseo_exclude_from_sitemap_by_post_ids` 过滤 my-account、cart、checkout、uncategorized），并移除 `product-sitemap.xml` 中重复的 `shop/`（WooCommerce 的 shop 页应只保留在一个 sitemap 中，且 lastmod 一致）。
- **优先级**：Medium

#### M3. LCP / CLS 基础：首屏图懒加载、重复阻塞字体 CSS、过大 CSS、图片缺宽高
- **类别**：CWV 基础
- **证据 URL**：
  - 首页 `raw/homepage.html`：43/43 张 `<img>` 均 `loading="lazy"`，首图 `QQ-Bang-100K-Vape-Apple-Grape-300x300.webp` 也是 `loading="lazy"`；无 `fetchpriority="high"`、无 `rel=preload` 图片/字体
  - 首页 `<head>` 中 Google Fonts 样式表被输出**两次**：一次 `media="print" onload="this.media='all'"`（非阻塞），紧接着又一次**无 media 的同 URL 样式表（渲染阻塞）**：`https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&family=Syne:wght@700;800&display=swap`
  - `https://vapesio.com/wp-content/themes/sk-b2b/assets/css/main.css?ver=1.66.54`：307,435 B（gzip 53,287 B），4 个 stylesheet + 6 个内联 `<style>`（15,470 B）
  - 产品页 `https://vapesio.com/product/bang-leader-stoll-350k/`：31 张图中 13 张缺 width/height；博客页 1/1 张缺宽高；首页首图 lazy
  - 脚本：`reddit-for-woocommerce` 与 `snapchat-for-woocommerce` 的 tracking.js 在 body 中无 defer/async（主主题 main.js 有 defer，gtag 有 async）
  - 字体仅 `dns-prefetch`/`preconnect`，没有 preload；但 `display=swap` 已设置
- **问题**：LCP 候选图被 lazy 延迟；字体 CSS 重复阻塞渲染；CSS 体积大；缺宽高造成 CLS 风险；第三方追踪脚本阻塞解析。
- **修复**：
  1. 首屏/LCP 图移除 `loading="lazy"`，加 `fetchpriority="high"`；首屏以下保持 lazy；为图片补 `width`/`height`（或用 `aspect-ratio`）；
  2. 删除重复的阻塞 Google Fonts `<link>`，只保留 `media="print" onload` 版本（或自托管字体 + preload），避免重复下载；
  3. 拆分/压缩 main.css（目标 <100KB 未压缩，或按模板按需加载），移除未使用的 stylesheet（free-shipping.css 等）；
  4. 给 Reddit/Snapchat tracking 脚本加 `defer`（或延迟到首屏后加载）。
- **优先级**：Medium

#### M4. 116 个邮箱链接被 Cloudflare 改写为 `/cdn-cgi/l/email-protection`，该端点返回 HTTP 404
- **类别**：可抓取性 / 用户体验
- **证据 URL**：
  - 首页 HTML 中 3 处 `href="/cdn-cgi/l/email-protection#<hex>"`（页脚、服务弹层等）；全站爬取统计 116 个来源页链接到该路径，被 crawl 计为 404
  - `https://vapesio.com/cdn-cgi/l/email-protection` 对普通 UA 与浏览器 UA 均返回 **HTTP 404**，正文为 Cloudflare “Email Protection | Cloudflare” 页（带 `<meta name="robots" content="noindex, nofollow">`）
  - `https://vapesio.com/cdn-cgi/scripts/5c5dd728/cloudflare-static/email-decode.min.js` 返回 200（1,239 B），浏览器有 JS 时可能由脚本解码邮箱
  - 站点 HTML 中已无 `mailto:` 链接（0 个），说明 Cloudflare Email Address Obfuscation 处于开启状态
- **问题**：116 个来源页的邮箱入口依赖该端点。启用 JS 的浏览器可能能解码，但直接访问/无 JS 抓取器/GSC 抽查会命中 404，且该页面自身返回 404 状态；这部分不计入“真实内容坏链”，但仍是一个可修复的可用性与抓取噪音问题。是否属于“误报”取决于 Cloudflare 侧该功能是否预期返回 200（正常应为 200 的 Email Protection 页面）。
- **修复**：优先方案——在 Cloudflare 关闭 Email Address Obfuscation（Scrape Shield > Email Address Obfuscation），改用普通 `mailto:` 或站内联系表单/图片，避免 `/cdn-cgi/` 路径；若保留该功能，检查 Cloudflare 配置使 `/cdn-cgi/l/email-protection` 返回 200（联系 Cloudflare 支持确认账户级功能是否正常），并在复查 crawler 时把该路径加入忽略规则。
- **优先级**：Medium

#### M5. 标题长度与重复问题
- **类别**：On-page / 可索引性
- **证据 URL**：
  - `raw/crawl-summary.json`：120 页中 **48** 个 title >60 字符，**8** 个 <30 字符；平均 54.1 字符
  - 样本：首页 `https://vapesio.com/` 71 字符；博客 `https://vapesio.com/10-1-ajandek-szallitas-44000/` 72 字符（`… | Vapesio e-cigaretta webáruház` 后缀过长）；标签页 16 字符（见 H4）
  - 重复 title：`/my-account` 及 12 个 `?resz=` / `?action=register` 变体共用 `Bejelentkezés | Vapesio…`（均已 noindex，影响低）；`/cikkek`、`/cikkek/page/2`、`/cikkek/page/5` 同 title + 同 description + 同 H1（self-canonical，分页）；`/shop` 与 `/shop?on_sale=1` 同 title/H1（后者 canonical → `/shop/`）
  - `/kedvencek` 有 2 个 `<h1 class="page-title">Kedvencek</h1>`（noindex）
- **问题**：约 40% 标题会被 SERP 截断，品牌后缀过长；分页/筛选页标题未差异化（影响较小，因 canonical 正确）。
- **修复**：缩短 Yoast 标题模板后缀（如 `| Vapesio` 或 `| Vapesio.hu`，产品/文章标题优先保留核心词）；将超长产品/文章标题控制在 60 字符内（把品牌/型号前缀保留、去掉重复的 “Magyarország”/长 suffix）；分页页可在 title 加 “– 2. oldal”；`/kedvencek` 删除模板重复输出的第二个 H1。
- **优先级**：Medium

#### M6. 图片 alt 缺失/为空
- **类别**：可索引性 / 无障碍基础
- **证据 URL**：`raw/crawl-summary.json` 全站 **549 / 1330** 张图缺 alt；首页 `raw/homepage.html` 43 张图全部 `alt=""`；产品页 `https://vapesio.com/product/bang-leader-stoll-350k/` 31 张中 13 张 `alt=""`（page_checks：empty_alt 43 / missing_alt 0）
- **问题**：商品缩略图位于链接内，空 alt 使图片搜索与无障碍语义缺失（首屏商品卡图片 alt 为空）。
- **修复**：WooCommerce 商品图 alt 自动填充为“产品名 + 视角/颜色”（主题/插件过滤 `wp_get_attachment_image_attributes`）；装饰性图标保留 `alt=""`。
- **优先级**：Medium（偏 Low，按图片数量与商品页影响放 Medium）

### Low

#### L1. 安全响应头不完整 + 暴露 PHP 版本
- **类别**：安全
- **证据 URL**：`https://vapesio.com/`、产品/博客/shop 响应头（直连与代理一致）：`strict-transport-security: max-age=31536000`（无 `includeSubDomains`）、`x-powered-by: PHP/8.2.31`；无 `Content-Security-Policy`、`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`
- **修复**：在 Cloudflare 或源站补 `X-Content-Type-Options: nosniff`、`X-Frame-Options: SAMEORIGIN`（或 CSP `frame-ancestors`）、`Referrer-Policy: strict-origin-when-cross-origin`；分阶段加 CSP（先 Report-Only）；HSTS 加 `includeSubDomains`（先确保 www 正常，见 H3）；隐藏 `X-Powered-By`（`expose_php=Off`）。
- **优先级**：Low（`transport_check` 评为 Low/Info）

#### L2. OG 标签缺口
- **类别**：结构化基础 / 社交分享
- **证据 URL**：`https://vapesio.com/` 与 `https://vapesio.com/shop/` 无 `og:image`（page_checks：`missing-og-image`，Low）；`https://vapesio.com/product/bang-leader-stoll-350k/` 与 `https://vapesio.com/product/airmez-fox-120k-4-az-1/` 的 `og:type` 为 `article` 而非 `product`
- **修复**：Yoast 设置默认分享图（1200×630）或为首页/shop 指定图片；WooCommerce 产品页 `og:type` 改为 `product`（或 `og:type=product` 自定义过滤器）。
- **优先级**：Low

#### L3. 分类聚合页内容偏薄
- **类别**：可索引性
- **证据 URL**：`https://vapesio.com/product-category/airmez/`（约 368 词含导航，crawl 记 242 词）、`https://vapesio.com/product-category/qqbang/`（约 363 词含导航，crawl 记 233 词）；`https://vapesio.com/shop/` 为 1041 词（正常）
- **修复**：为品牌/品类分类页加 100–200 词独特介绍（本地化材质、口味、适用人群）、FAQ 或内链，避免与标签页重复；如暂不补充，至少确保 H1/标题与产品列表匹配。
- **优先级**：Low

#### L4. 其他轻微项
- **sitemap 重复收录**：`/shop/` 同时在 `page-sitemap.xml` 与 `product-sitemap.xml`，lastmod 不一致（见 M2）。
- **`robots.txt` 带 `x-robots-tag: noindex, follow`**：响应头实测存在；对 robots.txt 本身无索引意义，无害，但如果由 Yoast 统一发送可忽略。
- **`raw/sitemap.xml` 为 0 字节**：线上实际 301 → `sitemap_index.xml`，非空文件；robots 声明的是 `sitemap_index.xml`，无需改。
- **`/checkout/` 空购物车 302 → `/cart/`**：正常业务行为；只需从 sitemap 排除（M2）。
- **`/my-account*` 变体 13 个**：实测 `/my-account?resz=aszf` 301 → `/my-account/?resz=aszf` 后返回 `noindex, follow`（无 canonical）；`/my-account/` 与 `/my-account/lost-password/` 同样 `noindex, follow`；仅在 sitemap 中的 `/my-account/` 需排除（见 M2）。
- **`/egyuttmukodes?lap=*` 9 个变体**：实测 `/egyuttmukodes?lap=aszf` 301 → `/egyuttmukodes/?lap=aszf`，终页 `index, follow` 且 `canonical` 指向 `https://vapesio.com/egyuttmukodes/`，处理正确。
- **`/shop?on_sale=1`**：canonical 指向 `/shop/`，处理正确。
- **19 个无 canonical 的页面**：4 个 404 + `/cart/` + `/kedvencek/` + `/my-account/` 及 12 个 my-account 变体（实测 `/my-account/?resz=aszf` 为 `noindex, follow`），均为 404/noindex 功能页，无独立索引风险；`/egyuttmukodes?lap=*` 9 个变体有 canonical 指向 `/egyuttmukodes/`（见上）。

---

## 5. 通过项（无需修复，作为基线）

- **robots.txt**：`https://vapesio.com/robots.txt` 200，`text/plain; charset=utf-8`；禁止 `/wp-admin/`、`?add-to-cart=`、WooCommerce uploads/logs；允许 `admin-ajax.php`；声明 `Sitemap: https://vapesio.com/sitemap_index.xml`；无错误语法。
- **sitemap**：`https://vapesio.com/sitemap_index.xml` 200，`kind=sitemapindex`，7 个子图（post 106、page 16、product 41、category 4、tag 185、brand 6、product_cat 27），384 唯一 URL；无 404、无 query URL、无跨域 loc；全部 loc 小写、https。
- **HTTPS/TLS**：TLS 1.3，Google Trust Services WE1 证书，SAN 覆盖 apex 与 `*.vapesio.com`，有效期至 2027-02-08；`transport_check` TLS verified。
- **协议与尾斜杠**：`http://vapesio.com/` 单跳 301 到 `https://vapesio.com/`；无斜杠 301 到带斜杠；canonical 与最终 URL 一致（抽查 6 类页面）。
- **canonical 与 noindex**：核心页面均 self-canonical；参数页（`?lap=`、`?on_sale=`）canonical 到标准页；账户/购物车/收藏/404 正确 noindex。
- **404 处理**：未知 URL 返回真实 404 + `noindex, follow`，自定义标题 `Az oldal nem található | Vapesio`，不是 soft 404。
- **结构化数据基础信号**：JSON-LD 可解析（`jsonld_invalid=0`），BreadcrumbList 覆盖 116/120 爬取页，Organization/WebSite 全站，Article 32 篇，Product 19 个；首页 WebSite SearchAction 正常。
- **JS 渲染**：`render_page.py` `is_spa=false`，正文、meta、canonical、JSON-LD 均在原始 HTML；Googlebot 无需执行 JS 即可获得主要内容和链接。
- **移动端基础**：`<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`；`lang="hu-HU"`；主题 CSS 含 43 个 `@media` 查询；无横向溢出迹象。未做实机/截图验证，建议后续用移动端截图或 Lighthouse mobile 复核点击目标与字号。
- **性能基础**：HTTP/2、gzip、HTTP/2 复用；首页 36/43 图片为 WebP；DOM 节点 448–1958（未爆炸）；无 jQuery。

---

## 6. 建议执行顺序

1. **立即（1–2 天）**：修 www（Cloudflare 525 + 301 合并，H3）；给 3 个 404 旧 slug 配 301 并批量替换内链（M1）。
2. **本周**：统一 WooCommerce Product schema（全部产品 + offers/image/description，H1/H2）；修归档标题“归档”和 H1 + 标签 noindex（H4）；修 sitemap 排除 noindex 页与重复 shop（M2）。
3. **1–2 周**：Cloudflare/WP 页面缓存与源站优化降 TTFB（H5）；首屏图 fetchpriority、删重复字体 CSS、图片宽高、tracking defer（M3）；标题模板缩短（M5）；图片 alt（M6）。
4. **持续**：安全头补齐（L1）、OG 补图（L2）、分类页文案（L3）；上线后用 GSC 复查 “Submitted URL marked noindex” 与 404、用 PSI/CrUX 复查 LCP/INP/CLS。

---

## 附录：工具输出摘要

### transport_check.py https://vapesio.com/ --json
- TLS verified=true；TLSv1.3；issuer Google Trust Services WE1；not_after 2027-02-08；SAN `vapesio.com`, `*.vapesio.com`
- redirects：`http_to_https` 301 one_hop true；`www` same_final_url=false（host `https://vapesio.com/`，sibling `https://www.vapesio.com/`）
- findings：www-not-consolidated (Medium)；hsts-weak (Low)；csp-missing (Low)；nosniff-missing (Low)；clickjacking-protection-missing (Low)；referrer-policy-missing (Info)

### page_checks.py（针对保存的 HTML）
- 首页（45 项检查）：Medium 2（title 71 字符、首图 lazy），Low 1（missing og:image），Critical/High 0
- 产品页：Medium 2（13/31 图片缺宽高、首图 lazy），Low 1（`<select>` 99 个子元素），Critical/High 0
- 博客页：Medium 3（title 72 字符、1/1 图片缺宽高、首图 lazy），Low 1（`<head>` 72 子元素）
- shop：Medium 1（首图 lazy），Low 1（missing og:image）
- tag/101：Medium 5（title 16 字符且不含正文词、thin 60 词、description 不反映正文、首图 lazy），Low 2（无 og:image、DOM）；Critical/High 0

### schema_ecommerce_validate.py（Product 节点，airmez-fox-120k-4-az-1）
- ok=false；High 2：missing-product-image、missing-product-offers；Medium 4：missing-product-description、missing-return-policy、missing-shipping-details、missing-member-program；Info 1：no-product-group

### sitemap_discovery.py https://vapesio.com/ --json
- declared: `https://vapesio.com/sitemap_index.xml`；found: 200 valid sitemapindex；`sitemap-index.xml` 404

### 其余直连/代理验证
- `https://www.vapesio.com/` HTTP/2 525（curl direct 与 proxy 一致）；`http://www.vapesio.com/` HTTP 200 `<title>404 Not Found</title>` 无 `Location`
- `https://vapesio.com/cdn-cgi/l/email-protection` HTTP 404（Cloudflare Email Protection 页，`noindex, nofollow`）；`email-decode.min.js` 200
- 直连 TTFB：首页 2.44–2.47s（首请求 7.15s）、shop 2.86–3.86s、产品 2.52–3.51s、博客 1.82–3.13s；响应头 `cache-control: no-cache`、`cf-cache-status: DYNAMIC`；首页 `server-timing: cfEdge;dur=16,cfOrigin;dur=1381`
- `main.css` 200，307,435 B（gzip 53,287 B）
- `robots.txt` 200；response header 含 `x-robots-tag: noindex, follow`（对 robots 本身无影响）

---

## 1 节坏链完整来源列表（自动生成）

**https://vapesio.com/qq-bang-100-120-150-180** — 404，4 个来源页：
- https://vapesio.com/12-000-20-000-ft-harom-negy-darab-tipp
- https://vapesio.com/product/qq-bang-100k-puffs
- https://vapesio.com/product/qq-bang-120k-puffs-disposable-vape
- https://vapesio.com/product/qq-bang-180k
**https://vapesio.com/utanvetes-vape-a-futarnal** — 404，21 个来源页：
- https://vapesio.com/12-000-20-000-ft-harom-negy-darab-tipp
- https://vapesio.com/athuzott-ar-vape
- https://vapesio.com/bang-king-melyik-modell-a-listan
- https://vapesio.com/eldobhato-vape-debrecen
- https://vapesio.com/eldobhato-vape-rendeles-budapestre
- https://vapesio.com/product/airmez-fox-120k-4-az-1
- https://vapesio.com/product/airmez-xbeats-40k-eldobhato-vape
- https://vapesio.com/product/bang-blaze-140k
- https://vapesio.com/product/bang-blaze-60000-puffs-4-az-1-ben-e-cigaretta-amakia
- https://vapesio.com/product/bang-blaze-starry-50k-eldobhato-e-cigaretta-3-uzemmoddal
- https://vapesio.com/product/bang-king-35k-switch-duo-ket-izben
- https://vapesio.com/product/bang-king-city-50000-puffs-ketizu-e-cigaretta
- https://vapesio.com/product/bang-king-dual-flavor-50k
- https://vapesio.com/product/bang-king-ice-cool-50000-puffs
- https://vapesio.com/product/bang-leader-stoll-300k-6-az-1
- https://vapesio.com/product/qq-bang-100k-puffs
- https://vapesio.com/product/qq-bang-120k-puffs-disposable-vape
- https://vapesio.com/product/qq-bang-180k
- https://vapesio.com/product/solaris-champagne-vape-30000
- https://vapesio.com/product/solaris-tequila-don-leon-1942-30k
- https://vapesio.com/rendeleskovetes-hol-nezed-a-statuszt
**https://vapesio.com/bang-leader-stoll-120k-300k-350k** — 404，4 个来源页：
- https://vapesio.com/bang-king-melyik-modell-a-listan
- https://vapesio.com/bang-leader-stoll-300k-melyiket
- https://vapesio.com/product/bang-leader-stoll-300k-6-az-1
- https://vapesio.com/vape-izvaltas-gombbal
