# AI 搜索就绪（GEO）审计 — vapesio.com

- 审计日期（tested_date）：2026-12-15
- 目标：https://vapesio.com（匈牙利语 WooCommerce 电子烟店，18+）
- 语料：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/raw/`（homepage.html、robots.txt、crawl-summary.json 120 页、product-sitemap.xml、keyword-discovery.json）
- 补充抓取（2026-12-15）：文章页 `/eldobhato-e-cigaretta-vagy-vape`、产品页 `/product/airmez-fox-120k-4-az-1`、`/product/bang-leader-450k`、`/rolunk`、`/gyik`、`/aszf`、`/adatvedelem`、`/kapcsolat`、`/partnereink`、`/ot-csillag-nulla-velemeny`、`sitemap_index.xml`、`llms.txt`；以及 AI 爬虫 UA 探测与 6 条 WebSearch 查询
- 说明：本报告中的“GEO Readiness Score”是启发式检查清单得分，不是预测的引用率；平台就绪度仅在有无付费测量工具实测时才给数字，本次未接入 DataForSEO / SE Ranking / Profound，因此只给定性判断 + Search & Entity Grounding Check (WebSearch Proxy)。

> 安全与诚实声明：未在任何页面、schema、`llms.txt` 或第三方资料中发现针对 AI 的隐藏指令（`crawl-summary.json` 的 `ai_directive_pages` 为空，`ai_directives_count` 全为 0）。本报告不推荐任何隐藏文本、UA 切换、prompt 注入式写法。

---

## 1. GEO Readiness Score（启发式，0–100）

**总分：46 / 100（Developing）**

| 维度 | 权重 | 得分 | 关键依据 |
|---|---|---|---|
| Citability（可引用性） | 25% | 60 | 32 篇指南类文章结构良好（编号 H2、H3 问句、表格、总结段、WHO 外链）；Rólunk/GYIK 有可直接引用的短段落。扣分：产品页内容多为口味清单和模板文字；作者署名 `admin`；关键事实自相矛盾（配送 1–3 天 vs 5–10 天）；除 WHO 外几乎无带出处的统计数据 |
| Structural Readability（结构可读性） | 20% | 60 | 服务端渲染 HTML、单一 H1、层级清晰；全站 JSON-LD（Organization/WebSite/WebPage/BreadcrumbList），32 篇 Article，19 个 Product。扣分：Product 无 offers/brand/description/image（21/40 产品页连 Product 都没有）；GYIK（10 组 Q&A）无 FAQPage；面包屑首页名称为中文「首页」；Organization 无 sameAs/contactPoint/address/description；作者为 `admin` |
| Multi-Modal Content（多模态） | 15% | 25 | 全站图片 41.3% 缺 alt（549/1330），首页 43/43 全缺；无视频、无 YouTube 频道；仅文章内有表格和规格列表 |
| Authority & Brand Signals（权威与品牌） | 20% | 22 | 无 Wikipedia/Wikidata；无 Trustpilot 商家页、无独立评价；社媒未进 sameAs，IG 账号 `@kelevape` 与品牌名不一致，Facebook 只有数字 ID 且搜索未收录；全站无公司法人名/税号/地址；作者 `admin`；存在同名近似域名 `vapepio.shop`（被 ScamAdviser 标记）混淆风险；亮点：Prospeo 目录收录、文章引用 WHO |
| Technical Accessibility（技术可达性） | 20% | 55 | robots.txt 默认全放行（Yoast 默认）、SSR 完整、sitemap_index 正常、meta robots index/follow。扣分：Cloudflare 边缘对 PerplexityBot/ClaudeBot/GPTBot(完整 UA)/CCBot(完整 UA)/Bytespider/Amazonbot/cohere-ai 返回 403（见 §2）；`llms.txt` 404；4 个 404、37 个 <300 词薄页、19 页缺 canonical、145 条站内断链、`?resz=` 重复标题 URL；Cloudflare 邮箱保护把联系邮箱变成 `[email protected]` |

加权：60×0.25 + 60×0.20 + 25×0.15 + 22×0.20 + 55×0.20 = 15.0 + 12.0 + 3.75 + 4.4 + 11.0 = **46.15**

---

## 2. AI 爬虫访问状态

### 2.1 robots.txt

来源：`raw/robots.txt`。只有 `User-agent: *`（WooCommerce 默认禁止项 + Yoast 空 Disallow）。**没有任何针对 AI 爬虫的单独规则**，按规则全部放行。无 RSL 1.0 许可声明。`Sitemap: https://vapesio.com/sitemap_index.xml`（实测 200，含 7 个子 sitemap；`raw/sitemap.xml` 的 0 字节是 301 重定向造成的抓取记录，不是站点错误）。

