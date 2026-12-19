# vapesio.com 行动清单（30 天）

## 第一梯队：Quick Wins（1–2 天，不需要开发资源）

| # | 动作 | 关联发现 | 预计耗时 | 验证方式 |
|---|------|----------|----------|----------|
| 1 | 移除产品页伪造 aggregateRating/Review（Yoast 或主题代码） | C1 | 1–2h | View Source 无评分结构 |
| 2 | 3 条 301：/utanvetes-vape-a-futarnal → 现存 COD 文章；/qq-bang-100-120-150-180 → /qq-bang-100k-120k-150k-vagy-180k/；/bang-leader-stoll-120k-300k-350k → /bang-leader-stoll-120k-300k-vagy-350k/ | H5 | 30min | 爬虫复查 0 坏链 |
| 3 | Cloudflare：修复 www 域名 SSL（525）并 301 到裸域 | H5 | 30min | www 返回 301 |
| 4 | 修 Yoast 面包屑「首页」→「Kezdőlap」、归档标题去掉「归档」 | H4 | 30min | site: 搜索结果干净 |
| 5 | 185 标签页 + 4 博客分类页 noindex（Yoast 设置） | H6 | 15min | 页面 meta robots noindex |
| 6 | Cloudflare：匿名 HTML 边缘缓存（Cache Rule，绕开 woocommerce cookies），静态资源缓存改 1 年 immutable | H2 | 1h | cf-cache-status: HIT、TTFB <0.8s |
| 7 | 统一配送时效/含税/退货文案（以 ÁSZF 为单事实源） | H7 | 1h | 页面与 ÁSZF 一致 |

## 第二梯队：战略投资（1–4 周）

| # | 动作 | 关联发现 | 关联/依赖 | 验证方式 |
|---|------|----------|-----------|----------|
| 8 | 建立匈牙利法人实体信息（公司名/地址/税号/电话）→ 页脚 + 联系页 + Organization schema（sameAs/contactPoint） | C3 | 依赖法务；解锁 F15 | 实体信息三处一致 |
| 9 | 年龄确认弹层（不拦爬虫的合规门）+ 恢复移动端页脚 | H3 | 依赖法务确认文案 | 新会话出现年龄确认 |
| 10 | 全量 Product+Offer schema（Yoast WooCommerce SEO 配置：priceCurrency=HUF、availability、image、sku） | H1 | 依赖 C1 完成后；可用 fixes/01-product-offers.jsonld 模板 | Rich Results Test 全通过 |
| 11 | 评论组件 SSR 化 + 清理伪评论数据 | H9/C1 | 依赖 #1 | 原始 HTML 可见真实评论 |
| 12 | 产品页补尼古丁含量 + 成瘾警示（与博文一致） | H10 | 依赖法务审核 | 40/40 产品页有含量 |
| 13 | Cloudflare 放行 PerplexityBot/GPTBot/ClaudeBot 等（WAF 日志复核后） | H8 | 先查 CF 日志 | curl 带 UA 返回 200 |
| 14 | Mystery Box 移出品牌分类；清理 39/40 假折扣；建独立促销落地页 | M | 依赖商品策略 | 分类页产品相关 |
| 15 | 移动端固定加购栏修遮挡（预留高度）；配送/COD 上移 | M | 无 | 375px 视口无遮挡 |
| 16 | 图片：alt 补全（产品名+型号）、首屏 eager+srcset、AVIF、缩略图降尺寸 | M | 无 | 首页 43/43 alt 非空 |
| 17 | 发布 llms.txt + Organization sameAs（社媒对齐品牌，处理 @kelevape 不一致） | F15 | 依赖 #8 | llms.txt 200 |
| 18 | 关键词承接：/shop H1 本地化（"Eldobható vape és e-liquid bolt"）、建 Budapest 本地页（如提供自提）、把 Stoll 对比文章升级为 pillar | cluster | 依赖合规 | GSC 匈牙利查询排名 |
| 19 | 外链奠基：匈牙利目录（Aranyoldalak/Startlap/Cylex/Céginfo）、Árukereső.hu、社区/评测博客 | backlinks | 依赖 #8 实体信息 | CC 收录 + 引用域数上升 |

## 排序原则与依赖链

```
C1(假评分) ──► H1(schema) ──► 富结果
C3(实体) ──► H3(年龄门)/F15(llms)/外链
C2(法规) ──► 一切合规内容，先于任何"合法性"话题创作
H2(缓存) 独立，随时可做
```

**先问律师再做的**：任何法规/健康/合法性内容（Cluster D）、年龄门文案、尼古丁警示措辞。

## 领先指标（30 天复查，无需重跑审计）

1. GSC：产品页平均排名（匈牙利语查询）环比
2. GSC：索引覆盖率中 tag 归档数量下降、404 归零
3. CrUX/PSI：TTFB p75 变化
4. CF 日志：PerplexityBot/GPTBot 请求数 >0
5. Rich Results Test：产品页 Product 有效
6. 站内搜索/AI 引用：`site:vapesio.com` 于 Google.hu + WebSearch 复查（recheck 2027-01-14）
