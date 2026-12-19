# SEO Cluster Audit — vapesio.com (Audit Mode)

- **Date:** 2026-12-15
- **Target:** https://vapesio.com — Hungarian WooCommerce disposable-vape shop (18+)
- **Mode:** Audit Mode (bounded pass; no O(N²) pairwise SERP matrix)
- **Inputs:** `raw/keyword-discovery.json` (75 keywords, 29 questions, `cannibalization_candidates: []`, `data_source: unmeasured_discovery`), `raw/crawl-summary.json` (120/384 URLs crawled, 106 blog posts in `post-sitemap.xml`), `raw/homepage.html`, `raw/pages/*.json`, `raw/post-sitemap.xml`, `raw/product-sitemap.xml`
- **Live SERP observation:** 11 WebSearch queries (within 8–12 cap), 2026-12-15. WebFetch to competitor domains was blocked by domain-verification, so competitor facts below come from WebSearch result titles/snippets/summaries only.
- **Metric policy (zero-paid-tool fallback):** `search_volume`, `difficulty_score`, `current_position`, `current_ranking` are **`null` for every row** — no volumes, KD scores or rankings are invented. `est_difficulty` and `opportunity` are qualitative inferences from top-10 SERP composition observed via WebSearch.
- **Language note:** the 75-word discovery set contains many EN/JA/Eliquis autocomplete artifacts. This analysis uses the Hungarian subset as the core, and WebSearch was used to add Hungarian SERP observations. Queries marked `(observed)` were checked via WebSearch; others are grounded in the discovery corpus / site content.
- **SERP-feature caveat:** WebSearch does not expose live Google.hu PAA boxes, shopping units or rich-result flags. All question rows are therefore labelled **question-mining fallback**; `serp_features` in the JSON records *observed result types*, not confirmed SERP features.

---

## 0. Site corpus snapshot (what exists today)

| Area | Observed |
|---|---|
| Commercial pages | `/shop`, `/product-category/eldobhato` (466w, H1 "Eldobható"), brand categories `bang`, `airmez`, `qqbang`, sub-categories by puff count (`puff-9-20` … `puff-80`), brand landing pages `/marka/*` |
| Blog | 106 post URLs; index `/cikkek` (5 paginated pages, same title/H1 on `/cikkek`, `/page/2`, `/page/5`); sitemap-referenced archives `/category/akciok`, `/category/osszehasonlitas`, `/category/utmutatok`, `/category/uncategorized` |
| Blog themes already strong | Product-vs-product comparisons (Bang Leader / Stoll / King / Blaze / QQBang / Airmez), puff-count and chamber choice, budget tiers, usage troubleshooting (no vapour, leaking, battery vs liquid, Type-C charging, storage, flavour switching), nicotine label decoding, ordering/COD/shipping/returns/18+/invoice/wholesale |
| Key support pages | `/gyik` (207 words, 10 Q&A, **no H1**), `/visszakuldes`, `/aszf`, `/adatvedelem`, `/szamlitas`-type posts (`/18-szamla-es-afa-mit-kerdeznek-a-kuszobon`), `/vape-rendeles-magyarorszag`, `/eldobhato-vape-rendeles-budapestre`, `/eldobhato-vape-debrecen`, `/eldobhato-vape-szeged` |
| Gaps visible in corpus | `folyadék` appears in **0** files; `egészség` 0; `korhatár` 0; `legális`/`törvény` 0; `pod rendszer` 1; `webshop` 4 files vs `webáruház` 13; no liquid / pod / health / legal-status / Budapest-shop page |
| Technical signals relevant to clustering | 37 thin pages (<300 words); 145 broken internal links (incl. 404s `/bang-leader-stoll-120k-300k-350k`, `/qq-bang-100-120-150-180`, `/utanvetes-vape-a-futarnal`, `/cdn-cgi/l/email-protection`); duplicate titles/H1 on paginated `/cikkek`, `/shop` + `/shop?on_sale=1`, `/my-account?resz=*`, `/egyuttmukodes?lap=*`; Product schema on 19/40 crawled product pages; GYIK delivery time (5–10 days) conflicts with ÁSZF claim (1–3 days) reported in SERP snapshot |
| Compliance note (external) | WebSearch results cite 2012. évi CXXXIV. törvény, NAV and SZTFH: Hungarian e-cigarette retail is confined to Nemzeti Dohánybolt, flavoured products are banned, and distance sale is not an authorised channel; NAV/SZTFH have fined illegal distributors. vapesio.com's own model is EU-warehouse → HU courier with COD. Any content targeting legal/health queries must be factually accurate and legally reviewed; do not make unverifiable "legális" claims. |

