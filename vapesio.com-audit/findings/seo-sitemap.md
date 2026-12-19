# Sitemap Audit — vapesio.com

Date: 2026-12-15
Method: `sitemap_discovery.py --expand --json` failed in this environment with `URL safety validation failed` (both root and common paths). Fell back to direct fetch of `robots.txt`, `sitemap_index.xml`, and all child sitemaps, independent XML parsing, and HTTP status verification of every uncrawled sitemap URL (293 URLs). Crawl data from `raw/crawl-summary.json` (truncated at 120 pages).

## 1. Sitemap Inventory

`robots.txt` declares `Sitemap: https://vapesio.com/sitemap_index.xml` (200, 1,141 B, valid XML, 7 children — not 5; `product_brand` and `product_cat` also present). `https://vapesio.com/sitemap.xml` 301-redirects to `sitemap_index.xml`.

| Child sitemap | URLs | lastmod present | lastmod age (median / min–max days) | Distinct lastmod | Deprecated tags | Status |
|---|---|---|---|---|---|---|
| post-sitemap.xml | 106 | 106/106 | 49 / 0–98 | 105 | none | valid |
| page-sitemap.xml | 16 | 16/16 | 98 / 56–122 | 7 | none | valid |
| product-sitemap.xml | 41 | 41/41 | 0 / 0–2 | 5 | none | valid (includes shop/) |
| category-sitemap.xml | 4 | 4/4 | 24.5 / 0–54 | 4 | none | valid |
| post_tag-sitemap.xml | 185 | 185/185 | 45 / 0–62 | 77 | none | valid |
| product_brand-sitemap.xml | 6 | 6/6 | 0 / 0 | 2 | none | valid |
| product_cat-sitemap.xml | 27 | 27/27 | 2 / 0–2 | 4 | none | valid |

Totals: 385 `<url>` entries, 384 unique URLs. Largest file 51,377 B (post), max 185 URLs — all far below 50,000 URLs / 50 MB. No `priority`/`changefreq` tags anywhere. No cross-host URLs, no query strings, no malformed locs, no duplicates within a file.

**Duplicate across files:** `https://vapesio.com/shop/` appears in both `page-sitemap.xml` (lastmod 2026-08-14T22:32:03) and `product-sitemap.xml` (lastmod 2026-12-14T15:16:28) — conflicting lastmod for the same URL.

## 2. HTTP Status of Sitemap URLs

- 91 sitemap URLs overlap the crawl: all 200, no canonical mismatches.
- 293 sitemap URLs not crawled (crawl truncated at 120 pages): all checked directly — 292 return 200.
- **`https://vapesio.com/checkout/` returns 302 → `https://vapesio.com/cart/`** (`x-robots-tag: noindex, follow`).
- **No 404 URLs in any sitemap.**
- Noindexed URLs included in sitemaps: `/cart/`, `/checkout/`, `/my-account/` (page-sitemap) and `/category/uncategorized/` (category-sitemap) — 4 URLs.
- No canonical mismatches across page/category/product_cat/product_brand/post_tag pages checked.

## 3. Sitemap vs Crawl Coverage

Crawl: 120 pages (116 × 200, 4 × 404), `truncated: true`, `crawl_complete: false`.

Crawled but not in sitemap (29 URLs):
- 4 × 404 internal links (not in sitemap): `/bang-leader-stoll-120k-300k-350k` (4 inlinks), `/qq-bang-100-120-150-180` (4), `/utanvetes-vape-a-futarnal` (21), `/cdn-cgi/l/email-protection` (Cloudflare email-obfuscation artifact, ignore).
- 13 × `/my-account*` query/child pages (noindex or non-canonical).
- 9 × `/egyuttmukodes?lap=*` variants (canonical → `/egyuttmukodes/`).
- `/shop?on_sale=1` (canonical → `/shop/`).
- `/kedvencek/` (200, `x-robots-tag: noindex, follow` — fine to omit).
- `/cikkek/page/2` and `/cikkek/page/5` (200, self-canonical, indexable) — paginated blog archives omitted from sitemap.
- `/my-account/lost-password` (noindex child of noindex page).

Unverified orphan candidates (237 in crawl-summary) are simply the 293 uncrawled sitemap URLs; all verified 200 here. No true orphan pages were found beyond the above.

## 4. Category / Tag / Archive Quality

