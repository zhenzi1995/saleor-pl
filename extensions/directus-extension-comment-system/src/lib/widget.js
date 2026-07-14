// 评论挂件运行时：自包含浏览器脚本。
// 通过 widgetRuntime.toString() 输出为 /public-api/widget.js 的内容，
// 这样脚本里可以自由使用模板字符串而不会和外层冲突。

function widgetRuntime() {
  var SCRIPT =
    document.currentScript ||
    (function () {
      var list = document.querySelectorAll('script[src*="widget.js"]');
      return list[list.length - 1] || null;
    })();
  if (!SCRIPT) return;

  var API_BASE = SCRIPT.src.replace(/\/widget\.js(\?.*)?$/, '');
  var DEFAULT_CHANNEL = SCRIPT.getAttribute('data-channel') || '';
  var DEFAULT_LANG = SCRIPT.getAttribute('data-lang') || '';
  var PAGE_SIZE = Math.min(Math.max(Number(SCRIPT.getAttribute('data-page-size')) || 10, 1), 50);

  var I18N = {
    en: { reviews: 'reviews', verified: 'All reviews are from verified purchasers', like: 'Helpful', prev: 'Prev', next: 'Next', none: 'No reviews yet', summary: 'Summary' },
    ja: { reviews: '件のレビュー', verified: 'すべて購入者によるレビューです', like: '役に立った', prev: '前へ', next: '次へ', none: 'まだレビューはありません', summary: 'まとめ' },
    zh: { reviews: '条评论', verified: '全部来自已购买用户', like: '有用', prev: '上一页', next: '下一页', none: '暂无评论', summary: '摘要' },
  };

  // 界面文案语言（仅 en/ja/zh，其余回退英文）。content 过滤语言另算。
  function pickUiLang(filterLang, channel) {
    if (filterLang && I18N[filterLang]) return filterLang;
    if (/jp/i.test(channel)) return 'ja';
    return 'en';
  }

  function maskUser(id) {
    if (!id) return 'u***';
    return id.length <= 8 ? 'u***' : id.slice(0, 4) + '***';
  }

  function displayName(it) {
    if (it.user_email) return it.user_email;
    return maskUser(it.user_id);
  }

  function toStars(rating10) {
    var n = Math.min(5, Math.max(0, Math.round(rating10 / 2)));
    return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  }

  function fmtDate(iso, lang) {
    try {
      var loc = lang === 'ja' ? 'ja-JP' : lang === 'zh' ? 'zh-CN' : 'en-US';
      return new Intl.DateTimeFormat(loc, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(iso));
    } catch (e) {
      return String(iso).slice(0, 10);
    }
  }

  function api(path, opts) {
    return fetch(API_BASE + path, opts).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  var CSS =
    ':host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#222;display:block}' +
    '*{box-sizing:border-box}' +
    '.hd{display:flex;align-items:center;gap:10px;margin-bottom:14px}' +
    '.hd .cnt{font-size:18px;font-weight:700}' +
    '.hd .avg{color:#ff6b35;font-weight:700}' +
    '.hd .stars{color:#ff6b35;letter-spacing:1px}' +
    '.verified{color:#16a34a;font-size:13px;margin-bottom:16px}' +
    '.item{padding:16px 0;border-top:1px solid #eee}' +
    '.row{display:flex;align-items:center;gap:10px}' +
    '.av{width:34px;height:34px;border-radius:50%;background:#f0f0f0;display:flex;align-items:center;justify-content:center;font-size:14px;color:#888}' +
    '.name{font-weight:600;font-size:14px}' +
    '.date{color:#999;font-size:12px}' +
    '.stars-sm{color:#ff6b35;letter-spacing:1px;margin:8px 0;font-size:14px}' +
    '.text{font-size:14px;line-height:1.6;margin:6px 0 0}' +
    '.imgs{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}' +
    '.imgs img{width:72px;height:72px;object-fit:cover;border-radius:8px;background:#f3f3f3}' +
    '.foot{display:flex;justify-content:flex-end;margin-top:8px}' +
    '.like{display:inline-flex;align-items:center;gap:6px;border:1px solid #e3e3e3;background:#fff;border-radius:999px;padding:5px 12px;font-size:13px;color:#666;cursor:pointer;transition:all .15s}' +
    '.like:hover{border-color:#ffc7b0}' +
    '.like.on{color:#ff6b35;border-color:#ff6b35;background:#fff5f0}' +
    '.like svg{width:15px;height:15px;fill:currentColor}' +
    '.pg{display:flex;justify-content:center;gap:8px;margin-top:16px}' +
    '.pg button{border:1px solid #e3e3e3;background:#fff;border-radius:8px;padding:6px 14px;cursor:pointer;font-size:13px}' +
    '.pg button[disabled]{opacity:.4;cursor:default}' +
    '.none{color:#999;font-size:14px;padding:16px 0}' +
    '.sm{background:#f8f8f8;border-radius:10px;padding:12px 14px;margin-bottom:16px}' +
    '.sm b{display:block;margin-bottom:6px;font-size:13px}' +
    '.sm ul{margin:0;padding-left:18px;font-size:13px;color:#555}';

  var HEART =
    '<svg viewBox="0 0 1024 1024" aria-hidden="true"><path d="M313.6 426.7l170.7-298.6c11.8-20.6 33.7-33.4 57.4-33.4 36.5 0 66.1 29.6 66.1 66.1v6.3l-29.9 175.6h203.6c54.6 0 98.9 44.3 98.9 98.9 0 9.5-1.4 19-4.1 28.1l-79.3 270.7c-16.5 56.4-68.3 95.2-127.1 95.2H336c-17.7 0-32-14.3-32-32V442.7c0-5.6 1.5-11.1 4.3-16z m-152.9 9.3c26.5 0 48 21.5 48 48v320c0 26.5-21.5 48-48 48s-48-21.5-48-48V484c0-26.5 21.5-48 48-48z"/></svg>';

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function likeKey(id) { return 'lv_liked_' + id; }

  function injectJsonLd(container, sku, items, avg, count) {
    if (!items.length || !count) return;
    var data = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: sku,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: Math.round((avg / 2) * 10) / 10,
        bestRating: 5,
        worstRating: 1,
        reviewCount: count,
      },
      review: items.map(function (it) {
        return {
          '@type': 'Review',
          author: { '@type': 'Person', name: displayName(it) },
          datePublished: String(it.date_created).slice(0, 10),
          reviewBody: it.content,
          reviewRating: {
            '@type': 'Rating',
            ratingValue: Math.round((it.rating / 2) * 10) / 10,
            bestRating: 5,
            worstRating: 1,
          },
        };
      }),
    };
    var old = container.__lvJsonLd;
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.text = JSON.stringify(data);
    document.head.appendChild(s);
    container.__lvJsonLd = s;
  }

  function mount(container) {
    var sku = container.getAttribute('data-sku');
    if (!sku) return;
    var channel = container.getAttribute('data-channel') || DEFAULT_CHANNEL;
    if (!channel) { container.textContent = '[reviews] missing data-channel'; return; }
    // 过滤语言：按国家/语言展示对应评论（data-lang 优先，其次脚本默认）。
    var filterLang = container.getAttribute('data-lang') || DEFAULT_LANG || '';
    var lang = pickUiLang(filterLang, channel);
    var t = I18N[lang];

    var shadow = container.shadowRoot || container.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = CSS;
    var root = document.createElement('div');
    shadow.innerHTML = '';
    shadow.appendChild(style);
    shadow.appendChild(root);

    var state = { page: 1, avg: 0, count: 0, summaries: [] };

    function loadStats() {
      return api('/comments/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelSlug: channel, skus: [sku], lang: filterLang || undefined }),
      }).then(function (rows) {
        var r = (rows || []).filter(function (x) { return x.sku === sku; })[0];
        if (r) { state.avg = r.avgRating || 0; state.count = r.count || 0; }
      }).catch(function () {});
    }

    function loadSummaries() {
      return api('/comments/ai-summaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skus: [sku] }),
      }).then(function (rows) {
        var r = (rows || []).filter(function (x) { return x.sku === sku; })[0];
        state.summaries = (r && r.summaries) || [];
      }).catch(function () {});
    }

    function render(data) {
      var items = data.items || [];
      injectJsonLd(container, sku, items, state.avg, state.count);

      var html = '';
      html += '<div class="hd"><span class="cnt">' + state.count + ' ' + t.reviews + '</span>';
      if (state.count) {
        html += '<span class="avg">' + (Math.round((state.avg / 2) * 10) / 10) + '</span>';
        html += '<span class="stars">' + toStars(state.avg) + '</span>';
      }
      html += '</div>';
      html += '<div class="verified">' + t.verified + '</div>';

      if (state.page === 1 && state.summaries.length) {
        html += '<div class="sm"><b>' + t.summary + '</b><ul>';
        state.summaries.forEach(function (s) { html += '<li>' + escapeHtml(s) + '</li>'; });
        html += '</ul></div>';
      }

      if (!items.length) {
        html += '<div class="none">' + t.none + '</div>';
      } else {
        items.forEach(function (it) {
          var liked = localStorage.getItem(likeKey(it.id)) === '1';
          var imgs = '';
          if (it.media_links && it.media_links.length) {
            imgs = '<div class="imgs">' + it.media_links.map(function (u) {
              return '<img src="' + escapeHtml(u) + '" loading="lazy" alt="">';
            }).join('') + '</div>';
          }
          html += '<div class="item">' +
            '<div class="row"><div class="av">' + escapeHtml(displayName(it).slice(0, 1).toUpperCase()) + '</div>' +
            '<div><div class="name">' + escapeHtml(displayName(it)) + '</div>' +
            '<div class="date">' + fmtDate(it.date_created, lang) + '</div></div></div>' +
            '<div class="stars-sm">' + toStars(it.rating) + '</div>' +
            '<p class="text">' + escapeHtml(it.content) + '</p>' + imgs +
            '<div class="foot"><button class="like' + (liked ? ' on' : '') + '" data-id="' + it.id + '">' +
            HEART + '<span class="lc">' + (it.likes || 0) + '</span></button></div>' +
            '</div>';
        });

        var totalPages = data.totalPages || 1;
        if (totalPages > 1) {
          html += '<div class="pg">' +
            '<button class="prev"' + (state.page <= 1 ? ' disabled' : '') + '>' + t.prev + '</button>' +
            '<button class="next"' + (state.page >= totalPages ? ' disabled' : '') + '>' + t.next + '</button>' +
            '</div>';
        }
      }

      root.innerHTML = html;
      bind(root, channel);
    }

    function bind(el, ch) {
      el.querySelectorAll('.like').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-id');
          var liked = localStorage.getItem(likeKey(id)) === '1';
          var action = liked ? 'unlike' : 'like';
          var countEl = btn.querySelector('.lc');
          // 乐观更新
          var cur = Number(countEl.textContent) || 0;
          countEl.textContent = Math.max(0, cur + (liked ? -1 : 1));
          btn.classList.toggle('on', !liked);
          if (liked) localStorage.removeItem(likeKey(id));
          else localStorage.setItem(likeKey(id), '1');

          api('/comments/like', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ channelSlug: ch, commentId: id, action: action }),
          }).then(function (r) {
            if (r && typeof r.likes === 'number') countEl.textContent = r.likes;
          }).catch(function () {
            // 回滚
            countEl.textContent = cur;
            btn.classList.toggle('on', liked);
            if (liked) localStorage.setItem(likeKey(id), '1');
            else localStorage.removeItem(likeKey(id));
          });
        });
      });
      var prev = el.querySelector('.prev');
      var next = el.querySelector('.next');
      if (prev) prev.addEventListener('click', function () { if (state.page > 1) { state.page--; load(); } });
      if (next) next.addEventListener('click', function () { state.page++; load(); });
    }

    function load() {
      var q = '?channelSlug=' + encodeURIComponent(channel) +
        '&productSku=' + encodeURIComponent(sku) +
        '&page=' + state.page + '&pageSize=' + PAGE_SIZE +
        '&sortBy=date_created&sortOrder=desc' +
        (filterLang ? '&lang=' + encodeURIComponent(filterLang) : '');
      api('/comments' + q).then(render).catch(function (e) {
        root.innerHTML = '<div class="none">reviews unavailable</div>';
      });
    }

    Promise.all([loadStats(), loadSummaries()]).then(load);
  }

  function init() {
    var nodes = document.querySelectorAll('[data-lv-reviews]');
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i].__lvMounted) { nodes[i].__lvMounted = true; mount(nodes[i]); }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}

export const WIDGET_JS = '(' + widgetRuntime.toString() + ')();';
