#!/usr/bin/env node

import { MODULE_BAR, STUDIO_TRIM_CSS } from '../extensions/directus-extension-comment-system/src/lib/studio-trim.js';

const BASE = process.env.DIRECTUS_URL || 'http://localhost:8055';
const EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const PASSWORD = process.env.ADMIN_PASSWORD || 'admin123456';
const FOLDER = 'comment_system';

const COLLECTIONS = [
  {
    collection: 'channels',
    icon: 'store',
    note: '渠道：创建后自动建评论表 comments_{slug}',
    display_template: '{{name}} ({{slug}})',
    translation: '渠道',
    sort: 1,
  },
  {
    collection: 'products',
    icon: 'inventory_2',
    note: '产品 SKU',
    display_template: '{{sku}}',
    translation: '产品',
    sort: 2,
  },
  {
    collection: 'comment_users',
    icon: 'people',
    note: '评论用户 / AI 用户',
    display_template: '{{email}}',
    translation: '用户',
    sort: 3,
  },
  {
    collection: 'comment_manager',
    icon: 'rate_review',
    note: '统一评论管理（按渠道筛选）',
    display_template: '评论',
    translation: '评论',
    sort: 4,
    layout: 'comment-manager',
  },
  {
    collection: 'ai_summaries',
    icon: 'summarize',
    note: 'AI 生成的购买摘要',
    display_template: '{{product_id}}',
    translation: 'AI 摘要',
    sort: 5,
  },
  {
    collection: 'media_files',
    icon: 'perm_media',
    note: '图片 / 视频媒体',
    display_template: '{{title}}',
    translation: '媒体文件',
    sort: 6,
  },
  {
    collection: 'app_settings',
    icon: 'settings',
    note: 'OIDC + AI 配置（Singleton）',
    singleton: true,
    display_template: '系统配置',
    translation: '系统配置',
    sort: 7,
  },
];

const STRAY_COLLECTIONS = ['ce_sce_shi', 'ce_shi', 'test', '测试'];

const SYSTEM_FIELDS = {
  id: {
    interface: 'input',
    readonly: true,
    hidden: true,
    special: ['uuid'],
  },
  date_created: {
    interface: 'datetime',
    readonly: true,
    hidden: true,
    special: ['date-created'],
    width: 'half',
    translations: zhTranslation('创建时间'),
  },
  date_updated: {
    interface: 'datetime',
    readonly: true,
    hidden: true,
    special: ['date-updated'],
    width: 'half',
    translations: zhTranslation('更新时间'),
  },
};

