# SXO 审计 — vapesio.com

- Target: https://vapesio.com/ (storefront) + `/shop`, `/product-category/*`, `/product/*`, `/cikkek` blog
- 市场/语言: 匈牙利 (hu-HU), WooCommerce, 41 产品 / 4 分类 / 32+ 已抓取文章
- 主关键词（由 title+H1 推导）: `e-cigaretta` / `e-cigaretta webáruház`（交易型）
- SXO Gap Score: **52/100 — Needs Work**（与 SEO Health Score 分开计分）
- 审计日期: 2026-12-15

---

## 1. 核心结论（先看这里）

1. **交易型核心词对位，不是典型 page-type mismatch。** "e-cigaretta webáruház / utánvét" 与 "eldobható vape slukk" 类查询的 SERP 由电商产品页/分类页主导（抽样 10/10 为产品页），本站首页→`/shop`→分类页→产品页链条对位；在 `"e-cigaretta" webáruház Magyarország utánvét` 抽样中 vapesio.com 排第 1。**Page-type mismatch: ALIGNED（交易型）**。
2. **真正的问题在"信任层 + 信息层"缺失：** 匈牙利 SERP 上围绕 "e-cigaretta tilos / legális / szabályok" 和 "elf bar magyarország legális" 的查询被 NAV、SZTFH、NNGYK 等政府/监管机构页面垄断，而这些页面明确说明：匈牙利只允许在国家烟草店（Nemzeti Dohánybolt）销售烟草味产品，调味电子烟与线上销售均属违法。本站销售全线调味一次性 vape、EU（波兰）仓发货、货到付款，却没有任何合法性、来源、税费、18+ 校验说明或相关内容承接。**这是 Trust / Authority 的系统性缺口，也是全站最大 SXO 风险（CRITICAL）**。
3. **信息型长尾：** "melyik Stollt vedd / 2, 6 vagy 8 kamra" 已被本站对比文章承接且在抽样中排 #1–2（ALIGNED）；但 "e-cigaretta tilos / legális" 无页面；"e-cigaretta vagy vape különbség" 有文章（`/eldobhato-e-cigaretta-vagy-vape`）却未进入由 egészségvonal.gov.hu / OGYEI / NNGYK 主导的 SERP（有页面，但权威度对不上，HIGH）。
4. **目录结构按品牌而非按意图：** 4 个分类是 Airmez / Bang / Eldobható / QQBANG，H1 只是裸品牌名；`/shop` 的 H1 是 "Shop"；首页 H1 是 "Eredeti vape egész Magyarországon"（不含 "e-cigaretta"）。关键词发现表里 30+ 个 e-liquid / pod / folyadék / készülék 词没有任何产品页或分类页承接（CRITICAL，取决于商业路线）。
5. **Trust / CRO 表面问题严重：** 21/40 抓取到的产品页缺 Product schema；全站 0 个 FAQPage / Review / AggregateRating；产品卡上的 ★★★★★ 无评论正文与数量；首页 43/43 图片 alt 为空；英文 Woo 默认串（"Original price was / Current price is"）；面包屑出现中文 "首页"；价格标注"不含税"；meta 写 "3 napos szállítás" 而页面写 "5–10 nap"；无 18+ 年龄门。这些直接压低 CTR 与转化。

---

## 2. SERP 分析（匈牙利语查询抽查）

> 工具限制：WebSearch 为美国本地化索引，裸词 `e-cigaretta` / `elfbar` / `e liquid` 返回的是意大利/英文健康研究或无匈牙利定位的全球官网，不可作为 google.hu SERP 结论。下表均为**匈牙利语限定查询**的抽样结果，已标注来源查询。

### 2.1 查询 → 主导页面类型