- **Tags:** 185 tag URLs for 106 posts. All 185 are indexable (`index, follow`), all 200. Sampled/measured pages show 1–3 articles each; main-content word count median ~22, 178/185 under 80 words. 11 tags have bare numeric slugs (`/tag/101/`, `/tag/2/`, `/tag/18/`, `/tag/44000/`, …). This is large-scale thin/duplicate archive bloat.
- **product_cat:** 27 URLs. 20 of 27 are programmatic puff-range child categories (`/puff-80/puff-100k/`, `/puff-20-40/puff-25k/`, …), each containing exactly **1 product**, near-identical template (~233 total words / ~47 main words). The other 7 (airmez, bang, eldobhato, hiphop, merry-mi, qqbang, solaris-vape) have 1–23 products. No empty categories.
- **product_brand:** 6 URLs; `/marka/merry-mi/` (product merry-mi-kitty-s-40000-puffs) and `/marka/merrymi/` (product merrymi-blade-30k) split the same brand into two 1-product thin archives; `/marka/bang-king/` also has 1 product.
- **category:** 4 URLs. `/category/uncategorized/` is default WordPress category, 1 post, **noindex** yet listed in sitemap. `/category/akciok/` has 2 posts.
- **Pages:** `/cart/`, `/checkout/`, `/my-account/` are transactional pages, noindex, should not be in sitemap; `/checkout/` redirects.

## 5. Quality Gates

- Location pages: none (not a local-business site) — gate skipped.
- Thin content reference: crawl-summary lists 37 pages <300 words (includes the noindexed account/cart pages and query variants); sitemap-verified thin archives: 20 single-product product_cat pages, 185 low-content tag pages, 2 thin brand pages. No doorway/location penalty risk, but archive thin-content dilution risk is real.

## 6. Findings by Severity

### Critical
- None.

### High
1. **Noindexed URLs listed in sitemaps (4):** `/cart/`, `/checkout/`, `/my-account/` (page-sitemap), `/category/uncategorized/` (category-sitemap). Remove from Yoast sitemap (exclude pages/category) — sitemap should only list indexable canonical 200 URLs.
2. **Tag archive bloat (185 tag URLs):** 106 posts generate 185 indexable tags, mostly 1–2 posts, median ~22 words main content, 11 numeric slugs. Prune tags (merge/delete), noindex low-use tags or disable tag sitemap in Yoast.

### Medium
1. **Redirecting URL in sitemap:** `/checkout/` 302 → `/cart/` (and already noindex). Remove from page-sitemap.
2. **20 single-product puff-range product_cat pages:** near-duplicate thin archives (~233 words, 1 product each). Consolidate into the 4 parent range archives or noindex.
3. **`/shop/` duplicated in page-sitemap and product-sitemap** with conflicting lastmod (2026-08-14 vs 2026-12-14). Keep one entry with the true lastmod.
4. **Duplicate brand taxonomy:** `/marka/merry-mi/` and `/marka/merrymi/` (1 product each, near-identical thin archives). Merge brand terms, keep one 301'd archive.

### Low
1. **lastmod clusters:** 38/41 products share 2 timestamps (2026-12-14T03:00:30 and 15:16:28); 20/27 product_cat share 2026-12-12T05:47:47; 5/6 brands share 2026-12-14T03:00:31. Confirm these reflect real significant content changes, not bulk import/regeneration (Google may ignore noisy lastmod).
2. **Paginated blog archives omitted:** `/cikkek/page/2`, `/cikkek/page/5` are 200, self-canonical, indexable but absent from post-sitemap (Yoast doesn't list paginated archives). Minor.
3. **Crawl coverage:** crawl was truncated at 120 pages, leaving 293 sitemap URLs uncrawled; all were status-verified 200 here, but content-level comparison (thin/duplicate body across those 293) was not done.
4. **Sitemap index has 7 children, not 5:** `product_brand` and `product_cat` also present (no defect; context expected 5).
5. **3 real internal 404s (not in sitemap):** `/utanvetes-vape-a-futarnal` (21 inlinks), `/bang-leader-stoll-120k-300k-350k` (4), `/qq-bang-100-120-150-180` (4) — fix links/301 redirect.
6. **Tooling note:** `sitemap_discovery.py` returned `URL safety validation failed` in this environment; results above come from direct fetch + independent parsing.

## 7. Pass/Fail Summary

| Check | Result |
|---|---|
| XML valid, all files reachable | PASS (7/7) |
| ≤50,000 URLs and ≤50 MB per file | PASS (max 185 URLs / 51 KB) |
| Index structure valid | PASS (7 children, flat) |
| lastmod present and valid W3C datetime | PASS (385/385) |
| lastmod identical across a file | WARN (bulk clusters on product/product_cat/brand) |
| No cross-host / tokenized / malformed URLs | PASS |
| No duplicate URLs | WARN (1 cross-file duplicate `/shop/`) |
| No 404 URLs in sitemap | PASS |
| No redirects in sitemap | FAIL (`/checkout/` 302) |
| No noindex URLs in sitemap | FAIL (4 URLs) |
| No deprecated priority/changefreq | PASS |
| Orphan pages outside sitemap | PASS (only noindex/query/paginated pages; 4 internal 404s unrelated to sitemap) |
