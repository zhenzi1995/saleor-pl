# vapesio.com 全面 SEO 审计报告

**审计日期**：2026-12-15 · **SEO 健康分**：50/100
**站点画像**：匈牙利语 WooCommerce 电子烟店（WordPress 7.2 + WooCommerce 11.0.1，Yoast SEO，Cloudflare）· 站龄约 4 个月 · 41 产品 / 106 文章 / 185 标签

---

## 分数构成

| 类别 | 权重 | 得分 |
|------|------|------|
| Technical SEO | 22% | 62 |
| Content Quality | 23% | 43 |
| On-Page SEO | 20% | 52 |
| Schema / Structured Data | 10% | 35 |
| Performance (CWV) | 10% | 55 |
| AI Search Readiness | 10% | 46 |
| Images | 5% | 40 |

E-E-A-T 加权：28/100（Experience 25 / Expertise 30 / Authoritativeness 25 / Trust 32）。GEO 就绪度 46/100。SXO 缺口分 52/100。

---

## CRITICAL（立即处理）

### C1. 假评分 schema（政策违规 + AI 误导）
产品页 JSON-LD 输出 `aggregateRating 4.3–4.4 / reviewCount 26–49` 和 5 条 Review，但可见页面显示「0 vélemény」；站内文章还自认"卡片 5 星、产品页 0 评论"。三个代理（Schema/Content/GEO）独立确认。
**修复**：移除伪造评分/评论结构，或实现真实评论 SSR。在评论真实存在前不得输出评分结构。

### C2. 匈牙利线上销售合规冲突（业务级，需法务）
SERP 来源（NAV/SZTFH/NNGYK 及 2012. évi CXXXIV. tv.）表明调味一次性电子烟与线上销售在匈牙利受 Nemzeti Dohánybolt 专营限制——与站点当前商业模式（调味一次性 + 线上 + COD）冲突。**这不是技术修复**，任何法规类内容都须律师审核且不得断言合法性。

### C3. 实体信任缺失
无公司名/地址/税号/电话；联系邮箱为个人 Gmail（hechunfang0329@gmail.com）；WhatsApp +86 号码；Instagram @kelevape 与品牌不符；Organization schema 无 sameAs/contactPoint。E-E-A-T 28/100 的主因。

---

## HIGH（1 周内）

| # | 问题 | 证据 | 修复 |
|---|------|------|------|
| H1 | Product schema 大面积缺失/残缺 | 21/40 无 Product schema；19 个有 schema 的全缺 offers；**在售可加购品 0 schema** | 全量输出 Product+Offer（HUF/availability/image/sku/brand） |
| H2 | TTFB 1.7–3.8s，HTML 完全不缓存 | `cache-control: no-cache`、`cf-cache-status: DYNAMIC`；TTFB 占移动 LCP ~77% | Cloudflare 对匿名 HTML 边缘缓存，目标 TTFB <0.8s |
| H3 | 无 18+ 年龄门禁 | 6 次加载无弹窗；产品页仅 11px 灰字；移动端 footer 整体 `display:none`（法律链接不可见） | 年龄确认弹层（不拦爬虫）+ 恢复移动端页脚 |
| H4 | 中文残留 | 面包屑「首页」、185 标签页+分类页标题「…归档」、中文产品图文件名 | 修 Yoast 面包屑/归档标题模板、重命名媒体文件 |
| H5 | 29 处真坏内链 + www 域名 525 | 3 个 404 目标（含 21 个来源的 /utanvetes-vape-a-futarnal）；www 返回 525/404 页 | 3 条 301；CF 修 www SSL 并 301 到裸域 |
| H6 | 185 个薄标签归档全量可索引 | 中位正文 22 词，178/185 <80 词 | 标签归档 noindex 或删除 |
| H7 | 跨页事实矛盾 | 配送 1–3 vs 5–10 天；"价格不含税"；7 vs 14 天退货 | 统一单事实源 |
| H8 | CF 疑似拦截 AI 爬虫 | PerplexityBot/完整 UA GPTBot/ClaudeBot/CCBot 403（UA 探测） | CF 放行目标爬虫，与 robots.txt 一致（WAF 日志复核） |
| H9 | 评论 704 条集中在 19 个缺货品且仅 JS 渲染 | 原始 HTML 0 条；作者打码邮箱、英匈混杂重复 | 评论 SSR 化 + 清理（与 C1 联动） |
| H10 | 产品页缺尼古丁警示/含量 | 5 个抽样页 4 个无尼古丁含量；Bang King City 出现「Nikotin: WHO」占位 + 0%/2%/3%/5% 矛盾 | 补含量与成瘾警示（博文已有但产品页缺） |