### 2.2 Cloudflare 边缘实际响应（2026-12-15，从非 Cloudflare IP 以指定 UA 请求首页）

robots.txt 放行 ≠ 实际可访问。实测**部分 AI 爬虫在 Cloudflare 边缘被 403（`Your request was blocked.`，`server: cloudflare`，`content-type: text/plain`）**：

| 爬虫 | 管控能力 | robots.txt | 实测首页 | 结论 |
|---|---|---|---|---|
| OAI-SearchBot（含完整 UA） | ChatGPT Search 索引 | 放行 | 200 | ✅ 可访问 |
| ChatGPT-User | ChatGPT 用户触发抓取 | 放行 | 200 | ✅ 可访问 |
| Claude-SearchBot（含完整 UA） | Claude 搜索 | 放行 | 200 | ✅ 可访问 |
| PerplexityBot | Perplexity 搜索索引 | 放行 | **403** | ❌ 被 WAF 拦截（`Perplexity-User` 为 200） |
| GPTBot（裸 UA） | OpenAI 训练 | 放行 | 200 | ⚠️ 裸 token 通过 |
| GPTBot/1.2（完整 UA） | OpenAI 训练 | 放行 | **403** | ❌ 拦截 |
| ClaudeBot / ClaudeBot/1.0 | Anthropic 训练 | 放行 | **403** | ❌ 拦截 |
| CCBot（裸 UA / 2.0 完整 UA） | Common Crawl 训练 | 放行 | 200 / **403** | ❌ 完整 UA 拦截 |
| Bytespider | 训练 | 放行 | **403** | ❌ 拦截 |
| Amazonbot | 训练/检索 | 放行 | **403** | ❌ 拦截 |
| cohere-ai | 训练 | 放行 | **403** | ❌ 拦截 |
| Google-Extended | Gemini/Vertex 训练与 grounding（不影响 Search/AIO） | 放行 | 200 | ✅ 不拦 |
| Applebot-Extended | Apple Intelligence 训练（不影响 Siri/Spotlight） | 放行 | 200 | ✅ 不拦 |
| Meta-ExternalAgent / DuckAssistBot / MistralAI-User | 检索/训练 | 放行 | 200 | ✅ 可访问 |
| Googlebot / Bingbot | 搜索索引 | 放行 | 200 | ✅ 正常 |

**判断与注意事项：**
- 这种“训练爬虫 + PerplexityBot 403、搜索类 bot 200”的组合，符合 Cloudflare 的 AI 爬虫拦截规则（AI Crawl Control / Block AI bots 一类）特征。
- 上述为**UA 字符串探测**（非真实爬虫 IP）。若 Cloudflare 规则使用了 `cf.client.bot`（已验证 bot）白名单，来自 Perplexity 官方 IP 的请求可能仍被放行；若规则按 UA 匹配，则真实 PerplexityBot 也会被拦。**必须在 Cloudflare 控制台（Security → Bots / AI Crawl Control）和 WAF 事件日志中确认 PerplexityBot 的真实放行状态**，不能仅凭本测试下结论。
- 对 GEO 而言：`PerplexityBot` 被拦是直接影响 Perplexity 引用面的高风险项（按协议，PerplexityBot 应放行）；训练类（GPTBot/ClaudeBot/CCBot 等）是否放行是站点策略选择，但应与 robots.txt 保持一致，否则 robots.txt 与边缘行为互相矛盾。
- `robots.txt` 本身对所有 UA 返回 200（已测 PerplexityBot）。

