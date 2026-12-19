# vapesio.com — 性能与 Core Web Vitals 审计（seo-performance）

- 审计对象：`https://vapesio.com/`（首页）与 `https://vapesio.com/product/airmez-exclusive-12-in-1-300k-puffs/`（代表性产品页）
- 审计日期：2026-12-15
- 技术栈：WooCommerce + WordPress（PHP 8.2.31）+ Cloudflare
- 方法：claude-seo guarded Chromium（Playwright Chromium，`sandbox: true`），移动视口 375×812 / DPR 2、桌面视口 1366×768 / DPR 1；通过 PerformanceObserver 采集 LCP/CLS/longtask/Event Timing，结合 Resource Timing、DOM、图片、字体快照；curl 复测 TTFB。
- 限制：**无实地数据**。`crux_history.py` 报 `API key required`（未配置 `GOOGLE_API_KEY`）；`pagespeed_check.py` 无 key 调用报 `PSI rate limit exceeded`。以下全部为实验室（lab）数据，不能替代 CrUX 75 分位字段数据。产品页仅测了移动视口；交互覆盖有限（未成功触发变体选择）。

## 1. 指标总览

Google 阈值：LCP ≤ 2.5s 良好 / 2.5–4.0s 需改进 / >4.0s 差；CLS ≤ 0.1 良好；INP ≤ 200ms 良好；TTFB 参考良好 ≤ 0.8s。

| 指标 | 首页 · 移动 | 首页 · 桌面 | 产品页 · 移动 |
|---|---|---|---|
| TTFB（responseStart） | 2131 ms（差） | 1745 ms（差） | 1740 ms（差） |
| FCP | 2764 ms | 2416 ms | 2712 ms |
| **LCP** | **2764 ms（需改进）** | **2416 ms（良好，临界）** | **2856 ms（需改进）** |
| LCP 元素 | `h1#hero-heading.hero-title`（文本） | 同左（文本） | `img.pd-image`（WebP 768×768） |
| **CLS** | **0.0012（良好）** | **0.0177（良好）** | **0.0259（良好）** |
| TBT（长任务阻塞） | 2 ms | 0 ms | 0 ms |
| 长任务数 | 1（52 ms，@4.97s） | 0 | 0 |
| 交互 Event Timing 最大持续时间（INP 近似） | 40 ms | 16 ms | 16 ms |
| DOM 元素数 / 最大深度 | 1175 / 13 | 1175 / 13 | 1214 / 16 |
| 页面传输总量（Resource Timing） | 468 KB | 701 KB | 355 KB |
| CSS / JS 传输量 | 55 KB / 28 KB | 55 KB / 28 KB | 79 KB / 121 KB |

**CWV 判定（实验室）**：CLS 通过；INP 实验室近似通过（无实地数据，不能最终判定）；LCP 移动端未达 Good（首页 2.76s、产品页 2.86s），主因是 TTFB 与渲染阻塞资源，而非图片下载。无 Lighthouse 性能分数（PSI 不可用）。

**独立 TTFB 复测（curl）**：首页 2.53s / 3.56s / 3.84s（3 次）；产品页 2.17–2.26s（带尾斜杠）。无尾斜杠产品 URL 302/301 到带斜杠版本，总耗时 3.9–6.1s（重定向响应本身也是动态 PHP，未缓存）。

## 2. 关键证据与归因

### 2.1 TTFB / HTML 缓存（Critical）

- 首页与产品页 HTML 响应头均为 `cache-control: no-cache`、`cf-cache-status: DYNAMIC`、`x-powered-by: PHP/8.2.31`，即 Cloudflare 边缘完全不缓存 HTML，每次访问都回源 WordPress。
- 实测 HTML TTFB 1.74–2.13s（Chromium）/ 2.17–3.84s（curl），远高于 0.8s 良好线。
- 首页 LCP 是 2.76s：TTFB 2.13s 占 LCP 的约 77%；HTML 到达后 `main.css` 阻塞约 560–570ms，到 FCP 共约 630ms。产品页 LCP 2.86s 中 TTFB 1.74s。
- 静态资源（图片）缓存头为 `cache-control: max-age=14400`（仅 4 小时），`cf-cache-status` 出现 `MISS` / `REVALIDATED`，并非长期不可变缓存。