---

## MEDIUM（1 个月内）

- **Mystery Box 污染 24 个产品分类**（20 个 PUFF 分类每页 1 个 Mystery Box）——移出品牌分类
- **39/40 长期划线假折扣**（含 0%–0.2%）——真实折扣或移除划线价；建立独立可索引促销页（现指向 /shop/?on_sale=1 且 canonical 回 /shop）
- **移动端固定加购栏遮挡口味选择器 49/64px**、配送/COD 卡片被盖——预留高度/收缩样式
- **图片**：首页 43/43 无 alt、全站 549/1330 缺 alt、首屏全懒加载无 srcset、产品主图重复下载（768w+原图）——补 alt/sizes、首屏 eager、AVIF
- **185 标签页之外**：4 个博客分类页同样可索引且标题中文「归档」
- **Google Fonts 重复 link + 第三方 CSS 1.3–2.5s**——去重、自托管 preload woff2
- **静态资源缓存仅 4h**——改 immutable + CF Polish
- **无 llms.txt / Markdown 交付 / Organization sameAs**——发布 llms.txt、补实体 schema
- **产品 URL 无尾斜杠 301 未缓存**（3.9–6.1s 总耗时）——站内统一尾斜杠
- **重复 title/description 组**（my-account 13 变体等）、48/120 标题 >60 字符
- **产品 40/40 写「Min. 2 darab」但数量选择器可选 1**

## LOW（backlog）

- 安全响应头缺失（CSP/XCTO/XFO）、`x-powered-by: PHP/8.2.31` 暴露、HSTS 无 includeSubDomains
- sitemap 含 4 个 noindex 页 + /checkout 302；/shop 双 sitemap lastmod 冲突；重复品牌归档 /marka/merry-mi/ vs /merrymi/
- 产品页 tablist ARIA 错误（aria-required-children，Lighthouse 1/2 主因）、缺货通知弹窗输入无 accessible name
- 博客对比表为 1200×780 位图（移动端 7–9px 不可读）——改 HTML 表格
- 作者全部 admin 且无简介；部分机翻痕迹（Triplt 错字、小节编号 1,2,3,5,4）
- 外链：站龄 4 个月、Common Crawl 尚未收录、域名仅注册 1 年——外链画像免费层无法测量（需 Moz/Bing 凭据）

---

## 已确认做得好的

- 核心页面 canonical self、meta robots 正确、SSR（非 SPA）、lang hu-HU、TLS 1.3 + HSTS
- 博文 5/5 有 18+ 与尼古丁成瘾警示、明确"nem leszoktató szer / nem orvosi tanács"（未发现疗效宣称）
- 移动端实测「Kosárba」全流程可用；375px 无横向滚动；触控目标 ≥42px；CLS ≤0.026（良好）；TBT 0–2ms
- WebP 为主、产品 LCP 图 eager+fetchpriority+srcset 正确
- 首页与产品页 Lighthouse Agentic Browsing 2/2（mobile+desktop）
- 未发现隐藏文本/伪装/隐藏 AI 指令

## 待确认（TO CONFIRM）

1. F02 法规冲突：需匈牙利本地律师意见（本次结论来自 SERP 来源摘要，非法律意见）
2. CF 拦截 AI 爬虫：UA 探测非真实 IP，需 WAF 日志
3. 评论组件真实浏览器下的 SSR/可见性（影响 C1 严重度判定）
4. 外链真实画像：CC 未收录 ≠ 零外链，需 Moz/Bing 凭据

## 验证方法（how would we know this failed?）

- C1：修复后任意产品页 View Source 中 aggregateRating 与可见评论数一致
- H2：CF 缓存开启后 `cf-cache-status: HIT`，TTFB <0.8s
- H5：3 个 404 目标返回 301，Screaming Frog/爬虫复查 0 坏链
- H6：post_tag 页面返回 noindex，GSC 覆盖率中 tag 索引数下降
- H4：Google.hu 搜索 site:vapesio.com 归档 结果标题无「归档」