---

## 1. Keyword Opportunity Table (23 rows, Hungarian-first)

> `SV / KD / Pos` = `null` for all rows (unmeasured; no paid tools). "Existing page?" = whether a page currently targets the query (crawl-verified). SERP observation = result types seen in WebSearch (2026-12-15), not a live Google.hu feature report.

| # | Keyword | Cluster | Intent | Est. difficulty | Opportunity | SV | KD | Pos | Existing page? | SERP observation | Recommended action | Target URL |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | e-cigaretta webáruház | core-commercial | Commercial | Med | High | null | null | null | Partial — homepage title "Magyar e-cigaretta webáruház"; `/shop` | Brand-domain webshops + product pages (relxmagyarorszag.com, voopoomagyarorszag.com, elfbarmagyarorszag.net, lostvapebudapest.com) | Strengthen `/shop` title/H1 and add a 150–250w category intro with the exact head term; link home → shop | `/shop` |
| 2 | e-cigaretta webshop | core-commercial | Commercial | Low-Med | Med-High | null | null | null | Partial — site uses "webáruház", rarely "webshop" | WebSearch returned mostly foreign/wholesale shops → thin Hungarian-language competition (verify on Google.hu) | Add "webshop" synonym to `/shop` title/meta/intro; do not create a duplicate page | `/shop` |
| 3 | e-cigaretta bolt | core-commercial | Commercial | Med | High | null | null | null | Partial — `/shop` title "E-cigaretta bolt", H1 is just "Shop" | Mix of shop pages and beginner guides (lukvape.com) | Rewrite H1 to "E-cigaretta bolt – eldobható vape katalógus"; add category intro and FAQ block | `/shop` |
| 4 | e-cigaretta bolt Budapest | local-budapest | Commercial | Med | Med-High | null | null | null | No dedicated page (only a delivery article) | Guide (lukvape.com), local-brand shop (lostvapebudapest.com), forum thread (vaperina.cc) | Expand Budapest landing into an honest local answer: no physical shop, EU warehouse, courier + utánvét, 18+ check; add FAQ | `/eldobhato-vape-rendeles-budapestre` |
| 5 | e-cigaretta budapest | local-budapest | Commercial | Med | Med | null | null | null | Partial — delivery article only | Same as #4 | Same landing; add internal link from `/shop` and footer | `/eldobhato-vape-rendeles-budapestre` |
| 6 | e-cigaretta rendelés | ordering-cod | Transactional | Med | High | null | null | null | Yes — `/vape-rendeles-magyarorszag`, `/gyik`, ordering blog posts | Mixed shops + info pages | Make `/vape-rendeles-magyarorszag` the ordering pillar; fix 404 `/utanvetes-vape-a-futarnal`; link all ordering spokes to it | `/vape-rendeles-magyarorszag` |
| 7 | e-cigaretta Magyarország | core-commercial | Commercial | Med | Med | null | null | null | Partial — homepage/shop | Shops + legal/news pages | Add a homepage entity block ("Magyarországon … EU raktárból, utánvéttel"); link to GYIK/legal FAQ | `/` |
| 8 | utánvétes vape (utánvét) | ordering-cod | Transactional | Low-Med | Med | null | null | null | Yes — dedicated post + GYIK + 11 crawled files mention utánvét | Mixed shops; COD is a common HU ask | Keep COD as the primary USP above the fold; add FAQPage schema to `/gyik`; reconcile 5–10 nap vs 1–3 nap delivery claim | `/utanvetes-vape-a-penz-a-futarnal-esedekes-nem-a-kosarnal` |
| 9 | eldobható vape / eldobható e-cigaretta | core-commercial | Commercial | Med | Med | null | null | null | Yes — `/product-category/eldobhato`, homepage | Brand-domain product pages dominate | Add 200+w buying intro + links to brand pages and decision hub on the category page; keep one canonical term per page | `/product-category/eldobhato` |
| 10 | e-cigaretta készülék | liquid-pod | Commercial / Info | Med | Med | null | null | null | No dedicated page; closest is `/product-category/eldobhato` | Brand shop device pages | Add "készülék" synonym in category copy; create a "készüléktípusok" comparison (eldobható vs pod) linking to the category | `/product-category/eldobhato` |
| 11 | e-cigaretta folyadék | liquid-pod | Info / Commercial | Med | Low-Med | null | null | null | No — `folyadék` appears in 0 crawled files | E-liquid product pages (10 ml nic salts, 60 ml shortfill) | Business fit is low (no liquids in catalogue). Publish an explainer: "Eldobható vape-hoz nem kell külön folyadék" and link to devices; only build a liquid section if the catalogue expands | New article under `/cikkek` |
| 12 | e-liquid | liquid-pod | Info / Commercial | Med | Low-Med | null | null | null | No dedicated page (blog mentions only) | E-liquid/nic-salt product pages | Same bridge article as #11; avoid targeting unless liquids are sold | New article under `/cikkek` |
| 13 | pod rendszer | liquid-pod | Info / Commercial | Med | Med | null | null | null | No — 1 mention; "pod" described only as "nem utántölthető" in one guide | International pod-kit pages (no strong HU ranking page observed) | Create "Pod rendszer vagy eldobható vape?" comparison; link bidirectionally with `/eldobhato-e-cigaretta-vagy-vape` | New article under `/cikkek` |
| 14 | e-cigaretta tilos | legal-18 | Informational | Med | Med (traffic, compliance risk) | null | null | null | No | Legal/authority pages (jogtar.hu, NAV, news) | Publish a **legally reviewed** factual status page (2012. évi CXXXIV. tv., 18+, trafik-only retail, NAV/SZTFH enforcement). Do not claim the shop is "legális" without factual basis; flag the EU-warehouse model conflict to the owner before publishing | `/gyik` or new legal FAQ page |
| 15 | e-cigaretta 18 év alatt / korhatár | legal-18 | Informational | Low-Med | Med | null | null | null | Partial — GYIK "Csak 18 éven felüliek", "18+" on 26 crawled files | FAQ/legal pages | Add FAQPage schema to `/gyik`; create "18+ rendelés: hogyan ellenőriz a futár?" article; add visible 18+ notice on `/shop` | `/gyik` |
| 16 | e-cigaretta egészségügyi hatásai | health-nicotine | Informational (YMYL) | High | Low-Med | null | null | null | No — only one-line disclaimers (`egészség` 0 files) | Health authority/medical sites (WHO, MSD, cardiology) | Optional cited explainer with authoritative sources (WHO / NNGYK); no marketing claims; needs named reviewer. Low conversion, trust/E-E-A-T value only | New article (YMYL review) |
| 17 | e-cigaretta leszokás | health-nicotine | Informational (YMYL) | Med | Low-Med | null | null | null | No — only "nem leszoktató szer" disclaimers | Health sites | Same as #16; note the site already correctly states it is not a cessation product — keep that language consistent | New article (YMYL review) |
| 18 | nikotin 2% / 20 mg/ml | usage-troubleshooting | Informational | Low | Low (covered) | null | null | null | Yes — `/nikotin-2-20-mg-ml-mit-jelent-a-cimken` | Info/shop pages | Maintain; add FAQ block and internal links from product pages; keep "nem leszokási program" wording | `/nikotin-2-20-mg-ml-mit-jelent-a-cimken` |
| 19 | meddig tart az eldobható vape | usage-troubleshooting | Informational | Low | Low (covered, overlapping) | null | null | null | Yes — two overlapping posts | Info/shop pages | Consolidate `/meddig-tart-az-eldobhato-vape` and `/meddig-tart-az-eldobhato-vape-a-cimke-k-ja-utan`; 301 + merge unique content | `/meddig-tart-az-eldobhato-vape` |
| 20 | Stoll 300K vagy 350K / melyik Stoll | selection-comparison | Commercial | Low-Med | Med | null | null | null | Yes — Stoll comparison posts + brand page `/marka/bang-king` | Shops + user questions | Build one Stoll comparison hub; pick canonical per query; link product pages ↔ hub; merge/repoint near-duplicate Stoll posts | `/bang-terkep-leader-blaze-king-stoll` |
| 21 | eldobható vape ár | selection-comparison | Commercial / Info | Low-Med | Med | null | null | null | Yes — `/eldobhato-vape-ar-slukk-ar-ertek-rangsor` + cheap-vape post | Shops, price lists | Add a maintained price-per-puff table; link from category; keep one pricing page canonical | `/eldobhato-vape-ar-slukk-ar-ertek-rangsor` |
| 22 | elfbar | excluded | Navigational | High | Excluded | null | null | null | No | Brand-domain shops + NAV news (Elf Bar named as illegal to distribute in HU) | Do **not** target: not in assortment, and HU distribution is illegal per NAV/SZTFH. No brand page, no comparison page | none |
| 23 | e-liquide mania / e-liquidbolt | excluded | Navigational | — | Excluded | null | null | null | No | Competitor/navigational noise from international autocomplete | Remove from keyword set; do not cluster (navigational) | none |

