# Vapesio.com 视觉审计（seo-visual）

- 站点：https://vapesio.com（匈牙利 WooCommerce 电子烟店）
- 审计日期：2026-12-15
- 视口：Desktop 1920×1080、Mobile 375×812（DPR 2）
- 页面：
  - 首页 https://vapesio.com/
  - 产品页 https://vapesio.com/product/bang-leader-stoll-350k/
  - 博客文章 https://vapesio.com/negy-uj-gep-a-polcon/
- 渲染说明：托管 `capture_screenshot.py` 以 `networkidle` 等待时超时（30s/90s 均超时，原因：页面常驻 2 个未结束的 `POST /wp-admin/admin-ajax.php` 请求）。改用插件自带 Playwright 虚拟环境 + 同一套 url_safety / browser_proxy 防护（`guarded_chromium`，`sandbox: true`），`domcontentloaded` + 5s 稳定等待截图并采集 DOM 数据。未隐藏任何浮层。

## 截图文件

目录：`/Users/le/Desktop/saleor/pl/vapesio.com-audit/findings/screenshots/`

| 文件 | 内容 |
|---|---|
| `home_desktop.png` | 首页 1920×1080 首屏 |
| `home_mobile.png` | 首页 375×812 首屏 |
| `product_desktop.png` | 产品页 1920×1080 首屏 |
| `product_mobile.png` | 产品页 375×812 首屏 |
| `blog_desktop.png` | 博客文章 1920×1080 首屏 |
| `blog_mobile.png` | 博客文章 375×812 首屏 |
| `product_mobile_facts.png` | 产品页移动端下滚至配送/COD 信息区块 |
| `product_mobile_after_add.png` | 产品页移动端点击「Kosárba」后的加购确认 |
| `blog_mobile_bottom.png` | 博客文章移动端页尾（验证无 footer） |

## 总体结论

整体视觉完成度高：统一深紫/粉色渐变体系，三页 H1 在桌面与移动端首屏均可见，主 CTA 首屏可见，移动端无横向滚动，基础字号 16px，加购主路径可用。主要问题集中在：**缺少 18+ 年龄门禁且提示不显眼**（High）、**移动端 footer 被整体隐藏**、**产品页移动端变体选择器被固定加购栏遮挡且配送/COD 信息在首屏被遮住**、**博客核心对比表为位图在小屏不可读**。

---

## 一、首屏与品牌/卖点/CTA 分析

### 首页
- 桌面首屏：logo + 主导航 + 搜索 + 购物车金额（`Kosár 0 db 0,00 Ft`）在顶部；Hero 卡片左文案右「Akciós termékek」列表。
  - H1「Eredeti vape egész Magyarországon」位于 y=259，首屏可见，字号大、层级清晰。
  - 卖点徽章「Eredeti termék / EU raktár / Utánvét」+ 副文案「Válogatott eldobható modellek, tiszta árak, gyors utánvét.」清晰。
  - 主 CTA「Ugrás a boltba」（146×48，y=457）与次 CTA「Akciók」（82×46）首屏可见。
  - 下方「10 + 1 ajándék / 20 + 3 ajándék / 44 000 Ft felett ingyenes」优惠条首屏底部可见。
- 移动首屏：Logo + 搜索框 + 汉堡菜单；H1 y=142 可见；主 CTA「Ugrás a boltba」（146×48，y=369）与「Akciók」可见；「Akciós termékek」卡片在首屏下半部露出。底部固定标签栏 6 项（`Kezdőlap/Bolt/Akció/Kosár/Ügyfél/Fiók`，每项 61×52）。
- 品牌识别：logo「V Vapesio」+ 粉紫渐变一致；桌面顶栏联系邮箱为个人 Gmail `hechunfang0329@gmail.com`（见 Low）。

### 产品页
- 桌面首屏：左侧 13 图相册（缩略图 52×52）+ 右侧 H1（y=121）、价格（划线 5 689 Ft → 5 680 Ft）、库存「Eladva: 7 db」、评分「0 vélemény」、口味变体选择器（含「Készleten」）、数量、「Kosárba」（184×43，y=366）、「Kedvencek」。配送/COD 信息卡 y=422 首屏可见。
- 移动首屏：主图占满上半屏（含左右箭头 42×42、分享 42×42），缩略图横滑 64×64；H1 y=470 可见；价格、库存、评分可见；但口味选择器（y=667–731）被底部固定加购栏遮挡（见 Medium #3）。
- 加购主路径：移动端固定栏「Kosárba」（220×44，y=692）首屏可点；实测点击后出现 toast「Kosárba adva / Kosár megtekintése」，购物车角标变为 1，总价 5 680 Ft（`product_mobile_after_add.png`），路径可达可用。
- 配送/COD 文案：
  - 桌面（y=422，首屏）：`EU raktár — Szállítás Euróból, vám nélkül` / `Szállítás kb. 20 dec.–25 dec. — Futár Magyarországon` / `Utánvét (COD) — Min. 2 darab`。
  - 移动（y=741–912）：首屏被固定加购栏（682–746）和标签栏（750–812）盖住，需下滚后在 `product_mobile_facts.png` 可见。文案本身清晰。
