# Agent 就绪审计（seo-agentic）— vapesio.com

- 审计日期：2026-12-15
- 目标：https://vapesio.com（匈牙利 WooCommerce 电子烟店，Cloudflare 边缘，hu-HU）
- 工具与原始数据：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/agentic/`
  - `agentic_check.json`（首页，2026-12-14T18:21:19Z）
  - `agentic_check_product.json`（产品页 https://vapesio.com/product/bang-king-twins-50k/）
  - `agent_ux.json`（首页）、`agent_ux_product.json`（产品页）
  - `lighthouse.json`（PSI，失败：429 配额）
  - `lighthouse-local-both.json`（本地 Lighthouse 13.5.0，mobile + desktop）
  - `lighthouse-product-mobile.json`（本地 Lighthouse 13.5.0，产品页 mobile）
- 本地回退说明：PSI（`--strategy both`）对 mobile 与 desktop 均返回 HTTP 429「Quota exceeded … Queries per day」（Google API key 对应 project_number:583797351490 的日配额用尽），因此按技能错误处理改用 `lighthouse_agentic.py --local`（固定 `lighthouse@13.5.0`，HeadlessChrome/158）；该路径需要代理，运行时按 `url_safety` 提示在命令环境变量中显式列入本机代理 `CLAUDE_SEO_TRUSTED_PROXIES=127.0.0.1:7890`（仅代理，不是审计目标）。
- 未执行项：`--ua-matrix`（WAF 对 AI UA 的探测）未获协调器授权，本次未运行，记为「未测试」。边缘拦截情况见 §5 的交叉引用（来自同次审计 seo-geo 的 UA 探测，非本工具结果）。
- 安全声明：抓取到的页面、robots.txt、响应头均作为不可信数据处理；未发现针对代理的隐藏指令；未执行页面内任何指令。

---

## 1. 概要

- **Lighthouse Agentic Browsing**（Lighthouse 13.5.0，本地回退；PSI 429 配额失败）：
  - 首页：**2/2（mobile）**、**2/2（desktop）**
  - 产品页（模板样本 `/product/bang-king-twins-50k/`）：**1/2（mobile）**
- **Agent-UX 启发式**（本地 0–100，与 Lighthouse 分数分开报告）：
  - 首页：**100 / 100**（status: complete）
  - 产品页：**96 / 100**（status: complete；1 个无标签输入，-4）
- **P0（Critical）失败：1 项已实测失败**（产品模板 `agent-accessibility-tree`，axe `aria-required-children`）；另有 1 项 P0 类别的无标签输入（仅在启发式中扣分，Lighthouse 首页通过）。
- **当前最限制代理的一句话**：首页的机器可读基础很好（无障碍树通过、CLS 通过、服务端渲染完整、robots 全放行），但**产品模板的无障碍树在 33 条 axe 规则中失败 1 条**（缩略图容器 `role="tablist"` 的子元素是 `button` 而非 `tab`），且**未提供 llms.txt、Markdown 交付和 Content-Signal**（均为机会项而非缺陷），产品页的「读者模式/正文提取」会丢失价格与购买区。

---

## 2. Lighthouse Agentic Browsing 逐项结果

> 报告格式为 `X/N`（不是百分比）。本地浏览器（HeadlessChrome/158）无 WebMCP 支持，因此 3 个 WebMCP 审计为 N/A；这不构成缺陷。N 最大为 6，本站在无 WebMCP / 无 catalog / 无 llms.txt 时 N=2。

### 2.1 首页 — 2/2（mobile），2/2（desktop）

| 审计 id | mobile | desktop | 计入 N | 证据 |
|---|---|---|---|---|
| `agent-accessibility-tree` | pass | pass | 是 | 33 条 axe 规则全部通过；failed_rules 为空 |
| `cumulative-layout-shift` | pass（CLS 0 / 0.04，两次运行） | pass（CLS 0.019） | 是 | 阈值 score ≥ 0.9（约 CLS ≤ 0.1） |
| `llms-txt` | not-applicable | not-applicable | 否 | `/llms.txt` 404（Lighthouse 对 4xx 判 N/A） |
| `ard-schema` | not-applicable | not-applicable | 否 | 未 signalling，`/.well-known/ai-catalog.json` 404 |
| `webmcp-form-coverage` | not-applicable | not-applicable | 否 | 本地测试浏览器无 WebMCP 支持 |
| `webmcp-registered-tools` | not-applicable | not-applicable | 否 | 同上；informative 审计不计入 N |
| `webmcp-schema-validity` | not-applicable | not-applicable | 否 | 同上 |

**增加计入审计的路径（来自 `paths`，作为选项而非目标）：**
- `llms-txt`：发布 `/llms.txt`（H1 + 摘要 + Markdown 链接）→ 增加 1 个计入审计（首页 2/2 → 3/3，若通过）。
- `ard-schema`：仅当存在真实代理资源（MCP server、A2A agent、skills）时发布有效的 `/.well-known/ai-catalog.json` → 增加 1 个计入审计（潜在 4/4）；无效 catalog 会变成计入的失败。

**PSI 错误记录**：`lighthouse.json` 中 psi-mobile 与 psi-desktop 均为 `PSI returned HTTP 429: Quota exceeded for quota metric 'Queries' and limit 'Queries per day'`。建议配置/轮换 Google API key（`/seo google setup`）后复跑 PSI 以取得带 WebMCP 支持的官方结果。

### 2.2 产品页 — 1/2（mobile）

| 审计 id | 状态 | 计入 N | 证据 |
|---|---|---|---|
| `agent-accessibility-tree` | **fail** | 是 | axe `aria-required-children`（"Certain ARIA roles must contain particular children"），选择器 `div.pd-pl > div.pd-shell > div.pd-gallery > div.pd-thumbs`，片段 `<div class="pd-thumbs" role="tablist" aria-label="Termékképek">`，其子元素是 `<button class="pd-thumb" aria-label="Kép N">`（未设 `role="tab"`） |
| `cumulative-layout-shift` | pass（CLS 0.009） | 是 | — |
| `llms-txt` | not-applicable | 否 | 404 |
| `ard-schema` | not-applicable | 否 | 404 |
| `webmcp-*` | not-applicable | 否 | 本地浏览器不支持 WebMCP |

`paths`：`agent-accessibility-tree` 从 fail → pass；另有 `llms-txt`、`ard-schema` 两条与首页相同的增量路径。

### 2.3 agentic_check 汇总（首页）

`P0: pass 2, info 1` · `P1: pass 2, info 3` · `P2: info 1, na 4` · `P3: info 1, na 3`
关键通过项：`robots-reachable` 200（2 组）；`server-rendered` pass（无 JS 1435 词，无 JS shell）；`http-404` pass（随机路径 404，非 catch-all 200）；`robots-user-agents` pass。产品页：`server-rendered` pass（1414 词），其余同上。

---

## 3. Findings by priority（Critical / High / Medium / Low）

### Critical（P0，优先修复）

**C1. 产品模板 `agent-accessibility-tree` 失败：`div.pd-thumbs` 的 `role="tablist"` 子元素是 `button`（axe `aria-required-children`）**
- 范围：产品详情模板（首页不受影响）。实测产品页 `/product/bang-king-twins-50k/`；同一模板的所有产品页风险相同。
- 证据：`lighthouse-product-mobile.json`，`agent-accessibility-tree` fail，failed_rules 见 §2.2；原始 HTML 中 `<div class="pd-thumbs" role="tablist" aria-label="Termékképek">` 内含 5 个 `<button type="button" class="pd-thumb" aria-label="Kép 1..5">`（按钮的 img `alt=""`，按钮本身有 aria-label，命名没问题；问题只在 tablist 的必需子角色）。
- 影响：Lighthouse Agentic Browsing 产品页 1/2；同一规则也在 `agent-accessibility-tree` 的 33 条 axe 规则内，属于 P0（「有效的角色、无障碍树结构」）。
- 修复（最小改动，二选一）：
  1. 该控件实际是图片缩略图切换，不是 tab 面板：移除 `role="tablist"` 和 `aria-label`（或改成 `aria-label` 放在普通 `div`/`ul` 上），保留每个按钮的 `aria-label="Kép N"`。不要给 button 套 `role="tab"` 除非补齐完整 tab 模式。
  2. 若坚持 tab 模式：每个缩略图按钮加 `role="tab"`、`aria-selected`、`aria-controls="<主图面板 id>"`，主图面板加 `role="tabpanel"` 与 `aria-labelledby`，并实现方向键导航。
- 验证：`lighthouse_agentic.py https://vapesio.com/product/bang-king-twins-50k/ --local --strategy mobile --json`，`agent-accessibility-tree` 应为 pass（1/2 → 2/2）。