---

## 2. PAA / Question Queries (Hungarian)

**Data source:** `question_mining_fallback` (WebSearch does not expose live Google.hu PAA boxes; questions are inferred from HU autocomplete seeds, observed SERP titles/forum threads, and site content). `source_type`: `autocomplete_or_forum` where a discovery seed or forum/SERP thread exists, otherwise `inferred_question`.

| # | Question (HU) | source_type | Intent | Funnel | Answered on site? | Target URL | serp_format |
|---|---|---|---|---|---|---|---|
| 1 | 18 év alatt lehet e-cigarettát venni? | inferred_question | Informational | TOFU | Partial — GYIK only | `/gyik` | FAQ page / short answer |
| 2 | Tilos az e-cigaretta Magyarországon? | autocomplete_or_forum (`e cigaretta tilos` seed + legal SERP) | Informational | TOFU | No | New legal FAQ | FAQ / news explainer |
| 3 | Legális eldobható vape rendelése Magyarországon? | inferred_question | Informational | MOFU | No | New legal FAQ | FAQ / explainer |
| 4 | Honnan lehet e-cigarettát rendelni Magyarországon? | autocomplete_or_forum (`e cigaretta rendelés` seed) | Commercial | MOFU | Yes — ordering pillar | `/vape-rendeles-magyarorszag` | List + guide |
| 5 | Káros az e-cigaretta? / Veszélyes a vape? | inferred_question | Informational | TOFU | No | New health explainer | Article (cited) |
| 6 | Mennyi nikotin van egy eldobható vape-ban? | autocomplete_or_forum (nicotine discovery seeds) | Informational | MOFU | Partial — label article | `/nikotin-2-20-mg-ml-mit-jelent-a-cimken` | Article / table |
| 7 | Segít az e-cigaretta a leszokásban? | inferred_question | Informational | MOFU | No ("nem leszoktató szer" only) | New health explainer | Article (cited) |
| 8 | Melyik Stoll a legjobb? | inferred_question | Commercial | MOFU | Yes — multiple Stoll posts | `/bang-terkep-leader-blaze-king-stoll` | Comparison |
| 9 | Stoll 300K vagy 350K? | inferred_question | Commercial | BOFU | Yes | `/bang-leader-stoll-300k-melyiket` | Comparison |
| 10 | Hány kamra kell: 2, 6 vagy 8? | inferred_question | Commercial | MOFU | Yes | `/2-6-vagy-8-kamra-melyik-stollt-vedd` | Guide |
| 11 | Bang Leader vagy Bang King? | inferred_question | Commercial | MOFU | Yes | `/bang-leader-vagy-king-legend-blaze-vapesio` | Comparison |
| 12 | Mennyi ideig tart egy eldobható vape? | inferred_question | Informational | MOFU | Yes (2 overlapping posts) | `/meddig-tart-az-eldobhato-vape` | Guide |
| 13 | Melyik vape a legjobb kezdőnek? | inferred_question | Commercial | MOFU | Partial | `/elso-nap-eldobhato-vape` | Guide |
| 14 | Eldobható vape vagy pod rendszer? | autocomplete_or_forum (`pod rendszer` seed) | Info / Commercial | MOFU | Partial — one guide mentions pods | `/eldobhato-e-cigaretta-vagy-vape` | Comparison |
| 15 | Kell folyadék az eldobható vape-hoz? | autocomplete_or_forum (`e-cigaretta folyadék` seed) | Informational | MOFU | No (implicit in guide) | New bridge article | Short explainer |
| 16 | Van utánvét? | inferred_question | Transactional | BOFU | Yes | `/gyik` | FAQ |
| 17 | Mennyi a szállítási díj? | inferred_question | Transactional | BOFU | Yes — GYIK + post | `/szallitas-3-300-ft-vagy-ingyen-a-44-000-ft-kuszob` | FAQ |
| 18 | Hány nap alatt érkezik a csomag? | inferred_question | Transactional | BOFU | Yes, but **contradictory** (5–10 vs 1–3 days) | `/gyik` | FAQ — fix source of truth |
| 19 | Mi történik, ha nem veszem át a csomagot? | inferred_question | Transactional | BOFU | Yes | `/utanvet-visszautasitas-mi-tortenik-ha-nem-veszed-at` | FAQ / policy |
| 20 | Diszkrét a csomagolás? | inferred_question | Transactional | BOFU | Yes | `/diszkret-csomagolas-mit-lat-a-futar` | FAQ / policy |
| 21 | Hogyan ellenőrzi a futár a 18 évet? | inferred_question | Informational | BOFU | Partial | `/18-szamla-es-afa-mit-kerdeznek-a-kuszobon` | FAQ |
| 22 | Eredeti a termék? | inferred_question | Informational | BOFU | Yes — GYIK | `/gyik` | FAQ |