| # | 查询 | 主导页面类型（taxonomy） | 关键结果 | 共识度 |
|---|------|--------------------------|----------|--------|
| 1 | `"e-cigaretta" webáruház Magyarország utánvét` | Product Page（商品/店铺） | vapesio.com #1；greenvapestore.com / vape-rendeles.eu / megbizhatobolt.net 的产品页 | 90% e-commerce |
| 2 | `"eldobható vape" slukk magyar` | Product Page | vapesip.com, relxmagyarorszag.com, vapkick.com, holavape.com, skecrystalmagyarorszag.com, eurovapesupply.com, elfbarmagyarorszag.net | 10/10 产品页，100% |
| 3 | `"e-liquid" folyadék vape magyar bolt` | Product Page | relxmagyarorszag.com, elfbarmagyarorszag.net, skecrystalmagyarorszag.com, voopoomagyarorszag.com, mamakana.hu (CBD)；**无 vapesio** | 10/10 产品页 |
| 4 | `Bang King eldobható vape slukk ár` | Product Page | bangkingvape.com/hu, vapkick.com, holavape.com, bangvapes.nl；**无 vapesio**（尽管站内有大量 Bang King 产品） | 9/10 产品页 |
| 5 | `melyik Stoll vape érdemes 2 6 8 kamra` | Comparison / Blog Post | **vapesio.com #1 与 #2**（`/bang-leader-stoll-120k-300k-vagy-350k/`、`/bang-leader-stoll-300k-melyiket/`）+ `/4-8-iz-egy-gepben-fox-stoll-vagy-king/`；其余为 vapemaison.com、depangovape.com、aiviouvapes.com | 本站主导该长尾 |
| 6 | `"e-cigaretta" bolt Budapest` | Local Page / 目录页 | Cylex, magyarvelemeny.com（Nemzeti Dohánybolt）, nearfinderhu.com, 及指南文（lukvape, manipedia, pechek） | Local Pack 预期存在；无电商站进入 |
| 7 | `"e-cigaretta" tilos Magyarország szabályok 2026` | 政府/新闻信息页 | nav.gov.hu, efi.eszii.hu, ffcheck.eu, medicalonline.hu, teol.hu, blikk.hu, weborvos.hu | 10/10 信息/监管页，0 电商 |
| 8 | `elf bar magyarország hol lehet kapni legális` | 政府/监管信息页 | nav.gov.hu, sztfh.hu, nngyk.gov.hu, parlament.hu, blikk.hu, efi.eszii.hu | 10/10 监管页；明确"匈牙利无合法购买渠道" |
| 9 | `"e-cigaretta" vagy vape különbség` | 权威信息页 | egeszsegvonal.gov.hu, nepegeszsegugy.hu, ogyei.gov.hu, nngyk.gov.hu, el-badia.com；**vapesio 文章未出现** | 权威信息页主导 |
| 10 | `e-cigaretta hogyan működik mennyibe kerül olcsó` | 混合：信息 + 产品 | innokin.cz, totallywicked, parlament.hu (2014), el-badia.com 产品页, rivm.nl | 混合 |
| 11 | `e-cigaretta ártalmas egészségügyi hatások nikotin` | 国际健康/医学页 | WHO, AHA, PubMed, MSD Manual, 各国心脏学会 | 无匈牙利电商 |

**SERP consensus（交易块）：** `e-cigaretta` + 商业限定词 / `eldobható vape` / `e-liquid` / 品牌+型号 查询由 **Product Page（含品牌分类/列表页）主导，约 90–100%**。
**SERP consensus（监管块）：** `tilos` / `legális` / `szabályok` / `különbség` 由 **政府与权威健康域名主导，约 90–100%**。

### 2.2 SERP Features & Question Signals

| Feature | 观测 | 来源查询 | 对本站含义 |
|---|---|---|---|
| AI Overview | 无法从 WebSearch 观测（工具不返回 AI Overview） | — | 未评估 |
| Featured Snippet | 无法观测实时 snippet；监管类查询预期为段落/列表型（"csak dohányboltban, csak dohányíz"） | 7, 8, 9 | 监管答案格式是简短定义/规则列表；本站无对应页面 |
| PAA | 实时 PAA 框不可见；下表为 Question-mining fallback | 7, 8, 9, 10 | 见 2.3 |
| Video / Image pack | 产品查询以商品图为主，未见视频包 | 2, 3, 4 | 产品图量大但 alt 缺失 40–50% |
| Local Pack | `"e-cigaretta" bolt Budapest` 出现本地目录/地图类结果（Cylex、Nemzeti Dohánybolt） | 6 | 本站城市页是配送页（"nincs helyi ár"），无 NAP，无法进本地包 |
| Discussions / Forums | 抽样中未出现论坛/问答结果 | 全部 | 无需专门承接 |
| Related Searches | 推断：`e-cigaretta tilos`、`e-cigaretta rendelés`、`e-cigaretta webshop`、`e-cigaretta folyadék`、`olcsó vape`、`vape nagyker`（来自 keyword-discovery.json 的匈牙利语词） | — | 其中 `tilos` 完全无承接 |
| Shopping / Product carousel | 产品查询预期存在（未在 WebSearch 中直接观测） | 2, 3, 4 | 缺 Product schema / AggregateRating 会失标 |