**C2. 缺货通知弹窗中的 email 输入无无障碍名称（`agent_ux_check.py` 产品页 -4）**
- 证据：`agent_ux_product.json` → `issues: ["1 input(s) without an accessible label (-4)"]`；HTML 中 `<input type="email" name="email" required placeholder="Az e-mailed" value="" data-sk-notify-email>` 位于 `<form method="dialog" class="sk-notify-panel" data-sk-notify-form>`，既无 `<label for>` 也无 `aria-label`/`aria-labelledby`（仅有 placeholder，无法作为名称）。首页 `agent_ux_check` 为 100/100，无此问题。
- 说明：该弹窗在加载时是关闭的，因此 Lighthouse `agent-accessibility-tree` 本次没有计入它（首页 pass）；但打开弹窗后就是无名称输入框，属 P0 类别「Accessible names」。
- 修复：给该 input 加 `aria-label="E-mail cím"` 或 `<label for="...">`（与同表单的可见/隐藏标签约定一致）；顺带检查同表单按钮的类型语义（`<button type="submit" class="btn btn-primary">` 文本为空，需确认有可访问名称——本次静态扫描显示该按钮无文本也无 aria-label，若其确实无文本请补 `aria-label` 或可见文本）。
- 验证：`agent_ux_check.py https://vapesio.com/product/bang-king-twins-50k/ --json` 应为 100 且 `issues: []`；`render_page.py --a11y-tree` 检查弹窗节点。

