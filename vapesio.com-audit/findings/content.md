# Vapesio.com — E-E-A-T & Content Quality Audit (seo-content)

**Target:** https://vapesio.com (Hungarian WooCommerce disposable-vape store, 18+ restricted / YMYL-adjacent)
**Date:** 2026-12-15
**Scope:** Crawl corpus `raw/crawl-summary.json` (120 URLs, 384 sitemap URLs, truncated) + 23 pages fetched via `render_page.py` (`raw/pages/`): homepage, 5 product pages, 5 blog articles, /rolunk, /kapcsolat, /gyik, /aszf, /adatvedelem, /visszakuldes, /partnereink, /cikkek, 2 categories, /shop.
**Limits:** Sample-based; no all-41-product crawl. Word counts below are trafilatura `extracted_text` (main content) unless marked crawl (nav-inclusive). No new pages fetched after coordinator stop instruction.

---

## 0. Scores

| Dimension | Score | Note |
|---|---|---|
| **Content Quality (0–100)** | **43 / 100** | Thin YMYL content, templated product skeleton, weak trust signals, review-schema mismatch |
| **E-E-A-T (weighted)** | **28 / 100** | Experience 25 · Expertise 30 · Authoritativeness 25 · Trust 32 (internal model, not Google) |
| **AI Citation Readiness** | **40 / 100** | Good spec tables/FAQ/headings; but no named author, no original data, contradictory facts, machine-styled prose |

Deterministic checks:
- `content_quality.py`: no filler/AI-pattern hits (advisory only), but `thin-content` on home, Bang King City product, nikotin article, triple article, categories, /rolunk, /kapcsolat, /gyik, /cikkek; `low-density` on hiphop product (0.084) and "nem ad gőzt" article (0.011); `repetitive` on Airmez product (30), /shop (40), /product-category/eldobhato (44).
- `metadata_template.py` (116 pairs): `templated_count=0`, `templated_ratio=0.0`, `shared_cta_phrases={}`, `site_risk=low`. 8 `description-echoes-title`, 6 `brand-suffix-in-description` flags. **However** the checker does not capture automated truncation artefacts found manually (see §4): 10/116 titles end in `…` mid-word and 43/116 descriptions contain `…` / `[…] — Vapesio`.

---

## 1. What was sampled

| Page type | URLs | Main-content words (extracted) |
|---|---|---|
| Home | `/` | 1,435 visible / 143 tokens (crawl 1,386) |
| Product | `/product/bang-king-twins-50k` | 600 |
| Product | `/product/merry-mi-kitty-s-40000-puffs` | 527 |
| Product | `/product/airmez-exclusive-12-in-1-300k-puffs` | 742 |
| Product | `/product/hiphop-e-hookan-80k` | 244 |
| Product | `/product/bang-king-city-50000-puffs-ketizu-e-cigaretta` | **93** |
| Blog | `/eldobhato-e-cigaretta-vagy-vape` | 996 |
| Blog | `/puff-slukk-k-dobozon` | 1,073 |
| Blog | `/eldobhato-vape-nem-ad-gozt` | 947 |
| Blog | `/nikotin-2-20-mg-ml-mit-jelent-a-cimken` | **248** |
| Blog | `/bang-king-triple-85k` | **211** |
| Trust/legal | `/rolunk` 185, `/kapcsolat` 29, `/gyik` 183, `/aszf` 106, `/adatvedelem` 114, `/visszakuldes` 62, `/partnereink` 92 | all <300 |
| Listing | `/cikkek` 284, `/product-category/eldobhato` 338, `/product-category/bang` **28**, `/shop` 966 | 2 <300 |

