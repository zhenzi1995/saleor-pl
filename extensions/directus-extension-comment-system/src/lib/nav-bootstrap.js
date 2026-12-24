/**
 * Directus 左侧菜单（两级）。
 *
 * 日常：扩展信息（内容列表 / 类型 / 字段）= Saleor 类比主路径。
 * 旧评论运营分组已移除；渠道等基础表在系统配置里隐藏。
 */

function zh(name) {
  return JSON.stringify([
    {
      language: 'zh-CN',
      translation: name,
      singular: name,
      plural: name,
    },
  ]);
}

/** 顶级文件夹（与评论运营同级） */
const FOLDERS = [
  {
    collection: 'content_extend',
    icon: 'tune',
    translation: '扩展信息',
    group: null,
    sort: 1,
    collapse: 'open',
    hidden: false,
  },
  {
    collection: 'content_files',
    icon: 'folder',
    translation: '文件内容',
    group: null,
    sort: 2,
    collapse: 'open',
    hidden: false,
  },
  {
    collection: 'content_workflow',
    icon: 'account_tree',
    translation: '工作流',
    group: null,
    sort: 3,
    collapse: 'open',
    hidden: false,
  },
  {
    collection: 'content_user_center',
    icon: 'group',
    translation: '用户中心',
    group: null,
    sort: 4,
    collapse: 'open',
    hidden: false,
  },
  {
    collection: 'content_sys',
    icon: 'settings',
    translation: '系统配置',
    group: null,
    sort: 5,
    collapse: 'open',
    hidden: false,
  },
  // 旧的「内容管理 / 系统」外壳：隐藏，避免套娃
  {
    collection: 'content_engine',
    icon: 'schema',
    translation: '内容管理',
    group: null,
    sort: 99,
    collapse: 'closed',
    hidden: true,
  },
  {
    collection: 'system_settings',
    icon: 'settings',
    translation: '系统',
    group: null,
    sort: 100,
    collapse: 'closed',
    hidden: true,
  },
];

const ITEMS = [
  // 扩展信息（主路径）
  { collection: 'content_entries', group: 'content_extend', sort: 1, translation: '内容列表' },
  { collection: 'content_types', group: 'content_extend', sort: 2, translation: '内容类型' },
  { collection: 'content_fields', group: 'content_extend', sort: 3, translation: '内容字段' },
  // 字段绑定已并入「内容类型」的「圈选字段」（M2M），菜单不再单独露出
  { collection: 'content_type_fields', group: 'content_extend', sort: 4, translation: '字段绑定', hidden: true },
  // 用户已合并到 comment_users（用户中心 → 用户管理），不再单独露出
  { collection: 'content_users', group: 'content_extend', sort: 5, translation: '用户', hidden: true },

  // 文件内容
  { collection: 'media_files', group: 'content_files', sort: 1, translation: '媒体库' },
  { collection: 'content_text_assets', group: 'content_files', sort: 2, translation: '文本库' },

  // 工作流
  {
    collection: 'content_models',
    group: 'content_workflow',
    sort: 1,
    translation: 'AI生成',
  },
  {
    collection: 'content_ai_jobs',
    group: 'content_workflow',
    sort: 2,
    translation: 'AI任务表',
    hidden: true,
  },
  {
    collection: 'content_ai_runs',
    group: 'content_workflow',
    sort: 3,
    translation: 'AI运行记录',
  },

  // 用户中心：一级可折叠分组，用户管理放在里面，排在「工作流」和「系统配置」之间
  {
    collection: 'comment_users',
    group: 'content_user_center',
    sort: 1,
    translation: '用户管理',
  },

  // 系统配置：OIDC + AI 接口；站点管理入口下线（sites 数据保留兼容），渠道仍隐藏
  { collection: 'app_settings', group: 'content_sys', sort: 1, translation: 'OIDC / AI' },
  { collection: 'sites', group: 'content_sys', sort: 2, translation: '站点管理', hidden: true },
  { collection: 'channels', group: 'content_sys', sort: 3, translation: '渠道', hidden: true },

  // 旧评论产品表继续保留给 Saleor 同步使用，但不在菜单露出
  { collection: 'products', group: 'content_sys', sort: 98, translation: '产品', hidden: true },

  // 进阶项隐藏
  { collection: 'site_channels', group: 'content_extend', sort: 90, translation: '站点渠道（遗留）', hidden: true },
  { collection: 'content_slots', group: 'content_extend', sort: 91, translation: '内容位', hidden: true },
  { collection: 'content_categories', group: 'content_extend', sort: 92, translation: '内容分类', hidden: true },
  { collection: 'content_tags', group: 'content_extend', sort: 93, translation: '内容标签', hidden: true },
  { collection: 'content_api_keys', group: 'content_extend', sort: 94, translation: 'API Keys', hidden: true },
];

async function upsertFolder(database, folder) {
  const existing = await database('directus_collections')
    .where({ collection: folder.collection })
    .first();
  const payload = {
    icon: folder.icon || 'folder',
    note: folder.note || null,
    hidden: folder.hidden === true,
    singleton: false,
    translations: zh(folder.translation),
    accountability: 'all',
    // Directus REST 对 group=null 常常不生效；bootstrap 走 DB 必须显式置空
    group: folder.group ?? null,
    collapse: folder.collapse || 'open',
    sort: folder.sort ?? null,
  };
  if (existing) {
    await database('directus_collections')
      .where({ collection: folder.collection })
      .update(payload);
  } else {
    await database('directus_collections').insert({
      collection: folder.collection,
      ...payload,
    });
  }
}

async function ensureCollectionRow(database, collection) {
  const existing = await database('directus_collections')
    .where({ collection })
    .first();
  if (existing) return existing;
  const hasTable = await database.schema.hasTable(collection);
  if (!hasTable) return null;
  await database('directus_collections').insert({
    collection,
    icon: 'box',
    hidden: false,
    singleton: false,
    accountability: 'all',
    collapse: 'open',
  });
  return database('directus_collections').where({ collection }).first();
}

async function patchItem(database, item) {
  const row = await ensureCollectionRow(database, item.collection);
  if (!row) return;
  await database('directus_collections')
    .where({ collection: item.collection })
    .update({
      group: item.group,
      sort: item.sort,
      hidden: item.hidden === true,
      translations: zh(item.translation),
      collapse: 'open',
    });
}

export async function bootstrapContentNav(database, logger) {
  try {
    const has = await database.schema.hasTable('directus_collections');
    if (!has) {
      logger?.warn?.('directus_collections 不存在，跳过菜单 bootstrap');
      return;
    }

    for (const folder of FOLDERS) {
      await upsertFolder(database, folder);
    }
    for (const item of ITEMS) {
      await patchItem(database, item);
    }
    logger?.info?.(
      '左侧菜单已优化：扩展信息 / 文件内容 / 工作流 / 用户中心 / 系统配置',
    );
  } catch (error) {
    logger?.error?.(error, '内容导航 bootstrap 失败');
  }
}