---

## 3. Competitor Snapshot (2–3 Hungarian competitors)

**Selection method:** real organic results appearing in the WebSearch snapshots for the category/local queries `e-cigaretta webáruház Magyarország eldobható vape` and `eldobható vape e-cigaretta bolt Budapest utánvét` (2026-12-15). Evidence is SERP title/snippet/summary only (WebFetch blocked). Also observed but not profiled: `voopoomagyarorszag.com`, `elfbarmagyarorszag.net`, `vapeliquidmagyarorszag.com`, `vozolelektromoscigaretta.com` (same brand-domain pattern as relxmagyarorszag.com), `lostvapebudapest.com`, `greenvapeshop.com`, `nemzeti-dohanybolt.com`, and forum `vaperina.cc`.

| Dimension | **Vapesio** (target, crawl data) | **VapeHu — vapzr.com** | **relxmagyarorszag.com** (brand-domain cluster) | **LukVape — lukvape.com** |
|---|---|---|---|---|
| Positioning | Disposable-only HU web shop (Bang, Airmez, QQBang, Merry Mi, Solaris, HipHop), EU warehouse, COD | "TPD-kompatibilis" disposable + e-cig shop; tobacco-flavour only, 20 mg; registered Budapest address (1117 Budapest, Vasút u. 45.) | Brand-named HU-language shops for disposable vape + 10 ml nic-salt e-liquids (RELX/ELFBAR/VOOPOO/VOZOL domains) | Content/guide site for "e cigi bolt" buying-intent; explains HU legal reality (trafik-only retail, no vape-only shops) |
| Landing pages | `/shop`, disposable category, puff sub-categories, 5 brand pages, Budapest/Debrecen/Szeged delivery pages | `/shop`, `/rolunk`, `/hasznalati-feltetelek` | Product pages for Geek Bar, FUMOT, WALA POP, LAVIE, Vaporesso, Elf Bar; e-liquid/nic-salt pages | Guide landings: `e-cigi-bolt-budapest-utmutato`, `e-cigi-bolt-utmutato-kezdoknek` |
| Content depth | Very deep (106 posts) but 37 thin pages <300w and heavy product-comparison focus | Landing/about/terms only observed in SERP; no blog observed | Product pages (machine-translated copy); no editorial depth observed | Guide-style long-form; owns the Budapest beginner query in the observed SERP |
| Proof / trust | 18+, original product statement, GYIK, 48h claims; **no third-party reviews found**; site itself notes "öt csillag, nulla vélemény" | Physical Budapest address + company/terms pages = strongest trust signal in the set | No company/legal info surfaced in snippets; brand-imitation domains; copy quality red flags | Editorial tone, legal context; not a shop |
| Schema / tech | Organization, WebSite, WebPage, BreadcrumbList, CollectionPage, ImageObject; Product schema on 19/40 crawled product pages; paginated duplicate titles | Not observable from SERP | Not observable from SERP | Not observable from SERP |
| Tools / assets | No calculator, no reviews, no category buying intro, no comparison table page; GYIK has no H1 and no FAQ schema | Terms/compliance page as the trust asset | Price-cluster listings (Ft 3.4k–7.9k) | Beginner guides + local answer |
| Pricing / shipping clarity | 3 300 Ft under 44 000 Ft, free above; COD only; min 2 items; delivery time inconsistent (5–10 vs 1–3 days) | COD only; free over 42 222 Ft; 2–5 working days | Prices in HUF, some shared "discount" prices across sites; unclear shipping | N/A (content) |
| Legal / compliance stance | EU warehouse → HU; COD; 18+ stated | Explicitly "TPD-kompatibilis", tobacco flavour only, registered address | Brand-named stores with plausible but grey-market signals | Explains HU rules; no sales |

