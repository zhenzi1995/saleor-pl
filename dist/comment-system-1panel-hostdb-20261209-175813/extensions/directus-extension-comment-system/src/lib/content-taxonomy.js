import { cleanString } from './content-schema.js';

export async function listCategories(database, siteKey, { enabledOnly = true } = {}) {
  let q = database('content_categories').where({ site_key: siteKey });
  if (enabledOnly) q = q.where({ enabled: true });
  return q.orderBy('position', 'asc').orderBy('name', 'asc');
}

export async function listTags(database, siteKey, { enabledOnly = true } = {}) {
  let q = database('content_tags').where({ site_key: siteKey });
  if (enabledOnly) q = q.where({ enabled: true });
  return q.orderBy('name', 'asc');
}

export async function validateTaxonomyData(database, siteKey, fields, data) {
  const errors = [];
  for (const field of fields) {
    if (field.enabled === false || !field.submit_enabled) continue;
    if (field.field_type === 'category') {
      const value = cleanString(data[field.key], 128);
      if (!value) continue;
      const row = await database('content_categories')
        .where({ site_key: siteKey, slug: value, enabled: true })
        .first();
      if (!row) errors.push(`${field.label || field.key} 分类不存在`);
    }
    if (field.field_type === 'tags') {
      const values = Array.isArray(data[field.key]) ? data[field.key] : [];
      if (!values.length) continue;
      const rows = await database('content_tags')
        .where({ site_key: siteKey, enabled: true })
        .whereIn('slug', values)
        .select('slug');
      const found = new Set(rows.map((row) => row.slug));
      const missing = values.filter((value) => !found.has(value));
      if (missing.length) errors.push(`${field.label || field.key} 标签不存在: ${missing.join(', ')}`);
    }
  }
  return errors;
}
