/** 欧洲渠道 AI 评论可随机使用的语言（与前台 eu-market 语言一致，不含翻译逻辑） */
export const EU_COMMENT_LANGS = [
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

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** 日本市场 10% 非日语时使用的语言池 */
const JP_MINOR_LANGS = ['en', 'de', 'fr', 'es', 'pt', 'it', 'ko', 'zh'];

function isJapanChannel(slug) {
  return /jp|japan/i.test(String(slug));
}

function isEuropeChannel(slug) {
  return /eu|europe/i.test(String(slug));
}

/**
 * 按渠道决定 AI 评论语言（不做翻译，生成时直接用目标语言）：
 * - 日本渠道 → 90% 日语，10% 其它语言
 * - 欧洲渠道 → 多语言随机混合
 * - 其它 → 英语
 */
export function pickLangForChannel(slug) {
  if (isJapanChannel(slug)) {
    if (Math.random() < 0.9) return 'ja';
    return pickRandom(JP_MINOR_LANGS);
  }
  if (isEuropeChannel(slug)) return pickRandom(EU_COMMENT_LANGS);
  return 'en';
}

export function defaultLangForChannel(slug) {
  if (isJapanChannel(slug)) return 'ja';
  if (isEuropeChannel(slug)) return 'en';
  return 'en';
}