### High（P1）

**H1. 无 `/llms.txt`（404）—— 机会项，不是缺陷**
- 证据：`llms-txt` status 404，`content_type: text/html`（47691 字节的 404 页面），`llms_full_status` 404；Lighthouse `llms-txt` 判 N/A，`format_notes` 为空（无文件）。404 不是软 404（`http-404` pass）。
- 影响：Lighthouse 丢掉了这个审计（不计入 N）；对 Google Search 无影响（Google 忽略 llms.txt，勿宣称排名/引用效果）。也没有任何具名消费代理被证实读取 llms.txt。
- 修复：用 `agentic_fix.py llms https://vapesio.com` 草稿，人工编辑 TODO；至少包含 H1（站点名）、`>` 摘要、H2 分组的 `[名称](URL)` 链接（产品/分类/指南/GYIK/配送与联系页）。按 llmstxt.org 社区提案（v2）标注，非正式标准。
- 验证：`agentic_check.py https://vapesio.com --json` 的 `llms-txt` 变 pass；`lighthouse_agentic.py … --local` 应出现 `llms-txt` 计入且 pass（首页 3/3）。

**H2. 无 Markdown 交付（内容协商 / `.md` 兄弟 URL / `rel="alternate"` 均缺失）**
- 证据（首页与产品页一致）：带 `Accept: text/markdown` 请求仍返回 `200 text/html; charset=utf-8`；响应头无 `Vary: Accept`（只有 `Vary: Accept-Encoding`）；无 `x-markdown-tokens`；无 `<link rel="alternate" type="text/markdown">`；`/index.md` 与 `/product/bang-king-twins-50k.md` 均 404。
- 影响：机会项，非缺陷。没有任何消费代理被公开证实会发送 `Accept: text/markdown`（vendor matrix，检查于 2026-09-23，已 83 天，见 §6）。
- 修复：若要提供，按 `references/discovery-and-markdown.md` 的 nginx 方案做按 `Accept` 的内容协商并始终带 `Vary: Accept`，或生成 `.md` 兄弟文件并在页面 `<link rel="alternate" type="text/markdown">` 声明；保持 Markdown 与 HTML 内容一致。WooCommerce 站需在应用层或边缘实现（Cloudflare Markdown for Agents 也会加 `Vary: Accept` 与 Content-Signal 头）。
- 验证：`curl -sI -H "Accept: text/markdown" https://vapesio.com/product/bang-king-twins-50k/ | grep -iE "content-type|vary"` 应见 `text/markdown` 与 `Vary: Accept`；`agentic_check.py` 的 `markdown-delivery` 证据改变。