Title / H1 / length checks (crawl data):
- Titles: 4 duplicate-title groups (`/my-account` variants ×13; `/cikkek` pagination ×3; `/shop` + `?on_sale=1`; `/egyuttmukodes` variants ×10). 10/116 titles cut with `…` before the brand suffix; several 65–72 chars.
- Descriptions: 4 duplicate groups (same sets). 43/116 contain `…` or `[…]`; 47 end `— Vapesio`.
- H1: missing on `/rolunk`, `/gyik`, `/aszf`, `/adatvedelem`, `/visszakuldes`, `/cookie-szabalyzat`, `/rendeles-kovetes`; duplicate on `/cikkek` pagination and `/shop` + `?on_sale=1`.
- Product H1s are long keyword strings, not headlines, e.g. `/product/bang-king-twins-50k`: "Bang King Twins 50K kétízű vape, 650mAh, 1.0Ω tekercs, két íz, 56ml folyadék, eldobható e-cigaretta nagykereskedelmi rendelésre" (~150 chars). Blog H1s are natural and match titles.
- Body uniqueness: sampled blog bodies are unique (no duplicate paragraph blocks); product bodies are unique per product but share an identical section skeleton (§5). No keyword stuffing in body copy in the sample; keyword-heavy strings are concentrated in H1, meta titles and auto-generated descriptions.

---

## 2. Age compliance, health claims, product information

**Age gate:** None. Homepage and pages only show static text labels (`Vapesio · 18+`, `Csak 18+`, footer `…18+`); no modal/cookie/JS age verification, no `age-verification` storage key, no `18+` warning before product access (`raw/pages/home.json`, raw HTML contains no age/cookie gate). Age claim in ASZF §5 relies on buyer self-declaration only. For a nicotine product this is a **High** compliance/trust gap (not a content-quality ranking factor, but QRG E-E-A-T trust).

**Health/therapeutic claims:** No positive smoking-cessation, "safe", or curative claims found in the sample. Blog text actively disclaims them ("nem leszoktató szer", "nem orvosi tanács", "A nikotin függőséget okoz"). Positive. However, the mandatory nicotine warning is missing from product pages and homepage.

**Product page content matrix (5 sampled products):**

| Check | twins | kitty | airmez | hiphop | city |
|---|---|---|---|---|---|
| `Csak 18+.` label | Yes | Yes | Yes | Yes | Yes |
| Nicotine strength / 0% option | **No** | **No** | **No** | **No** | Broken: "Nikotin: WHO" + later "0% / 2% / 3% / 5%" |
| Nicotine dependence warning | No | No | No | No | No |
| Ingredients / PG-VG ratio | No | No | No | No | No |
| Spec table (puffs, ml, mAh) | Yes | Yes | Yes | No table (prose specs only) | Yes/fragment |
| Shipping teaser | Yes | Yes | Yes | Yes | Yes |
| Returns/complaint info inline | No (footer link only) | No | No | No | No |
| Review count shown | 0 | 0 | 0 | 0 | 0 (but schema says 38) |

Evidence: `/product/bang-king-city-50000-puffs-ketizu-e-cigaretta` visible text contains `"Nikotin: WHO . ... Nikotin: 0% / 2% / 3% / 5% – a lap opcióit nézd"`. `Nikotin` appears 0 times in the other four product pages. Per Hungarian/EU consumer rules, nicotine concentration is essential pre-purchase information; the "WHO" value looks like an unfilled template token and should be treated as a data bug.

**Blog compliance:** 5/5 sampled posts contain "18 év alatt nem eladó. A nikotin függőséget okoz." and each links one external source (the same WHO e-cigarette Q&A URL: `https://www.who.int/news-room/questions-and-answers/item/tobacco-e-cigarettes`). This is a positive, but the identical sentence/link in every post is templated.

---

## 3. E-E-A-T breakdown

