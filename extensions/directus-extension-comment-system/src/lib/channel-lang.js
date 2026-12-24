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