### 2.2 渲染阻塞资源

- **首页**：2 个阻塞 CSS：`main.css`（53.6 KB，耗时 ~562 ms）、`free-shipping.css`（0.6 KB，~350 ms）。外部脚本 5 个共 27.6 KB，其中 `main.js`（22.8 KB，defer）；`reddit-for-woocommerce/tracking.js`（1.9 KB）与 `snapchat-for-woocommerce/tracking.js`（1.9 KB）无 async/defer（解析阻塞，小）；GTM 为 async。内联 CSS 15.5 KB、内联脚本 4.5 KB。
- **产品页**：10 个渲染阻塞资源：9 个 CSS + `jquery.min.js`（30.7 KB，~561 ms）。HTML 引用 11 个 CSS 链接（`wc-blocks`、`photoswipe`、`photoswipe default-skin`、`woocommerce-layout`、`woocommerce-smallscreen`、`woocommerce-general`、`brands`、`main.css`、`free-shipping` 等），加载 10 个 CSS 共 79.4 KB；`main.css` 单个耗时 ~703 ms。外部脚本 23 个、传输 120.7 KB（jQuery 30.7 KB、main.js 22.9 KB、photoswipe 12.3 KB、wp-polyfill 11.0 KB、underscore 7.7 KB、flexslider 6.5 KB 等），另有 22 段内联脚本 13.9 KB。`woocommerce-smallscreen.css` 在桌面虽有 media 限定，其余均在 `all` 上阻塞。

### 2.3 图片、Hero 与懒加载

- **首页 hero**：`section.hero.hero-blaze` 无大图，LCP 为 H1 文本（CSS 渐变/光球装饰）；hero 内“Akciós termékek”轮播有 4 张商品缩略图在首屏视口内。
- **首页图片**：共 43 张，**43/43 全部 `loading="lazy"`，无 eager**（含首屏 4 张）；格式 36 WebP / 5 PNG / 2 JPG；全部有 `width`/`height` 属性（43/43）；**无 `srcset`/`sizes`（0/43）**。
  - 首屏 4 张均为懒加载、300×300 源图显示为 64×64 CSS px（DPR2 下约需 128px）。其中 `单口味海报12-300x300.png` 传输 155 KB、`mystery-box-hu-300x300.png` 传输 84 KB，严重过采样。
  - 首页图片传输 385 KB（移动）/ 618 KB（桌面），总页面 468 KB / 701 KB。
- **产品页图片**：共 27 张，24 lazy / 1 eager；LCP 主图为 `img.pd-image`，带 `srcset` + `sizes="(max-width: 900px) 92vw, 640px"`、`loading="eager"`、`fetchpriority="high"`，选用 `airmez-exclusive-12-in-1-300k-puffs-01-768x768.webp`（45 KB）——这些做法正确。
  - 但同时并行下载了原图 `airmez-exclusive-12-in-1-300k-puffs-01.webp`（96 KB，start 1935ms），主图相关共 ~141 KB；页面无 `<link rel="preload">`，主图在 HTML 到达后才被发现（start ~1932ms）。
  - 主图 `<img>` 无 `width`/`height` 属性（仅靠 CSS 约束尺寸），CLS 保护不足。
  - 缩略图 10 张在视口内、均为 lazy 的 100×100 WebP（每张 2–3 KB），请求数偏多但体积小；另 1 张 PNG 未加载。
- **全站**：无 AVIF；静态图片缓存仅 4 小时。

### 2.4 字体

- 单一 Google Fonts CSS 请求（Outfit 400/600/700 + Syne 700/800，`display=swap`，849 B 压缩），有 `preconnect` 与 `dns-prefetch` 到 `fonts.googleapis.com` / `fonts.gstatic.com`。
- 问题：HTML 中同一 Google Fonts `<link>` 出现两次（一次 `media="print" onload=...`，一次无条件 `rel=stylesheet`），重复声明。
- 第三方字体 CSS 加载耗时 1.32 s（首页移动）/ 2.48 s（产品页移动）；未自托管、未 preload woff2。Outfit 400/700 已加载，Outfit 600 与 Syne 未加载（首屏未用到）。CLS 未因字体切换明显恶化。