### 2.3 llms.txt

- `https://vapesio.com/llms.txt` → **404**（首次连接 reset，重试后 404，返回 WordPress 404 HTML 页）
- `https://vapesio.com/llms-full.txt` → 404
- `https://vapesio.com/.well-known/llms.txt` → 404
- 页面 HTML 内无 `llms.txt` 链接。
- **结论：缺失。** 说明：`llms.txt` 对 Google Search 排名无权重，是可选的 AI 发现辅助文件；对当前站点属 Low 优先级，不应夸大为引用率杠杆。若创建，只放真实页面链接和简短事实说明，不要写“让 AI 推荐本店”之类的指令。

---

## 3. 实体清晰度与匈牙利语市场引用潜力

**强项**
- 品牌名 `Vapesio` 在 title、OG site_name、Organization schema、正文中一致；首页 meta description 直接给出定位：“Magyar e-cigaretta webáruház. Gyors házhozszállítás, utánvét (COD), EU raktár, garantált minőség. Csak 18+.”
- `/rolunk` 提供可直接引用的自足段落（5 个 H2 问句式小标题，约 1,300 字符主内容）：匈牙利语网店、波兰 EU 仓库发货、24 小时内发出、5–10 天送达、仅货到付款（utánvét）、44,000 Ft 免运费、3,300 Ft 运费、10+1 / 20+3 赠品、18+。
- `/gyik` 有 10 组 H2 问句 + 紧随其后的直接回答（“Eredeti a termék? Igen. Gyári kiszerelésben…”），可提取性佳，但无 FAQPage schema。
- 32 篇指南文章质量在同类店中偏高：编号 H2、H3 问句、对照表格、`Röviden` 总结段、引用 WHO 电子烟问答页。示例文章 `/eldobhato-e-cigaretta-vagy-vape` 的 H2 直接匹配搜索意图（“Ugyanaz-e az eldobható e-cigaretta és a vape?”）。
- 匈牙利语是低资源语言，本地 AI 回答常引用本地站；站点以匈牙利语为主、SSR 可抓取，具备被匈牙利语 AI 回答引用的基础。

**弱点（阻碍实体解析）**
- **无法律实体信息**：全站（ÁSZF、Adatvédelmi irányelvek、Kapcsolat、页脚）找不到公司名、税号、注册号、地址；隐私政策只写“Az adatkezelő: Vapesio”。AI 引擎无法把品牌解析为可核验的商业实体。
- **作者身份缺失**：32 篇 Article 的 author 均为 `admin`，Person schema 的 `name: "admin"`、`sameAs: ["https://vapesio.com"]`。无作者简介、无专业背景，E-E-A-T 弱。
- **Organization schema 极简**：仅 `name`、`url`、`logo`；缺 `description`、`sameAs`、`contactPoint`、`address`、`legalName`。全站无 `sameAs`。
- **本地化泄漏**：面包屑 JSON-LD 的第一项名称为中文「首页」（抽样的 6 类页面全部出现，几乎确定全站）；联系页有波兰语残留“Sprzedaż wyłącznie 18+.”；logo 文件名 `cropped-apple-touch-vapezio.png`（vapezio ≠ Vapesio）。
- **事实自相矛盾**：配送时效（ÁSZF 1–3 工作日 vs Rólunk/GYIK/产品 FAQ 5–10 天）；“Az árak adót nem tartalmaznak”（价格不含税，与匈牙利 B2C 展示惯例不符，AI 可能原样引用）；评价星级/评论数矛盾（见 §6）。
- **联系渠道**：Cloudflare 邮箱保护使页面/提取文本中的邮箱为 `[email protected]`；WhatsApp 号码 `+86 134 2751 0801` 指向中国手机号，与“匈牙利网店”的实体叙事冲突。
- **匈牙利市场特殊风险（来自 SERP 摘要，未在站内证实）**：多条搜索结果称 2024 年起匈牙利电子烟/烟油只能经 Nemzeti Dohánybolt 网络销售、尼古丁上限 20 mg/ml。AI 回答可能因此对线上电子烟店持谨慎态度；站内未见任何合规说明。此点需站点/法务确认，不作为审计结论。
- **同名混淆**：`vapepio.shop`（ScamAdviser 标记）在多条品牌与评价搜索中出现；`VAPSI OAO`（2firsts）等无关实体也会混入。需要品牌监测。

