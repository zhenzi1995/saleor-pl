import assert from 'node:assert/strict';
import {
  entryData,
  listVisibleData,
  normalizeDomain,
  validateContentData,
  v2SubmitFields,
} from '../src/lib/content-schema.js';

const fields = [
  { key: 'title', label: '标题', field_type: 'text', required: true, enabled: true, is_system: false, list_hidden: false },
  { key: 'seo', label: 'SEO', field_type: 'textarea', required: false, enabled: true, is_system: false, list_hidden: true, options: {} },
  { key: 'sys', label: '系统', field_type: 'text', required: false, enabled: true, is_system: true, list_hidden: false },
];

// domain 归一：小写、去协议与路径
assert.equal(normalizeDomain('HTTPS://24Kvape.com/a/b?c=1'), '24kvape.com');
assert.equal(normalizeDomain('  vapesio.com  '), 'vapesio.com');
assert.equal(normalizeDomain(''), '');

// v2 可提交字段：全部非系统字段（不再有 submit_enabled 门槛）
assert.deepEqual(v2SubmitFields(fields).map((f) => f.key), ['title', 'seo']);

// 校验：未知字段拒绝（防 mass assignment）、必填、系统字段不可提交
let r = validateContentData(fields, { title: 'x', hacker: 1 });
assert.equal(r.ok, false);
assert.ok(r.errors.some((e) => e.includes('未知字段')));

r = validateContentData(fields, { seo: 'only' });
assert.equal(r.ok, false);
assert.ok(r.errors.some((e) => e.includes('必填')));

r = validateContentData(fields, { title: 'ok', sys: 'no' });
assert.equal(r.ok, false);
assert.ok(r.errors.some((e) => e.includes('未知字段')));

r = validateContentData(fields, { title: 'ok' });
assert.equal(r.ok, true);
assert.deepEqual(r.data, { title: 'ok' });

// 列表隐藏 + 详情：列表不含 list_hidden 字段；详情含非系统字段定义 key；系统字段与未定义 key 不泄漏
const data = { title: 't', seo: 's', sys: 'x', extra: 'y' };
assert.deepEqual(listVisibleData(fields, data), { title: 't' });
assert.deepEqual(entryData(fields, data), { title: 't', seo: 's' });

console.log('v2-schema 自测通过');