| Factor | Weight | Score | Evidence |
|---|---|---|---|
| Experience | 20% | 25/100 | No first-hand tests, photos of own stock, comparisons from use, or case studies. Product "Értékelés" is a generic verdict paragraph, not experience. No customer photos. |
| Expertise | 25% | 30/100 | All 5 blog posts author = `admin` (meta author + JSON-LD `Person` name "admin"; no visible author bio, credentials, or editorial policy). Specs are accurate-looking and detailed, but article prose is machine-styled: `/bang-king-triple-85k` uses fragment lists and section numbers 1, 2, 3, 5, 4 with typo "Triplt"; `/nikotin-2-20-mg-ml-mit-jelent-a-cimken` has "Belépő: vásárlás HU.", "GYIK keret: GYIK.", "a #40 cikk példái tájékoztatók". |
| Authoritativeness | 25% | 25/100 | No legal entity, company address, tax/registration number, or phone anywhere. Organization JSON-LD has no `sameAs`, `contactPoint` or email. Only external citation is one repeated WHO URL; social links are inconsistent (Instagram `kelevape`, WhatsApp `+86 134 2751 0801`), not Vapesio-branded. "Partnereink" page names no partners. |
| Trustworthiness | 30% | 32/100 | Contact email across all legal/contact pages decodes (Cloudflare protection) to **`hechunfang0329@gmail.com`** — a personal Gmail, not a domain address. `Az adatkezelő: Vapesio` with no address. Review schema contradicts visible page (§4). Delivery/tax statements contradict each other (§4). No age gate. Positive: clear shipping/COD/exchange terms, 14-day withdrawal, transparent "semleges csomag" packaging, no fake health claims. |

Entity/contact evidence: `/kapcsolat`, `/rolunk`, `/aszf`, `/adatvedelem`, `/visszakuldes` all use the same Cloudflare-obfuscated address; decoded to `hechunfang0329@gmail.com`. Footer social links: `facebook.com/profile.php?id=61595482979744`, `instagram.com/kelevape/`, `wa.me/8613427510801`. Homepage Organization schema: name "Vapesio", logo only, no `sameAs`/`contactPoint`.

---

## 4. Cross-page fact contradictions (`fact_contradictions`)

1. **Review count / review schema — CRITICAL.** `/product/bang-king-city-50000-puffs-ketizu-e-cigaretta`: visible page says `Vélemények 0 vélemény / Nincs vélemény. Legyél te az első`. Same HTML embeds Product JSON-LD with `aggregateRating 4.4, reviewCount 38` and 5 `Review` objects dated 2026-12-09..12, authors masked emails (`w***@rocketmail.com`, `r***@laposte.net`, …), bodies include two near-identical English reviews ("no leaks at all, which is honestly all I ask for" / "No leaks at all, which is honestly all I ask for.") plus two near-identical Hungarian ones. This is a rich-result/structured-data trust violation and a YMYL review-integrity risk. Not found on the other 4 sampled product pages (no AggregateRating), so it appears page-specific or inconsistently injected.
2. **Delivery time — HIGH.** `/aszf` §4: "általában 1–3 munkanap"; `/rolunk`, `/gyik`, product pages: "5–10 nap" / "Szállítás kb. 20 dec.–25 dec."; `/shop` and title tag promise "gyors házhozszállítás". Pick one source of truth and propagate.
3. **Return/support window — HIGH/MEDIUM.** `/product/merry-mi-kitty-s-40000-puffs` meta description says "7 napos támogatás"; `/visszakuldes` says 14-day withdrawal and 48-hour damage report. 
4. **Tax statement — MEDIUM.** `/rolunk`, `/gyik`, homepage FAQ: "Az árak adót nem tartalmaznak"; `/aszf` only says "Az árak HUF-ban értendők" and shows no VAT treatment. For Hungarian B2C this wording is both ambiguous and legally risky (consumer prices should be gross). Confirm and state one consistent VAT position.
5. **Placeholder nicotine value — HIGH.** `/product/bang-king-city-50000-puffs-ketizu-e-cigaretta`: "Nikotin: WHO" vs "Nikotin: 0% / 2% / 3% / 5%".
6. **Brand/entity mismatch — HIGH.** Site brand Vapesio vs Instagram `kelevape` vs WhatsApp `+86…`; no address/legal entity to reconcile. Facebook page ID unlabelled. Contact Gmail local part unrelated to brand.
7. **Homepage title "gyors házhozszállítás"** vs actual 5–10-day delivery + 24h dispatch. Marketing claim undermines trust.
8. Consistent items (no contradiction): minimum order 2 pcs (ASZF/product pages), shipping 3,300 Ft / free over 44,000 Ft (GYIK/rolunk/homepage), 10+1 / 20+3 gifts, COD-only, "EU raktárból" origin, 18+ restriction text, 12 flavor options on Bang King City (verified 12 `<option>`).