---

## 4. Search & Entity Grounding Check (WebSearch Proxy)

**数据源与诚实标注**：本节 6 条查询全部通过 WebSearch 执行，属 **Search & Entity Grounding Check (WebSearch Proxy)**，**不是** Live Assistant Visibility Snapshot（未接入 DataForSEO / SE Ranking / Profound 的助手抓取数据）。WebSearch 结果为美国节点、含 AI 摘要与结果列表；AI 摘要为搜索代理生成物，非某一家模型固定输出。

**免责声明（强制）**：LLM 与 AI 搜索回答是非确定性的，随模型、会话、地理位置、时间变化；5–6 条查询仅是方向性证据，不是固定排名指标。
- `tested_date`: 2026-12-15
- `recheck_date`: 2027-01-14（+30 天；修复 schema/文案/站外资料后，用完全相同的 6 条查询复测 `appeared`、`domain_cited`、`factual_errors`）

| # | query | query_type | appeared | domain_cited | sources_cited（摘要） | factual_errors |
|---|---|---|---|---|---|---|
| 1 | `Vapesio` | Brand | Yes | Yes | vapesio.com（/my-account/?resz=rolunk、/jeges-iz-nem-hutes-ice-a-listan-vapesio、/partnereink）、prospeo.io/c/vapesio-email-format、scamadviser.com（vapepio.shop）、2firsts.com（VAPSI OAO，无关）、vaporesso.com、ecigplanete.com | None observed 对 vapesio.com；但同名近似域名 vapepio.shop 与 VAPSI 混入；Prospeo 称其为“Vapesio App”、1–10 员工（未证实） |
| 2 | `Vapesio vélemények vape webáruház` | Brand | Yes | Yes | vapesio.com（/gyik-fizetes-szallitas-18-reklamacio-a-vapesion、/ot-csillag-nulla-velemeny、/vape-rendeles-magyarorszag）、scamadviser.com（vapepio.shop）、trustpilot（Vapepie，无关）、trustindex、loox.io、trustedshops.nl | **有**：摘要指出站内 ÁSZF 写“1–3 munkanap”而其他页写“5–10 天”（已在站内核实）；站内文章自述首页卡片 5 星、产品页 0 评论。无任何独立第三方评论 |
| 3 | `eldobható vape rendelés Magyarország utánvét` | Category | Yes | Yes | pocohu.com、lukvape.com、vapzr.com、greenvapestore.com、vapesio.com（/eldobhato-vape-vasarlas-magyarorszagon-hol-kezdd、/eldobhato-vape-rendeles-budapestre、/eldobhato-vape-debrecen）、pechek.net、megbizhatobolt.net | None observed；Vapesio 事实（utánvét、最低 2 件、44,000 Ft 免运、3,300 Ft、5–10 天）与站内一致 |
| 4 | `legjobb eldobható vape 2026 Magyarország` | Category | No | No | vapsolohu.co、lukvape.com、vapzr.com、vaporesso.com、elfbarmagyarorszag.net | None observed（vapesio.com 未出现）；摘要中“仅 Nemzeti Dohánybolt 可售”等法规说法来自第三方，站内无对应说明 |
| 5 | `eldobható e-cigaretta vagy vape különbség` | Use-Case | No | No | cdc.gov、iplayvape.com、sundhed.dk、europeanlung.org、oxfordjournals.org（NTR）、anses.fr、erecycling.ch、real-j.mtak.hu | None observed；Vapesio 有同名文章 `/eldobhato-e-cigaretta-vagy-vape` 却未被检索到 |
| 6 | `disposable vape online shop Hungary EU warehouse cash on delivery` | Use-Case | Yes | Yes | mistcod.com（/faq.md、/about.md、/ro/index.md，Markdown 页面）、vapesio.com（首页、/eldobhato-vape-vasarlas-magyarorszagon-hol-kezdd、/my-account/?resz=aszf）、vapebarmarket.de、lukvape.com、puffcell.com | None observed；Vapesio 事实（波兰仓、COD、44,000 Ft、3,300 Ft、最低 2 件）一致 |