### 2.3 Question Signals（question-mining fallback）

> 标注："Question-mining fallback (live Google PAA box hidden in WebSearch)" — 通过搜索问题型关键词 + 监管页面标题归纳，非实时 PAA 抓取。

**Question-mining fallback (live Google PAA box hidden in WebSearch)**:

| 问题簇 | 问题 | 来源信号 | 旅程阶段 | 本站承接 |
|---|---|---|---|---|
| 合法性 | "Legális-e az Elf Bar / eldobható vape Magyarországon?" / "Hol lehet legálisan kapni?" | NAV, SZTFH, NNGYK 页面（查询 8） | Awareness / Consideration | 无 |
| 处罚/风险 | "Mennyi büntetés jár illegális e-cigaretta árusításért / külföldi rendelésért?" | NAV/SZTFH 2026 公告：个人 1–50M Ft、法人 5–500M Ft、海关扣留约 30 000 Ft | Awareness | 无 |
| 规则 | "Hol tilos az e-cigaretta? Milyen szabályok vannak 2026-ban?" | ffcheck.eu (查询 7) | Awareness | 无 |
| 价格 | "Mennyibe kerül egy e-cigaretta? Mennyi egy slukk?" | parlament.hu、`/eldobhato-vape-ar-slukk-ar-ertek-rangsor` | Consideration | 有文章（1409 词） |
| 原理 | "Hogyan működik az e-cigaretta? 1 ml hány slukk?" | RIVM / parlament infójegyzet（查询 10） | Awareness | 部分（`/puff-slukk-k-dobozon`） |
| 型号选择 | "Melyik Stollt vedd: 2, 6 vagy 8 kamra? 120K / 300K / 350K?" | vapesio 自身文章排名 #1–2（查询 5） | Consideration | 已承接 |
| 概念 | "E-cigaretta vagy vape: mi a különbség?" | gov/health 页主导（查询 9） | Awareness | 有文章但未入 SERP |
| 规格 | "2% / 20 mg/ml nikotin mit jelent?" / "Meddig bír egy 300K?" | 站点自身、关键词表 | Consideration | 有文章（`/nikotin-2-20-mg-ml-mit-jelent-a-cimken`） |
| 健康 | "Ártalmas-e az e-cigaretta? Nikotin hatásai" | WHO/AHA/PubMed（查询 11） | Awareness | 无；建议不追逐（非商业且 YMYL） |

---

## 3. 页面类型与搜索意图匹配

### 3.1 目标页面分类（taxonomy）

| 页面 | 分类 | 依据 |
|---|---|---|
| `/` 首页 | Landing Page（storefront） | hero 单一价值主张 + 商品轮播 + 价值条，无 FAQ |
| `/shop` | Product Page（listing） | 价格 + 加入购物车，H1 "Shop" |
| `/product-category/*` | Product Page（brand/type listing） | 商品卡含价格/CTA，CollectionPage schema，H1 为裸品牌名 |
| `/product/*` | Product Page | 价格、购买按钮、规格、多图 |
| `/cikkek` + 根路径文章 | Blog Post | Article schema + Person + 日期，350–1672 词 |

### 3.2 意图匹配矩阵