---

## 5. Templated / repetitive / likely machine-generated content

- **Product description skeleton (5/5 sampled)** is identical in structure and near-identical in phrasing: hero spec strip → 2 marketing paragraphs → "Műszaki adatok" table → "Fő jellemzők" with emoji bullets → "Ízek" → "Előnyök és hátrányok" (✅/⚠️) → "Kinek ajánljuk" → "A csomag tartalma" → "GYIK" → "Értékelés". The boilerplate transition sentences repeat verbatim: "A specifikációs táblában…" / "a mindennapi használhatóságot…", "Előnyök és hátrányok", "Kinek ajánljuk", "A csomag tartalma", "Nincs vélemény. Legyél te az első…". Evidence: `content_quality.py` repetition_score 30 on Airmez, 44 on category page.
- **Product "Értékelés" block** is an auto-authored verdict styled like a review; combined with "0 vélemény" it is confusing and could be mistaken for user reviews.
- **Blog template (5/5)** shares the same opening formula, the same exact compliance sentence, the same WHO link, and numbered "1./2./3./5./4." sections with terse fragments ("King térkép: King modellek. Ízváltás: ízváltás."), suggesting bulk AI generation without human editing. The nicotin article has broken section order and placeholder-like phrasing. No author voice, no dates of testing, no original data.
- **Metadata auto-truncation:** 10/116 titles end mid-word with `…` then `| Vapesio e-cigaretta webáruház` (e.g. `Nikotin 2% / 20 mg/ml: mit jelent a cím…`, `Bang King Triple 85K: három íz King old…`); 37/116 meta descriptions end `[…] — Vapesio` (e.g. `A vape nikotin 2% / 20 mg/ml a címke nikotinsűrűsége. N […] — Vapesio`). This is a clear bulk/template generation artefact, even though `metadata_template.py` rates site_risk low.
- **Descriptions with stock CTA / B2B keywords:** `/product/hiphop-e-hookan-80k` description "Vásárold meg… Rendelj most gyors szállítással!" (generic CTA); `/product/bang-king-twins-50k` description ends "OEM nagyker." (B2B jargon in a consumer meta description).
- **Brand suffix/casing:** product titles alternate `Vapesio - Magyarország` and `vapesio - Magyarország`; `/product/hiphop-e-hookan-80k` uses fullwidth `｜`.

---

## 6. Thin-content inventory (crawl `<300 words`, excluding account/cart artifacts)

`/adatvedelem` 140, `/aszf` 136, `/cikkek/page/5` 159, `/cookie-szabalyzat` 91, `/gyik` 207, `/kapcsolat` 61, `/partnereink` 115, `/product-category/airmez` 242, `/product-category/qqbang` 233, `/rolunk` 210, `/visszakuldes` 87. (37 total thin URLs including `/my-account?resz=*`, `/cart`, `/kedvencek`, `/rendeles-kovetes`, `/egyuttmukodes?lap=*`, `/cikkek/page/2` 372, `/cikkek/page/5` 159.)

Topical-coverage floors: homepage 500 (1,386 crawl — passes); service/legal/support pages 500–800 (all fail); product pages 300+ (Bang King City 75–93 words fails; hiphop ~244 words marginal, low density 0.084); blog 1,500 (only 2/5 sampled >1,000; `/bang-king-triple-85k` 211 words, `/nikotin-…` 248 words). Note word count is not a ranking factor, but these pages do not cover their topic.

---

## 7. Graded findings & fixes