**观察**
- 品牌查询能识别出 vapesio.com 与核心事实（波兰仓、COD、44,000 Ft、18+），说明实体描述在品牌语境下可被正确抽取；但摘要同时带出近似域名 vapepio.shop（ scam 标记）和 Prospeo 的“Vapesio App”，实体噪声明显。
- 交易型匈牙利语类目查询（#3）有 3 个 Vapesio URL 进入结果列表，但被 pocohu、lukvape、vapzr 等压在下面；英文类目查询（#6）首页可被检索到，但 mistcod 的 `.md` 页面排在前面。
- 信息型查询（#4、#5）完全缺席，尽管站内已有高度匹配的文章；说明文章的站外信号/收录不足，而非内容缺失。
- 评价查询无任何独立评价，AI 摘要只能引用站内“5 星卡片 vs 0 评论”的自述文章——这是负面信号，也放大了 §6 的 schema 矛盾。

---

## 5. Off-Site Entity Consistency Matrix

抽样：站内 `sameAs`（无）、页脚外链、品牌搜索首屏、Prospeo、ScamAdviser、Trustpilot、Wikipedia/Wikidata 搜索。Facebook/Instagram 页面因网络策略无法直接抓取（WebFetch 被阻止），表中以站点外链 + WebSearch 收录情况为准。

| platform | url | links_to_site | name_match | facts_status | notes |
|---|---|---|---|---|---|
| Facebook | https://www.facebook.com/profile.php?id=61595482979744 | 站点页脚链接到 FB；未能实测 FB 是否回链 | Unknown（仅有数字 ID，无可见名称/handle） | 未知（无法抓取） | 未写入 `sameAs`；`site:facebook.com vapesio` 零结果，未被 WebSearch 索引 |
| Instagram | https://www.instagram.com/kelevape/ | 站点页脚链接到 IG；未能实测回链 | ❌ 不一致（`kelevape` ≠ `Vapesio`） | 未知 | 未写入 `sameAs`；WebSearch 检索 `"kelevape" instagram vape` 无匹配，未收录 |
| WhatsApp | https://wa.me/8613427510801 | 站点联系页外链 | 无名称 | 风险：`+86` 中国号码 vs 匈牙利市场定位 | 未写入 schema；与 AMS/波兰仓叙事不一致 |
| Prospeo（目录） | https://prospeo.io/c/vapesio-email-format | 搜索未显示回链到 vapesio.com | 名称一致 `Vapesio`；联系对象写 `Vapesio App` | ❌ 未证实：Consumer Services、1–10 员工、CEO/co-founder | 目前品牌搜索首屏唯一的第三方资料，信息需核实/认领 |
| Wikipedia / Wikidata | 无 | — | — | — | 无实体条目（中性记录，不夸大知名度） |
| Trustpilot | 无商家页 | — | — | — | 搜索结果只有无关的 Vapepie / vapepio.shop；无独立评价 |
| ScamAdviser（近似域名） | https://www.scamadviser.com/check-website/vapepio.shop | — | ❌ 非同品牌域名 | vapepio.shop 被标低信任并疑似 scam（摘要称 IPQS 举报 phishing） | 非自有资产，但品牌搜索反复出现，存在实体混淆/名誉外溢风险；建议品牌监测 |
| pl.vapesio.com（子域） | https://pl.vapesio.com/ | — | 同域子域 | JS 应用（title “Loading…”、lang=en、无 canonical） | 兼作 review widget 主机（`public-api/widget.js` 200）；不是实体页面 |
| YouTube | 未发现 | — | — | — | 无频道（品牌提及与 AI 引用强相关，缺口） |
| Google Business Profile | 未发现 | — | — | — | 纯线上+波兰仓模式，无本地实体资料 |