/** 各 Collection 字段界面（时间字段由数据库自动填充，表单里隐藏） */
const COLLECTION_FIELD_META = {
  channels: {
    name: { interface: 'input', required: true, width: 'half', translations: zhTranslation('渠道名') },
    slug: { interface: 'input', required: true, width: 'half', translations: zhTranslation('Slug') },
    website: { interface: 'input', required: true, width: 'full', translations: zhTranslation('网址') },
  },
  products: {
    sku: {
      interface: 'input-multiline',
      required: true,
      width: 'full',
      translations: zhTranslation('SKU'),
      note: '批量创建：每行一个 SKU，或用英文逗号分隔；保存后会自动创建多条，已存在的自动跳过。',
    },
  },
  comment_users: {
    email: {
      interface: 'input',
      required: true,
      width: 'full',
      translations: zhTranslation('邮箱'),
      note: '真实用户邮箱（Logto 登录后自动创建）；AI 用户请填虚拟邮箱',
      validation: { _and: [{ email: { _regex: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' } }] },
      validation_message: '请填写有效邮箱，不要填网址',
    },
    is_ai_user: { interface: 'boolean', width: 'half', translations: zhTranslation('AI 用户') },
    oidc_sub: { interface: 'input', width: 'half', translations: zhTranslation('OIDC Sub') },
  },
  ai_summaries: {
    product_id: { interface: 'select-dropdown-m2o', required: true, translations: zhTranslation('产品') },
    avg_score: { interface: 'input', readonly: true, translations: zhTranslation('平均分') },
    summaries: {
      interface: 'input-code',
      readonly: true,
      width: 'full',
      translations: zhTranslation('摘要列表'),
      options: { language: 'json' },
    },
  },
  media_files: {
    url: { interface: 'input', required: true, width: 'full', translations: zhTranslation('URL') },
    type: {
      interface: 'select-dropdown',
      required: true,
      width: 'half',
      options: { choices: [{ text: '图片', value: 'image' }, { text: '视频', value: 'video' }] },
      translations: zhTranslation('类型'),
    },
    title: { interface: 'input', width: 'half', translations: zhTranslation('标题') },
  },
  app_settings: {
    oidc_token_url: {
      interface: 'input',
      hidden: true,
      required: false,
      width: 'full',
      sort: 2,
      translations: zhTranslation('OIDC Token URL'),
    },
    oidc_jwks_url: {
      interface: 'input',
      required: false,
      width: 'full',
      sort: 3,
      translations: zhTranslation('OIDC JWKS URL'),
    },
    oidc_userinfo_url: {
      interface: 'input',
      required: false,
      width: 'full',
      sort: 4,
      translations: zhTranslation('OIDC Userinfo URL'),
    },
    oidc_issuer: {
      interface: 'input',
      required: false,
      width: 'full',
      sort: 5,
      translations: zhTranslation('OIDC Issuer'),
    },
    ai_api_url: {
      interface: 'input',
      required: false,
      width: 'full',
      sort: 6,
      translations: zhTranslation('AI API URL'),
    },
    ai_api_key: {
      interface: 'input',
      required: false,
      width: 'half',
      sort: 7,
      translations: zhTranslation('AI API Key'),
    },
    ai_model: {
      interface: 'input',
      required: false,
      width: 'half',
      sort: 8,
      translations: zhTranslation('AI Model'),
    },
    comment_prompt: {
      interface: 'input-multiline',
      width: 'full',
      sort: 9,
      translations: zhTranslation('评论 Prompt'),
    },
    summary_prompt: {
      interface: 'input-multiline',
      width: 'full',
      sort: 10,
      translations: zhTranslation('摘要 Prompt'),
    },
    ai_comment_channel_slug: {
      interface: 'input-multiline',
      width: 'full',
      sort: 14,
      translations: zhTranslation('AI 评论渠道'),
      note: '每行一个，或逗号分隔。例：jp-market:ja 与 eu-market:de（不写语言则欧洲渠道随机语言）',
    },
    saleor_sync_enabled: {
      interface: 'boolean',
      width: 'half',
      sort: 14,
      translations: zhTranslation('自动同步 Saleor 商品'),
      note: '开启后从 lynkvape.com 拉取商品 slug，追加到「产品」与 AI Comment Skus（启动时、每天 00:05、保存本页时执行）',
    },
  },
};

const COLLECTION_SYSTEM_FIELDS = {
  channels: ['id', 'date_created', 'date_updated'],
  products: ['id', 'date_created', 'date_updated'],
  comment_users: ['id', 'date_created', 'date_updated'],
  comment_manager: ['id'],
  ai_summaries: ['id', 'date_updated'],
  media_files: ['id', 'date_created', 'date_updated'],
  app_settings: ['date_updated'],
};

async function waitForDirectus(maxAttempts = 60) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      const res = await fetch(`${BASE}/server/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Directus 未就绪: ${BASE}`);
}

async function login() {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.errors?.[0]?.message || '登录 Directus 失败');
  }
  return data.data.access_token;
}

function zhTranslation(name) {
  return [
    {
      language: 'zh-CN',
      translation: name,
      singular: name,
      plural: name,
    },
  ];
}

function buildMeta(cfg) {
  return {
    collection: cfg.collection,
    icon: cfg.icon,
    note: cfg.note,
    display_template: cfg.display_template,
    singleton: cfg.singleton ?? false,
    hidden: false,
    translations: zhTranslation(cfg.translation),
    group: FOLDER,
    sort: cfg.sort,
    collapse: 'open',
    ...(cfg.layout ? { layout: cfg.layout } : {}),
  };
}

async function ensureFolder(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const check = await fetch(`${BASE}/collections/${FOLDER}`, { headers });
  if (check.ok) {
    const data = await check.json();
    if (data.data?.meta) {
      console.log(`✓ 分组文件夹 (${FOLDER}) 已存在`);
      return;
    }
  }

  const res = await fetch(`${BASE}/collections`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      collection: FOLDER,
      meta: {
        collection: FOLDER,
        icon: 'comment',
        hidden: false,
        singleton: false,
        collapse: 'open',
        translations: zhTranslation('评论系统'),
      },
      schema: null,
    }),
  });

  if (!res.ok) {
    const data = await res.json();
    throw new Error(
      `创建分组失败: ${data.errors?.[0]?.message || res.statusText}`,
    );
  }
  console.log(`+ 分组文件夹「评论系统」已创建`);
}