**H3. 无 Content-Signal（robots.txt 中无声明）**
- 证据：`content-signal` status info，`lines: []`，`issues: []`；robots.txt 实际内容只有 `User-agent: *` 两组（WooCommerce 禁止项 + Yoast 空 Disallow）、无任何 `Content-Signal:`、无 `Agentmap:`。
- 状态与性质：Cloudflare Content Signals Policy（CC0，2025-09-24 发布）；IETF 个人草案 `draft-romm-aipref-contentsignals` 已于 2026-04-04 过期；未找到 Google 相关声明，Google 的 robots.txt 规范不列出该字段。是**偏好陈述、无已确认效果**，不影响 Google Search。
- 修复：先向站点所有者确认培训政策（不要替用户决定 `ai-train=yes/no`）；如需声明，用 `agentic_fix.py robots <url> --signal "search=yes, ai-input=yes, ai-train=no"` 在**每个** group 内重复该行（RFC 9309：有具名 group 时 `*` group 的 Content-Signal 不适用于该 bot；本站目前无具名 group，写入 `*` 组即可；如未来加具名组需逐组写）。该工具不改 Allow/Disallow。
- 验证：`agentic_check.py` 的 `content-signal` 证据出现 `lines`；重点检查 `outside_any_group` 为空、`named_groups_without_signal` 为空。

**H4. 产品页「正文提取 / Markdown 可读性」损失关键购买信息与结构（实测，非理论）**
- 证据（`raw/pages/product_bang-king-twins-50k.json` 的 `extracted_text`，trafilatura 正文提取，4117 字符）：
  - 缺失价格（`4 900,00 Ft`，原价 `5 690,00 Ft`）、口味 `<select id="smak">`（`Válassz egy lehetőséget` + 11 个组合）与加入购物车按钮（`Kosárba`）以及主 H1——尽管这些节点都在 `<main id="main">` 内（HTML 偏移 40552–141524 之间）。提取结果直接从「Termékleírás」开始。
  - 口味胶囊是一串无分隔的 `<span>`，提取结果粘连：`Kék málna jég / Kék málna cseresznyeEper görögdinnye / Eper fagylalt` …
  - 「Fő jellemzők」的 emoji 图标是独立 `<p>`，提取后成孤立行（`🔋` 换行 `650 mAh újratölthető`）。
  - GYIK 的问题/答案是样式化的 `<div>`（`font-weight: bold` / `opacity: 0.82`），不是标题或 `<details>/<summary>`，Markdown 转换后 Q/A 边界不可靠。
  - 正面证据：服务端渲染 1414 词、无 JS shell；1 个 H1、9 个 H2/H3（Termékleírás / Műszaki adatok / Fő jellemzők / Ízek / Előnyök és hátrányok / Kinek ajánljuk / A csomag tartalma / GYIK / Értékelés）；真实的规格 `<table>`（第 2 个 table）；6 个 `<ul>`；规格表在提取文本中保留了管道表格；17 张图均有 `alt` 属性（多为 `alt=""` 装饰图，需靠按钮的 aria-label 命名）；价格有 `screen-reader-text` 的 "Original price was: … Current price is: …"；4 个 form 中 2 个搜索、1 个 variations form、1 个通知弹窗；加入购物车是真实 `<button type="submit" class="single_add_to_cart_button">Kosárba</button>`。
- 影响：对用「读者模式」正文提取的代理（以及可能的视觉代理），可能看不到价格/选规格/加购；对 DOM/无障碍树代理则不受影响（都在树内）。按优先表这里对应 P1 的「稳定、可见的确认状态 / 页面可读性」实践项（无工具直接判定，属实测观察）。
- 修复：
  1. 把口味胶囊改成 `<ul><li>`（或至少在每个 `<span>` 之间加空格/换行，并在 HTML 源码中保留空白），让文本提取得到列表项；
  2. 「Fő jellemzők」改成 `<ul><li><strong>650 mAh újratölthető</strong> …</li></ul>`，图标放入 `aria-hidden="true"` 的内联元素；
  3. GYIK 用 `<details><summary>问题</summary><p>答案</p></details>` 或 `<h4>` + `<p>`；
  4. 让购买区（H1、价格、`<select>`、`Kosárba`）以简单语义块呈现（如 `aria-label` + 普通文本节点），避免把价格只放在 `aria-hidden` 的 `<del>/<ins>` 视觉结构中（虽然有 screen-reader-text 补偿，但 trafilatura 仍丢弃了整块）。若要提供 Markdown 版本（H2），务必包含价格、库存/属性、口味选项与加购动作说明。