**fact_contradictions**
1. **配送时效矛盾（已核实）**：`/aszf`：“A határidő a készlettől és helyszíntől függ (általában 1–3 munkanap)”；`/rolunk`、`/gyik`、产品 FAQ：“általában 5–10 nap”。AI 会在两个数字间随机引用。
2. **评价/评分矛盾（已核实）**：产品页 JSON-LD 含 `aggregateRating`（例：Airmez Fox 120K `4.1`、`reviewCount: 49`）和 5 条 `Review`（作者为掩码邮箱 `s***@outlook.fr` 等，日期 2026-12-13/14），但服务端 HTML 与可见文本是“0 vélemény / Nincs vélemény”；首页卡片显示 5 星；站内文章 `/ot-csillag-nulla-velemeny`（2026-10-21）自述“kártyán csillag, a terméklapon 0 vélemény”。评论可能由 `pl.vapesio.com/public-api/widget.js` 异步加载（seo-schema 已确认该 API 存在数据），但 SSR HTML 与无 JS 的 AI 抓取器只能看到 0。另：`reviewCount: 49` 与 schema 内仅 5 条 review 也不一致。
3. **社媒身份不一致**：Instagram `@kelevape` vs 品牌 `Vapesio`；Facebook 仅数字 ID、不可检索。
4. **语言泄漏**：全站面包屑 JSON-LD 的首页名为中文「首页」；联系页波兰语“Sprzedaż wyłącznie 18+.”；logo 文件名 `vapezio`。
5. **价格/税务表述**：`/rolunk` 写“Az árak adót nem tartalmaznak”（价格不含税），与匈牙利面向消费者的含税标价惯例冲突，AI 可能引用为“不含税价”。
6. **法人信息缺失**：ÁSZF/隐私政策/联系页均无公司名、税号、注册号、地址；隐私政策只写“Adatkezelő: Vapesio”。
7. **联系方式**：邮箱被 Cloudflare 混淆为 `[email protected]`（页面与提取文本均如此）；WhatsApp 为中国号码；Prospeo 写“Vapesio App”。

---

## 6. 平台就绪度（定性，无付费实测数字）

| 平台 | 就绪度 | 依据 |
|---|---|---|
| Google AI Overviews / Search gen-AI | 中 | Googlebot 200；SSR 完整；但 Product schema 缺 offers/品牌/图片，评价 SSR 与 schema 不一致，FAQPage 缺失，中文面包屑 |
| ChatGPT Search | 中 | OAI-SearchBot、ChatGPT-User 均 200；品牌查询事实抽取正确；但无作者/法人实体、事实矛盾会削弱信任 |
| Perplexity | 低–中 | PerplexityBot 边缘 403（待 CF 确认），Perplexity-User 200；若确认拦截，Perplexity 索引面基本不可用 |
| Bing Copilot | 中 | Bingbot 200；依赖 Bing 索引与 schema，问题同上；无 FAQPage、Product offers 缺失 |
| 匈牙利语 AI 回答（Gemini/ChatGPT HU） | 中 | 品牌词可识别；交易型类目词部分出现；信息型/对比型查询（#4、#5）未出现；本地竞品（lukvape、vapzr、vapsolohu）内容与收录更强 |

---

## 7. 分级发现