async function ensureCollection(token, cfg) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  const meta = buildMeta(cfg);

  const check = await fetch(`${BASE}/collections/${cfg.collection}`, { headers });
  const existing = check.ok ? await check.json() : null;

  if (check.ok && existing?.data?.meta) {
    const res = await fetch(`${BASE}/collections/${cfg.collection}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ meta }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(
        `更新 ${cfg.collection} 失败: ${data.errors?.[0]?.message}`,
      );
    }
    console.log(`✓ ${cfg.translation} (${cfg.collection}) 已更新`);
    return;
  }

  if (check.ok && existing?.data && !existing.data.meta) {
    const res = await fetch(`${BASE}/collections/${cfg.collection}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ meta }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(
        `注册 ${cfg.collection} 失败: ${data.errors?.[0]?.message}`,
      );
    }
    console.log(`+ ${cfg.translation} (${cfg.collection}) 已注册到 Studio`);
    return;
  }

  const res = await fetch(`${BASE}/collections`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      collection: cfg.collection,
      meta,
      schema: { name: cfg.collection },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      `创建 ${cfg.collection} 失败: ${data.errors?.[0]?.message || res.statusText}`,
    );
  }
  console.log(`+ ${cfg.translation} (${cfg.collection}) 已创建`);
}

async function removeStrayCollections(token) {
  const headers = { Authorization: `Bearer ${token}` };

  for (const name of STRAY_COLLECTIONS) {
    const check = await fetch(`${BASE}/collections/${name}`, { headers });
    if (!check.ok) continue;

    const res = await fetch(`${BASE}/collections/${name}`, {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      console.log(`- 已删除误建 Collection: ${name}`);
    }
  }
}

async function configureFields(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  for (const [collection, fieldMap] of Object.entries(COLLECTION_FIELD_META)) {
    const systemFields = COLLECTION_SYSTEM_FIELDS[collection] ?? [];
    for (const field of systemFields) {
      const meta = SYSTEM_FIELDS[field];
      if (!meta) continue;
      const res = await fetch(`${BASE}/fields/${collection}/${field}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ meta }),
      });
      if (!res.ok) {
        const data = await res.json();
        console.warn(`  跳过 ${collection}.${field}: ${data.errors?.[0]?.message}`);
      }
    }
    for (const [field, meta] of Object.entries(fieldMap)) {
      const res = await fetch(`${BASE}/fields/${collection}/${field}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ meta }),
      });
      if (!res.ok) {
        const data = await res.json();
        console.warn(`  跳过 ${collection}.${field}: ${data.errors?.[0]?.message}`);
      }
    }
  }
  console.log('✓ 字段界面已配置（创建时间/更新时间自动隐藏）');
}

async function ensureCommentLayoutPreset(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const listRes = await fetch(
    `${BASE}/presets?filter[collection][_eq]=comment_manager&filter[user][_null]=true&filter[role][_null]=true&limit=1`,
    { headers },
  );
  const listData = listRes.ok ? await listRes.json() : { data: [] };
  const existing = listData.data?.[0];

  const body = {
    collection: 'comment_manager',
    layout: 'comment-manager',
    layout_query: { 'comment-manager': { page: 1 } },
  };

  if (existing?.id) {
    const res = await fetch(`${BASE}/presets/${existing.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json();
      console.warn(`  预设更新跳过: ${data.errors?.[0]?.message}`);
    }
    return;
  }

  const res = await fetch(`${BASE}/presets`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json();
    console.warn(`  预设创建跳过: ${data.errors?.[0]?.message}`);
  }
}

async function configureStudio(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const res = await fetch(`${BASE}/settings`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      project_name: '评论系统',
      project_descriptor: '评论系统管理后台',
      default_language: 'zh-CN',
      module_bar: MODULE_BAR,
      report_bug_url: null,
      report_feature_url: null,
      report_error_url: null,
      custom_css: STUDIO_TRIM_CSS.trim(),
    }),
  });

  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.errors?.[0]?.message || 'Studio 配置失败');
  }
  console.log('✓ Studio 界面已裁剪');
}

async function main() {
  console.log('等待 Directus 就绪...');
  await waitForDirectus();
  console.log('登录 Directus...');
  const token = await login();

  await removeStrayCollections(token);
  await ensureFolder(token);

  for (const cfg of COLLECTIONS) {
    await ensureCollection(token, cfg);
  }

  await configureFields(token);
  await ensureCommentLayoutPreset(token);
  await configureStudio(token);
  console.log('\n请在左侧点击「内容」→「评论系统」，应看到：渠道、产品、用户、评论、AI摘要、媒体、系统配置');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
