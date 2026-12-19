/** 旧版单一欧洲渠道时 AI 评论可随机使用的语言 */
const EU_COMMENT_LANGS = [
  'en',
  'de',
  'fr',
  'es',
  'pt',
  'it',
  'pl',
  'cs',
  'hu',
  'ro',
  'bg',
  'sl',
  'sk',
  'hr',
];

/** 日本市场 10% 非日语时使用的语言池 */
const JP_MINOR_LANGS = ['en', 'de', 'fr', 'es', 'pt', 'it', 'ko', 'zh'];

/** 已知国家码（与前台 urlSegment / Saleor slug 前缀一致） */
const LOCAL_LANG_BY_SEGMENT = {
  jp: 'ja',
  ja: 'ja',
  pl: 'pl',
  hu: 'hu',
  hr: 'hr',
  de: 'de',
  at: 'de',
  bg: 'bg',
  cs: 'cs',
  cz: 'cs',
  ro: 'ro',
  sk: 'sk',
  sl: 'sl',
  si: 'sl',
  it: 'it',
  es: 'es',
  pt: 'pt',
  fr: 'fr',
};

/**
 * 语言码归一：把「国家码 / 常见误写」映射成真正的语言码。
 * 例：si（斯洛文尼亚国家码）→ sl、cz → cs、at → de、ja → ja。
 *
 * 注意 si 在 ISO 639-1 里是僧伽罗语，模型会照着写僧伽罗语；
 * 本项目的渠道（si-market）按斯洛文尼亚理解，所以统一归一到 sl。
 */
export function normalizeLangCode(code) {
  const raw = String(code || '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-');
  if (!raw) return '';
  const base = raw.split('-')[0];
  return LOCAL_LANG_BY_SEGMENT[base] || base;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function isJapanChannel(slug) {
  return /jp|japan/i.test(String(slug));
}

function isEuropeChannel(slug) {
  return /^(eu|europe)([-_]|$)/i.test(String(slug).replace(/_market$/i, '').replace(/-market$/i, ''));
}

/**
 * 从渠道 slug 推断本土语：
 * - `hr-market` / `hr_market` → hr
 * - `jp-market` → ja
 * - `global-market` / 未知 → null（调用方当英语）
 */
function localLangFromChannelSlug(slug) {
  const raw = String(slug || '').toLowerCase().trim();
  if (!raw || raw.startsWith('global')) return null;
  if (isEuropeChannel(raw)) return null;

  const segment = raw
    .replace(/_market$/i, '')
    .replace(/-market$/i, '')
    .replace(/_/g, '-');
  if (LOCAL_LANG_BY_SEGMENT[segment]) return LOCAL_LANG_BY_SEGMENT[segment];
  // 未知两字母码：直接当语言码（克罗地亚 hr、希腊 el 等）
  if (/^[a-z]{2}$/.test(segment)) return segment;
  return null;
}

/**
 * 未在「AI 评论渠道」里写 `:lang` 时的随机语言：
 * - 日本 → 90% 日语
 * - `{国}-market` → 80% 本土语 + 20% 英语（加克罗地亚等不必改代码）
 * - 旧 eu-market → 多语言池
 * - global / 其它 → 英语
 *
 * 推荐仍用配置显式写：`hr-market:hr,hr-market:en`（固定双语，不随机）
 */
export function pickLangForChannel(slug) {
  if (isJapanChannel(slug)) {
    if (Math.random() < 0.9) return 'ja';
    return pickRandom(JP_MINOR_LANGS);
  }
  if (isEuropeChannel(slug)) return pickRandom(EU_COMMENT_LANGS);

  const local = localLangFromChannelSlug(slug);
  if (local && local !== 'en') {
    return Math.random() < 0.8 ? local : 'en';
  }
  return 'en';
}

export function defaultLangForChannel(slug) {
  if (isJapanChannel(slug)) return 'ja';
  if (isEuropeChannel(slug)) return 'en';
  return localLangFromChannelSlug(slug) || 'en';
}
