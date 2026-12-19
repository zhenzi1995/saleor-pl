#!/usr/bin/env python3
"""Lab CWV measurement for vapesio.com using the claude-seo guarded Chromium.

Collects LCP/CLS/FCP, long tasks (TBT), Event Timing interaction durations,
resource timing, render-blocking resources, images and fonts. Read-only apart
from harmless UI toggles (nav drawer / search / flavor select).
"""
import argparse
import json
import sys
import time
from pathlib import Path

SCRIPTS = Path(
    "/Users/le/.claude/plugins/cache/agricidaniel-claude-seo/claude-seo/2.7.1/scripts"
)
sys.path.insert(0, str(SCRIPTS))

from playwright.sync_api import sync_playwright  # noqa: E402

from browser_proxy import guarded_chromium, chromium_sandboxed  # noqa: E402
from url_safety import (  # noqa: E402
    make_safe_playwright_route_handler,
    new_guarded_context,
    validate_url_strict,
)

VIEWPORTS = {
    "mobile": {"width": 375, "height": 812, "dpr": 2},
    "desktop": {"width": 1366, "height": 768, "dpr": 1},
}
UA_MOBILE = (
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36"
)

INIT_JS = r"""
(() => {
  if (window.__cwvInstalled) return;
  window.__cwvInstalled = true;
  const data = {lcp: [], shifts: [], longtasks: [], events: [], paints: []};
  window.__cwv = data;

  function elInfo(el) {
    if (!el || !el.tagName) return null;
    const tag = el.tagName.toLowerCase();
    let cls = '';
    try { cls = (typeof el.className === 'string' ? el.className : (el.getAttribute('class') || '')).slice(0, 140); } catch (e) {}
    const info = {
      tag,
      id: el.id || '',
      cls,
      text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 120),
    };
    try {
      const r = el.getBoundingClientRect();
      info.rect = {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height)};
    } catch (e) {}
    if (tag === 'img') {
      info.src = el.currentSrc || el.src || '';
      info.loading = el.loading || '';
      info.fetchpriority = el.getAttribute('fetchpriority') || '';
      info.naturalWidth = el.naturalWidth;
      info.naturalHeight = el.naturalHeight;
      info.widthAttr = el.getAttribute('width');
      info.heightAttr = el.getAttribute('height');
      info.clientWidth = el.clientWidth;
      info.clientHeight = el.clientHeight;
    }
    return info;
  }
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        data.lcp.push({
          startTime: e.startTime,
          renderTime: e.renderTime,
          loadTime: e.loadTime,
          size: e.size,
          url: e.url || '',
          element: elInfo(e.element || null),
        });
      }
    }).observe({type: 'largest-contentful-paint', buffered: true});
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        const sources = (e.sources || []).slice(0, 5).map((s) => {
          let node = null;
          try { node = elInfo(s.node || null); } catch (x) {}
          return {node, previousRect: s.previousRect, currentRect: s.currentRect};
        });
        data.shifts.push({startTime: e.startTime, value: e.value, sources});
      }
    }).observe({type: 'layout-shift', buffered: true});
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        data.longtasks.push({
          startTime: e.startTime,
          duration: e.duration,
          attribution: (e.attribution || []).slice(0, 3).map((a) => ({
            name: a.name || '',
            containerType: a.containerType || '',
            containerSrc: a.containerSrc || '',
            containerId: a.containerId || '',
          })),
        });
      }
    }).observe({type: 'longtask', buffered: true});
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        let target = null;
        try { target = elInfo(e.target || null); } catch (x) {}
        data.events.push({
          name: e.name,
          startTime: e.startTime,
          duration: e.duration,
          interactionId: e.interactionId || 0,
          processingStart: e.processingStart,
          processingEnd: e.processingEnd,
          target,
        });
      }
    }).observe({type: 'event', buffered: true, durationThreshold: 16});
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        data.paints.push({name: e.name, startTime: e.startTime});
      }
    }).observe({type: 'paint', buffered: true});
  } catch (e) {}
})();
"""