| 查询簇 | SERP 主导类型 | 本站应承接页面 | 实际 | 判定 / 严重度 |
|---|---|---|---|---|
| `e-cigaretta webáruház / rendelés / webshop` | Product listing / 店铺 | `/` + `/shop` | 首页 title 含 "Magyar e-cigaretta webáruház"；抽样排 #1 | **ALIGNED** |
| `eldobható vape`、`slukk` | Product Page | `/product-category/eldobhato` + 产品页 | 存在，13 个产品图，466 词 | **ALIGNED**（但 H1 仅 "Eldobható"） |
| `Bang King` / `Stoll` 品牌+型号 | Product Page | 品牌分类 + 产品页 | 4 品牌分类存在；但 `Bang King ... ár` 抽样中未进前 10 | **MEDIUM**（内容/竞争/标题问题，非类型错配） |
| `melyik Stollt vedd`、`2, 6 vagy 8 kamra` | Comparison / Blog | 对比文章 | 多篇存在，抽样 #1–2 | **ALIGNED** |
| `e-cigaretta vagy vape különbség` | 权威信息页 | 博客文章 | 文章存在，但 SERP 由 gov/health 域名主导，未入 | **HIGH**（有页无权威，不建议硬拼） |
| `e-cigaretta tilos / szabályok / legális`、`elf bar legális` | 政府/监管信息页 | 合规/说明文章或 FAQ | **无任何页面**（仅 `/gyik` 207 词、无 FAQ schema） | **CRITICAL**（缺失 + 信任） |
| `e-cigaretta folyadék / liquid / pod rendszer / készülék` | Product Page | 分类 + 产品页 | **无 e-liquid/pod 品类、无产品**（30+ 关键词无落点） | **CRITICAL**（取决于选品） |
| `e-cigaretta bolt Budapest` | Local Page / 目录 | 本地页或城市页 | 只有配送型城市文章（350–386 词，标题"nincs helyi ár"），无 NAP | **MEDIUM**（本地意图错位） |
| `e-cigaretta ártalmas / egészség` | 健康权威页 | — | 无 | LOW（不建议追逐） |

**Mismatch severity 总结：**
- 交易型主战场：**ALIGNED**
- 监管/信任信息意图：**CRITICAL（页面缺失 + 站点与 SERP 叙事冲突）**
- 选品类目意图（e-liquid/pod）：**CRITICAL（无页面）**
- 概念解释型文章：**HIGH（有页面但权威度对不上）**
- 本地"bolt"意图：**MEDIUM（页面存在但类型错位）**

---

## 4. 用户故事（均引用 SERP 信号）

**US1 — 合法性焦虑的替烟者（Awareness→Consideration）**
作为匈牙利 18+ 成年烟民，我想确认在这里买一次性 vape 是否合法、下单会不会被海关扣留或罚款，因为我不想为省钱惹上麻烦，但我被**信息缺口**卡住：搜索 `e-cigaretta tilos` / `elf bar legális` 得到的全是 NAV/SZTFH/NNGYK 的禁令说明，而站点只写 "Csak 18+"。
*信号来源：查询 7、8；关键词 `e-cigaretta tilos`；NAV/SZTFH 2026 罚款公告。*

**US2 — 想弄清楚型号的 Stoll 买家（Consideration）**
作为在 120K / 300K / 350K 之间犹豫的买家，我想知道多花几百 Ft 多 4 个 kamra 是否值得，因为我不想为用不上的容量付钱，但我需要一篇能直接对比并点到有货商品页的文章。
*信号来源：查询 5 中 vapesio 对比文章排 #1–2；站点已有 `/2-6-vagy-8-kamra-melyik-stollt-vedd`、`/bang-leader-stoll-300k-melyiket`。*

**US3 — 价格敏感的多支购买者（Consideration→Decision）**
作为一次买 10+ 支的老客，我想算清每支/每 slukk 成本与 10+1、20+3 的实际折扣，因为预算有限，但我需要价格与赠品规则透明且和 meta 里"3 天送达"的说法一致（页面却写 5–10 天）。
*信号来源：查询 1 中 vapesio 首页摘要；站点文章 `/eldobhato-vape-ar-slukk-ar-ertek-rangsor`、`/olcso-eldobhato-vape-mi-van-4000-ft-alatt`；关键词 `olcsó vape` 类匈牙利词。*

**US4 — 想比较品牌型号的决策者（Decision）**
作为在 Bang King / Bang Leader / QQ Bang / Airmez 之间做选择的人，我想一眼看到 slukk、ml、mAh、nicotin% 的对比，因为各家标题里数字互相矛盾，但我看到的分类页 H1 只是裸品牌名（"Bang"、"Eldobható"），且产品 H1 塞满 "nagykereskedelmi rendelésre" 这类 B2B 文案。
*信号来源：查询 4（Bang King 产品页 SERP 全为规格型标题）；抽样中 vapesio 未进前 10。*

