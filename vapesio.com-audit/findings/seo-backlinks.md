# Backlink Profile — vapesio.com

- Analysis date: 2026-12-15
- Tier: 0 (Common Crawl + Verify only). Moz / Bing Webmaster / Keywords Everywhere / DataForSEO credentials: not configured.
- Target: `https://vapesio.com/` (Hungarian WooCommerce store, `lang="hu-HU"`)
- Backlink Health Score: **INSUFFICIENT DATA / Not Assessed** — 0 of 7 scoring factors have a data source at Tier 0. No numeric score is produced.

## Source Coverage

| Source | Status | Confidence | Freshness / Notes |
|--------|--------|------------|-------------------|
| Common Crawl Web Graph (`cc-main-2026-sep-oct-nov`) | Success | 0.50 | Release covers CC-MAIN-2026-39/43/47 (Sep–Nov 2026); cached 2026-12-14 |
| Common Crawl Index (`CC-MAIN-2026-43`, `CC-MAIN-2026-47`) | Success | 0.50 | Queried 2026-12-15: "No Captures found" |
| Common Crawl Index (`CC-MAIN-2026-39/34/30`) | Timed out (504) | — | Not verified |
| WHOIS via `domain_history.py` | Success | 0.85 | Queried 2026-12-15 (whois_source: fallback) |
| Wayback Machine / archive.org CDX | Failed (connection timeout) | — | Snapshot history not verified |
| Moz API | Not configured | — | Requires API key |
| Bing Webmaster | Not configured | — | Requires API key |
| DataForSEO | Not passed | — | Requires orchestrator data |

## 1. Common Crawl Domain-Level Metrics

Command: `commoncrawl_graph.py vapesio.com --json`

| Metric | Value | Rating | Source |
|--------|-------|--------|--------|
| Domain in CC web graph crawl | false | Absent | Common Crawl (0.50), release `cc-main-2026-sep-oct-nov` |
| Domain in CC PageRank rankings | false | Absent | Common Crawl (0.50) |
| PageRank / PageRank rank | n/a | — | Common Crawl (0.50) |
| Harmonic centrality / rank | n/a | — | Common Crawl (0.50) |
| n_hosts (CC graph) | n/a | — | Common Crawl (0.50) |
| CC index captures, CC-MAIN-2026-47 (Nov 2026) | 0 ("No Captures found") | Absent | Common Crawl Index (0.50) |
| CC index captures, CC-MAIN-2026-43 (Oct 2026) | 0 ("No Captures found") | Absent | Common Crawl Index (0.50) |

**Interpretation note (required):** `in_crawl=false` / `in_rankings=false` does **not** mean "low authority". It means Common Crawl has not crawled/indexed the domain yet — expected for a domain registered 2026-08-14, niche, and geo-specific. Earlier CC index queries (2026-30/34/39) returned 504 timeouts and are unverified.

### Referring domain magnitude, anchor text distribution, link velocity

| Requested metric | Measured result | Reason |
|------------------|-----------------|--------|
| Referring domain count / order of magnitude | **Not measurable** | Common Crawl graph output does not expose per-domain referrers; target is absent from graph. No numeric estimate fabricated. Qualitative inference only: a domain ~4 months old with no CC presence is expected to have a very small referring-domain footprint (infrequent/low), but this is an inference, not a measurement. |
| Anchor text distribution | **Not measurable** | Common Crawl provides no anchor text (0.50 source has no anchor data). Requires Moz / Bing / DataForSEO. |
| Link growth trend | **Not measurable** | No link-level time series at Tier 0. Common Crawl only shows absence from the latest quarterly release. |
| Brand vs exact-match anchor ratio | **Not measurable** | No anchor data source available; ratio cannot be computed. Do not treat as 0% or any value. |
| Toxic link ratio | **Not measurable** | No link-level data; verifier requires known link URLs (none supplied). |
| Follow/nofollow ratio | **Not measurable** | No inbound link details at Tier 0. |
| Geographic relevance of inbound links | **Not measurable** | No inbound link geodata at Tier 0. |

## 2. Domain History (`domain_history.py`)

| Field | Value | Source |
|-------|-------|--------|
| Created | 2026-08-14 | WHOIS via domain_history.py (0.85) |
| Updated | 2026-08-14 | WHOIS (0.85) |
| Expires | 2027-08-14 | WHOIS (0.85) |
| Registrar | Spaceship, Inc. | WHOIS (0.85) |
| Years registered | 0.33 (~4 months) | WHOIS (0.85) |
| Topical shift / expired-domain heritage | null / unknown (no baseline topic supplied) | domain_history.py (0.85) |
| Wayback snapshot history | Not retrieved — archive.org timed out | not-assessed |

Site fingerprint (parsed from cached `raw/homepage.html`, confidence 0.95): WordPress 7.2, WooCommerce 11.0.1, Site Kit by Google 1.185.0, Yoast robots block, `lang="hu-HU"`, HUF pricing. Page copy says orders ship from a Polish EU warehouse ("lengyelországi, uniós raktárból"), and contact is a `+86 13427510801` WhatsApp number. No expired-domain abuse signal (freshly registered 2026-08-14), but the domain is very new and registered for only one year.