SNAPSHOT_JS = r"""
() => {
  const nav = performance.getEntriesByType('navigation')[0];
  const navObj = nav ? {
    startTime: nav.startTime,
    responseStart: nav.responseStart,
    responseEnd: nav.responseEnd,
    domInteractive: nav.domInteractive,
    domContentLoadedEventStart: nav.domContentLoadedEventStart,
    domContentLoadedEventEnd: nav.domContentLoadedEventEnd,
    loadEventStart: nav.loadEventStart,
    loadEventEnd: nav.loadEventEnd,
    transferSize: nav.transferSize,
    encodedBodySize: nav.encodedBodySize,
    decodedBodySize: nav.decodedBodySize,
    nextHopProtocol: nav.nextHopProtocol,
    serverTiming: nav.serverTiming || [],
  } : null;

  const resources = performance.getEntriesByType('resource').map((r) => ({
    name: r.name,
    initiatorType: r.initiatorType,
    startTime: Math.round(r.startTime),
    duration: Math.round(r.duration),
    transferSize: r.transferSize,
    encodedBodySize: r.encodedBodySize,
    decodedBodySize: r.decodedBodySize,
    renderBlockingStatus: r.renderBlockingStatus || '',
    nextHopProtocol: r.nextHopProtocol || '',
  }));

  let maxDepth = 0;
  const walk = (el, d) => {
    if (d > maxDepth) maxDepth = d;
    for (const c of el.children) walk(c, d + 1);
  };
  walk(document.documentElement, 0);

  const imgs = Array.from(document.images).map((img) => {
    const r = img.getBoundingClientRect();
    return {
      currentSrc: img.currentSrc || '',
      src: img.getAttribute('src') || '',
      dataSrc: img.getAttribute('data-src') || '',
      alt: img.getAttribute('alt') || '',
      loading: img.getAttribute('loading') || '',
      fetchpriority: img.getAttribute('fetchpriority') || '',
      decoding: img.getAttribute('decoding') || '',
      widthAttr: img.getAttribute('width'),
      heightAttr: img.getAttribute('height'),
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      clientWidth: img.clientWidth,
      clientHeight: img.clientHeight,
      srcset: img.getAttribute('srcset') || '',
      sizes: img.getAttribute('sizes') || '',
      rect: {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height)},
      inViewport: r.top < window.innerHeight && r.bottom > 0 && r.width > 0 && r.height > 0,
      complete: img.complete,
    };
  });

  const stylesheets = Array.from(document.styleSheets).map((s) => ({
    href: s.href || '',
    media: s.media ? s.media.mediaText : '',
    disabled: !!s.disabled,
  }));

  const scripts = Array.from(document.scripts).map((s) => ({
    src: s.src || '',
    async: !!s.async,
    defer: !!s.defer,
    type: s.type || '',
    inlineLen: s.src ? 0 : (s.textContent || '').length,
  }));

  const fontFaces = [];
  try {
    document.fonts.forEach((f) => fontFaces.push({
      family: f.family, weight: f.weight, style: f.style, status: f.status, display: f.display,
    }));
  } catch (e) {}

  const cssResources = resources.filter((r) =>
    r.initiatorType === 'link' || /\.css(\?|$)/.test(r.name)
  );
  const jsResources = resources.filter((r) =>
    r.initiatorType === 'script' || /\.js(\?|$)/.test(r.name)
  );
  const imgResources = resources.filter((r) =>
    r.initiatorType === 'img' || /\.(webp|png|jpe?g|avif|gif|svg)(\?|$)/i.test(r.name)
  );

  return {
    url: location.href,
    title: document.title,
    viewport: {w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio},
    nav: navObj,
    paints: performance.getEntriesByType('paint').map((p) => ({name: p.name, startTime: p.startTime})),
    cwv: window.__cwv,
    resources,
    summary: {
      domElements: document.querySelectorAll('*').length,
      maxDepth,
      scriptCount: scripts.length,
      inlineScriptBytes: scripts.reduce((a, s) => a + s.inlineLen, 0),
      stylesheetCount: stylesheets.length,
      iframeCount: document.querySelectorAll('iframe').length,
      imgCount: imgs.length,
      lazyImgCount: imgs.filter((i) => i.loading === 'lazy').length,
      eagerImgCount: imgs.filter((i) => i.loading === 'eager').length,
      cssCount: cssResources.length,
      cssBytes: cssResources.reduce((a, r) => a + (r.transferSize || 0), 0),
      jsCount: jsResources.length,
      jsBytes: jsResources.reduce((a, r) => a + (r.transferSize || 0), 0),
      imgResourceCount: imgResources.length,
      imgResourceBytes: imgResources.reduce((a, r) => a + (r.transferSize || 0), 0),
      totalResourceBytes: resources.reduce((a, r) => a + (r.transferSize || 0), 0),
      renderBlocking: resources.filter((r) => r.renderBlockingStatus === 'blocking'),
      thirdPartyHosts: Array.from(new Set(resources
        .map((r) => { try { return new URL(r.name).hostname; } catch (e) { return ''; } })
        .filter((h) => h && h !== location.hostname))),
      thirdPartyBytes: resources.reduce((a, r) => {
        let h = '';
        try { h = new URL(r.name).hostname; } catch (e) {}
        return a + (h && h !== location.hostname ? (r.transferSize || 0) : 0);
      }, 0),
    },
    images: imgs,
    stylesheets,
    scripts,
    fonts: fontFaces,
  };
}
"""


