/** Studio 界面裁剪：隐藏用不到的平台入口 */
export const STUDIO_TRIM_CSS = `
#app a[href*="/settings/marketplace"],
#app a[href*="/settings/extensions"],
#app a[href*="/settings/flows"],
#app a[href*="/settings/ai"],
#app a[href*="/settings/translations"],
#app a[href*="/settings/bookmarks"],
#app a[href*="/settings/appearance"],
#app a[href*="/settings/insights"],
#app a[href*="/settings/data-model"],
#app a[href*="/settings/roles"],
#app a[href*="/settings/policies"],
#app a[href*="/settings/presets"],
#app a[href*="/admin/users"],
#app a[href*="/users/"],
#app [data-module="users"],
#app a[href*="github.com/directus/directus/issues"],
#app a[href*="roadmap.directus.io"],
#app a[href*="directus.io/docs"],
#app a[href*="github.com/directus/directus/releases"],
/* AI 助手 / 消息 */
#app .ai-sidebar-detail,
#app .ai-assistant,
#app button:has(i[data-icon="smart_toy"]),
#app button:has(i[data-icon="forum"]),
#app button:has(i[data-icon="chat"]),
#app button:has(i[data-icon="chat_bubble"]),
/* 通知铃铛 */
#app button:has(i[data-icon="notifications"]),
#app button:has(i[data-icon="notifications_active"]) {
  display: none !important;
}
/* 内容页面右侧 Directus 布局栏（布局选项/自动刷新/导入导出）占空间且无业务用途，整块隐藏 */
body.pl-on-content .sidebar-outlet,
body.pl-on-content aside.sidebar {
  display: none !important;
}
/* 侧栏内容隐藏后，Splitpanes 仍给它保留了右侧轨道；把第三列压到 0，内容区占满 */
body.pl-on-content .main-split {
  grid-template-columns: minmax(0, 1fr) 0px 0px !important;
}
/* 内容模型 / AI运行记录是自定义 layout 的承载集合，没有业务字段；隐藏「新建」入口 */
#app a[href*="/content/content_models/+"],
#app a[href*="/content/content_ai_logs/+"],
#app a[href*="/content/content_ai_runs/+"] {
  display: none !important;
}
/* 内容类型用自定义布局，隐藏原生新建按钮 */
#app a[href*="/content/content_types/+"],
#app a[href$="/content/content_types/+"] {
  display: none !important;
}
#app a[href*="/content/content_fields/+"],
#app a[href$="/content/content_fields/+"] {
  display: none !important;
}
#app a[href*="/content/comment_users/+"],
#app a[href*="/content/content_text_assets/+"],
#app a[href*="/content/media_files/+"],
#app a[href$="/content/comment_users/+"],
#app a[href$="/content/content_text_assets/+"],
#app a[href$="/content/media_files/+"] {
  display: none !important;
}
/* 设置导航只剩「设置」一项后，隐藏多余的分隔线（仅设置路由下生效） */
body.pl-on-settings .module-nav .v-divider,
body.pl-on-settings .module-nav .nav-divider,
body.pl-on-settings .module-nav hr {
  display: none !important;
}
/* 项目设置页隐藏用不到的分区：模块 / 可视化编辑器 / 用户注册 /
   文件和存储 / 反馈 / 共同编辑 / 映射 / 图像编辑器 */
body.pl-on-settings [data-field="modules_divider"],
body.pl-on-settings [data-field="module_bar"],
body.pl-on-settings [data-field="visual_editor_divider"],
body.pl-on-settings [data-field="visual_editor_urls"],
body.pl-on-settings [data-field="public_registration_divider"],
body.pl-on-settings [data-field="public_registration"],
body.pl-on-settings [data-field="public_registration_verify_email"],
body.pl-on-settings [data-field="public_registration_role"],
body.pl-on-settings [data-field="public_registration_email_filter"],
body.pl-on-settings [data-field="files_divider"],
body.pl-on-settings [data-field="storage_divider"],
body.pl-on-settings [data-field="storage_asset_presets"],
body.pl-on-settings [data-field="storage_asset_transform"],
body.pl-on-settings [data-field="storage_default_folder"],
body.pl-on-settings [data-field="reporting_divider"],
body.pl-on-settings [data-field="report_bug_url"],
body.pl-on-settings [data-field="report_feature_url"],
body.pl-on-settings [data-field="report_error_url"],
body.pl-on-settings [data-field="collaborative_editing_divider"],
body.pl-on-settings [data-field="collaborative_editing_enabled"],
body.pl-on-settings [data-field="map_divider"],
body.pl-on-settings [data-field="mapbox_key"],
body.pl-on-settings [data-field="basemaps"],
body.pl-on-settings [data-field="image_editor"],
body.pl-on-settings [data-field="custom_aspect_ratios"] {
  display: none !important;
}
/* 系统配置：未使用的 OIDC Token URL 隐藏（实际只用 JWKS / Userinfo / Issuer） */
#app [data-field="oidc_token_url"] {
  display: none !important;
}
/* 系统配置：AI / OIDC 单行输入，避免 TEXT 列被渲染成巨大多行框 */
#app [data-field="oidc_jwks_url"] .input,
#app [data-field="oidc_userinfo_url"] .input,
#app [data-field="oidc_issuer"] .input,
#app [data-field="ai_api_url"] .input,
#app [data-field="ai_api_key"] .input,
#app [data-field="ai_model"] .input {
  min-height: 44px !important;
  max-height: 44px !important;
  resize: none !important;
}
#app [data-field="ai_api_key"] textarea,
#app [data-field="ai_model"] textarea,
#app [data-field="ai_api_url"] textarea {
  min-height: 44px !important;
  max-height: 44px !important;
  resize: none !important;
}
/* 固定退出登录按钮（纯链接，贴在左侧模块栏底部，透明背景与模块栏融为一体）
   默认隐藏，由脚本在存在模块栏（已登录）时才显示，避免登录页出现。 */
#pl-logout {
  position: fixed;
  left: 0;
  bottom: 0;
  z-index: 50;
  width: var(--theme--navigation--modules--width, 64px);
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 10px 0 14px;
  cursor: pointer;
  border: none;
  text-decoration: none;
  background: transparent;
  color: var(--theme--foreground-subdued, #a2a5b9);
}
#pl-logout:hover {
  color: var(--theme--danger, #e35169);
}
#pl-logout .pl-logout-ico {
  font-size: 22px;
  line-height: 1;
}
#pl-logout .pl-logout-txt {
  font-size: 11px;
  line-height: 1.1;
}
/* 给模块栏底部留出退出按钮的空间，避免遮挡设置 */
#app .module-bar {
  padding-bottom: 64px !important;
}
/* 评论管理：筛选栏单行，控件高度 40px */
#app .pl-cmt-page > .pl-cmt-toolbar {
  display: flex !important;
  flex-flow: row nowrap !important;
  align-items: center !important;
  gap: 8px !important;
  width: 100% !important;
  margin-bottom: 18px !important;
  overflow-x: auto;
  --v-button-height: 40px;
  --v-input-height: 40px;
  --theme--form--field--input--height: 40px;
  --v-button-min-width: auto;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-label {
  flex: 0 0 auto !important;
  margin: 0 !important;
  margin-bottom: 0 !important;
  white-space: nowrap !important;
  font-size: 13px !important;
  line-height: 40px !important;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap {
  flex: 0 0 auto !important;
  min-width: 0 !important;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--channel,
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--sku,
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--email {
  width: 140px !important;
  max-width: 140px !important;
  flex-basis: 140px !important;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-input,
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-select {
  width: 100% !important;
  max-width: 100% !important;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl,
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-btn,
#app .pl-cmt-page > .pl-cmt-toolbar .v-input,
#app .pl-cmt-page > .pl-cmt-toolbar .v-select,
#app .pl-cmt-page > .pl-cmt-toolbar .v-button {
  flex: 0 0 auto !important;
  min-width: 0 !important;
  height: 40px !important;
  min-height: 40px !important;
  max-height: 40px !important;
  --v-button-height: 40px;
  --v-input-height: 40px;
  --v-button-min-width: auto;
}
#app .pl-cmt-page > .pl-cmt-toolbar .v-input .input,
#app .pl-cmt-page > .pl-cmt-toolbar .v-select .input,
#app .pl-cmt-page > .pl-cmt-toolbar .v-button .button {
  height: 40px !important;
  min-height: 40px !important;
  max-height: 40px !important;
  block-size: 40px !important;
  line-height: 40px !important;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
}
/* 保证产品 SKU 多行输入框高度（线上未跑 migrate 时仍可用） */
#app [data-field="sku"] textarea {
  min-height: 140px !important;
  resize: vertical;
}
/* ============ 全局视觉统一（所有界面） ============ */
/* 输入控件：统一圆角 + 聚焦光圈 */
#app .v-input .input,
#app .v-select .input,
#app .v-textarea .input {
  border-radius: 10px !important;
  transition: box-shadow .15s ease, border-color .15s ease;
}
#app .v-input .input:focus-within,
#app .v-select .input:focus-within,
#app .v-textarea .input:focus-within {
  border-color: var(--theme--primary) !important;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 22%, transparent);
}
/* 按钮 */
#app .v-button .button {
  border-radius: 10px !important;
  font-weight: 600;
  letter-spacing: .01em;
}
/* 卡片 / 弹窗 */
#app .v-card { border-radius: 16px; }
#app .v-dialog .v-card { box-shadow: 0 24px 60px rgba(0, 0, 0, .45); }
/* 提示条 */
#app .v-notice {
  border-radius: 12px;
  padding: 12px 14px;
  border: 1px solid var(--theme--border-color);
  line-height: 1.55;
}
#app .v-notice .title { font-weight: 600; }
/* 表格：表头弱化、行悬停 */
#app .v-table table th {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .06em;
  font-weight: 600;
  color: var(--theme--foreground-subdued);
}
#app .v-table table tr:hover td { background: var(--theme--background-subdued); }
/* 标签页 */
#app .v-tab { font-weight: 600; }
/* 页面标题 */
#app .title { letter-spacing: -.01em; }
/* 圈选字段（M2M）列表项卡片化 */
#app [data-field="bound_fields"] .v-list-item {
  border: 1px solid var(--theme--border-color);
  border-radius: 12px;
  margin-bottom: 8px;
  transition: border-color .15s ease, background .15s ease;
}
#app [data-field="bound_fields"] .v-list-item:hover {
  border-color: var(--theme--primary);
}
/* 自定义页面：卡片感加强 */
#app .cm-section {
  border-radius: 16px;
  box-shadow: 0 2px 14px rgba(0, 0, 0, .22);
}
#app .ft-table-wrap { border-radius: 12px; }

/* ============ 主题：极光暗夜（深空紫） ============ */
body,
#app {
  --theme--background: #0a0c13;
  --theme--background-normal: #171b29;
  --theme--background-subdued: #10131d;
  --theme--background-accent: #232a3d;
  --theme--foreground: #e8eaf2;
  --theme--foreground-normal: #b9bfd2;
  --theme--foreground-subdued: #8a90a6;
  --theme--foreground-accent: #ffffff;
  --theme--border-color: #1e2333;
  --theme--border-color-accent: #2d3450;
  --theme--border-color-subdued: #161a26;
  --theme--border-radius: 0.5rem;
  --theme--primary: #7c5cff;
  --theme--primary-accent: #9d8bff;
  --theme--primary-foreground: #ffffff;
  --theme--primary-background: color-mix(in srgb, #0a0c13, #7c5cff 14%);
  --theme--primary-subdued: color-mix(in srgb, #0a0c13, #7c5cff 30%);
  --theme--secondary: #38bdf8;
  --theme--secondary-background: color-mix(in srgb, #0a0c13, #38bdf8 14%);
  --theme--success: #22c55e;
  --theme--warning: #f59e0b;
  --theme--danger: #f43f5e;
  --theme--card--shadow: 0 10px 30px rgba(0, 0, 0, .32);
  --theme--shadow: rgba(0, 0, 0, .45);

  --theme--header--background: #0a0c13;
  --theme--header--border-color: transparent;
  --theme--header--box-shadow: none;

  --theme--navigation--background: #0c0f17;
  --theme--navigation--background-accent: #171b26;
  --theme--navigation--border-color: #161a26;
  --theme--navigation--border-width: 1px;
  --theme--navigation--project--background: #0c0f17;
  --theme--navigation--project--border-color: #161a26;
  --theme--navigation--project--border-width: 1px;
  --theme--navigation--project--foreground: #dfe2ee;
  --theme--navigation--list--background: transparent;
  --theme--navigation--list--background-hover: rgba(255, 255, 255, .05);
  --theme--navigation--list--background-active: rgba(124, 92, 255, .16);
  --theme--navigation--list--foreground: #9aa0b6;
  --theme--navigation--list--foreground-hover: #ffffff;
  --theme--navigation--list--foreground-active: #ffffff;
  --theme--navigation--list--icon--foreground: #7e8499;
  --theme--navigation--list--icon--foreground-hover: #c9c0ff;
  --theme--navigation--list--icon--foreground-active: #ad9bff;
  --theme--navigation--list--divider--border-color: rgba(255, 255, 255, .05);

  --theme--navigation--modules--background: #090b11;
  --theme--navigation--modules--border-color: #161a26;
  --theme--navigation--modules--border-width: 1px;
  --theme--navigation--modules--button--background: transparent;
  --theme--navigation--modules--button--background-hover: rgba(255, 255, 255, .06);
  --theme--navigation--modules--button--background-active: rgba(124, 92, 255, .18);
  --theme--navigation--modules--button--foreground: #7e8499;
  --theme--navigation--modules--button--foreground-hover: #ffffff;
  --theme--navigation--modules--button--foreground-active: #c9c0ff;

  --theme--form--field--input--background: #10131d;
  --theme--form--field--input--background-subdued: #0b0d14;
  --theme--form--field--input--border-color: #1e2333;
  --theme--form--field--input--border-color-hover: #2d3450;
  --theme--form--field--input--border-color-focus: #7c5cff;
  --theme--form--field--input--foreground: #e8eaf2;
  --theme--form--field--input--foreground-subdued: #8a90a6;
  --theme--form--field--label--foreground: #b6bcd0;
}

body { background-color: #0a0c13 !important; }

/* 侧边栏：品牌区、列表项与选中态 */
#app #module-navigation .v-list-item {
  border-radius: 10px !important;
}
#app #module-navigation .v-list-item.active {
  background-image: linear-gradient(90deg, rgba(124, 92, 255, .34) 0%, rgba(124, 92, 255, .08) 100%) !important;
  box-shadow: inset 3px 0 0 0 #8b6dff;
}
#app #module-navigation .v-list-item .v-icon { color: #7e8499 !important; }
#app #module-navigation .v-list-item:hover .v-icon { color: #c9c0ff !important; }
#app #module-navigation .v-list-item.active .v-icon { color: #ad9bff !important; }
#app #module-navigation .v-list-group + .v-list-group {
  border-top: 1px solid rgba(255, 255, 255, .05);
  margin-top: 6px;
  padding-top: 6px;
}

/* 侧边栏品牌区与分组标题 */
#app aside.module-nav .project-info {
  padding: 14px 14px 12px !important;
  border-bottom: 1px solid rgba(255, 255, 255, .05);
}
#app aside.module-nav .project-info .name {
  font-size: 14px;
  font-weight: 650;
  letter-spacing: .01em;
}
#app aside.module-nav .project-info .descriptor {
  font-size: 11px;
  color: #7e8499;
}
#app #module-navigation .v-list-group > .v-list-item.activator {
  height: 34px !important;
  min-height: 34px !important;
  margin-top: 4px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: .04em;
  color: #7e8499 !important;
}
#app #module-navigation .v-list-group > .v-list-item.activator > .v-list-item-icon:first-child {
  display: none !important;
}
#app #module-navigation .v-list-group > .v-list-item.activator .activator-icon button {
  color: #5f6478 !important;
}
#app #module-navigation .v-list-item {
  font-size: 13px;
}
/* 模块栏：隐藏顶部大 logo 和侧栏收合按钮（保留侧栏折叠后的展开按钮） */
#app .module-bar-logo,
#app .nav-toggle:has(i[data-icon="left_panel_close"]) {
  display: none !important;
}

/* 自定义抽屉内的 v-select 下拉菜单要高于 cm-drawer-overlay(1000)，否则菜单被抽屉遮住看不见 */
.v-menu-popper {
  z-index: 3000 !important;
}

/* 自定义布局页：隐藏原生头部，页面更清爽 */
#app .private-view:has(.ct-page) .header-bar,
#app .private-view:has(.cm-page) .header-bar,
#app .private-view:has(.cf-page) .header-bar,
#app .private-view:has(.cu-page) .header-bar,
#app .private-view:has(.tx-page) .header-bar,
#app .private-view:has(.md-page) .header-bar,
#app .private-view:has(.ft-page) .header-bar,
#app .private-view:has(.ai-logs-page) .header-bar {
  display: none !important;
}

`;