**US5 — 想找电子烟油/Pod 的用户（Consideration）**
作为想要 e-liquid / nikotinsó / pod rendszer 的用户，我想按浓度（10/20 mg）和 VG/PG 选购，因为一次性设备不合我的使用方式，但站点只有一次性设备，没有任何 folyadék / pod 页面。
*信号来源：查询 3（e-liquid 匈牙利 SERP 10/10 产品页）；keyword-discovery 里 30+ 个 e-liquid / pod / folyadék 词；站点分类仅 4 个品牌/一次性。*

覆盖度：Awareness 仅部分、Consideration 部分（Stoll 与价格文章强，合法性与选型对比弱）、Decision 强（产品页 + COD + 多篇文章）。**18+ 替烟人群的购买旅程在"信任确认"环节断裂最严重。**

---

## 5. Gap Analysis（SXO 维度评分）

| 维度 | 得分 | 证据 |
|---|---|---|
| Page Type | 11/15 | 交易链路对位（首页/shop/分类/产品）；但 H1 不对位（"Shop"、裸品牌名；首页 H1 无 "e-cigaretta"）；无 e-liquid/pod 品类页 |
| Content Depth | 7/15 | 32 篇抓取文章多为 340–450 词；分类页 233–777 词（含导航/商品卡，无导语/FAQ）；首页 1386 词多为商品卡；无监管/税费/合法性内容；`/gyik` 仅 207 词 |
| UX Signals | 8/15 | 价值条清晰（COD、EU 仓、免注册、10+1）；但英文 Woo 串、面包屑中文"首页"、价格"不含税"、配送时效 3 天 vs 5–10 天冲突、无 18+ 门、★★★★★ 无评论内容 |
| Schema | 7/15 | 21/40 抓取产品页缺 `Product`；全站 0 `FAQPage`、0 `Review`/`AggregateRating`；分类 `CollectionPage` 无 ItemList；`Organization`/`WebSite` 正常 |
| Media | 8/15 | 产品多图 15–43 张/页，但 40–50% 缺 alt（首页 43/43、/cikkek 24/24）；博客文章基本 1 图；无视频 |
| Authority | 4/15 | 无评论、`/rolunk` 210 词、`/kapcsolat` 61 词、无公司/地址/税号等主体信息；无作者资历；SERP 上 NAV/SZTFH/NNGYK 的禁令叙事完全未被回应 |
| Freshness | 7/10 | 文章日期 2026-12（新鲜）；商品页无可见 dateModified；常青内容为主 |
| **Total** | **52/100** | **Needs Work** |

---

## 6. Persona 打分

| Persona | Relevance | Clarity | Trust | Action | Total | Rating |
|---|---|---|---|---|---|---|
| E-liquid / pod 用户（查询 3） | 3 | 4 | 7 | 2 | **16/100** | Critical Mismatch |
| 合法性焦虑的替烟者（查询 7, 8） | 9 | 6 | 4 | 8 | **27/100** | Critical Mismatch |
| 批发/转售者（产品 H1 含 nagyker、`/viszontelado-nagyker-mit-kerj-elobb`） | 14 | 10 | 6 | 10 | **40/100** | Needs Work |
| 首次换烟的新手（PAA "hogyan működik"、"mennyibe kerül"） | 12 | 13 | 7 | 12 | **44/100** | Needs Work |
| 价格敏感多支买家（10+1、olcsó、每 slukk 成本） | 19 | 15 | 9 | 16 | **59/100** | Needs Work |
| 品牌/型号决策者（查询 4、5） | 20 | 16 | 10 | 18 | **64/100** | Good |

### 最弱 persona：E-liquid / pod 用户（16/100）
- **Top issue**：站点没有 e-liquid / pod / nikotinsó 品类和产品，SERP 明确是产品页意图。
- **Recommended fix**：商业决策二选一——(a) 若不做该品类，则不要把 30+ 个 e-liquid 词列入目标词，并在 `/cikkek` 增加"一次性 vs pod"文章引导站内替代品；(b) 若做，建 `/product-category/e-liquid`、`/product-category/pod` 与产品页，并补齐 Product schema。

