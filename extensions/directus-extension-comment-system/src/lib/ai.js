import { normalizeLangCode } from './channel-lang.js';
import { getAppSettings } from './settings.js';

const LANG_NAMES = {
  ja: 'Japanese',
  en: 'English',
  zh: 'Chinese',
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  pt: 'Portuguese',
  it: 'Italian',
  pl: 'Polish',
  cs: 'Czech',
  hu: 'Hungarian',
  ro: 'Romanian',
  bg: 'Bulgarian',
  sl: 'Slovenian',
  sk: 'Slovak',
  hr: 'Croatian',
  ko: 'Korean',
};

const COMMENT_FALLBACKS = {
  ja: (sku) => `${sku}は使い心地が良く、コスパも十分です。おすすめです。`,
  en: (sku) => `Great experience with ${sku}, good value for money.`,
  zh: (sku) => `关于 ${sku} 的使用体验很好，性价比很高。`,
  de: (sku) => `${sku} überzeugt im Alltag, gutes Preis-Leistungs-Verhältnis.`,
  fr: (sku) => `Très bonne expérience avec ${sku}, excellent rapport qualité-prix.`,
  es: (sku) => `Muy buena experiencia con ${sku}, buena relación calidad-precio.`,
  pt: (sku) => `Ótima experiência com ${sku}, bom custo-benefício.`,
  it: (sku) => `Ottima esperienza con ${sku}, buon rapporto qualità-prezzo.`,
  ko: (sku) => `${sku} 사용감이 좋고 가성비도 만족스럽습니다.`,
};

function commentFallback(sku, lang) {
  const base = String(lang || 'en').split('-')[0];
  const fn = COMMENT_FALLBACKS[base] || COMMENT_FALLBACKS.en;
  return fn(sku);
}

export function langName(lang) {
  // 先归一（si→sl、cz→cs…），避免把国家码原样丢给模型
  const code = normalizeLangCode(lang);
  return LANG_NAMES[code] || code || 'English';
}

export async function generateComment(database, sku, lang = 'en') {
  const settings = await getAppSettings(database);
  const prompt = (settings.comment_prompt || 'Write a customer review in {lang} for SKU {sku}.')
    .replace(/\{sku\}/g, sku)
    .replace(/\{lang\}/g, langName(lang));

  if (!settings.ai_api_url) {
    return commentFallback(sku, lang);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(settings.ai_api_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.ai_api_key
          ? { Authorization: `Bearer ${settings.ai_api_key}` }
          : {}),
      },
      body: JSON.stringify({
        model: settings.ai_model || 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return commentFallback(sku, lang);
    }

    const data = await response.json();
    return (
      data.choices?.[0]?.message?.content?.trim() ??
      commentFallback(sku, lang)
    );
  } catch {
    return commentFallback(sku, lang);
  } finally {
    clearTimeout(timer);
  }
}

/** 单条摘要最大字数（含可选百分比如「口感顺滑 92%」） */
const SUMMARY_MAX_LEN = 10;

/**
 * 将 AI 或历史长句压成前台标签用的短短语。
 */
function shortenSummary(text) {
  let s = String(text || '').trim();
  if (!s) return '';

  // 优先取第一个分句，避免整段长文
  s = s.split(/[，,。；;！？!?、\n]/)[0]?.trim() ?? s;
  // 去掉常见套话前缀
  s = s.replace(/^(用户|多数|这款|该产品|本品|整体|总的来说|总体来说)/, '');
  if (s.length > SUMMARY_MAX_LEN) {
    s = s.slice(0, SUMMARY_MAX_LEN);
  }
  return s.trim();
}

const SUMMARY_FALLBACKS = {
  zh: (pct) => [`${pct}% 好评`, '口感顺滑', '续航持久'],
  ja: (pct) => [`${pct}% 好評`, '味が良い', '持続時間'],
  en: (pct) => [`${pct}% positive`, 'Smooth taste', 'Long battery'],
  de: (pct) => [`${pct}% positiv`, 'Guter Geschmack', 'Lange Akku'],
  fr: (pct) => [`${pct}% positif`, 'Bon goût', 'Longue autonomie'],
  es: (pct) => [`${pct}% positivo`, 'Buen sabor', 'Batería duradera'],
};

function summaryFallback(lang, avgScore) {
  const pct = Math.min(99, Math.max(60, Math.round(avgScore * 10)));
  const base = String(lang || 'en').split('-')[0];
  const fn = SUMMARY_FALLBACKS[base] || SUMMARY_FALLBACKS.en;
  return fn(pct);
}

export async function generateSummaries(database, avgScore, sampleComments, lang = 'zh') {
  const settings = await getAppSettings(database);
  const fallback = summaryFallback(lang, avgScore);

  if (!settings.ai_api_url) return fallback;

  const langLabel = langName(lang);
  const basePrompt =
    settings.summary_prompt ||
    '根据评论提炼购买标签，每条仅几个字';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(settings.ai_api_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.ai_api_key
          ? { Authorization: `Bearer ${settings.ai_api_key}` }
          : {}),
      },
      signal: controller.signal,
      body: JSON.stringify({
      model: settings.ai_model || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            '你是电商口碑标签生成器。只输出极短标签，禁止完整句子、禁止解释。',
        },
        {
          role: 'user',
          content: `${basePrompt}
语言: ${langLabel}（${lang}）
平均分: ${avgScore}
样本评论:
${sampleComments.join('\n')}

要求：
1. 恰好 3 条 ${langLabel} 标签
2. 每条极短（2-6 个词或汉字），总长度不超过 ${SUMMARY_MAX_LEN} 字符
3. 可带认可度百分比如「Smooth taste 96%」，但不要写长句
4. 只返回 JSON 字符串数组，不要其它文字`,
        },
      ],
    }),
  });

  if (!response.ok) return fallback;

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content ?? '';
  const normalized = normalizeSummaries(content).slice(0, 3);
  return normalized.length ? normalized : fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 将 AI 返回的内容归一化为「字符串数组」。
 * 兼容：纯字符串数组、对象数组（取对象里的字符串值）、被 ```json 包裹的代码块。
 */
function normalizeSummaries(content) {
  const text = String(content || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        if (typeof item === 'string') return shortenSummary(item);
        if (item && typeof item === 'object') {
          const val = Object.values(item).find((x) => typeof x === 'string');
          return val ? shortenSummary(val) : '';
        }
        return '';
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}