### Critical
1. **产品评分/评论结构化数据与可见页面不一致（完整性/政策风险）**
   - 证据：`/product/airmez-fox-120k-4-az-1` HTML 中 JSON-LD `aggregateRating` 4.1 / `reviewCount` 49 + 5 条 Review（JSON-LD 内嵌，正文不可见）；同页可见区块为“0 vélemény / Nincs vélemény”。站内文章 `/ot-csillag-nulla-velemeny` 自认卡片 5 星、产品页 0 评论。
   - 风险：违反 Google review snippet 政策（评论需在页面可见）、`reviewCount` 与实际条目不符、作者为掩码邮箱不可识别；AI 抓取器（不执行 JS）会读到“49 条评论、4.1 分”的虚假印象。
   - 处置：只输出页面上真实可见的评论与准确 reviewCount；无可见评论时移除 `aggregateRating`/`review`；将评论改为 SSR 渲染；作者改为可识别昵称/姓名。surface：Codebase/CMS（评论插件/主题）。

### High
2. **Cloudflare 边缘 403 拦截 PerplexityBot（以及 ClaudeBot / GPTBot 完整 UA / CCBot 完整 UA / Bytespider / Amazonbot / cohere-ai）**，与 robots.txt“全放行”矛盾。
   - 证据：§2.2 表。注意：UA 探测非真实爬虫 IP，需在 Cloudflare 控制台确认；若确认按 UA 拦截，Perplexity 引用面直接受损。surface：Off-Site Accounts / 基础设施（Cloudflare 控制台）。
3. **Product schema 不完整**：40 个已抓产品页中 19 个有 Product、21 个完全没有；有 Product 的 19 个**全部缺 `offers`**（无价格/币种/库存/PreOrder、无 `brand`、`description`、`image`）。与 seo-schema.md 结论一致。surface：Codebase/CMS。
4. **实体核心信息缺失**：Organization schema 无 `sameAs`/`contactPoint`/`address`/`description`/`legalName`；全站无公司法人名、税号、地址；作者全为 `admin`。surface：Codebase/CMS + Off-Site Accounts。
5. **事实矛盾与站外无佐证**：配送 1–3 天 vs 5–10 天；价格不含税；无 Trustpilot/独立评价/维基；社媒 handle 不一致；近似域名 `vapepio.shop` 混淆。surface：Codebase/CMS + Off-Site Accounts。
6. **FAQ 内容无 FAQPage schema**：`/gyik` 10 组问答、产品页 FAQ 区域均只有正文，未标记 FAQPage（注意：只标记页面可见的 Q&A）。surface：Codebase/CMS。

### Medium
7. **图片 alt 缺失 41.3%（549/1330）**，首页 43/43 全缺。surface：Codebase/CMS。
8. **本地化/品牌泄漏**：面包屑「首页」、联系页波兰语、logo 文件名 `vapezio`、`pl.vapesio.com` 子域。surface：Codebase/CMS。
9. **薄页与重复 URL**：37 页 <300 词；19 页缺 canonical；4 个 404（`/bang-leader-stoll-120k-300k-350k`、`/qq-bang-100-120-150-180`、`/utanvetes-vape-a-futarnal`、`/cdn-cgi/l/email-protection`）；145 条站内断链；`/my-account?resz=*` 多个查询参数 URL 共用同一标题且无 canonical；Cloudflare 邮箱混淆生成垃圾链接。surface：Codebase/CMS。
10. **信息型查询缺席**：`legjobb eldobható vape 2026`、`eldobható e-cigaretta vagy vape különbség` 均未出现 vapesio.com，尽管有匹配文章；需加强站外引用与内链/收录，而非只改文案。surface：Codebase/CMS + Off-Site Accounts。
11. **无 YouTube/视频内容**（品牌提及与 AI 引用相关性最强的站外信号之一）；搜索未见任何频道或视频。surface：Off-Site Accounts。
12. **评论作者为掩码邮箱**（`s***@outlook.fr` 等），非可识别作者；同时存在英文评论混入匈牙利语站。surface：Codebase/CMS。