## 3. Site Outbound Profile (context, parsed 0.95)

From cached `raw/homepage.html`: 6 external anchors to 3 unique hosts, all `rel="noopener"` `target="_blank"`:
- `wa.me/8613427510801` (x2)
- `facebook.com/profile.php?id=61595482979744` (x2)
- `instagram.com/kelevape/` (x2)

Across all crawled pages: same 3 hosts plus `fonts.googleapis.com` / `fonts.gstatic.com` and `www.who.int` (content citation). The `partnereink` / `rolunk` / `kapcsolat` pages have 0 external links. Homepage Organization JSON-LD (`@id: https://vapesio.com/#organization`) has **no `sameAs`** (parsed 0.95).

## 4. Fitness vs. a Small Hungarian Site Expectation

- This is a brand-new store (WHOIS age ~4 months, site assets uploaded under `/wp-content/uploads/2026/08/`), with no measurable Common Crawl citation footprint in the Sep–Nov 2026 crawls.
- A backlink profile at this stage is expected to be minimal; however, "no data" is not proof of zero links. The honest state is **unmeasured**, not "0 referring domains".
- Nothing observed is anomalous for a new Hungarian dropshipping-style store; there is also no evidence of toxic link acquisition or spam (not assessed).
- Key gap: no link/authority signal is visible yet, and no link data source is enabled to measure it. Backlink building is a growth opportunity, not a cleanup task.
- Category sensitivity: vaping/nicotine products are an 18+ regulated category; link acquisition should favor editorial/community placements and avoid paid link schemes.

## 5. Opportunities (Hungarian vaping communities, directories, review sites)

Candidates to verify manually (live verification was not possible: archive.org/DuckDuckGo unreachable from this environment; names are pointers, not confirmed active):

- **Vaping communities / media / review blogs (HU):** search "e-cigaretta teszt", "vape blog Magyarország", "pod teszt", "vaperina" (e.g. Vaperina.hu — verify active) and Hungarian vape Facebook groups. Offer product samples for honest reviews.
- **Hungarian directories:** Aranyoldalak.hu, Startlap.hu, Cylex.hu, Céginfo — check policy for nicotine/vape products; many directory links are nofollow but aid discovery.
- **Price comparison / marketplaces:** Árukereső.hu merchant profile (verify category policy).
- **Supplier/brand "where to buy" pages:** reseller/retailer listings for the brands sold (e.g. Bang, Airmez) — highest topical relevance if available.
- **Wholesale/reseller partnerships:** the site has an `egyuttmukodes` page; list as a partner for Hungarian resellers.
- **Digital PR:** Hungarian-language editorial/consumer-safety articles on 18+ vaping topics to attract news/health site citations.
- **Anchor guidance (e-commerce benchmark, backlink-quality.md):** branded 35–45%, URL 15–25%, generic 10–15%, exact match 5–10%, partial 10–20%. With no measured links yet, prioritize branded/URL/natural mentions; avoid exact-match anchors from unrelated domains.

## 6. Findings by Priority

### Critical
- None identified. (Caveat: toxicity and penalties cannot be assessed without link-level data — 0/7 factors measured.)

### High
1. **No Common Crawl crawl or graph presence (Sep–Nov 2026).** `in_crawl=false`, `in_rankings=false`; 0 captures in CC-MAIN-2026-43 and CC-MAIN-2026-47. Source: Common Crawl (0.50). This indicates CC has not crawled/indexed the domain yet — not low authority. Domain is ~4 months old.
2. **Backlink profile unmeasurable at Tier 0 (0/7 scoring factors have data).** No referring-domain count, anchors, toxicity, velocity, follow/nofollow, geography. No numeric health score emitted. Source: not-assessed. Action: enable free Moz API (2,500 rows/month) and/or verified Bing Webmaster Tools; DataForSEO for anchors + velocity.

### Medium
3. **4-month-old domain with a 1-year registration** (created 2026-08-14, expires 2027-08-14, Spaceship). Source: WHOIS (0.85). No expired-domain heritage, but weak age/commitment signal; consider multi-year renewal.
4. **Weak brand/entity and local alignment.** Organization JSON-LD has no `sameAs`; only outbound profiles are Facebook (`61595482979744`), Instagram (`@kelevape`) and WhatsApp (+86 number); no Hungarian directory/community profiles observed; partner page has 0 external links. Source: Parsed homepage (0.95). Align handles, add sameAs and Hungarian contact/address signals.

### Low
5. **Wayback snapshot history unverified** — archive.org timed out; no archive cross-check possible. Source: not-assessed.

## Pre-Delivery Validation

`validate_backlink_report.py` on `findings/backlinks.json`: **PASS** (0 errors, 0 warnings, 1 info: CC absence must not be read as low authority — addressed above).