- 图片：首屏画廊 13 个 slide 为懒加载（`data-src`，初始 `src` 为空，非真实破图）；点击下一张后第二张正常加载。首页/产品/博客可见图片均无破图。

### 博客页
- 桌面：H1「Négy új gép a polcon: mit hoznak?」y=168 可见，日期「2026. 12. 11.」，正文宽约 880px，右侧粘性「Cikkek」目录侧栏；段落约 20px，阅读性好。首屏嵌入 1200×780 对比图表（显示 880px 宽，清晰）。
- 移动：H1 y=132 可见；正文换行正常（约 20px），内链粉色可辨；对比图表被缩至 351px 宽（原图 1200px，29% 缩放），图内表格文字约等效 7–9px，难以阅读（见 Medium #4）。

---

## 二、18+ 年龄提示显眼度

**结论：仅零星小字提示，无年龄门禁/拦截弹窗，不显眼。**

- 首页：Hero 顶部小胶囊「● VAPESIO · 18+」（浅粉字，约 11–12px），距 H1 紧邻但视觉权重很低；桌面「Vakdoboz」区底部另有小勾选项「18+」，页脚有「© 2026 Vapesio — … 18+」。
- 产品页：配送信息下「Csak 18+.」灰色小字（桌面 y=473 可见、约 11px；移动端 y=918，首屏不可见且被固定栏遮挡）；页脚 18+ 文案移动端被隐藏。
- 博客：正文中「Tizennyolc éven aluliaknak ez a termék nem való…」+「18+」小注，页脚有 18+（移动端页脚被隐藏）。
- 三页 × 桌面/移动共 6 次加载均未出现年龄验证弹窗/遮罩；DOM 与原始 HTML 中未检出 age-gate 组件。对于匈牙利/欧盟尼古丁电子烟电商（且支持货到付款），这是合规与信任层面的显著缺口 → **High**。

---

## 三、移动端布局与响应式问题

已用脚本逐页检查：
- 横向滚动：首页 / 产品页 / 博客页 375px 下 `documentElement.scrollWidth == 375`，**无页面级横向滚动**；1920px 下同样无。仅有产品图缩略图与首页商品卡片的横向滑动容器（预期行为）。
- `meta viewport = width=device-width, initial-scale=1, viewport-fit=cover` 三页均有；`html/body` 基础字号 16px。
- 触控目标：移动端标签栏 61×52、汉堡 42×42、主 CTA 44–48px 高、轮播箭头 42×42、缩略图 64×64，满足 WCAG 2.2 AA（24×24）并接近 48px 指南；仅正文内联文字链接（18–20px 高，属内联链接例外）和首页卡片角标等较小。
- 遮挡/重叠：
  - 产品页移动端首屏：变体选择器（top 667，bottom 731，高 64）与固定加购栏 `.sk-mbar--product`（top 682，bottom 746）重叠 49px，白色选择框被压在加购栏后只露一条边（`product_mobile.png`）。
  - 同一固定栏 + 标签栏合计占据底部 130px（约 16% 视口）；配送/COD 信息正好落在其下（y 741–912）。
  - 固定栏上方的「回到顶部」按钮（↑，约 48×48，右中下）悬浮遮挡正文文字（`product_mobile_facts.png`）。
  - 博客正文与博客图表正常，无元素重叠；固定标签栏覆盖正文底部，页面可滚动（滚动后正常）。
- 移动端 footer：三页 `footer.site-footer` 均为 `display: none`（高度 0），页脚的法律/公司信息（ÁSZF、Adatvédelem、Visszaküldés、Kapcsolat、邮箱、18+ 声明）在移动端完全不可见（见 Medium #2）。
- 首页移动端「Akciós termékek」列表卡片：「Előrendelés」粉色角标在 64px 缩略图上被裁切成「Előrendel」（见 Low #6）。

---

## 四、核心转化路径检查

| 检查项 | 桌面 | 移动 | 判定 |
|---|---|---|---|
| 首页主 CTA 首屏可见 | 是（y=457，146×48） | 是（y=369，146×48） | 通过 |
| 产品页 H1/价格首屏可见 | 是 | 是（H1 y=470，价格约 y=550） | 通过 |
| 「Kosárba」加购按钮首屏可达 | 是（y=366，184×43） | 是（固定栏 y=692，220×44） | 通过 |
| 加购实际生效 | 未单独点测（移动已验证） | 是：toast + 角标 1 + 5 680 Ft | 通过 |
| 口味变体可选 | 是（首屏可见，带「Készleten」） | 首屏被固定栏遮住约 3/4，需下滚 | 部分问题（Medium） |
| 配送/COD 信息首屏可见 | 是（y=422） | 否（y=741–912，被固定栏/标签栏遮挡+在折叠线下） | 部分问题（Medium） |
| 顶栏购物车入口 | 是（`Kosár 0 db 0,00 Ft`） | 是（底部标签栏「Kosár」61×52） | 通过 |
| 搜索入口 | 是（图标 30×20） | 是（顶部搜索框） | 通过 |
| 菜单/导航 | 是（主导航 36px 高） | 是（汉堡 42×42） | 通过 |