export const STUDIO_TRIM_JS = `
(function () {
  if (window.__plStudioTrim) return;
  window.__plStudioTrim = true;

  var frame = 0;
  var lastPath = '';

  function toggleLogout() {
    var el = document.getElementById('pl-logout');
    if (!el) return;
    // 只有存在模块栏（已登录）时才显示退出按钮，登录页不显示
    var loggedIn = !!document.querySelector('#app .module-bar');
    el.style.setProperty('display', loggedIn ? 'flex' : 'none', 'important');
  }

  function syncRoute() {
    var path = location.pathname;
    // 标记是否在设置路由，配合 CSS 隐藏设置导航里的分隔线
    document.body.classList.toggle('pl-on-settings', path.indexOf('/settings') !== -1);
    document.body.classList.toggle('pl-on-content', path.indexOf('/content') !== -1);
    if (path === lastPath) return;
    lastPath = path;
    // 设置模块只保留「设置」页：进入数据模型/角色/策略/书签时跳到项目设置。
    // 优先走 SPA 客户端跳转（点击导航里的「设置」链接），避免整页重载导致的闪烁。
    var needSettingsRedirect =
      /\\/settings\\/(data-model|roles|policies|presets)\\b/.test(path) ||
      /\\/settings\\/?$/.test(path);
    if (!needSettingsRedirect) {
      window.__plSettingsRedirecting = false;
      return;
    }
    if (window.__plSettingsRedirecting) return;
    window.__plSettingsRedirecting = true;
    var link = document.querySelector('a[href$="/settings/project"]');
    if (link) link.click();
    else location.replace('/admin/settings/project');
  }

  function update() {
    frame = 0;
    toggleLogout();
    syncRoute();
  }

  // DOM 变化经常成批发生；合并到下一帧，避免每次 mutation 都扫描整页。
  function scheduleUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  new MutationObserver(scheduleUpdate).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  window.addEventListener('popstate', scheduleUpdate);
  scheduleUpdate();
})();
`;

export const LOGOUT_HTML = `
<a id="pl-logout" href="/admin/logout" title="退出登录">
  <span class="pl-logout-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></span>
  <span class="pl-logout-txt">退出</span>
</a>`;

export const MODULE_BAR = [
  { type: 'module', id: 'content', enabled: true },
  { type: 'module', id: 'users', enabled: false },
  { type: 'module', id: 'files', enabled: false },
  { type: 'module', id: 'insights', enabled: false },
  { type: 'module', id: 'settings', enabled: true, locked: true },
];

export function trimSettings(settings) {
  if (!settings) return settings;
  settings.module_bar = MODULE_BAR;
  settings.project_name = settings.project_name || '评论系统';
  settings.project_descriptor = settings.project_descriptor || '评论系统管理后台';
  settings.report_bug_url = null;
  settings.report_feature_url = null;
  settings.report_error_url = null;
  settings.custom_css = STUDIO_TRIM_CSS.trim();
  return settings;
}