### Critical
- **C1. Review schema contradicts visible page (Bang King City).** Remove/hide `AggregateRating`/`Review` JSON-LD until real, visible, verifiable reviews exist and the same count is displayed; investigate why only this URL injects it. Fix immediately (Google review-snippet policy / manual action risk; YMYL trust).
- **C2. Entity/trust vacuum.** Publish legal business name, registered address, tax/company number, phone, and a domain email (replace `hechunfang0329@gmail.com`); add `Organization` `contactPoint`/`sameAs`; reconcile `kelevape` Instagram, `+86` WhatsApp and Facebook page with the Vapesio brand. On a 18+ nicotine shop this is the dominant E-E-A-T defect.

### High
- **H1. Missing nicotine content/warning on product pages.** Add a per-variant nicotine strength (mg/ml and %), "nikotint tartalmaz" warning + "18 év alatt tilos" to every product template and the cart; remove "Nikotin: WHO". Add ingredients/PG-VG where known.
- **H2. No age gate.** Add a real 18+ confirmation (modal/cookie/edge rule) before product/listing access, with `noindex`/cookie-safe implementation; retain static labels.
- **H3. Delivery-time contradiction** (ASZF 1–3 days vs 5–10 days vs date range) and **return window contradiction** (7 vs 14 days). Reconcile all pages and meta descriptions.
- **H4. Thin blog/product pages.** Expand or consolidate `/bang-king-triple-85k`, `/nikotin-…`, `/product/bang-king-city-…`, category pages; 1,500-word blog floor not met; add original comparison data, photos, and tested measurements.
- **H5. Machine-generated article prose.** Rewrite fragment/telegram-style posts into edited Hungarian, fix section numbering/typos, add a visible named author with bio and one consistent citation policy.

### Medium
- **M1. Product template repetition.** Differentiate descriptions with per-model use observations and avoid identical skeleton sentences; replace the "Értékelés" pseudo-review block with a labelled "Összegzés" or remove.
- **M2. Automated metadata truncation.** Rewrite titles ≤60 chars and descriptions ≤155 chars without `…`/`[…] — Vapesio`; remove B2B "OEM nagyker" and generic "Rendelj most" CTAs.
- **M3. Author E-E-A-T.** Replace `admin` with a named author/editor, add author page/bio, visible byline, review process, and last-updated date.
- **M4. Missing H1** on `/rolunk`, `/gyik`, `/aszf`, `/adatvedelem`, `/visszakuldes`, `/cookie-szabalyzat`, `/rendeles-kovetes`; remove duplicate H1 on paginated `/cikkek` and `/shop?on_sale=1`.
- **M5. Tax/price transparency** wording "Az árak adót nem tartalmaznak" — confirm legal position and publish consistent gross-price statement.
- **M6. Duplicate title/description groups** from query params/pagination — self-canonical + `noindex,follow` on filtered/paginated variants, unique titles.

### Low
- **L1. Hyphen/casing consistency** in brand suffix (`Vapesio - Magyarország` vs lowercase `vapesio`), fullwidth `｜` in HIPHOP title.
- **L2. Homepage image alt: 43/43 missing** (content completeness/accessibility signal; not ranking-critical).
- **L3. Flavor names untranslated** (uppercase English lists on Airmez vs Hungarian elsewhere); localize for readers.
- **L4. Reused WHO citation** — add primary sources (e.g., regulator/EMA/WHO page specific to nicotine), date-stamp claims.

---

## 8. Candidate `titles-and-descriptions.csv` rows

See `findings/fixes/04-titles-and-descriptions.csv` (written) and `findings/content.json` for structured fields. Proposed copy keeps claims to what the fetched pages state; no invented health/price claims.