### 2.5 JavaScript / 水合 / INP

- WordPress 服务端渲染，首页 JS 仅 27.6 KB（6 个资源），产品页 120.7 KB（23 个资源）；无 iframe；控制台 0 错误、0 失败请求。
- 长任务：首页移动仅 1 个 52 ms（4.97s），其余页面 0；TBT 0–2 ms；DOM 1175/1214（低于 1500 警戒线）。
- 真实交互（点击菜单切换、搜索切换、产品页菜单）的 Event Timing 最大 duration：首页移动 40 ms、桌面 16 ms、产品页 16 ms。**INP 实验室近似良好**，但覆盖的交互有限（产品页变体下拉测试因选择器用错未成功触发；页面已完全加载后测量，未捕捉加载早期交互），且无 CrUX 实地数据。
- 第三方：GTM/GA4、Cloudflare Insights、Snapchat/Reddit tracking、`pl.vapesio.com/public-api/widget.js`（传输 0 B 缓存态，耗时 1.28s）。

### 2.6 CLS 来源

- 首页移动 0.0012（~4.0s 搜索表单/hero CTA 微移）；首页桌面 0.0177（3.39s `section.home-mystery` 与 hero orbs）；产品页移动 0.0259（4.26s `pd-facts` 列表、4.80–4.83s `pd-flavor-pick` / `pd-price-sec` 动态注入推动 `pd-facts`）。均远低于 0.1，属良性。

## 3. 分级建议（按预期影响排序）

### Critical

1. **HTML 不支持边缘缓存，TTFB 1.7–3.8s，直接拖垮 LCP**
   - 证据：`cache-control: no-cache`、`cf-cache-status: DYNAMIC`；Chromium responseStart 1.74–2.13s；curl 2.17–3.84s；LCP 中 TTFB 占 61–77%。
   - 建议：对匿名 HTML 启用 Cloudflare 边缘缓存（Cache Rules / APO for WordPress / 全页缓存插件），按登录、购物车、结算、`wp-`/`woocommerce` cookie 绕过；目标 TTFB < 0.8s。
   - 预期：移动 LCP 有望从 2.76/2.86s 降至 ~1.2–1.7s，进入 Good；是最优先、收益最大的改动。

### High

2. **产品页渲染阻塞 CSS/JS 过重（9 个阻塞 CSS + jQuery，10 个阻塞资源）**
   - 证据：79.4 KB CSS + 30.7 KB 阻塞 jQuery；23 个 JS 共 120.7 KB；photoswipe / zoom / flexslider / wc-blocks / brands 等疑似非首屏必需；`main.css` 单项 ~703 ms。
   - 建议：按模板裁剪/条件加载 WooCommerce 资源（photoswipe、zoom、flexslider 仅在交互时加载），合并/拆分 `main.css` 并内联首屏关键 CSS，给 jQuery 与 WC 脚本加 `defer`（注意依赖顺序）。
   - 预期：减少 0.3–0.6s 渲染延迟，改善产品页 LCP/FCP 与移动端可交互时间。

3. **产品页 LCP 主图重复下载 + 缺少尺寸与预加载**
   - 证据：首屏同时传输 768w WebP（45 KB）与原图 WebP（96 KB）；无 `<link rel="preload">`；主图无 `width`/`height` 属性；LCP 图 2.86s 才绘制。
   - 建议：用 `imagesrcset`/`imagesizes`（配合 `fetchpriority="high"`）preload 主图；让灯箱原图按需懒加载，阻止当前并行请求；补 `width`/`height` 或 `aspect-ratio`；可选 AVIF/更小 600w 针对窄屏。
   - 预期：节省 ~96 KB 首屏带宽、缩短 LCP、降低慢网 CLS 风险。

4. **首页首屏图片全部懒加载、无响应式图、PNG 过大**
   - 证据：43/43 懒加载（含首屏 4 张）；0/43 `srcset`/`sizes`；`单口味海报12-300x300.png` 155 KB 显示 64×64 CSS px（DPR2 约 128px），另有 84 KB PNG；5 PNG + 2 JPG。
   - 建议：首屏 hero-deal 前 4 张改 `loading="eager"` 并给首张 `fetchpriority="high"`；为卡片图加 `srcset`/`sizes`（或直接用 150w 缩略图）；把剩余 PNG/JPG 转 WebP（或 AVIF）并压缩。
   - 预期：削减移动端 ~200 KB+ 图片流量，避免首屏图片被延迟发现。

