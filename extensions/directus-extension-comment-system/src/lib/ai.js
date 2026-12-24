import { normalizeLangCode } from './channel-lang.js';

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