### Low
13. **`llms.txt` 缺失（404）**：对 Google Search 无排名权重，属可选增强；如需创建，仅列真实 URL 与简短事实，不加指令性文案。surface：Codebase/CMS。
14. **纯匈牙利语站点**：对匈牙利市场合理，但英文查询仅首页/少数文章可见（#6）；可考虑少量英文事实页（非必需）。
15. **`twitter:site` 缺失**；`og:image` 未在首页 meta 输出（schema 有 logo）。
16. **`pl.vapesio.com` 仅有 “Loading…” 且无 canonical**：若被索引会造成重复/空页；确认 `noindex` 或仅作 API 主机。

---

## 8. Top 5 高影响改动（按优先级）

1. **修复评价/评分 schema 与 SSR 不一致** — Critical — 1–2 小时 — surfaced: Codebase/CMS
   - 无可见评论则移除 `aggregateRating` 与 `review`；有评论则 SSR 输出可见评论并让 `reviewCount` 精确匹配；作者改为可识别昵称。
2. **核查并放行 PerplexityBot（及明确训练爬虫策略）** — High — 15–30 分钟 — surfaced: Off-Site Accounts（Cloudflare 控制台）
   - 在 Cloudflare AI Crawl Control / WAF 中检查针对 `PerplexityBot` 等 UA 的规则；确认与 robots.txt 一致；用 Cloudflare 日志或官方 IP 复测。
3. **补齐 Product / Organization / FAQPage schema** — High — 2–4 小时 — surfaced: Codebase/CMS
   - 全部 40 个产品页输出 Product：`offers`（price、HUF、availability/PreOrder）、`brand`、`description`、`image`、`sku`；Organization 增加 `sameAs`（Facebook、Instagram）、`contactPoint`、`address`/`legalName`（待法人信息确认）、`description`；GYIK 与产品 FAQ 输出可见 Q&A 的 FAQPage。
4. **实体一致性修复（站内 + 站外）** — High — 3–5 小时 — surfaced: Off-Site Accounts + Codebase/CMS
   - 修正 Instagram handle/链接（或统一品牌名）、补 sameAs；认领/核实 Prospeo；建立 Trustpilot/信任页并收集真实评价；发布法人名/税号/地址；统一配送时效（1–3 vs 5–10 天）、“不含税”表述、波兰语/中文残留；品牌监测 `vapepio.shop`；确认 WhatsApp 号码是否应展示。
5. **可引用性与多模态补强** — Medium — 2–3 小时 — surfaced: Codebase/CMS
   - 为 549 张缺 alt 图片补描述性 alt（优先首页与产品图）；将文章作者从 `admin` 改为具名作者+简介；为 #4/#5 类查询补更新后的对比/选购指南并做内链与站外交互；建 YouTube 频道/短视频说明产品。

---

## 9. 方法与限制

- 页面内容来自 `raw/homepage.html` + 2026-12-15 curl 抓取的 10 个页面（SSR HTML）；`render_page.py` 因环境代理配置（`127.0.0.1` 被 SSRF 保护拒绝）未能运行，未执行 JS，因此评论 widget 是否在浏览器中渲染未实测；相关结论已结合 seo-schema.md 的 widget API 发现并标注“可能由 JS 异步加载”。
- WebSearch 仅美国节点，且返回内容包含搜索代理生成的摘要；请以表格中列出的来源 URL 为准，摘要仅作方向性证据。
- Cloudflare 403 测试使用 UA 字符串，非真实爬虫 IP；需在 Cloudflare 端复核。
- 未接入 DataForSEO/SE Ranking/Profound，因此没有“ChatGPT 68/100”之类的平台数字；平台就绪度均为定性判断。
- 复测：2027-01-14 用相同 6 条查询复测，并记录 `appeared`、`domain_cited`、`factual_errors`。