**Read-through:** Vapesio has by far the deepest content moat, but it is almost entirely bottom-funnel product/usage content. Competitors win the head commercial/local queries through (a) exact-match landing titles (VapeHu, brand-domain shops) and (b) honest, legally-aware guide content (LukVape, plus forum threads). The biggest exploitable gap is a small number of accurate, well-linked hub pages (shop, category, GYIK, Budapest, legal/18+) plus one liquid/pod bridge cluster.

---

## 4. Content Gap Matrix (prioritized)

| # | Topic / gap | gap_type | Funnel | Why it matters | Recommended format | Priority | Effort |
|---|---|---|---|---|---|---|---|
| 1 | `/shop` positioning: H1 "Shop", no buying intro; `/product-category/eldobhato` is 466w with H1 "Eldobható" | commercial_page_weak | BOFU/MOFU | Head terms `e-cigaretta bolt`, `e-cigaretta webáruház`, `e-cigaretta webshop` land on these pages | Rewrite H1/title + 150–250w intro + FAQ block + links to decision hub and brand pages | High | Low |
| 2 | Budapest/local intent: delivery article exists but no "bolt Budapest" answer | local_intent_gap | MOFU/BOFU | SERP has a guide, a local shop and a forum thread; site's EU-warehouse story is a legitimate differentiator | Expand `/eldobhato-vape-rendeles-budapestre` into the local hub with FAQ ("van fizikai bolt?", "hogy jön a futár?", "utánvét") | High | Low |
| 3 | GYIK defects: no H1, 207w, no FAQPage schema, contradictory delivery time (5–10 vs 1–3 days), nav via `/egyuttmukodes?lap=gyik` | trust_and_schema_gap | BOFU | GYIK is the page every COD/18+ question should resolve to; conflict undermines YMYL trust | Add H1, FAQPage schema, single source of truth for delivery time, fix duplicate `/egyuttmukodes?lap=` URLs | High | Low |
| 4 | Legal / 18+ content: `e-cigaretta tilos`, "honnan rendelhető", "legális-e" — 0 pages | compliance_yMYL_gap | TOFU/MOFU | High-interest legal queries; competitors (NAV/news/legal sites) own the SERP; site currently has no answer | Legally reviewed FAQ/explainer citing 2012. évi CXXXIV. tv. and NAV/SZTFH; must reconcile with the EU-warehouse business model — owner sign-off required | High | Med |
| 5 | Liquid / pod / device bridge: `folyadék` 0 files, `pod rendszer` 1 mention | adjacent_category_gap | MOFU | Queries exist (`e-cigaretta folyadék`, `e-liquid`, `pod rendszer`, `e-cigaretta készülék`) but catalogue has no liquids/pods; pure commercial build is poor fit | One bridge cluster ("Eldobható vape vs pod vs liquid") that explains disposable needs no liquid and routes to disposable categories | Med | Med |
| 6 | Health / nicotine content: only disclaimer lines; `egészség` 0 files | YMYL_gap | TOFU | Needed for trust, not conversion; risk of false claims if done carelessly | Optional cited explainer (WHO/NNGYK), named reviewer, no marketing claims; link from product/legal pages | Low-Med | Med |
| 7 | Decision hub / pillar page: 106 posts exist, but `/cikkek` is a flat paginated list with duplicate title/H1 and no pillar entry points | hub_spoke_gap | MOFU | Users and crawlers have no single "start here" page; link equity is spread across thin comparison posts | Build 2–3 pillar pages (selection, usage, ordering) linking existing posts; fix pagination titles; link pillars from `/shop` and category pages | High | Med |
| 8 | Cannibalization clusters: duplicate Stoll / Bang Leader 450K / meddig tart / ordering topics (see §5) | cannibalization | MOFU | Splits ranking signals on identical queries | Verify with GSC query overlap; merge + 301 near-duplicates; pick one canonical per query | Med | Med |
| 9 | Broken internal links to cluster posts: 145 broken links incl. `/utanvetes-vape-a-futarnal`, `/qq-bang-100-120-150-180`, `/bang-leader-stoll-120k-300k-350k` (404) | link_health | — | Breaks the planned hub↔spoke graph | Fix links or 301 to current slugs; exclude `/cdn-cgi/l/email-protection` from link audit | Med | Low |
| 10 | Third-party proof: no reviews found; site itself flags "öt csillag, nulla vélemény" | trust_proof_gap | BOFU | Review/experience signals are a stated E-E-A-T gap and a differentiator vs brand-domain shops | Collect verified reviews (post-delivery email), add review section; only mark up schema if genuine | Med | Med |
| 11 | Price-per-puff / product-data table: two pricing posts but no maintained comparison table | tool_asset_gap | MOFU | Matches `eldobható vape ár` and "melyik éri meg" intent | Maintained comparison table (device, puffs, ml, mAh, price, Ft/1000 puff) linked from category | Low-Med | Low |
| 12 | `elfbar` / illegal-brand queries | excluded_due_to_compliance | — | Huge brand demand but product is not stocked and NAV names such disposables as illegal to distribute in HU | Do not publish brand/comparison pages; no action | — | — |