- 验证：重新用 `render_page.py <url> --json` 看 `extracted_text` 是否包含「4 900」「Kosárba」「Válassz egy lehetőséget」；`agentic_check.py` 的 `markdown-delivery`。

**H5. 产品页缺少 Product 结构化数据（与 seo-schema 交叉引用）**
- 证据：本样本页仅 1 个 JSON-LD 块，`@graph` 类型为 WebPage / ImageObject / BreadcrumbList / WebSite / Organization，无 Product、无 offers、无 sku/price/availability；`og:type` 为 `article`。抽查 `raw/pages/product_*.json`：12 个样本中仅 1 个含 Product；同次审计 `seo-schema.md` 统计全站 21/40 产品页无 Product，19 个有 Product 的页面均无 offers。价格只存在于 HTML 文本（`4 900,00 Ft`）与 `data-product_variations` JSON 属性中。
- 影响：代理无法从结构化数据直接读到价格/规格/可购性，只能解析 HTML/无障碍树；也解释了 H4 中提取丢失价格时「无兜底」。
- 修复：由 seo-schema 归属处理（补全 Product 的 name/description/image/sku/brand/offers(price, priceCurrency=HUF, availability, url)/aggregateRating），`og:type` 改为 `product`。本报告只标注对代理可读性的影响。
- 验证：结构化数据测试/`schema` 检查；`agentic_check.py` 不受此项影响。

### Medium（P2）

**M1. 未注册 WebMCP 工具（机会项，非缺陷）**
- 证据：`webmcp-tools` info —— 首页 `forms: 2, forms_annotated: 0, registerTool_call_sites: 0`；产品页 `forms: 4, forms_annotated: 0, registerTool_call_sites: 0`（2 个站内搜索 form、1 个 `variations_form cart`、1 个 `sk-notify-panel` 弹窗）；`document_modelContext: false`、`navigator_modelContext: false`（`webmcp-entry-point` 判 na）；Lighthouse 本地 3 个 webmcp 审计 N/A（本地浏览器无 WebMCP 支持），PSI 因 429 无法取得。
- 状态：W3C Web Machine Learning CG 草案，非标准；WebKit 反对（偏好无障碍树）、Mozilla 中立；Chrome origin trial M149–M156，无 ship milestone；目前仅 ChatGPT 桌面内置浏览器默认调用（仅 imperative，top-level document）；Chrome/Edge 仅试验/flag（vendor matrix 检查于 2026-09-23）。
- 建议：不推荐「为分数」而做。若要做（电商有真实交易）：为站内搜索、产品规格选择+加购（`add_to_cart` 属 consequential，必须 `consequentialHint: true` 且保留人工确认步骤，绑定与 UI 相同的 handle/endpoint/校验/鉴权）、通知订阅注册 imperative 工具，入口用 `document.modelContext ?? navigator.modelContext`；描述里禁止写「无需确认」之类绕过用户确认的指令（安全规则）。
- 验证：`lighthouse_agentic.py <url> --local` 若测试浏览器支持 WebMCP 才可见；`webmcp-registered-tools` 列出工具名。

**M2. `/.well-known` 文档全部 404 — 均 N/A（本店不运营 API/OAuth/A2A/MCP 服务）**
- 证据：`/.well-known/api-catalog`（RFC 9727）、`/.well-known/oauth-protected-resource`（RFC 9728）、`/.well-known/oauth-authorization-server`（RFC 8414）、`/.well-known/agent-card.json`（A2A）、`/.well-known/ucp`（UCP）均 404、`content-type: text/html; charset=utf-8`（真实 404，不是 catch-all 200 软 404，见 `http-404` pass）。`ard-catalog` na：`/.well-known/ai-catalog.json` 404，未通过 `<link rel="ai-catalog">`、HTTP `Link` 头或 robots `Agentmap` 声明（`Link` 头仅有 wp-json/alternate JSON/shortlink；页面无 `rel=ai-catalog`；robots `agentmap: []`）。
- 结论：只有在你运营对应服务时才需要发布；不存在不是缺陷。不要用 `.well-known` 文档冒充标准；不要发布没有真实资源的 ai-catalog.json（无效 catalog 会变成 Lighthouse 计入的失败，见 §2.1）。