### Medium

5. **静态资源缓存过短（4 小时）**
   - 证据：图片 `cache-control: max-age=14400`，边缘状态 `MISS`/`REVALIDATED`。
   - 建议：带版本号的 `/wp-content/uploads/` 资源改为 `max-age=31536000, immutable`；配合 Cloudflare Cache TTL / Polish（WebP/AVIF 转换）。预期：复访与跨页图片秒开，减轻回源和 TTFB。

6. **Google Fonts 重复 `<link>` 且依赖第三方 CSS（1.3–2.5s）**
   - 建议：删除重复 link（保留 `media=print onload` 或直接标准链接之一）；自托管 Outfit/Syne 子集 woff2 并 `preload` 首屏字重（400/700），保留 `font-display: swap`。预期：减少第三方单点延迟与潜在字体切换抖动。

7. **首页解析阻塞的小型追踪脚本**
   - 证据：`reddit-for-woocommerce/tracking.js`（1.9 KB）与 `snapchat-for-woocommerce/tracking.js`（1.9 KB）无 deferred/async（各阻塞 ~350 ms 请求窗口），外加 Cloudflare email-decode。
   - 建议：加 `defer`/`async` 或统一经 GTM 延迟加载。预期：小幅改善 FCP/LCP。

8. **产品 URL 无尾斜杠触发动态 301，增加一次回源**
   - 证据：无尾斜杠 URL 302/301 到带斜杠版本，实测总耗时 3.9–6.1s（重定向本身未缓存）。
   - 建议：站内链接统一使用带尾斜杠 canonical URL；若保留重定向，用 Cloudflare 规则在边缘直接返回 301。预期：避免额外 1–2s 跳转损耗。

### Low

9. **产品主图缺少 `width`/`height` 属性**：当前移动 CLS 0.0259 合格，但慢设备上仍有风险，建议显式声明尺寸/宽高比。
10. **产品页首屏 10 张懒加载 100×100 缩略图**：单张很小（2–3 KB）但请求数多，可考虑减少可见缩略图数量或合并/精灵图。
11. **无 AVIF 输出**：WebP 覆盖良好，可评估 AVIF 作为 `<picture>` 渐进增强。
12. **产品页晚期注入的价格/口味区引起 0.021 CLS**：为 `pd-facts`、`pd-flavor-pick`、`pd-price-sec` 预留固定高度/最小高度。
13. **产品图 768w 的 `sizes="(max-width: 900px) 92vw, 640px"` 偏保守**：配合容器尺寸可进一步下探到 600w，节省少量带宽。

## 4. 做得好的部分

- 全部图片以 WebP 为主（首页 36/43、产品图 16/27 已加载为 WebP），首页所有图片均带 `width`/`height`。
- 产品 LCP 图已 `eager` + `fetchpriority="high"` + `srcset`/`sizes`，方向正确。
- 首页 JS 很轻（27.6 KB）、无长任务、TBT ≤ 2 ms；无 iframe；无控制台错误/失败请求。
- 字体 `display=swap` 且已做 `preconnect`/`dns-prefetch`。
- DOM 规模 1175/1214 元素，远低于 1500 警戒线，INP 基础良好。
- CLS 全页 ≤ 0.026，稳定达标。

## 5. 原始数据与脚本路径

- 首页移动：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/seo-performance/home-mobile.json`
- 首页桌面：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/seo-performance/home-desktop.json`
- 产品页移动：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/seo-performance/product-mobile.json`
- 测量脚本：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/seo-performance/measure_cwv.py`
- PSI 失败记录：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/psi-home-mobile.json`
- CrUX 失败记录：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/crux-home-phone.json`
- 首页原始 HTML：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/homepage.html`
- 抓取汇总：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/crawl-summary.json`

备注：Chromium 运行在 sandbox 启用状态（`sandbox: true`）；未配置 Google API 凭据，因此 CrUX/PSI 实地数据缺失，LCP/CLS/INP 结论均基于本次实验室采样，需以上线后 CrUX 75 分位验证。
