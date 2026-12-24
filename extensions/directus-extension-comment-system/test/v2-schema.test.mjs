import assert from 'node:assert/strict';
import {
  entryData,
  listVisibleData,
  normalizeDomain,
  publicContentData,
  publicRenderFields,
  validateContentData,
  v2SubmitFields,
} from '../src/lib/content-schema.js';
import { mapJobRow } from '../src/lib/content-ai-jobs.js';
import { normalizeDataApiProduct } from '../src/lib/content-data-api.js';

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


// 公开响应最小化：自定义界面不带字段定义；通用界面只返回 label/type，不含隐藏/系统字段
const reviewType = { key: 'product_review', renderer: 'review_list' };
const summaryType = { key: 'product_summary', renderer: 'rich_text' };
const profileType = { key: 'merchant_profile', renderer: 'merchant_profile' };
const genericType = { key: 'faq', renderer: 'faq_list' };
const customType = { key: 'custom', renderer: 'custom_widget' };
assert.equal(publicRenderFields(reviewType, fields), null);
assert.equal(publicRenderFields(summaryType, fields), null);
assert.equal(publicRenderFields(profileType, fields), null);
assert.equal(publicRenderFields(customType, fields), null);
assert.equal(publicRenderFields({ key: 'product_qa', renderer: 'faq_list' }, fields), null);
assert.equal(publicRenderFields({ key: 'product_evaluation', renderer: 'rich_text' }, fields), null);
assert.equal(publicRenderFields({ key: 'usage_tutorial', renderer: 'rich_text' }, fields), null);
assert.deepEqual(publicRenderFields(genericType, fields), [
  { key: 'title', label: '标题', type: 'text' },
]);

// 自定义界面只回 UI 数据字段；通用内容保留全部可见字段值（隐藏/系统值由 listVisibleData 先过滤）
const publicDraft = { title: 't', seo: 's', sys: 'x', rating: 9, content: 'c', media: [], account: 'a', summaries: ['sum'] };
assert.deepEqual(publicContentData(reviewType, publicDraft), { rating: 9, content: 'c', media: [] });
assert.deepEqual(publicContentData(summaryType, publicDraft), { summaries: ['sum'] });
assert.deepEqual(publicContentData(profileType, { account: 'a', legal_name: 'L' }), { legal_name: 'L' });
assert.deepEqual(publicContentData(genericType, { title: 't', seo: 's' }), { title: 't', seo: 's' });

// 新社区类型：问答、长评测、全局教程只回各自 UI 字段；账号不能从 data 泄露
const qaType = { key: 'product_qa', renderer: 'faq_list' };
const evalType = { key: 'product_evaluation', renderer: 'rich_text' };
const tutorialType = { key: 'usage_tutorial', renderer: 'rich_text' };
assert.deepEqual(publicContentData(qaType, { question: 'q', answer: 'a', account: 'x', title: 't' }), { question: 'q', answer: 'a' });
assert.deepEqual(
  publicContentData(evalType, {
    evaluation_title: 'T',
    evaluation_rating: 9,
    evaluation_content: 'C',
    evaluation_pros: 'P',
    evaluation_cons: 'N',
    evaluation_media: [],
    account: 'x',
    summaries: ['leak'],
  }),
  {
    evaluation_title: 'T',
    evaluation_rating: 9,
    evaluation_content: 'C',
    evaluation_pros: 'P',
    evaluation_cons: 'N',
    evaluation_media: [],
  },
);
assert.deepEqual(
  publicContentData(tutorialType, { tutorial_title: 'T', tutorial_content: 'C', tutorial_media: [], account: 'x' }),
  { tutorial_title: 'T', tutorial_content: 'C', tutorial_media: [] },
);

// AI job 响应只保留新模型需要的字段；旧的站点/每任务 URL/密码/抽样数不再透传
const legacyJob = mapJobRow({
  id: 'j1',
  site_key: 'sk',
  name: '任务',
  type_id: 't1',
  enabled: 1,
  field_config: '{}',
  product_source: JSON.stringify({ url: 'https://internal.example', password: 'plain-secret', count: 7 }),
  data_api_url: 'https://internal.example',
  data_api_password: 'v1:iv:tag:cipher',
  sample_count: 5,
  schedule_time: '09:30',
  schedule_cron: null,
  daily_limit: 50,
  auto_publish: 0,
  last_run_at: null,
  last_error: null,
  date_created: '2026-01-01',
  date_updated: '2026-01-01',
});
assert.equal(legacyJob.scheduleTime, '09:30');
assert.equal(legacyJob.autoPublish, true);
assert.equal(legacyJob.siteKey, undefined);
assert.equal(legacyJob.dataApiUrl, undefined);
assert.equal(legacyJob.dataApiPasswordSet, undefined);
assert.equal(legacyJob.sampleCount, undefined);
assert.equal(legacyJob.productSource, undefined);

// 数据接口数组项：字段白名单；渠道/域名不做业务校验，未知字段不进入提示词 raw
const apiProduct = normalizeDataApiProduct({
  domain: 'https://24kvape.com/some/path',
  channel: 'sk-market',
  product: 'airmez-fox-2',
  name: 'Airmez Fox',
  description: 'desc',
  specifications: { Flavor: 'mango' },
  language: 'Polish',
  locale: 'pl',
  thumbnail: 'https://img.example/a.jpg',
  category: 'vapes',
  unknown: 'must-not-leak',
});
assert.equal(apiProduct.domain, '24kvape.com');
assert.equal(apiProduct.channel, 'sk-market');
assert.equal(apiProduct.productSku, 'airmez-fox-2');
assert.equal(apiProduct.category, 'vapes');
assert.deepEqual(apiProduct.specifications, { Flavor: 'mango' });
assert.equal(apiProduct.raw.unknown, undefined);
assert.equal(apiProduct.raw.category, 'vapes');
assert.throws(() => normalizeDataApiProduct({ domain: '', channel: 'x', product: 'y' }));
assert.throws(() => normalizeDataApiProduct({ domain: 'x', channel: '', product: 'y' }));
assert.throws(() => normalizeDataApiProduct({ domain: 'x', channel: 'y', product: '' }));

console.log('v2-schema 自测通过');