---

## 5. Hub-and-Spoke Cluster Proposal (blog + pillar signals exist)

Signals: 106 posts, blog archives (`akciok`, `osszehasonlitas`, `utmutatok`), brand/category landing pages, multiple regional delivery pages. The blog is large but flat; the proposal below consolidates it into 4 clusters. Word counts are **topical-coverage floors**, not ranking targets (pillar 2500–4000, spoke 1200–1800). Existing posts average ~350–800 words, so the work is expansion/consolidation, not new thin posts.

### Cluster A — "Eldobható vape választás" (commercial)
- **Pillar (new or upgraded):** `/melyik-eldobhato-vape-dontesi-terkep-a-vapesion` → 2500w+ decision guide; links to all spokes and `/product-category/eldobhato`, `/marka/*`.
- **Spokes:** `/mekkora-eldobhato-vape-kell`, `/iztipusok-jeges-gyumcs-edes-hogyan-valassz`, `/2-6-vagy-8-kamra-melyik-stollt-vedd`, `/bang-terkep-leader-blaze-king-stoll`, `/eldobhato-vape-ar-slukk-ar-ertek-rangsor`.
- **Commercial endpoints:** `/product-category/eldobhato`, `/product-category/bang`, `/product-category/airmez`, `/product-category/qqbang`.