| URL | Current issue | Proposed title | Proposed description |
|---|---|---|---|
| `/` | 71-char title; brand-suffix echo | `Vapesio – eldobható vape webáruház | 18+` | `Eldobható vape és e-cigaretta készülékek EU raktárból, utánvéttel. 18+ termékek. Nézd meg a készülékeket és a rendelési szabályokat.` |
| `/product/bang-king-twins-50k` | H1 spec dump; desc "OEM nagyker" | `Bang King Twins 50K – 2 íz, 56 ml, 650 mAh` | `Bang King Twins 50K: két külön tartály, 56 ml e-liquid, 650 mAh Type-C akku, 1,0 Ω mesh. 18+, utánvét.` |
| `/product/airmez-exclusive-12-in-1-300k-puffs` | title >60; casing | `Airmez Exclusive 12-in-1 300K – 90 ml, LED` | `Airmez Exclusive 12 az 1-ben: 300 000 slukk, 90 ml, 650 mAh Type-C, LED kijelző. 18+ termék, utánvét.` |
| `/product/hiphop-e-hookan-80k` | fullwidth `｜`; generic CTA desc | `HIPHOP E-HOOKAH 80K – 80 000 slukk vape` | `HIPHOP E-HOOKAH 80K: kb. 80 000 slukk, Type-C újratölthető, e-hookah élmény. 18+, EU raktárból, utánvéttel.` |
| `/product/merry-mi-kitty-s-40000-puffs` | "7 napos" contradiction | `Merry Mi Kitty S 40000 Puffs – 24 ml, 11 íz` | `Merry Mi Kitty S 40000 Puffs: 24 ml e-liquid, 650 mAh, 11 íz, 40 000 slukk. 18+ termék, EU raktár, utánvét.` |
| `/product/bang-king-city-50000-puffs-ketizu-e-cigaretta` | 43-char title; no nicotine info; schema mismatch | `Bang King City 50K – 2 íz, 45 ml, 12 variáns` | `Bang King City 50K: két íz, 45 ml, 650 mAh, állítható légáram, 12 ízváltozat. 18+ termék, utánvét.` |
| `/nikotin-2-20-mg-ml-mit-jelent-a-cimken` | title `…`; desc `[…]` | `Nikotin 2% / 20 mg/ml: mit jelent a címkén?` | `A 2% és a 20 mg/ml ugyanaz a nikotinkoncentráció. Mit jelent a címkén, mit nem ígér, és mit nézz a terméklapon. 18+.` |
| `/eldobhato-vape-nem-ad-gozt` | title `…`; desc long | `Eldobható vape nem ad gőzt: 3 ok és teendő` | `Villog, némul vagy hörög? Nézd meg a három jelet, mit ne tegyél, és mikor szólj a boltnak fotóval 48 órán belül. 18+.` |
| `/bang-king-triple-85k` | 211-word thin article; title `…` | `Bang King Triple 85K: 3 íz a King vonalban` | `Bang King Triple 85K: három íz, kb. 85 000 slukk. Nem azonos a Bang Leader 85K-val – itt a különbség. 18+.` |
| `/rolunk` | missing H1; thin | `Rólunk – Vapesio e-cigaretta webáruház` | `Kik vagyunk, honnan szállítunk, hogyan fizetsz utánvéttel, és miért 18+ a Vapesio webáruház. Szállítás 5–10 nap, 44 000 Ft felett ingyen.` |
| `/gyik` | missing H1; thin; 69-char desc | `GYIK – rendelés, szállítás, 18+ | Vapesio` | `Válaszok a rendelésre, utánvétre, 5–10 napos szállításra, 44 000 Ft feletti ingyenes szállításra és a 18+ szabályra.` |

---

## 9. Recommended order

1. Remove the contradictory AggregateRating/Review schema on Bang King City today (C1).
2. Fix legal entity/contact data and email, unify social/WhatsApp identity (C2).
3. Add per-product nicotine + warning and a real 18+ gate (H1–H2).
4. Reconcile delivery/return/tax text across ASZF, GYIK, Rólunk, product and meta (H3).
5. Expand thin pages and rewrite machine-styled posts; assign named authors (H4–H5, M3).
6. Replace auto-truncated titles/descriptions with the CSV proposals (M2, M6).