### 次弱 persona：合法性焦虑者（27/100）
- **Top issue**：SERP 由 NAV/SZTFH/NNGYK 主导，站点无任何合法性/来源/税费/海关说明。
- **Recommended fix**：新增 `/e-cigaretta-szabalyok`（或扩写 `/gyik`）问答页，正面回答：匈牙利现行规则、本站商品来源（EU 仓）、价格是否含税、海关/扣留风险、18+ 限制与年龄校验；并在页脚/购物车与文章内链。如实陈述，不做合法性背书承诺（需法务审核）。

### 系统性问题
- **Trust（全 persona）**：无评论/评分内容、无公司主体信息、无作者资历、无年龄门、法规风险未回应。
- **Schema**：产品 schema 覆盖仅 19/40，0 FAQ/Review。
- **信息架构**：分类按品牌而非需求，H1 未承载意图词。

### 优先行动（按最弱 persona 优先，再按商业权重）
1. **合规/信任页面**（合法性焦虑者，权重高）：`/e-cigaretta-szabalyok` + 首页/产品页 FAQ 区块（FAQPage schema）+ 页脚主体信息（公司名、地址、税号、客服）+ 18+ 确认。同步修正"adót nem tartalmaznak"与配送时效矛盾。
2. **产品页 schema 与评论**（所有商业 persona）：21 个缺 `Product` 的页面补齐 `Product`（name, price, availability, brand, sku）；接入或展示真实评价（`Review`/`AggregateRating`）；去掉无依据的 ★★★★★。
3. **分类页意图化**（型号决策者、新手）：`/shop` H1 改为 "E-cigaretta bolt – eldobható vape-ok"; 分类 H1 加意图词并加 150–250 词导语 + 3–5 条 FAQ（"melyik Bang King…"）；增加按需求筛选（slukk 区间、nikotin%、íz）而非仅品牌。
4. **Stoll/型号对比强化**（已排名）：给 `/2-6-vagy-8-kamra-melyik-stollt-vedd` 等文章加对比表（价格、kamra、slukk、库存）+ `ItemList`/`Table` 结构化 + 直接 CTA 到对应 product；统一产品命名（slukk/Puffs、ml、mAh、%）并修正 H1 里的 "nagykereskedelmi" 字样。
5. **信息型内容补齐**（新手/价格）：新增 "Mennyibe kerül egy e-cigaretta? / mennyi egy slukk"、"Hogyan működik"、匈牙利语"e-cigaretta vagy vape"（对接 gov 术语）文章，FAQ schema；在文章首屏放答案。
6. **本地"bolt"页**（若不做实体）：去掉"bolt Budapest"型承诺或改为"rendelés Budapestre"（已有）并明示线上仅配送；不要伪造本地 NAP。
7. **清理**：修复 4 个 404 内链（`/bang-leader-stoll-120k-300k-350k`、`/qq-bang-100-120-150-180`、`/utanvetes-vape-a-futarnal`）；noindex `/my-account?resz=*` 与 `/cikkek/page/*` 重复 title；给全部图片补 alt（首页 43/43、文章 24/24）；翻译 Woo 价格字符串；修掉面包屑 "首页"。

---

## 7. 分级问题清单

### Critical
- **C1 — 监管/合法性叙事完全缺席（Trust / Authority）**：匈牙利 SERP 在 `tilos / legális / szabályok` 上由 NAV/SZTFH/NNGYK 垄断，明确"调味一次性 vape 线上销售违法、无合法购买渠道"；站点无任何说明、无主体/税/通关信息、无年龄门。影响：品牌信任、YMYL 风险、无法承接监管长尾。
- **C2 — e-liquid / pod / készülék 品类完全无落点**：keyword-discovery 中 30+ 个相关词（e-liquid、nikotinsó、pod rendszer、e-cigaretta folyadék）SERP 为产品页，站点无分类/产品。