### Low（P3）

**L1. 声明式 WebMCP 表单标注（`toolname`/`tooldescription`）为 0**
- 证据：`webmcp-form-annotations` info；首页 2 个、产品页 4 个表单全部未标注；`forms_unannotated` 列出 `https://vapesio.com/` ×2 与产品页的 variations form、`form`（通知弹窗）。
- 说明：Chrome-only 的声明式草案（W3C CG 草案）；Lighthouse `webmcp-form-coverage` 仅在**所有**表单都标注时才由 informative 变成计入的 pass，若只标注部分反而可能不通过 schema 校验（参数缺 description 为告警 0.5 分，计入失败）。「全标或别标」。
- 建议：只标注对代理安全可提交的表单（如站内搜索），不要标注 notification/checkout 等有副作用的表单除非有确认流。

**L2. `ai-catalog.json`（ARD 1.0）未发布**
- 证据：`ard-catalog` na（404，未 signalling）。
- 说明：仅当有真实代理资源（MCP server card / A2A agent card / agent skills / 子 catalog）时发布；specVersion `1.0`、`entries`、`urn:air:<publisher>:<name>` 标识、`displayName`、`type`、`url` 或 `data` 二选一、2–5 个 `representativeQueries`、`trustManifest.identity`、顶层不得有 `collections`。规范状态：ARD spec 1.0（agenticresourcediscovery.org/spec），Lighthouse 13.5 `ard-schema` 校验（检查于 2026-09-23）。

**L3. A2A agent card、UCP profile 未发布** — na，仅当你运营 A2A agent 或走 UCP 代理结账时才有意义（UCP 深度归 seo-ecommerce 的 `ucp_check.py`）。

**L4. robots.txt 两个 `User-agent: *` 组（Yoast 追加第二组）** — 不是失败，RFC 9309 下同 token 组合并，空的 `Disallow:` 不改变第一组的禁止项；仅属整洁度提示（若未来按用途加具名 AI 组，勿把 Content-Signal 只留在 `*` 组，见 H3）。

---

## 4. Agent-UX 启发式（与 Lighthouse 分开）

| 页面 | 分数 | 状态 | 关键数据 | 问题 |
|---|---|---|---|---|
| 首页 `/` | **100/100** | complete | 树节点 1113，交互节点 73（button 3、link 70、generic 41），无名称交互节点 0；真实 button 10、a 124、`div onclick` 0、语义地标 54、无 label 输入 0、无 aria 输入 2 | 无 |
| 产品页 `/product/bang-king-twins-50k/` | **96/100** | complete | 树节点 880，交互节点 34（button 12、link 19、generic 44），无名称交互节点 0；真实 button 52、a 85、`div onclick` 0、语义地标 20、无 label 输入 1、无 aria 输入 3 | 1 个 input 无 accessible label（-4）→ 见 C2 |

说明：该 0–100 是本地启发式，不是 Lighthouse 的 X/N 分数。首页的 `role_generic` 比例（41/1113 ≈ 3.7%）正常。

---

## 5. 访问策略（training / search / user-triggered 分列）

robots.txt（`raw/robots.txt`，`agentic_check` 于 2026-12-14T18:21Z 实测 200，2 个 group，均为 `User-agent: *`）：
```
User-agent: *
Disallow: /wp-content/uploads/wc-logs/
Disallow: /wp-content/uploads/woocommerce_transient_files/
Disallow: /wp-content/uploads/woocommerce_uploads/
Disallow: /*?add-to-cart=
Disallow: /*?*add-to-cart=
Disallow: /wp-admin/
Allow: /wp-admin/admin-ajax.php
# START YOAST BLOCK
User-agent: *
Disallow:
Sitemap: https://vapesio.com/sitemap_index.xml
# END YOAST BLOCK
```
无具名 AI 组（`named_groups: []`），无非标准 User-agent 行（`nonstandard_user_agent_lines: []`）；所有 AI token 落入 `*` 组，根路径 `root_allowed: true`（共检查 13 个 token：GPTBot、OAI-SearchBot、ChatGPT-User、OAI-AdsBot、ClaudeBot、Claude-SearchBot、Claude-User、PerplexityBot、Perplexity-User、Google-Extended、Google-Agent、Applebot-Extended、CCBot）。