### Cluster B — "Használat és hibaelhárítás" (informational → product support)
- **Pillar (new/upgraded):** "Eldobható vape használati útmutató" (can absorb `/eldobhato-e-cigaretta-vagy-vape` context) — links to every troubleshooting post.
- **Spokes:** `/eldobhato-vape-nem-ad-gozt`, `/eldobhato-vape-szivarog`, `/telep-vagy-liquid-fogy-el-eldobhato-vape-vapesio`, `/type-c-toltes-eldobhato-vape`, `/vape-tarolas-fagyvedelem`, `/vape-izvaltas-gombbal`, `/elso-nap-eldobhato-vape`, `/meddig-tart-az-eldobhato-vape`.
- **Consolidation:** merge `/meddig-tart-az-eldobhato-vape-a-cimke-k-ja-utan` into the canonical post.

### Cluster C — "Rendelés, szállítás, utánvét, 18+" (transactional / trust)
- **Pillar (upgrade):** `/vape-rendeles-magyarorszag` — make it the ordering hub; link to `/gyik` and all policy posts.
- **Spokes:** `/utanvetes-vape-a-penz-a-futarnal-esedekes-nem-a-kosarnal`, `/utanvet-visszautasitas-mi-tortenik-ha-nem-veszed-at`, `/szallitas-3-300-ft-vagy-ingyen-a-44-000-ft-kuszob`, `/eu-raktarbol-magyarorszagra-mennyi-ido-mennyi-a-szallitas`, `/elorendeles-mennyi-ido-es-lehet-e-lemondani`, `/diszkret-csomagolas-mit-lat-a-futar`, `/18-szamla-es-afa-mit-kerdeznek-a-kuszobon`, `/reklamacio-48-ora-serult-vagy-hianyos-csomag`, `/rendeleskovetes-hol-nezed-a-statuszt`, plus Budapest/Debrecen/Szeged delivery pages.
- **Trust rule:** one canonical statement of delivery time shared by `/gyik`, `/aszf` and all spokes. Fix the 5–10 vs 1–3 day conflict before expanding this cluster.

### Cluster D — "E-cigaretta alapok Magyarországon" (new, TOFU — optional, compliance-gated)
- **Pillar:** "E-cigaretta Magyarországon: szabályok, 18+, típusok" (legally + medically reviewed).
- **Spokes:** 18+/courier ID check, legal status (2012. évi CXXXIV. tv.), pod vs disposable, "kell-e folyadék", nicotine label guide (reuse `/nikotin-2-20-mg-ml-mit-jelent-a-cimken`).
- **Gate:** do not publish until the legal status of the EU-warehouse/COD model is reconciled with the content; health content needs citations and a named reviewer.

