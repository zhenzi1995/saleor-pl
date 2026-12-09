export function parseJsonArray(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function parseMediaLinks(value) {
  return parseJsonArray(value, []);
}

/** 从 DB 中的 summaries 字段按语言取出标签列表（兼容旧版纯数组） */
export function resolveSummariesByLang(value, lang) {
  if (value == null) return [];

  let parsed = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return [];
    }
  }

  if (Array.isArray(parsed)) return parsed;

  if (parsed && typeof parsed === 'object') {
    const code = lang ? String(lang).trim() : '';
    const base = code.split('-')[0];
    const list =
      (code && parsed[code]) ||
      (base && parsed[base]) ||
      parsed.en ||
      parsed.zh ||
      Object.values(parsed).find((v) => Array.isArray(v));
    return Array.isArray(list) ? list : [];
  }

  return [];
}