- **训练（training）**：robots.txt **放行**。GPTBot、ClaudeBot、CCBot、Google-Extended、Applebot-Extended 均落入 `*`，根路径允许；无 Content-Signal 声明（未表达 `ai-train` 偏好）。注意 Google-Extended 是 Gemini/Vertex 训练控制 token，不影响 Google Search；robots.txt 是偏好信号，不是访问控制。
- **搜索（search）**：robots.txt **放行**。OAI-SearchBot、Claude-SearchBot、PerplexityBot、Googlebot 均未被禁止；Sitemap 指向 `https://vapesio.com/sitemap_index.xml`（HTTP 200，含 7 个子 sitemap，见 seo-sitemap）。
- **用户触发（user-triggered）**：robots.txt 根路径 **未禁止**（ChatGPT-User、Claude-User、Perplexity-User、Google-Agent 均 `root_allowed: true`；`robots-user-agents` pass）。注意各代理对 robots.txt 的遵循程度不同（ChatGPT-User「may not apply」、Perplexity-User / Google-Agent 一般忽略、Claude-User 遵循）；`/wp-admin/` 等私有路径靠登录鉴权，不靠 robots.txt（`/checkout/`、`/my-account/` 等同样应依赖 WooCommerce 鉴权/会话，不作 robots 防护）。
- **边缘 WAF（未由本工具测试）**：同次审计 `findings/seo-geo.md` §2.2 记录 2026-12-15 的 UA 字符串探测显示：Cloudflare 边缘对 PerplexityBot、完整 UA 的 GPTBot / ClaudeBot / CCBot、Bytespider、Amazonbot、cohere-ai 返回 **403**，而 OAI-SearchBot、ChatGPT-User、Claude-SearchBot、Google-Extended、Applebot-Extended、Perplexity-User 返回 200。该探测是**未验证的 UA 流量**，不等于真实带签名/官方 IP 的代理被拦，必须在 Cloudflare 控制台（Security → Bots / AI Crawl Control / WAF 事件日志）确认。若真实 PerplexityBot 也被拦，则 robots.txt 与边缘行为矛盾，属 P0 类访问问题（优先于 H 项处理）。本 seo-agentic 运行未带 `--ua-matrix` 授权，故不自行复测。

---

## 6. 标准与草案状态（带检查日期）

以下日期来自 `references/vendor-matrix.md`，其「Last full check」为 **2026-09-23**。截至本次审计 **2026-12-15 已 83 天（>60 天）**，按技能要求在此声明：引用前应运行 `/seo agentic refresh` 复核，或仅作参考。`agentic_check.py` 输出也标注 `facts_checked_on: 2026-09-23`。

| 项目 | 状态 | 来源分级 | 检查日期 |
|---|---|---|---|
| Lighthouse Agentic Browsing 分类 | Lighthouse 13.5.0（已核对源码），分类仍标注 under development | P | 2026-09-23（本地实跑 2026-12-14，版本 13.5.0） |
| WebMCP | W3C Web Machine Learning CG 草案（spec 最后提交 2026-09-17），非 W3C 标准/不在标准轨道；Chrome origin trial M149–M156（无 ship milestone）；Edge Canary/Dev 试验；WebKit `oppose`；Mozilla `neutral`；仅 ChatGPT 桌面内置浏览器默认调用 imperative 工具 | P / S | 2026-09-23 |
| Content-Signal | Cloudflare CC0 Content Signals Policy（2025-09-24 发布）；IETF 个人草案 `draft-romm-aipref-contentsignals` 2026-04-04 过期；IETF AIPREF 词汇未达成共识；未发现 Google 声明，Google robots.txt 规范不列该字段；无规范文本说明是否按 group 作用 | P / S | 2026-09-23 |
| ARD / ai-catalog.json | Agentic Resource Discovery spec 1.0（agenticresourcediscovery.org/spec；ards-project/ard-spec）；Lighthouse 13.5 `ard-schema` 校验 | P | 2026-09-23 |
| MCP Server Card | SEP-2127 开放未合并（2026-09-12 更新）；旧 `/.well-known/mcp.json`（SEP-1649）已关闭 | P | 2026-09-23 |
| Web Bot Auth | `draft-ietf-webbotauth-httpsig-protocol-00`（2026-09-01）；`Signature-Agent` 为按签名标签索引的字典；站点不在运营代理时不发布 key directory | P | 2026-09-23 |
| RFC 9727 / 9728 / 8414，A2A agent card，UCP | 已发布规范/协议；本站均不运营对应服务（全 404，na） | — | 本次实测 2026-12-14 |

