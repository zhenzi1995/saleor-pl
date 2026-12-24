import { normalizeLangCode } from './channel-lang.js';

// 码→语言名；与 content-data-api.js 的 localeFromLanguage（名→码）是同一知识的互逆映射，改一处记得同步另一处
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

export function langName(lang) {
  // 先归一（si→sl、cz→cs…），避免把国家码原样丢给模型
  const code = normalizeLangCode(lang);
  return LANG_NAMES[code] || code || 'English';
}