def cls_session_window(shifts):
    """Web-vitals session-window CLS: max sum of shifts within gap<1s, window<=5s."""
    best = 0.0
    cur = 0.0
    start = None
    last = None
    for s in shifts:
        t = s["startTime"] / 1000.0
        if start is None:
            start = last = t
            cur = s["value"]
        elif t - last < 1.0 and t - start < 5.0:
            cur += s["value"]
            last = t
        else:
            best = max(best, cur)
            start = last = t
            cur = s["value"]
        best = max(best, cur)
    return round(best, 4)


def tbt(longtasks, start_ms, end_ms):
    total = 0.0
    items = []
    for t in longtasks:
        if t["startTime"] < start_ms or t["startTime"] > end_ms:
            continue
        over = max(0.0, t["duration"] - 50.0)
        total += over
        items.append(t)
    return round(total, 1), items


def run(url, viewport, interaction, out_path):
    norm_url, _ = validate_url_strict(url)
    vp = VIEWPORTS[viewport]
    route_handler = make_safe_playwright_route_handler(set())
    result = {
        "url": url,
        "final_url": None,
        "viewport": viewport,
        "interaction_mode": interaction,
        "sandbox": None,
        "console_errors": [],
        "page_errors": [],
        "failed_requests": [],
        "responses": [],
        "actions": [],
        "error": None,
    }
    with sync_playwright() as p, guarded_chromium(p.chromium, norm_url) as browser:
        result["sandbox"] = chromium_sandboxed(browser)
        ctx_kwargs = {
            "viewport": {"width": vp["width"], "height": vp["height"]},
            "device_scale_factor": vp["dpr"],
        }
        if viewport == "mobile":
            ctx_kwargs["user_agent"] = UA_MOBILE
            ctx_kwargs["is_mobile"] = True
            ctx_kwargs["has_touch"] = True
        context = new_guarded_context(browser, route_handler, **ctx_kwargs)
        context.add_init_script(INIT_JS)
        page = context.new_page()
        page.set_default_timeout(5000)

        page.on("console", lambda m: result["console_errors"].append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: result["page_errors"].append(str(e)[:300]))
        page.on("requestfailed", lambda r: result["failed_requests"].append({
            "url": r.url[:200], "failure": (r.failure or "")[:120], "type": r.resource_type,
        }))
        seen = set()

        def on_response(r):
            try:
                h = r.headers
                key = (r.url, r.status)
                if key in seen or len(result["responses"]) > 400:
                    return
                seen.add(key)
                result["responses"].append({
                    "url": r.url[:220],
                    "status": r.status,
                    "content_type": h.get("content-type", "")[:80],
                    "content_length": h.get("content-length", ""),
                    "cf_cache": h.get("cf-cache-status", ""),
                    "cache_control": h.get("cache-control", ""),
                    "content_encoding": h.get("content-encoding", ""),
                })
            except Exception:
                pass

        page.on("response", on_response)

        t0 = time.time()
        try:
            resp = page.goto(norm_url, wait_until="load", timeout=60000)
            result["status"] = resp.status if resp else None
            result["load_wait_s"] = round(time.time() - t0, 2)
        except Exception as exc:
            result["error"] = f"goto: {exc}"[:400]

        # Let late LCP/CLS entries arrive without scrolling.
        page.wait_for_timeout(4000)
        result["final_url"] = page.url
        snap = page.evaluate(SNAPSHOT_JS)
        result["snapshot"] = snap

        cwv = snap["cwv"]
        lcp_entries = sorted(cwv["lcp"], key=lambda e: e["startTime"])
        fcp = next((p["startTime"] for p in snap["paints"] if p["name"] == "first-contentful-paint"), None)
        result["metrics"] = {
            "fcp_ms": round(fcp, 1) if fcp is not None else None,
            "lcp_ms": round(lcp_entries[-1]["startTime"], 1) if lcp_entries else None,
            "lcp_candidates": [
                {
                    "startTime": round(e["startTime"], 1),
                    "size": e["size"],
                    "url": e["url"][:200],
                    "element": e["element"],
                }
                for e in lcp_entries
            ],
            "cls": cls_session_window(cwv["shifts"]),
            "shift_count": len(cwv["shifts"]),
            "shifts": [
                {"startTime": round(s["startTime"], 1), "value": round(s["value"], 5),
                 "sources": [x["node"] for x in s["sources"] if x.get("node")][:3]}
                for s in cwv["shifts"][:20]
            ],
            "tbt_ms": tbt(cwv["longtasks"], fcp or 0, 30000)[0],
            "longtask_count": len(cwv["longtasks"]),
            "longtasks_top": [
                {"startTime": round(t["startTime"], 1), "duration": round(t["duration"], 1),
                 "attribution": t["attribution"]}
                for t in sorted(cwv["longtasks"], key=lambda x: -x["duration"])[:10]
            ],
            "initial_events": [
                {"name": e["name"], "startTime": round(e["startTime"], 1),
                 "duration": round(e["duration"], 1), "target": e["target"]}
                for e in cwv["events"]
            ],
        }

        # --- Interactions (Event Timing approximation of INP) ---
        before_events = len(cwv["events"])

        def do_action(name, fn):
            mark = page.evaluate("() => performance.now()")
            try:
                fn()
                ok = True
                err = None
            except Exception as exc:
                ok = False
                err = str(exc)[:200]
            # wait for paint after handler
            page.wait_for_timeout(700)
            after = page.evaluate("() => performance.now()")
            result["actions"].append({
                "name": name, "ok": ok, "error": err,
                "start": round(mark, 1), "end": round(after, 1),
                "wall_ms": round(after - mark, 1),
            })

        if interaction == "home":
            do_action("click_search_toggle", lambda: page.click("button.puff-search-btn", timeout=3000))
            do_action("click_nav_toggle", lambda: page.click("button.nav-toggle", timeout=3000))
            do_action("click_nav_toggle_close", lambda: page.click("button.nav-toggle", timeout=3000))
        elif interaction == "product":
            do_action("click_nav_toggle", lambda: page.click("button.nav-toggle", timeout=3000))
            do_action("click_nav_toggle_close", lambda: page.click("button.nav-toggle", timeout=3000))
            do_action(
                "change_flavor_select",
                lambda: page.select_option('select[name="attribute_smak"]', index=1, timeout=3000),
            )
            do_action("click_wishlist", lambda: page.click("button.pd-wish-btn", timeout=3000))

        page.wait_for_timeout(500)
        snap2 = page.evaluate(SNAPSHOT_JS)
        all_events = snap2["cwv"]["events"]
        new_events = all_events[before_events:]
        interaction_events = []
        by_interaction = {}
        for e in new_events:
            item = {
                "name": e["name"],
                "startTime": round(e["startTime"], 1),
                "duration": round(e["duration"], 1),
                "interactionId": e["interactionId"],
                "processingStart": round(e["processingStart"], 1),
                "processingEnd": round(e["processingEnd"], 1),
                "target": e["target"],
            }
            interaction_events.append(item)
            if e["interactionId"]:
                by_interaction[e["interactionId"]] = max(
                    by_interaction.get(e["interactionId"], 0.0), e["duration"]
                )
            # map to action by timestamp
            for a in result["actions"]:
                if a["start"] <= e["startTime"] <= a["end"]:
                    a.setdefault("events", []).append(item)
        result["interaction_events"] = interaction_events
        result["interaction_durations_max"] = sorted(
            [round(v, 1) for v in by_interaction.values()], reverse=True
        )
        result["metrics"]["post_interaction_longtasks"] = [
            {"startTime": round(t["startTime"], 1), "duration": round(t["duration"], 1),
             "attribution": t["attribution"]}
            for t in sorted(snap2["cwv"]["longtasks"], key=lambda x: -x["duration"])[:10]
        ]
        result["post_shift_cls"] = cls_session_window(snap2["cwv"]["shifts"])

        context.close()

    if out_path:
        Path(out_path).write_text(json.dumps(result, ensure_ascii=False, indent=1))
    return result


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    ap.add_argument("--viewport", choices=list(VIEWPORTS), default="mobile")
    ap.add_argument("--interaction", choices=["home", "product", "none"], default="none")
    ap.add_argument("--out", default="")
    args = ap.parse_args()
    r = run(args.url, args.viewport, args.interaction, args.out)
    print(json.dumps({
        "url": r["url"], "viewport": r["viewport"], "sandbox": r["sandbox"],
        "error": r["error"], "status": r.get("status"),
        "metrics": {k: v for k, v in r.get("metrics", {}).items()
                    if k in ("fcp_ms", "lcp_ms", "cls", "tbt_ms", "longtask_count")},
        "lcp_top": (r.get("metrics", {}).get("lcp_candidates") or [None])[-1],
        "actions": [{k: a.get(k) for k in ("name", "ok", "error", "wall_ms")} for a in r["actions"]],
        "interaction_durations_max": r.get("interaction_durations_max"),
        "out": args.out,
    }, ensure_ascii=False, indent=1))