---

## 五、问题分级

### High
1. **无 18+ 年龄门禁，18+ 提示不显眼** — 全站仅首页 Hero 小胶囊「VAPESIO · 18+」、产品页「Csak 18+ .」11px 灰字（移动在首屏外）、博客正文一句与页脚（移动端页脚隐藏）提示；6 次加载均无年龄验证弹窗。对尼古丁产品电商的合规、广告平台审核与信任均有风险。建议：全站首次访问 18+ 确认弹窗（可记忆 cookie），并在产品页价格/加购区旁给出可读的 18+ 标识。

### Medium
2. **移动端页脚被整体隐藏（`footer.site-footer { display:none }`）** — 首页、产品页、博客页一致；ÁSZF、Adatvédelem、Visszaküldés、Kapcsolat、联系邮箱、公司信息与页脚 18+ 声明在移动端不可达（除正文/菜单可能另有的入口）。影响移动端信任与合规可发现性。建议：保留精简移动页脚（法律链接 + 联系 + 版权）并为其留出标签栏避让间距。
3. **产品页移动端首屏元素遮挡** — 固定加购栏（y 682–746）盖住口味变体选择器（y 667–731）的 49/64px；配送/COD 卡片（y 741–912）位于固定栏 + 标签栏（750–812）正下方，首屏不可见；悬浮「↑」按钮压住正文。建议：首屏避免加购栏与变体选择器重叠（或为选择器增加滚动定位/首屏间距），并在变体区附近同时露出「Szállítás / Utánvét (COD)」摘要在首屏。
4. **博客核心对比表为位图，移动端不可读** — `uj-negy-gep-adatai.png` 1200×780，桌面显示 880px（清晰），移动端显示 351px（29%），表内文字约等效 7–9px；内容也未用 HTML 表格承载（不利 SEO/无障碍/缩放）。建议改为响应式 HTML `<table>` 或移动端提供简化版/可点击放大。

### Low
5. **桌面顶栏暴露个人 Gmail 邮箱** `hechunfang0329@gmail.com`（每页顶部常驻，移动端隐藏）— 削弱品牌信任，建议换成域名邮箱（如 info@vapesio.com）。
6. **首页移动端「Előrendelés」角标被裁切为「Előrendel」**（`home_mobile.png`，64px 缩略图上的粉色角标溢出隐藏）。
7. **桌面顶栏实用链接触控高度 21px、搜索图标 30×20**（低于 48px 移动可用性指南；WCAG 2.2 SC 2.5.8 **24×24** 对纯桌面指针目标为 AA 最低值，21px 高可能仅靠间距例外通过）— 建议加大点击区。
8. **产品画廊 13 个 slide 为 `data-src` 懒加载占位**（初始 `src` 为空；桌面端初始 13/32 图片 `complete && naturalWidth==0`，属懒加载而非破图；点击切换后正常加载）— 若后续检查用静态「破图数」指标会误报，建议首图外其余 slide 用 `loading="lazy"` + 真实 `src` 或占位图。

### 通过项（Positive）
- 三页 H1 在桌面/移动首屏均可见；主 CTA 首屏可见且尺寸达标（44–48px 高）。
- 移动端 375px 无横向滚动，桌面/移动均无可见破图（首页/博客 0，产品页画廊懒加载除外）。
- 加购流程可用：点击后 toast 确认、购物车计数/金额即时更新（`product_mobile_after_add.png`）。
- 桌面首屏配送/COD 信息齐全（EU raktár / 预计配送日期 / Utánvét COD 最低 2 件）。
- 基础字号 16px，博客正文约 20px 可读；配色对比总体良好。
- 移动端底部标签栏、汉堡菜单、轮播按钮触控目标 ≥42px。

## 局限
- 仅视觉与 DOM 测量，未做完整结账/优惠码流程或真实支付；口味变体选择后的价格/库存联动未逐一验证。
- 截图采用 `domcontentloaded`+5s 稳定等待（原 `capture_screenshot.py` 因页面常驻 admin-ajax 请求无法进入 `networkidle` 而超时），懒加载图片仅在首屏/轻滚动范围内验证。
- 移动端汉堡菜单内的链接未能成功展开抓取（按钮点击定位失败），因此「页脚隐藏」是否被菜单完全补偿未确认。