### Internal-link rules (planned)
- Every spoke links **up** to its pillar and the pillar links **down** to every spoke (bidirectional, mandatory).
- Every spoke also links to **≥3** incoming links: 1 from pillar, 1 from a sibling spoke, 1 from a commercial page (`/shop`, category, or product page).
- All 4 pillars are linked from `/cikkek` (replace flat pagination-first layout with cluster blocks), `/shop` intro, and GYIK where relevant.
- No orphan pages: every new/edited post must be reachable from `/cikkek` and at least one pillar.
- Commercial pages (categories/brands/products) link **to** their relevant pillar/spoke but spokes should not pass link equity to 40 products equally — limit product links to 3–5 contextual ones.

### Cannibalization check (manual candidates — verify with GSC query overlap)
Discovery output had `cannibalization_candidates: []`, but title/URL scan shows likely overlaps:
- `meddig-tart-az-eldobhato-vape` vs `meddig-tart-az-eldobhato-vape-a-cimke-k-ja-utan`
- `bang-leader-stoll-300k-melyiket` vs `bang-leader-stoll-120k-300k-vagy-350k` (+ 404 `/bang-leader-stoll-120k-300k-350k`)
- `450k-vape-bang-leader` vs `450k-megeri-e-mikor-a-bang-leader-450k` vs `bang-leader-450k-15-iz-450-000-slukk-kinek-erdemes` vs `leader-450k-vs-stoll-350k-15-iz-vagy-8-kamra-vapesio`
- `vape-rendeles-magyarorszag` vs `eldobhato-vape-vasarlas-magyarorszagon-hol-kezdd`
- `elorendeles-nincs-raktaron` vs `elorendeles-mennyi-ido-es-lehet-e-lemondani` vs `elorendeles-vagy-keszlet-melyiket-pipald`
- `iz-csaladok-eldobhato-vape` vs `iztipusok-jeges-gyumcs-edes-hogyan-valassz`
- Duplicate title/H1 groups: `/cikkek` + `/cikkek/page/2` + `/cikkek/page/5`, `/shop` + `/shop?on_sale=1`, `/my-account?resz=*`, `/egyuttmukodes?lap=*`

**Action:** for each group, confirm in GSC which URL gets impressions for the shared query; keep one canonical, 301 the rest, and merge unique sections. Do not merge before checking, because several pairs differ in intent (e.g., gift-threshold post vs shipping-fee post).

---

## 6. Assumptions / limits / pre-delivery checks

- [x] WebSearches: 11 (cap 8–12); no pairwise keyword matrix; no paid-tool metrics used.
- [x] `search_volume`, `difficulty_score`, `current_position`, `current_ranking` are `null` everywhere; no numeric difficulty invented. `est_difficulty` is a qualitative label from observed SERP composition.
- [x] PAA is question-mining fallback and labelled as such; no live Google.hu PAA box was observable through WebSearch.
- [x] Hungarian terms prioritised; English/Japanese/Eliquis autocomplete noise excluded (`elfbar` and `e-liquide mania`/`e-liquidbolt` listed as excluded navigational/legal-risk).
- [x] No two recommended primary keywords share the same URL without a distinct canonical intent (rows 3 vs 1–2 share `/shop` — treat as one page with synonyms, not separate posts; rows 4–5 share the Budapest landing).
- [x] Competitor snapshot uses SERP-snippet evidence only because WebFetch was blocked; verify competitor facts on-site before quoting them externally.
- [x] WebSearch is a US-based proxy — Hungarian SERP composition should be validated with Google.hu and GSC data before locking priorities.
- **Risk to flag to owner:** the site's EU-warehouse, COD, flavoured-disposable model conflicts with Hungarian rules cited in the WebSearch results (trafik-only retail, flavoured products banned, distance sale not authorised, NAV/SZTFH fines). Content on legal/health queries must not assert legality; get owner/legal sign-off before publishing Cluster D.
- **Skipped / not checked:** no GSC/DataForSEO/Ahrefs data, no live Google.hu SERP features, no on-site competitor fetch (blocked), no full crawl of the 293 uncrawled sitemap URLs (blog posts reviewed via sitemap titles only), no schema validation on uncrawled product pages.