### High
- **H1 — Schema 覆盖断裂**：21/40 抓取产品页无 `Product`；全站 0 `FAQPage`、0 `Review`/`AggregateRating`；分类 `CollectionPage` 无 ItemList。
- **H2 — 分类/Shop 页意图与文案弱**：H1 "Shop"、裸品牌名；分类页无导语、无 FAQ；meta description 全站模板化重复。
- **H3 — Trust 表面泄漏**：英文 Woo 串（"Original price was / Current price is"）、面包屑 "首页"（中文）、"Az árak adót nem tartalmaznak"、meta "3 napos szállítás" vs 页面 "5–10 nap"、★★★★★ 无评论、无 18+ 校验。
- **H4 — 信息型页面缺失/错位**：无 "e-cigaretta tilos / szabályok / mennyibe kerül / hogyan működik" 承接；`/eldobhato-e-cigaretta-vagy-vape` 未进入 gov/health 主导的 SERP。
- **H5 — 品牌+型号商业查询未进前 10**：`Bang King ... slukk ár` 抽样中 vapesio 缺席；产品 H1 过度堆砌且含 "nagykereskedelmi rendelésre" B2B 字样。

### Medium
- **M1 — 首页 H1 不含核心词**："Eredeti vape egész Magyarországon" 无 "e-cigaretta"（仅在 title/meta）。
- **M2 — 404 与重复页**：4 个 404；`/my-account?resz=*` 12+ 变体同 title 可索引；`/cikkek/page/*` 重复 title/meta。
- **M3 — 城市页类型错位**：`/eldobhato-vape-budapest` 等为配送页（标题"nincs helyi ár"），与 `bolt Budapest` 的 Local SERP 不匹配。
- **M4 — 文章标题不可搜索**：如 "Switch Duo: a cím és a választó"、"Telep merül, vagy a liquid fogy el előbb" 不含查询词，CTR 低。
- **M5 — 图片 alt 缺失**：首页 43/43、`/cikkek` 24/24、产品页 40–50%。

### Low
- **L1 — `/cikkek` 无 Blog/ItemList 结构化**。
- **L2 — 作者无资历/简介**：有 Person schema，但 YMYL 邻近内容建议补作者资历。
- **L3 — `/rolunk` (210 词)、`/kapcsolat` (61 词) 过薄**。
- **L4 — 关键词发现表噪声**：含 "eliquis"（药物）、"what a liquid asset"、"elfbar 日本" 等无关词；匈牙利语长尾需单独补（已补抽查）。

---

## 8. 限制与未评估项

- **WebSearch 非 google.hu**：裸词 `e-cigaretta`、`elfbar`、`e liquid` 返回意大利/英文/无本地化结果；本报告结论基于匈牙利语限定查询，实时 SERP 位置可能与真实 google.hu 有差异。
- **无实时 PAA / AI Overview / Featured Snippet 数据**：WebSearch 不返回 SERP feature 框；问题表标注为 question-mining fallback。
- **抓取不完整**：crawl-summary 120/384 URL（truncated）；分类页与博客正文仅从元数据（词数、H1、schema、标题）推断，未全文审阅；`render_page.py` 单页抓取因代理被拒绝（`Refusing configured HTTP proxy '127.0.0.1'`），`product-bang-king-twins-50k.json` 为空；`WebFetch` 对 vapesio.com 被网络策略拦截，故 `4-8-iz...`、`bang-leader-stoll-120k-300k-vagy-350k` 仅以 WebSearch 摘要确认存在。
- **无搜索量与排名数据**：keyword-discovery 为 unmeasured discovery；未接 GSC/Ahrefs。严重度基于 SERP 类型与页面证据，而非流量估算。
- **未做法务判断**：C1 仅记录 SERP 上的监管信号与站点信息缺口，不构成法律意见；合规文案需当地律师审核。
- **未评估**：Core Web Vitals、移动端渲染、内部链接图谱细节、广告投放、GBP/地图。

---

## 9. 复核清单

- [x] 复用 `raw/homepage.html`（未重复抓取；render 失败已在限制说明）
- [x] ≥5 个 SERP 结果分析（11 个匈牙利语查询）
- [x] SERP Features & Question Signals 表已填，fallback 已标注
- [x] 页面类型按 taxonomy 分类
- [x] 用户故事均引用 SERP 信号（5 条，覆盖 Awareness/Consideration/Decision）
- [x] Persona 4–7 个（6 个）含具体改进建议，按最弱优先
- [x] Mismatch severity 标注（交易型 ALIGNED；监管/选品 CRITICAL；概念 HIGH；本地 MEDIUM）
- [x] 限制章节存在