诚实声明：上述任何项均**不承诺排名、引用或流量收益**；不引用 WebMCP「token 节省」营销数字；不声称任何具名消费代理会请求 Markdown 或读取 llms.txt；不把 Google-Extended、Content-Signal、llms.txt 说成影响 Google Search。

---

## 7. 建议（按顺序，均附证据与复验方式）

1. **先修 C1（产品模板 tablist）**：移除 `div.pd-thumbs` 的 `role="tablist"`（或补全 tab 角色）—— 证据：Lighthouse 产品页 `agent-accessibility-tree` fail（`aria-required-children`）；复验：`lighthouse_agentic.py https://vapesio.com/product/bang-king-twins-50k/ --local --strategy mobile --json`，期望 2/2。
2. **修 C2（通知弹窗 email 输入 + 空文本提交按钮）**：加 `aria-label`/`<label>` —— 证据：`agent_ux_product.json` 96 分与 issues；复验：`agent_ux_check.py <product> --json` 100/100。
3. **在 Cloudflare 控制台核实边缘对 AI 代理的真实放行**（尤其 PerplexityBot；以及 robots 放行而边缘 403 的 GPTBot/ClaudeBot/CCBot 完整 UA）—— 证据：seo-geo §2.2 的 2026-12-15 UA 探测；复验：WAF 日志 + 授权后跑 `agentic_check.py --ua-matrix`。若确认真实代理被拦，提到 C 级处理。
4. **确认培训/搜索/用户触发政策后，再决定 Content-Signal** —— 证据：`content-signal` info；复验：`agentic_check.py` 的 `content-signal` 证据。
5. **发布 `/llms.txt`（H1 + 摘要 + 分组链接）** —— 证据：`llms-txt` 404；复验：`agentic_check.py` + Lighthouse 首页 3/3。
6. **改善产品页文本可读性（H4）**：口味胶囊改列表、GYIK 改 `<details>/<summary>` 或 `h4`、图标 aria-hidden、保留购买区语义 —— 证据：`extracted_text` 缺失「4 900 / Kosárba / Válassz egy lehetőséget」；复验：`render_page.py <product> --json` 的 `extracted_text`。
7. **（可选）Markdown 交付** —— 证据：`markdown-delivery` 证据；复验：`curl -sI -H "Accept: text/markdown" …`。
8. **（可选）WebMCP 仅在有真实表单/交易需求时做，按安全规则（consequentialHint + 人工确认 + 同 handler）** —— 证据：`webmcp-tools` info（首页 2 forms、产品页 4 forms，0 call sites）；复验：`lighthouse_agentic.py` 的 `webmcp-registered-tools`（需支持 WebMCP 的浏览器/PSI）。
9. **Product schema（H5）由 seo-schema 合并处理**，与 LLM 文本/结构化可读性一并验证。
10. **PSI 复跑**：解决 429 配额（API key 或换 key）后用 `lighthouse_agentic.py https://vapesio.com --strategy both --json` 复核并取得 WebMCP 审计；本次以本地 Lighthouse 13.5.0 结果为代理数据。

---

## 附：原始数据路径

- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/agentic/agentic_check.json`
- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/agentic/agentic_check_product.json`
- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/agentic/agent_ux.json`
- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/agentic/agent_ux_product.json`
- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/agentic/lighthouse.json`（PSI 429）
- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/agentic/lighthouse-local-both.json`
- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/agentic/lighthouse-product-mobile.json`
- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/robots.txt`
- `/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/pages/product_bang-king-twins-50k.json`
