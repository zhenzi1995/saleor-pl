import { useApi, defineLayout } from '@directus/extensions-sdk';
import { resolveComponent, openBlock, createElementBlock, createElementVNode, createVNode, withKeys, withCtx, createTextVNode, Fragment, toDisplayString, createCommentVNode, createBlock, renderList, normalizeClass, defineComponent, withDirectives, vModelCheckbox } from 'vue';

var e=[],t=[];function n(n,r){if(n&&"undefined"!=typeof document){var a,s=!0===r.prepend?"prepend":"append",d=!0===r.singleTag,i="string"==typeof r.container?document.querySelector(r.container):document.getElementsByTagName("head")[0];if(d){var u=e.indexOf(i);-1===u&&(u=e.push(i)-1,t[u]={}),a=t[u]&&t[u][s]?t[u][s]:t[u][s]=c();}else a=c();65279===n.charCodeAt(0)&&(n=n.substring(1)),a.styleSheet?a.styleSheet.cssText+=n:a.appendChild(document.createTextNode(n));}function c(){var e=document.createElement("style");if(e.setAttribute("type","text/css"),r.attributes)for(var t=Object.keys(r.attributes),n=0;n<t.length;n++)e.setAttribute(t[n],r.attributes[t[n]]);var a="prepend"===s?"afterbegin":"beforeend";return i.insertAdjacentElement(a,e),e}}

var css$5 = "\n.pl-cmt-page > .pl-cmt-toolbar {\n\tdisplay: flex !important;\n\tflex-flow: row nowrap !important;\n\talign-items: center !important;\n\tgap: 8px !important;\n\twidth: 100% !important;\n\tmargin-bottom: 18px !important;\n\toverflow-x: auto;\n\t--v-button-height: 40px;\n\t--v-input-height: 40px;\n\t--theme--form--field--input--height: 40px;\n\t--v-button-min-width: auto;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-label {\n\tflex: 0 0 auto;\n\tmargin: 0 !important;\n\twhite-space: nowrap !important;\n\tfont-size: 13px !important;\n\tline-height: 40px !important;\n\tcolor: var(--theme--foreground-subdued);\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap {\n\tflex: 0 0 auto !important;\n\tmin-width: 0 !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--channel {\n\twidth: 140px !important;\n\tmax-width: 140px !important;\n\tflex-basis: 140px !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--sku,\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--email {\n\twidth: 140px !important;\n\tmax-width: 140px !important;\n\tflex-basis: 140px !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--status {\n\twidth: 120px !important;\n\tmax-width: 120px !important;\n\tflex-basis: 120px !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-input,\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-select {\n\twidth: 100% !important;\n\tmax-width: 100% !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl,\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-btn {\n\tflex: 0 0 auto !important;\n\tmin-width: 0 !important;\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .v-input,\n.pl-cmt-page > .pl-cmt-toolbar .v-select,\n.pl-cmt-page > .pl-cmt-toolbar .v-button {\n\tflex: 0 0 auto !important;\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n\t--v-button-height: 40px;\n\t--v-input-height: 40px;\n\t--v-button-min-width: auto;\n}\n.pl-cmt-page > .pl-cmt-toolbar .v-input .input,\n.pl-cmt-page > .pl-cmt-toolbar .v-select .input,\n.pl-cmt-page > .pl-cmt-toolbar .v-button .button {\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n\tblock-size: 40px !important;\n\tline-height: 40px !important;\n\tpadding-top: 0 !important;\n\tpadding-bottom: 0 !important;\n}\n.cm-status {\n\tdisplay: inline-flex;\n\talign-items: center;\n\tpadding: 2px 8px;\n\tborder-radius: 999px;\n\tfont-size: 12px;\n\tline-height: 1.5;\n\twhite-space: nowrap;\n}\n.cm-status--published {\n\tcolor: #1f7a4d;\n\tbackground: rgba(31, 122, 77, 0.12);\n}\n.cm-status--pending {\n\tcolor: #9a6700;\n\tbackground: rgba(154, 103, 0, 0.12);\n}\n.cm-status--rejected {\n\tcolor: #b42318;\n\tbackground: rgba(180, 35, 24, 0.12);\n}\n";
n(css$5,{});

var css$4 = "\n.pl-cmt-page[data-v-f24246e0] {\n\tpadding: var(--content-padding);\n}\n.hint[data-v-f24246e0] {\n\tmargin-bottom: 16px;\n}\n.toolbar[data-v-f24246e0],\n.pl-cmt-toolbar[data-v-f24246e0] {\n\t--v-input-height: 40px;\n\t--v-button-height: 40px;\n\t--theme--form--field--input--height: 40px;\n\t--v-button-min-width: auto;\n\tdisplay: flex;\n\tflex-flow: row nowrap;\n\talign-items: center;\n\tgap: 8px;\n\twidth: 100%;\n\tmargin-bottom: 18px;\n\toverflow-x: auto;\n}\n.pl-cmt-label[data-v-f24246e0] {\n\tflex: 0 0 auto;\n\tmargin: 0;\n\tfont-size: 13px;\n\tline-height: 40px;\n\twhite-space: nowrap;\n\tcolor: var(--theme--foreground-subdued);\n}\n.pl-cmt-ctrl-wrap[data-v-f24246e0] {\n\tflex: 0 0 auto;\n\tmin-width: 0;\n}\n.pl-cmt-ctrl-wrap--channel[data-v-f24246e0],\n.pl-cmt-ctrl-wrap--sku[data-v-f24246e0],\n.pl-cmt-ctrl-wrap--email[data-v-f24246e0] {\n\twidth: 140px;\n\tmax-width: 140px;\n\tflex-basis: 140px;\n}\n.pl-cmt-ctrl-wrap[data-v-f24246e0] .v-input,\n.pl-cmt-ctrl-wrap[data-v-f24246e0] .v-select {\n\twidth: 100%;\n\tmax-width: 100%;\n}\n.pl-cmt-toolbar[data-v-f24246e0] .pl-cmt-ctrl,\n.pl-cmt-toolbar[data-v-f24246e0] .pl-cmt-btn {\n\tflex: 0 0 auto;\n\tmin-width: 0;\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n}\n.pl-cmt-toolbar[data-v-f24246e0] .v-input,\n.pl-cmt-toolbar[data-v-f24246e0] .v-select,\n.pl-cmt-toolbar[data-v-f24246e0] .v-button,\n.toolbar[data-v-f24246e0] .v-input,\n.toolbar[data-v-f24246e0] .v-select,\n.toolbar[data-v-f24246e0] .v-button {\n\tflex: 0 0 auto;\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n\t--v-button-height: 40px;\n\t--v-input-height: 40px;\n\t--v-button-min-width: auto;\n}\n.pl-cmt-toolbar[data-v-f24246e0] .v-input .input,\n.pl-cmt-toolbar[data-v-f24246e0] .v-select .input,\n.pl-cmt-toolbar[data-v-f24246e0] .v-button .button,\n.toolbar[data-v-f24246e0] .v-input .input,\n.toolbar[data-v-f24246e0] .v-select .input,\n.toolbar[data-v-f24246e0] .v-button .button {\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n\tblock-size: 40px !important;\n\tline-height: 40px !important;\n\tpadding-top: 0 !important;\n\tpadding-bottom: 0 !important;\n}\n.table-wrap[data-v-f24246e0] {\n\toverflow: auto;\n\tborder: var(--theme--border-width) solid var(--theme--border-color-subdued);\n\tborder-radius: var(--theme--border-radius);\n}\n.table[data-v-f24246e0] {\n\twidth: 100%;\n\tborder-collapse: collapse;\n\tfont-size: 14px;\n}\n.table th[data-v-f24246e0],\n.table td[data-v-f24246e0] {\n\tpadding: 10px 12px;\n\tborder-bottom: var(--theme--border-width) solid var(--theme--border-color-subdued);\n\ttext-align: left;\n\tvertical-align: top;\n}\n.table th[data-v-f24246e0] {\n\tbackground: var(--theme--background-subdued);\n\tfont-weight: 600;\n}\n.col-check[data-v-f24246e0] {\n\twidth: 44px;\n}\n.col-actions[data-v-f24246e0] {\n\twidth: 88px;\n\twhite-space: nowrap;\n}\n.content-cell[data-v-f24246e0] {\n\tmax-width: 360px;\n\tword-break: break-word;\n}\n\n/* 图片缩略图 */\n.col-media[data-v-f24246e0] {\n\twidth: 132px;\n}\n.media-thumbs[data-v-f24246e0] {\n\tdisplay: flex;\n\tflex-wrap: wrap;\n\tgap: 6px;\n}\n.media-thumb[data-v-f24246e0] {\n\tdisplay: block;\n\twidth: 40px;\n\theight: 40px;\n\tborder-radius: 6px;\n\toverflow: hidden;\n\tborder: var(--theme--border-width) solid var(--theme--border-color-subdued);\n\ttransition: transform 0.12s ease, border-color 0.12s ease;\n}\n.media-thumb[data-v-f24246e0]:hover {\n\ttransform: scale(1.05);\n\tborder-color: var(--theme--primary);\n}\n.media-thumb img[data-v-f24246e0] {\n\twidth: 100%;\n\theight: 100%;\n\tobject-fit: cover;\n\tdisplay: block;\n}\n.media-none[data-v-f24246e0] {\n\tcolor: var(--theme--foreground-subdued);\n}\n\n/* 操作按钮：幽灵图标，悬停才上色 */\n.act-btn[data-v-f24246e0] {\n\tdisplay: inline-flex;\n\talign-items: center;\n\tjustify-content: center;\n\twidth: 30px;\n\theight: 30px;\n\tmargin-right: 6px;\n\tpadding: 0;\n\tborder: none;\n\tborder-radius: 8px;\n\tbackground: transparent;\n\tcolor: var(--theme--foreground-subdued);\n\tcursor: pointer;\n\ttransition: background 0.12s ease, color 0.12s ease;\n}\n.act-btn[data-v-f24246e0]:last-child {\n\tmargin-right: 0;\n}\n.act-edit[data-v-f24246e0]:hover {\n\tbackground: var(--theme--primary-background);\n\tcolor: var(--theme--primary);\n}\n.act-del[data-v-f24246e0]:hover {\n\tbackground: var(--theme--danger-background, rgba(227, 81, 105, 0.12));\n\tcolor: var(--theme--danger);\n}\n.empty[data-v-f24246e0] {\n\ttext-align: center;\n\tcolor: var(--theme--foreground-subdued);\n\tpadding: 24px;\n}\n.pager[data-v-f24246e0] {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 12px;\n\tmargin-top: 16px;\n}\n.form-field[data-v-f24246e0] {\n\tmargin-bottom: 16px;\n}\n.form-field .label[data-v-f24246e0] {\n\tmargin-bottom: 4px;\n\tfont-size: 12px;\n\tcolor: var(--theme--foreground-subdued);\n}\n";
n(css$4,{});

var _export_sfc = (sfc, props) => {
  const target = sfc.__vccOpts || sfc;
  for (const [key, val] of props) {
    target[key] = val;
  }
  return target;
};

function mediaLinksToLines(links) {
	const arr = Array.isArray(links) ? links : [];
	return arr.filter(Boolean).join('\n');
}

function linesToMediaLinks(text) {
	return String(text || '')
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean);
}

const _sfc_main$4 = {
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			channels: [],
			channelSlug: null,
			filterSku: '',
			filterEmail: '',
			filterStatus: '',
			activeSku: '',
			activeEmail: '',
			activeStatus: '',
			comments: [],
			selection: [],
			page: 1,
			pageSize: 20,
			total: 0,
			loading: false,
			saving: false,
			error: null,
			dialogOpen: false,
			editingId: null,
			editingSku: '',
			editingEmail: '',
			form: {
				rating: 8,
				content: '',
				mediaLinksText: '',
				status: 'published',
			},
		};
	},
	computed: {
		channelItems() {
			return this.channels.map((c) => ({
				text: c.slug,
				value: c.slug,
			}));
		},
		statusItems() {
			return [
				{ text: '全部状态', value: '' },
				{ text: '已发布', value: 'published' },
				{ text: '待审核', value: 'pending' },
				{ text: '已拒绝', value: 'rejected' },
			];
		},
		totalPages() {
			return Math.ceil(this.total / this.pageSize) || 0;
		},
		allSelected() {
			return this.comments.length > 0 && this.selection.length === this.comments.length;
		},
		someSelected() {
			return this.selection.length > 0;
		},
	},
	async mounted() {
		await this.loadChannels();
		if (this.channelSlug) await this.loadComments();
	},
	methods: {
		async loadChannels() {
			const { data } = await this.api.get('/items/channels', {
				params: { fields: 'name,slug', sort: 'name', limit: -1 },
			});
			this.channels = data.data ?? [];
			if (!this.channelSlug && this.channels.length) {
				this.channelSlug = this.channels[0].slug;
			}
		},
		async loadComments() {
			if (!this.channelSlug) return;
			this.loading = true;
			this.error = null;
			this.selection = [];
			try {
				const { data } = await this.api.get(`/public-api/admin/${this.channelSlug}/comments`, {
					params: {
						page: this.page,
						pageSize: this.pageSize,
						productSku: this.activeSku || undefined,
						userEmail: this.activeEmail || undefined,
						status: this.activeStatus || undefined,
					},
				});
				this.comments = data.items ?? [];
				this.total = data.total ?? 0;
			} catch (e) {
				this.error = e?.response?.data?.error || e.message || '加载失败';
				this.comments = [];
				this.total = 0;
			} finally {
				this.loading = false;
			}
		},
		onChannelChange() {
			this.page = 1;
			this.loadComments();
		},
		applyFilter() {
			this.activeSku = this.filterSku.trim();
			this.activeEmail = this.filterEmail.trim();
			this.activeStatus = this.filterStatus || '';
			this.page = 1;
			this.loadComments();
		},
		resetFilter() {
			this.filterSku = '';
			this.filterEmail = '';
			this.filterStatus = '';
			this.activeSku = '';
			this.activeEmail = '';
			this.activeStatus = '';
			this.page = 1;
			this.loadComments();
		},
		goPage(next) {
			this.page = next;
			this.loadComments();
		},
		toggleRow(id, checked) {
			if (checked) {
				if (!this.selection.includes(id)) this.selection.push(id);
			} else {
				this.selection = this.selection.filter((x) => x !== id);
			}
		},
		toggleSelectAll(checked) {
			this.selection = checked ? this.comments.map((r) => r.id) : [];
		},
		openEdit(row) {
			this.editingId = row.id;
			this.editingSku = row.product_sku || '—';
			this.editingEmail = row.user_email || '—';
			this.form = {
				rating: row.rating,
				content: row.content,
				mediaLinksText: mediaLinksToLines(row.media_links),
				status: row.status || 'published',
			};
			this.dialogOpen = true;
		},
		parseMediaLinks() {
			return linesToMediaLinks(this.form.mediaLinksText);
		},
		async saveDialog() {
			if (!this.form.content?.trim()) return;
			this.saving = true;
			try {
				const mediaLinks = this.parseMediaLinks();
				await this.api.patch(
					`/public-api/admin/${this.channelSlug}/comments/${this.editingId}`,
					{
						rating: Number(this.form.rating),
						content: this.form.content.trim(),
						mediaLinks,
						status: this.form.status,
					},
				);
				this.dialogOpen = false;
				await this.loadComments();
			} catch (e) {
				this.error = e?.response?.data?.error || e.message || '保存失败';
			} finally {
				this.saving = false;
			}
		},
		async removeOne(row) {
			if (!confirm('确定删除这条评论？')) return;
			try {
				await this.api.delete(`/public-api/admin/${this.channelSlug}/comments/${row.id}`);
				await this.loadComments();
			} catch (e) {
				this.error = e?.response?.data?.error || e.message || '删除失败';
			}
		},
		async batchDelete() {
			if (!this.selection.length || !confirm(`确定删除选中的 ${this.selection.length} 条评论？`)) return;
			try {
				await this.api.post(`/public-api/admin/${this.channelSlug}/comments/batch-delete`, {
					ids: this.selection,
				});
				await this.loadComments();
			} catch (e) {
				this.error = e?.response?.data?.error || e.message || '批量删除失败';
			}
		},
		statusLabel(status) {
			if (status === 'pending') return '待审核';
			if (status === 'rejected') return '已拒绝';
			return '已发布';
		},
		mediaOf(row) {
			const links = row?.media_links;
			return Array.isArray(links) ? links.filter(Boolean) : [];
		},
		formatDate(value) {
			if (!value) return '—';
			return new Date(value).toLocaleString('zh-CN');
		},
	},
};

const _hoisted_1$3 = { class: "pl-cmt-page" };
const _hoisted_2$3 = { class: "pl-cmt-toolbar" };
const _hoisted_3$3 = { class: "pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--channel" };
const _hoisted_4$2 = { class: "pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--sku" };
const _hoisted_5$2 = { class: "pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--email" };
const _hoisted_6$2 = { class: "pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--status" };
const _hoisted_7$2 = {
  key: 2,
  class: "table-wrap"
};
const _hoisted_8$2 = { class: "table" };
const _hoisted_9$2 = { class: "col-check" };
const _hoisted_10$2 = { key: 0 };
const _hoisted_11$1 = { key: 1 };
const _hoisted_12$1 = { class: "content-cell" };
const _hoisted_13$1 = { class: "col-media" };
const _hoisted_14$1 = {
  key: 0,
  class: "media-thumbs"
};
const _hoisted_15$1 = ["href"];
const _hoisted_16$1 = ["src", "alt"];
const _hoisted_17$1 = {
  key: 1,
  class: "media-none"
};
const _hoisted_18$1 = { class: "col-actions" };
const _hoisted_19$1 = ["onClick"];
const _hoisted_20$1 = ["onClick"];
const _hoisted_21$1 = {
  key: 3,
  class: "pager"
};
const _hoisted_22$1 = { class: "form-field" };
const _hoisted_23$1 = { class: "form-field" };
const _hoisted_24$1 = { class: "form-field" };
const _hoisted_25$1 = { class: "form-field" };
const _hoisted_26$1 = { class: "form-field" };
const _hoisted_27$1 = { class: "form-field" };

function _sfc_render$4(_ctx, _cache, $props, $setup, $data, $options) {
  const _component_v_select = resolveComponent("v-select");
  const _component_v_input = resolveComponent("v-input");
  const _component_v_icon = resolveComponent("v-icon");
  const _component_v_button = resolveComponent("v-button");
  const _component_v_notice = resolveComponent("v-notice");
  const _component_v_checkbox = resolveComponent("v-checkbox");
  const _component_v_card_title = resolveComponent("v-card-title");
  const _component_v_textarea = resolveComponent("v-textarea");
  const _component_v_card_text = resolveComponent("v-card-text");
  const _component_v_card_actions = resolveComponent("v-card-actions");
  const _component_v_card = resolveComponent("v-card");
  const _component_v_dialog = resolveComponent("v-dialog");

  return (openBlock(), createElementBlock("div", _hoisted_1$3, [
    createElementVNode("div", _hoisted_2$3, [
      _cache[17] || (_cache[17] = createElementVNode("span", { class: "pl-cmt-label" }, "渠道", -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_3$3, [
        createVNode(_component_v_select, {
          modelValue: $data.channelSlug,
          "onUpdate:modelValue": [
            _cache[0] || (_cache[0] = $event => (($data.channelSlug) = $event)),
            $options.onChannelChange
          ],
          class: "pl-cmt-ctrl",
          items: $options.channelItems
        }, null, 8 /* PROPS */, ["modelValue", "items", "onUpdate:modelValue"])
      ]),
      _cache[18] || (_cache[18] = createElementVNode("span", { class: "pl-cmt-label" }, "产品 SKU", -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_4$2, [
        createVNode(_component_v_input, {
          modelValue: $data.filterSku,
          "onUpdate:modelValue": _cache[1] || (_cache[1] = $event => (($data.filterSku) = $event)),
          class: "pl-cmt-ctrl",
          placeholder: "筛选 SKU",
          onKeyup: withKeys($options.applyFilter, ["enter"])
        }, null, 8 /* PROPS */, ["modelValue", "onKeyup"])
      ]),
      _cache[19] || (_cache[19] = createElementVNode("span", { class: "pl-cmt-label" }, "用户邮箱", -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_5$2, [
        createVNode(_component_v_input, {
          modelValue: $data.filterEmail,
          "onUpdate:modelValue": _cache[2] || (_cache[2] = $event => (($data.filterEmail) = $event)),
          class: "pl-cmt-ctrl",
          placeholder: "筛选邮箱",
          onKeyup: withKeys($options.applyFilter, ["enter"])
        }, null, 8 /* PROPS */, ["modelValue", "onKeyup"])
      ]),
      _cache[20] || (_cache[20] = createElementVNode("span", { class: "pl-cmt-label" }, "状态", -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_6$2, [
        createVNode(_component_v_select, {
          modelValue: $data.filterStatus,
          "onUpdate:modelValue": _cache[3] || (_cache[3] = $event => (($data.filterStatus) = $event)),
          class: "pl-cmt-ctrl",
          items: $options.statusItems
        }, null, 8 /* PROPS */, ["modelValue", "items"])
      ]),
      createVNode(_component_v_button, {
        class: "pl-cmt-btn",
        onClick: $options.applyFilter
      }, {
        default: withCtx(() => [
          createVNode(_component_v_icon, {
            name: "search",
            small: "",
            left: ""
          }),
          _cache[13] || (_cache[13] = createTextVNode("筛选 "))
        ]),
        _: 1 /* STABLE */
      }, 8 /* PROPS */, ["onClick"]),
      createVNode(_component_v_button, {
        class: "pl-cmt-btn",
        secondary: "",
        onClick: $options.resetFilter
      }, {
        default: withCtx(() => [
          createVNode(_component_v_icon, {
            name: "restart_alt",
            small: "",
            left: ""
          }),
          _cache[14] || (_cache[14] = createTextVNode("重置 "))
        ]),
        _: 1 /* STABLE */
      }, 8 /* PROPS */, ["onClick"]),
      createVNode(_component_v_button, {
        class: "pl-cmt-btn",
        secondary: "",
        loading: $data.loading,
        onClick: $options.loadComments
      }, {
        default: withCtx(() => [
          createVNode(_component_v_icon, {
            name: "refresh",
            small: "",
            left: ""
          }),
          _cache[15] || (_cache[15] = createTextVNode("刷新 "))
        ]),
        _: 1 /* STABLE */
      }, 8 /* PROPS */, ["loading", "onClick"]),
      createVNode(_component_v_button, {
        class: "pl-cmt-btn",
        kind: "danger",
        disabled: !$data.selection.length || $data.loading,
        onClick: $options.batchDelete
      }, {
        default: withCtx(() => [
          createVNode(_component_v_icon, {
            name: "delete",
            small: "",
            left: ""
          }),
          _cache[16] || (_cache[16] = createTextVNode("批量删除")),
          ($data.selection.length)
            ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
                createTextVNode(" (" + toDisplayString($data.selection.length) + ")", 1 /* TEXT */)
              ], 64 /* STABLE_FRAGMENT */))
            : createCommentVNode("v-if", true)
        ]),
        _: 1 /* STABLE */
      }, 8 /* PROPS */, ["disabled", "onClick"])
    ]),
    (!$data.channelSlug)
      ? (openBlock(), createBlock(_component_v_notice, {
          key: 0,
          type: "info"
        }, {
          default: withCtx(() => _cache[21] || (_cache[21] = [
            createTextVNode("请先选择渠道")
          ])),
          _: 1 /* STABLE */
        }))
      : ($data.error)
        ? (openBlock(), createBlock(_component_v_notice, {
            key: 1,
            type: "danger"
          }, {
            default: withCtx(() => [
              createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
            ]),
            _: 1 /* STABLE */
          }))
        : (openBlock(), createElementBlock("div", _hoisted_7$2, [
            createElementVNode("table", _hoisted_8$2, [
              createElementVNode("thead", null, [
                createElementVNode("tr", null, [
                  createElementVNode("th", _hoisted_9$2, [
                    createVNode(_component_v_checkbox, {
                      "model-value": $options.allSelected,
                      indeterminate: $options.someSelected && !$options.allSelected,
                      "onUpdate:modelValue": $options.toggleSelectAll
                    }, null, 8 /* PROPS */, ["model-value", "indeterminate", "onUpdate:modelValue"])
                  ]),
                  _cache[22] || (_cache[22] = createElementVNode("th", null, "评分", -1 /* HOISTED */)),
                  _cache[23] || (_cache[23] = createElementVNode("th", null, "产品 SKU", -1 /* HOISTED */)),
                  _cache[24] || (_cache[24] = createElementVNode("th", null, "用户邮箱", -1 /* HOISTED */)),
                  _cache[25] || (_cache[25] = createElementVNode("th", null, "评论内容", -1 /* HOISTED */)),
                  _cache[26] || (_cache[26] = createElementVNode("th", { class: "col-media" }, "图片", -1 /* HOISTED */)),
                  _cache[27] || (_cache[27] = createElementVNode("th", null, "状态", -1 /* HOISTED */)),
                  _cache[28] || (_cache[28] = createElementVNode("th", null, "创建时间", -1 /* HOISTED */)),
                  _cache[29] || (_cache[29] = createElementVNode("th", { class: "col-actions" }, "操作", -1 /* HOISTED */))
                ])
              ]),
              createElementVNode("tbody", null, [
                ($data.loading)
                  ? (openBlock(), createElementBlock("tr", _hoisted_10$2, _cache[30] || (_cache[30] = [
                      createElementVNode("td", {
                        colspan: "9",
                        class: "empty"
                      }, "加载中…", -1 /* HOISTED */)
                    ])))
                  : (!$data.comments.length)
                    ? (openBlock(), createElementBlock("tr", _hoisted_11$1, _cache[31] || (_cache[31] = [
                        createElementVNode("td", {
                          colspan: "9",
                          class: "empty"
                        }, "暂无评论", -1 /* HOISTED */)
                      ])))
                    : createCommentVNode("v-if", true),
                (openBlock(true), createElementBlock(Fragment, null, renderList($data.comments, (row) => {
                  return (openBlock(), createElementBlock("tr", {
                    key: row.id
                  }, [
                    createElementVNode("td", null, [
                      createVNode(_component_v_checkbox, {
                        "model-value": $data.selection.includes(row.id),
                        "onUpdate:modelValue": $event => ($options.toggleRow(row.id, $event))
                      }, null, 8 /* PROPS */, ["model-value", "onUpdate:modelValue"])
                    ]),
                    createElementVNode("td", null, toDisplayString(row.rating), 1 /* TEXT */),
                    createElementVNode("td", null, toDisplayString(row.product_sku || '—'), 1 /* TEXT */),
                    createElementVNode("td", null, toDisplayString(row.user_email || '—'), 1 /* TEXT */),
                    createElementVNode("td", _hoisted_12$1, toDisplayString(row.content), 1 /* TEXT */),
                    createElementVNode("td", _hoisted_13$1, [
                      ($options.mediaOf(row).length)
                        ? (openBlock(), createElementBlock("div", _hoisted_14$1, [
                            (openBlock(true), createElementBlock(Fragment, null, renderList($options.mediaOf(row), (url, i) => {
                              return (openBlock(), createElementBlock("a", {
                                key: i,
                                href: url,
                                target: "_blank",
                                rel: "noopener",
                                class: "media-thumb"
                              }, [
                                createElementVNode("img", {
                                  src: url,
                                  alt: `图片 ${i + 1}`,
                                  loading: "lazy"
                                }, null, 8 /* PROPS */, _hoisted_16$1)
                              ], 8 /* PROPS */, _hoisted_15$1))
                            }), 128 /* KEYED_FRAGMENT */))
                          ]))
                        : (openBlock(), createElementBlock("span", _hoisted_17$1, "—"))
                    ]),
                    createElementVNode("td", null, [
                      createElementVNode("span", {
                        class: normalizeClass(['cm-status', `cm-status--${row.status || 'published'}`])
                      }, toDisplayString($options.statusLabel(row.status)), 3 /* TEXT, CLASS */)
                    ]),
                    createElementVNode("td", null, toDisplayString($options.formatDate(row.date_created)), 1 /* TEXT */),
                    createElementVNode("td", _hoisted_18$1, [
                      createElementVNode("button", {
                        type: "button",
                        class: "act-btn act-edit",
                        title: "编辑",
                        onClick: $event => ($options.openEdit(row))
                      }, [
                        createVNode(_component_v_icon, {
                          name: "edit",
                          small: ""
                        })
                      ], 8 /* PROPS */, _hoisted_19$1),
                      createElementVNode("button", {
                        type: "button",
                        class: "act-btn act-del",
                        title: "删除",
                        onClick: $event => ($options.removeOne(row))
                      }, [
                        createVNode(_component_v_icon, {
                          name: "delete",
                          small: ""
                        })
                      ], 8 /* PROPS */, _hoisted_20$1)
                    ])
                  ]))
                }), 128 /* KEYED_FRAGMENT */))
              ])
            ])
          ])),
    ($data.channelSlug && $data.total > 0)
      ? (openBlock(), createElementBlock("div", _hoisted_21$1, [
          createElementVNode("span", null, "共 " + toDisplayString($data.total) + " 条", 1 /* TEXT */),
          createVNode(_component_v_button, {
            small: "",
            secondary: "",
            disabled: $data.page <= 1 || $data.loading,
            onClick: _cache[4] || (_cache[4] = $event => ($options.goPage($data.page - 1)))
          }, {
            default: withCtx(() => _cache[32] || (_cache[32] = [
              createTextVNode("上一页")
            ])),
            _: 1 /* STABLE */
          }, 8 /* PROPS */, ["disabled"]),
          createElementVNode("span", null, "第 " + toDisplayString($data.page) + " / " + toDisplayString($options.totalPages) + " 页", 1 /* TEXT */),
          createVNode(_component_v_button, {
            small: "",
            secondary: "",
            disabled: $data.page >= $options.totalPages || $data.loading,
            onClick: _cache[5] || (_cache[5] = $event => ($options.goPage($data.page + 1)))
          }, {
            default: withCtx(() => _cache[33] || (_cache[33] = [
              createTextVNode("下一页")
            ])),
            _: 1 /* STABLE */
          }, 8 /* PROPS */, ["disabled"])
        ]))
      : createCommentVNode("v-if", true),
    createVNode(_component_v_dialog, {
      modelValue: $data.dialogOpen,
      "onUpdate:modelValue": _cache[11] || (_cache[11] = $event => (($data.dialogOpen) = $event)),
      onEsc: _cache[12] || (_cache[12] = $event => ($data.dialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => _cache[34] || (_cache[34] = [
                createTextVNode("编辑评论")
              ])),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                createElementVNode("div", _hoisted_22$1, [
                  _cache[35] || (_cache[35] = createElementVNode("div", { class: "label" }, "产品 SKU", -1 /* HOISTED */)),
                  createVNode(_component_v_input, {
                    "model-value": $data.editingSku,
                    disabled: ""
                  }, null, 8 /* PROPS */, ["model-value"])
                ]),
                createElementVNode("div", _hoisted_23$1, [
                  _cache[36] || (_cache[36] = createElementVNode("div", { class: "label" }, "用户邮箱", -1 /* HOISTED */)),
                  createVNode(_component_v_input, {
                    "model-value": $data.editingEmail,
                    disabled: ""
                  }, null, 8 /* PROPS */, ["model-value"])
                ]),
                createElementVNode("div", _hoisted_24$1, [
                  _cache[37] || (_cache[37] = createElementVNode("div", { class: "label" }, "评分（1-10）", -1 /* HOISTED */)),
                  createVNode(_component_v_input, {
                    modelValue: $data.form.rating,
                    "onUpdate:modelValue": _cache[6] || (_cache[6] = $event => (($data.form.rating) = $event)),
                    type: "number",
                    min: 1,
                    max: 10
                  }, null, 8 /* PROPS */, ["modelValue"])
                ]),
                createElementVNode("div", _hoisted_25$1, [
                  _cache[38] || (_cache[38] = createElementVNode("div", { class: "label" }, "评论内容", -1 /* HOISTED */)),
                  createVNode(_component_v_textarea, {
                    modelValue: $data.form.content,
                    "onUpdate:modelValue": _cache[7] || (_cache[7] = $event => (($data.form.content) = $event))
                  }, null, 8 /* PROPS */, ["modelValue"])
                ]),
                createElementVNode("div", _hoisted_26$1, [
                  _cache[39] || (_cache[39] = createElementVNode("div", { class: "label" }, "状态", -1 /* HOISTED */)),
                  createVNode(_component_v_select, {
                    modelValue: $data.form.status,
                    "onUpdate:modelValue": _cache[8] || (_cache[8] = $event => (($data.form.status) = $event)),
                    items: $options.statusItems.filter((item) => item.value)
                  }, null, 8 /* PROPS */, ["modelValue", "items"])
                ]),
                createElementVNode("div", _hoisted_27$1, [
                  _cache[40] || (_cache[40] = createElementVNode("div", { class: "label" }, "媒体链接（每行一个 URL，可选）", -1 /* HOISTED */)),
                  createVNode(_component_v_textarea, {
                    modelValue: $data.form.mediaLinksText,
                    "onUpdate:modelValue": _cache[9] || (_cache[9] = $event => (($data.form.mediaLinksText) = $event)),
                    placeholder: "https://example.com/a.jpg"
                  }, null, 8 /* PROPS */, ["modelValue"])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[10] || (_cache[10] = $event => ($data.dialogOpen = false))
                }, {
                  default: withCtx(() => _cache[41] || (_cache[41] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveDialog
                }, {
                  default: withCtx(() => _cache[42] || (_cache[42] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"])
  ]))
}
var CommentManagerPanel = /*#__PURE__*/_export_sfc(_sfc_main$4, [['render',_sfc_render$4],['__scopeId',"data-v-f24246e0"],['__file',"comment-manager-panel.vue"]]);

const _sfc_main$3 = {
	components: { CommentManagerPanel },
};

function _sfc_render$3(_ctx, _cache, $props, $setup, $data, $options) {
  const _component_comment_manager_panel = resolveComponent("comment-manager-panel");

  return (openBlock(), createBlock(_component_comment_manager_panel))
}
var LayoutComponent$3 = /*#__PURE__*/_export_sfc(_sfc_main$3, [['render',_sfc_render$3],['__file',"layout.vue"]]);

const EmptySlot$3 = defineComponent({ template: '<span />' });

var e0 = defineLayout({
	id: 'comment-manager',
	name: '评论管理',
	icon: 'rate_review',
	component: LayoutComponent$3,
	slots: {
		options: EmptySlot$3,
		sidebar: EmptySlot$3,
		actions: EmptySlot$3,
	},
	setup() {
		return {};
	},
});

var css$3 = "\n.cm-spin[data-v-63c07e20] {\n\tanimation: cm-spin-63c07e20 1s linear infinite;\n}\n@keyframes cm-spin-63c07e20 {\nto { transform: rotate(360deg);\n}\n}\n.cm-run-busy[data-v-63c07e20] {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 8px;\n\tmargin: 12px 4px 0;\n\tpadding: 10px 12px;\n\tborder: 1px solid rgba(255, 193, 7, 0.35);\n\tborder-radius: 10px;\n\tbackground: rgba(255, 193, 7, 0.08);\n\tcolor: #f5c542;\n\tfont-size: 12px;\n}\n.cm-act[data-v-63c07e20]:disabled { cursor: wait; opacity: .65;\n}\n.cm-page[data-v-63c07e20] {\n\tpadding: var(--content-padding, 32px);\n\tmax-width: 1280px;\n\tmargin: 0 auto;\n}\n.cm-header[data-v-63c07e20] {\n\tdisplay: flex;\n\talign-items: flex-start;\n\tjustify-content: space-between;\n\tgap: 24px;\n\tmargin-bottom: 24px;\n}\n.cm-title[data-v-63c07e20] {\n\tmargin: 0 0 6px;\n\tfont-size: 24px;\n\tfont-weight: 600;\n\tcolor: var(--theme--foreground);\n}\n.cm-subtitle[data-v-63c07e20] {\n\tmargin: 0;\n\tcolor: var(--theme--foreground-subdued);\n\tfont-size: 13px;\n\tline-height: 1.6;\n}\n.cm-header-actions[data-v-63c07e20] {\n\tdisplay: flex;\n\talign-items: flex-end;\n\tgap: 12px;\n\tflex: 0 0 auto;\n}\n.cm-site-select[data-v-63c07e20] {\n\twidth: 240px;\n}\n.cm-label[data-v-63c07e20] {\n\tmargin-bottom: 6px;\n\tfont-size: 12px;\n\tfont-weight: 600;\n\tcolor: var(--theme--foreground);\n}\n.cm-section[data-v-63c07e20] {\n\tmargin-bottom: 28px;\n\tpadding: 18px;\n\tborder: 1px solid var(--theme--border-color);\n\tborder-radius: var(--theme--border-radius);\n\tbackground: var(--theme--background);\n}\n.cm-section-actions[data-v-63c07e20] {\n\tdisplay: flex;\n\tgap: 8px;\n\tflex: 0 0 auto;\n}\n.cm-ai-json[data-v-63c07e20] {\n\tmax-height: 280px;\n\toverflow: auto;\n\tpadding: 12px;\n\tborder-radius: 6px;\n\tbackground: var(--theme--background-subdued, #f5f6f8);\n\tfont-size: 12px;\n\tline-height: 1.5;\n\twhite-space: pre-wrap;\n\tword-break: break-word;\n}\n.cm-ai-field-block[data-v-63c07e20] {\n\tmargin-top: 12px;\n\tpadding: 12px;\n\tborder: 1px solid var(--theme--border-color, #d3d7de);\n\tborder-radius: 8px;\n\tbackground: var(--theme--background-subdued, #f5f6f8);\n}\n.cm-ai-field-title[data-v-63c07e20] {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 8px;\n\tmargin-bottom: 8px;\n}\n.cm-section-head[data-v-63c07e20] {\n\tdisplay: flex;\n\talign-items: flex-start;\n\tjustify-content: space-between;\n\tgap: 16px;\n\tmargin-bottom: 14px;\n}\n.cm-section-title[data-v-63c07e20] {\n\tmargin: 0 0 4px;\n\tfont-size: 16px;\n\tfont-weight: 600;\n}\n.cm-muted[data-v-63c07e20] {\n\tcolor: var(--theme--foreground-subdued);\n\tfont-size: 12px;\n}\n.cm-table-wrap[data-v-63c07e20] {\n\toverflow-x: auto;\n}\n.cm-table[data-v-63c07e20] {\n\twidth: 100%;\n\tborder-collapse: collapse;\n\tfont-size: 13px;\n}\n.cm-table th[data-v-63c07e20],\n.cm-table td[data-v-63c07e20] {\n\tpadding: 10px 12px;\n\tborder-bottom: 1px solid var(--theme--border-color);\n\ttext-align: left;\n\twhite-space: nowrap;\n}\n.cm-table th[data-v-63c07e20] {\n\tcolor: var(--theme--foreground-subdued);\n\tfont-size: 11px;\n\tfont-weight: 600;\n\ttext-transform: uppercase;\n\tletter-spacing: 0.04em;\n}\n.cm-table tbody tr[data-v-63c07e20] {\n\tcursor: pointer;\n}\n.cm-table tbody tr[data-v-63c07e20]:hover,\n.cm-table tbody tr.is-active[data-v-63c07e20] {\n\tbackground: var(--theme--background-subdued);\n}\n.cm-col-actions[data-v-63c07e20] {\n\twidth: 90px;\n\ttext-align: right;\n}\n.cm-actions[data-v-63c07e20] {\n\tdisplay: flex;\n\tgap: 6px;\n\tjustify-content: flex-end;\n}\n.cm-act[data-v-63c07e20] {\n\tdisplay: inline-flex;\n\talign-items: center;\n\tjustify-content: center;\n\twidth: 28px;\n\theight: 28px;\n\tborder: 1px solid transparent;\n\tborder-radius: 6px;\n\tbackground: transparent;\n\tcolor: var(--theme--foreground-subdued);\n\tcursor: pointer;\n}\n.cm-act[data-v-63c07e20]:hover {\n\tbackground: var(--theme--background-normal);\n\tcolor: var(--theme--foreground);\n}\n.cm-act-danger[data-v-63c07e20]:hover {\n\tcolor: var(--theme--danger);\n}\n.cm-entry-preview[data-v-63c07e20] {\n\tmax-width: 420px;\n\toverflow: hidden;\n\ttext-overflow: ellipsis;\n\twhite-space: nowrap;\n\tfont-family: ui-monospace, SFMono-Regular, Menlo, monospace;\n\tfont-size: 12px;\n\tcolor: var(--theme--foreground-subdued);\n}\n.cm-status[data-v-63c07e20] {\n\tdisplay: inline-flex;\n\talign-items: center;\n\tpadding: 2px 8px;\n\tborder-radius: 999px;\n\tfont-size: 12px;\n\tline-height: 1.5;\n\twhite-space: nowrap;\n}\n.cm-status--published[data-v-63c07e20] {\n\tcolor: #1f7a4d;\n\tbackground: rgba(31, 122, 77, 0.12);\n}\n.cm-status--pending[data-v-63c07e20] {\n\tcolor: #9a6700;\n\tbackground: rgba(154, 103, 0, 0.12);\n}\n.cm-status--rejected[data-v-63c07e20] {\n\tcolor: #b42318;\n\tbackground: rgba(180, 35, 24, 0.12);\n}\n.cm-status--draft[data-v-63c07e20] {\n\tcolor: #475467;\n\tbackground: rgba(71, 84, 103, 0.12);\n}\n.cm-status--archived[data-v-63c07e20] {\n\tcolor: #6941c6;\n\tbackground: rgba(105, 65, 198, 0.12);\n}\n.cm-empty[data-v-63c07e20] {\n\tpadding: 24px;\n\ttext-align: center;\n\tcolor: var(--theme--foreground-subdued);\n}\n.cm-on[data-v-63c07e20] {\n\tcolor: var(--theme--success);\n\tfont-weight: 600;\n}\n.cm-off[data-v-63c07e20] {\n\tcolor: var(--theme--foreground-subdued);\n}\n.cm-ai-partial[data-v-63c07e20] {\n\tcolor: var(--theme--warning, #b54708);\n\tfont-weight: 600;\n}\n.cm-ai-err[data-v-63c07e20] {\n\tmax-width: 360px;\n\tcolor: var(--theme--danger, #b42318);\n\tfont-size: 12px;\n\tline-height: 1.35;\n\tword-break: break-word;\n\tcursor: copy;\n}\n.cm-form-grid[data-v-63c07e20] {\n\tdisplay: grid;\n\tgrid-template-columns: 1fr 1fr;\n\tgap: 16px;\n}\n.cm-form-field-full[data-v-63c07e20] {\n\tgrid-column: 1 / -1;\n}\n.cm-required[data-v-63c07e20] {\n\tmargin-left: 3px;\n\tcolor: var(--theme--danger, #b42318);\n}\n.cm-field-key[data-v-63c07e20] {\n\tmargin-left: 6px;\n\tfont-size: 10px;\n\tfont-weight: 400;\n\tcolor: var(--theme--foreground-subdued);\n}\n.cm-hint[data-v-63c07e20] {\n\tmargin-top: 4px;\n\tcolor: var(--theme--foreground-subdued);\n\tfont-size: 11px;\n\tline-height: 1.5;\n}\n.cm-checks[data-v-63c07e20] {\n\tdisplay: flex;\n\tflex-wrap: wrap;\n\tgap: 8px 18px;\n}\n@media (max-width: 900px) {\n.cm-header[data-v-63c07e20],\n\t.cm-section-head[data-v-63c07e20] {\n\t\tflex-direction: column;\n}\n.cm-header-actions[data-v-63c07e20] {\n\t\twidth: 100%;\n}\n.cm-site-select[data-v-63c07e20] {\n\t\twidth: 100%;\n}\n.cm-form-grid[data-v-63c07e20] {\n\t\tgrid-template-columns: 1fr;\n}\n}\n";
n(css$3,{});

var css$2 = "\n.cm-spin[data-v-63c07e20] {\n\tanimation: cm-spin-63c07e20 1s linear infinite;\n}\n@keyframes cm-spin-63c07e20 {\nto { transform: rotate(360deg);\n}\n}\n.cm-run-busy[data-v-63c07e20] {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 8px;\n\tmargin: 12px 4px 0;\n\tpadding: 10px 12px;\n\tborder: 1px solid rgba(255, 193, 7, 0.35);\n\tborder-radius: 10px;\n\tbackground: rgba(255, 193, 7, 0.08);\n\tcolor: #f5c542;\n\tfont-size: 12px;\n}\n.cm-act[data-v-63c07e20]:disabled { cursor: wait; opacity: .65;\n}\n.cm-taxonomy-grid[data-v-63c07e20] {\n\tdisplay: grid;\n\tgrid-template-columns: 1fr 1fr;\n\tgap: 20px;\n}\n.cm-taxonomy-card[data-v-63c07e20] {\n\tmin-width: 0;\n\tpadding: 14px;\n\tborder: 1px solid var(--theme--border-color);\n\tborder-radius: 10px;\n\tbackground: var(--theme--background-subdued);\n}\n.cm-taxonomy-card h3[data-v-63c07e20] {\n\tmargin: 0 0 10px;\n\tfont-size: 14px;\n}\n.cm-media-toolbar[data-v-63c07e20] {\n\tdisplay: flex;\n\tgap: 8px;\n\tmargin-bottom: 12px;\n}\n.cm-media-grid[data-v-63c07e20] {\n\tdisplay: grid;\n\tgrid-template-columns: repeat(auto-fill, minmax(120px, 1fr));\n\tgap: 10px;\n\tmax-height: 52vh;\n\toverflow: auto;\n}\n.cm-media-item[data-v-63c07e20] {\n\tdisplay: flex;\n\tflex-direction: column;\n\tgap: 6px;\n\tpadding: 6px;\n\tborder: 1px solid var(--theme--border-color);\n\tborder-radius: 8px;\n\tbackground: var(--theme--background);\n\tcursor: pointer;\n\ttext-align: left;\n}\n.cm-media-item img[data-v-63c07e20] {\n\twidth: 100%;\n\taspect-ratio: 1;\n\tobject-fit: cover;\n\tborder-radius: 5px;\n\tbackground: var(--theme--background-subdued);\n}\n.cm-media-item span[data-v-63c07e20] {\n\toverflow: hidden;\n\tcolor: var(--theme--foreground-subdued);\n\tfont-size: 11px;\n\twhite-space: nowrap;\n\ttext-overflow: ellipsis;\n}\n@media (max-width: 900px) {\n.cm-taxonomy-grid[data-v-63c07e20] {\n\t\tgrid-template-columns: 1fr;\n}\n}\n";
n(css$2,{});

function emptyType() {
	return {
		id: null,
		key: '',
		name: '',
		scope: 'product',
		renderer: 'rich_text',
		enabled: true,
		moderation: false,
		domainsText: '[]',
		settingsText: '{}',
	};
}

function emptyField() {
	return {
		id: null,
		key: '',
		label: '',
		field_type: 'text',
		required: false,
		submit_enabled: true,
		read_enabled: true,
		login_required: false,
		read_login_required: false,
		ai_enabled: false,
		is_system: false,
		enabled: true,
		position: 1,
		optionsText: '{}',
		validationText: '{}',
	};
}

function emptyAiFieldConfig(field) {
	if (field.field_type === 'account' || field.field_type === 'user') {
		return { textFolder: '/accounts' };
	}
	if (field.field_type === 'media' || field.field_type === 'media_list') {
		return { mediaFolder: '/' };
	}
	if (field.field_type === 'datetime' || field.field_type === 'date') {
		return { jitter: { minSec: 3600, maxSec: 86400 } };
	}
	return {
		prompt: `生成「${field.label || field.key}」，语言 {{language}}，产品 {{title}}`,
	};
}

function emptySlot() {
	return {
		id: null,
		type_id: '',
		scope: 'product',
		target_id: '',
		label: '',
		position: 1,
		display_mode: 'tab',
		enabled: true,
	};
}

const _sfc_main$2 = {
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			sites: [],
			siteKey: '24kvape',
			types: [],
			allFields: [],
			slots: [],
			categories: [],
			tags: [],
			apiKeys: [],
			entries: [],
			entriesLoading: false,
			selectedTypeId: null,
			loading: false,
			saving: false,
			error: null,
			libraryMediaItems: [],
			mediaFolders: ['/Media', '/'],
			mediaFolder: '/Media',
			textItems: [],
			textFolders: ['/'],
			textFolder: '/',
			textDialogOpen: false,
			textForm: { id: null, folder: '/accounts', title: '', body: '', enabled: true },
			aiJobs: [],
			aiJobDialogOpen: false,
			aiJobForm: {
				id: null,
				name: '',
				typeId: '',
				dataApiUrl: '',
				dataApiPassword: '',
				dataApiPasswordSet: false,
				fieldConfig: {},
				fieldConfigText: '{}',
				showRawJson: false,
				count: 5,
				dailyLimit: 50,
				scheduleCron: '',
				enabled: false,
			},
			typeDialogOpen: false,
			fieldDialogOpen: false,
			slotDialogOpen: false,
			entryDialogOpen: false,
			entryForm: { id: null, status: 'draft', productSku: '', locale: '', publishAt: '', data: {} },
			categoryDialogOpen: false,
			categoryForm: { id: null, name: '', slug: '', parent_id: '', position: 1, enabled: true },
			tagDialogOpen: false,
			tagForm: { id: null, name: '', slug: '', enabled: true },
			apiKeyDialogOpen: false,
			apiKeyForm: { name: '', scopes: ['content:write'], typeKeys: [] },
			newApiKey: '',
			mediaDialogOpen: false,
			mediaItems: [],
			mediaField: null,
			mediaSearch: '',
			aiDialogOpen: false,
			aiBusy: false,
			aiRunningId: null,
			aiError: null,
			aiResult: null,
			aiForm: { productSku: '', locale: 'en', prompt: '' },
			typeForm: emptyType(),
			fieldForm: emptyField(),
			slotForm: emptySlot(),
			scopeItems: [
				{ text: '产品页', value: 'product' },
				{ text: '分类页', value: 'category' },
				{ text: '全站', value: 'global' },
			],
			fieldTypeItems: [
				{ text: '单行文本', value: 'text' },
				{ text: '多行文本', value: 'textarea' },
				{ text: '富文本', value: 'rich_text' },
				{ text: '数字', value: 'number' },
				{ text: '评分', value: 'rating' },
				{ text: '日期', value: 'date' },
				{ text: '日期时间', value: 'datetime' },
				{ text: '布尔', value: 'boolean' },
				{ text: '单选', value: 'select' },
				{ text: '多选', value: 'multi_select' },
				{ text: '媒体', value: 'media' },
				{ text: '媒体列表', value: 'media_list' },
				{ text: '用户', value: 'user' },
				{ text: '账号', value: 'account' },
				{ text: '标签', value: 'tags' },
				{ text: '分类', value: 'category' },
				{ text: 'JSON', value: 'json' },
			],
			apiScopeItems: [
				{ text: '内容写入', value: 'content:write' },
				{ text: '内容读取', value: 'content:read' },
				{ text: '产品抽样', value: 'products:sample' },
			],
			displayModeItems: [
				{ text: 'Tab', value: 'tab' },
				{ text: '区块', value: 'section' },
				{ text: '折叠', value: 'accordion' },
				{ text: '侧栏', value: 'sidebar' },
			],
			entryStatusItems: [
				{ text: '草稿', value: 'draft' },
				{ text: '待审核', value: 'pending' },
				{ text: '定时发布', value: 'scheduled' },
				{ text: '已发布', value: 'published' },
				{ text: '已拒绝', value: 'rejected' },
				{ text: '已归档', value: 'archived' },
			],
			localeItems: [
				{ text: 'English', value: 'en' },
				{ text: '日本語', value: 'ja' },
				{ text: '中文', value: 'zh' },
				{ text: 'Deutsch', value: 'de' },
				{ text: 'Français', value: 'fr' },
				{ text: 'Español', value: 'es' },
				{ text: 'Polski', value: 'pl' },
			],
		};
	},
	computed: {
		siteItems() {
			return this.sites.map((site) => ({
				text: `${site.name} (${site.key})`,
				value: site.key,
			}));
		},
		selectedType() {
			return this.types.find((type) => type.id === this.selectedTypeId) || null;
		},
		fields() {
			return this.allFields
				.filter((field) => field.type_id === this.selectedTypeId)
				.sort((a, b) => {
					const byPosition = Number(a.position || 0) - Number(b.position || 0);
					return byPosition || String(a.key).localeCompare(String(b.key));
				});
		},
		entryFields() {
			return this.fields.filter((field) => field.enabled !== false);
		},
		categoryItems() {
			return this.categories.map((row) => ({
				text: `${this.categoryDepth(row)}${row.name} (${row.slug})`,
				value: row.slug,
			}));
		},
		tagItems() {
			return this.tags.map((row) => ({ text: `${row.name} (${row.slug})`, value: row.slug }));
		},
		categoryParentItems() {
			const blocked = new Set([this.categoryForm.id].filter(Boolean));
			let changed = true;
			while (changed) {
				changed = false;
				for (const row of this.categories) {
					if (row.parent_id && blocked.has(row.parent_id) && !blocked.has(row.id)) {
						blocked.add(row.id);
						changed = true;
					}
				}
			}
			return this.categories
				.filter((row) => !blocked.has(row.id))
				.map((row) => ({ text: `${this.categoryDepth(row)}${row.name}`, value: row.id }));
		},
		typeItems() {
			return this.types.map((type) => ({
				text: `${type.name} (${type.key})`,
				value: type.id,
			}));
		},
		typeKeyItems() {
			return this.types.map((type) => ({
				text: `${type.name} (${type.key})`,
				value: type.key,
			}));
		},
		aiJobTypeItems() {
			return this.types.map((type) => ({
				text: `${type.name} (${type.key})`,
				value: type.id,
			}));
		},
		aiJobFieldRows() {
			const typeId = this.aiJobForm.typeId;
			if (!typeId) return [];
			return this.allFields.filter(
				(field) => field.type_id === typeId && field.ai_enabled && !field.is_system,
			);
		},
		textFolderItems() {
			return (this.textFolders || ['/']).map((folder) => ({ text: folder, value: folder }));
		},
		mediaFolderItems() {
			return (this.mediaFolders || ['/']).map((folder) => ({ text: folder, value: folder }));
		},
	},
	async mounted() {
		await this.loadSites();
		await this.loadAll();
	},
	methods: {
		apiError(error) {
			return (
				error?.response?.data?.errors?.[0]?.message ||
				error?.response?.data?.error ||
				error?.message ||
				'请求失败'
			);
		},
		async getItems(collection, options = {}) {
			const params = new URLSearchParams();
			params.set('limit', String(options.limit ?? -1));
			params.set('fields', options.fields || '*');
			if (options.sort) params.set('sort', options.sort);
			if (options.filter) params.set('filter', JSON.stringify(options.filter));
			const { data } = await this.api.get(`/items/${collection}?${params.toString()}`);
			return data.data ?? [];
		},
		async loadSites() {
			try {
				this.sites = await this.getItems('sites', {
					fields: 'key,name,enabled',
					sort: 'key',
				});
				if (this.sites.length && !this.sites.some((site) => site.key === this.siteKey)) {
					this.siteKey = this.sites[0].key;
				}
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		categoryDepth(row) {
			let depth = 0;
			let current = row;
			const seen = new Set();
			while (current?.parent_id && !seen.has(current.id) && depth < 6) {
				seen.add(current.id);
				current = this.categories.find((item) => item.id === current.parent_id);
				depth += 1;
			}
			return '— '.repeat(depth);
		},
		async loadApiKeys() {
			try {
				const { data } = await this.api.get(
					`/public-api/content/admin/api-keys?site=${encodeURIComponent(this.siteKey)}`,
				);
				this.apiKeys = data.items || [];
			} catch {
				this.apiKeys = [];
			}
		},
		async reloadAll() {
			await this.loadSites();
			await this.loadAll();
		},
		async loadAll() {
			if (!this.siteKey) return;
			this.loading = true;
			this.error = null;
			try {
				// Phase 6：类型全局共享（site_key 为空）；兼容迁移期站点残留
				const sharedTypes = await this.getItems('content_types', {
					filter: { site_key: { _null: true } },
					sort: 'key',
				});
				const siteTypes = await this.getItems('content_types', {
					filter: { site_key: { _eq: this.siteKey } },
					sort: 'key',
				});
				const typeByKey = new Map();
				for (const row of [...siteTypes, ...sharedTypes]) {
					typeByKey.set(row.key, row);
				}
				this.types = [...typeByKey.values()].sort((a, b) =>
					String(a.key).localeCompare(String(b.key)),
				);
				const typeIds = this.types.map((type) => type.id);
				this.allFields = typeIds.length
					? await this.getItems('content_fields', {
							filter: { type_id: { _in: typeIds } },
							sort: 'position,key',
						})
					: [];
				this.slots = await this.getItems('content_slots', {
					filter: { site_key: { _eq: this.siteKey } },
					sort: 'position',
				});
				this.categories = await this.getItems('content_categories', {
					filter: { site_key: { _eq: this.siteKey } },
					sort: 'position,name',
				});
				this.tags = await this.getItems('content_tags', {
					filter: { site_key: { _eq: this.siteKey } },
					sort: 'name',
				});
				await this.loadApiKeys();
				await this.loadLibraryMedia();
				await this.loadTexts();
				await this.loadAiJobs();
				if (!this.selectedTypeId || !this.types.some((type) => type.id === this.selectedTypeId)) {
					this.selectedTypeId = this.types[0]?.id ?? null;
				}
				await this.loadEntries();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.loading = false;
			}
		},
		onSiteChange() {
			this.selectedTypeId = null;
			this.loadAll();
		},
		fieldCount(typeId) {
			return this.allFields.filter((field) => field.type_id === typeId).length;
		},
		typeName(typeId) {
			return this.types.find((type) => type.id === typeId)?.name || typeId;
		},
		yesNo(value) {
			return value ? '✓' : '—';
		},
		parseObject(text, label) {
			const raw = String(text || '').trim();
			if (!raw) return {};
			try {
				const value = JSON.parse(raw);
				if (!value || typeof value !== 'object' || Array.isArray(value)) {
					throw new Error('必须是 JSON 对象');
				}
				return value;
			} catch (error) {
				throw new Error(`${label} 不是合法 JSON：${error.message}`);
			}
		},
		formatObject(value) {
			return JSON.stringify(value || {}, null, 2);
		},
		selectType(typeId) {
			this.selectedTypeId = typeId;
			void this.loadEntries();
		},
		async loadEntries() {
			if (!this.selectedTypeId) {
				this.entries = [];
				return;
			}
			this.entriesLoading = true;
			try {
				this.entries = await this.getItems('content_entries', {
					filter: {
						type_id: { _eq: this.selectedTypeId },
						site_key: { _eq: this.siteKey },
					},
					sort: '-date_created',
					limit: 100,
				});
			} catch (error) {
				this.error = this.apiError(error);
				this.entries = [];
			} finally {
				this.entriesLoading = false;
			}
		},
		openCategoryDialog(row = null) {
			this.error = null;
			this.categoryForm = row
				? {
						id: row.id,
						name: row.name,
						slug: row.slug,
						parent_id: row.parent_id || '',
						position: Number(row.position || 0),
						enabled: row.enabled !== false,
					}
				: { id: null, name: '', slug: '', parent_id: '', position: this.categories.length + 1, enabled: true };
			this.categoryDialogOpen = true;
		},
		async saveCategory() {
			const name = String(this.categoryForm.name || '').trim();
			const slug = String(this.categoryForm.slug || '').trim();
			if (!name || !/^[a-z0-9_-]{1,128}$/i.test(slug)) {
				this.error = '分类名称必填，slug 只能包含字母、数字、下划线、中划线';
				return;
			}
			if (this.categoryForm.parent_id) {
				const blocked = new Set([this.categoryForm.id].filter(Boolean));
				let changed = true;
				while (changed) {
					changed = false;
					for (const row of this.categories) {
						if (row.parent_id && blocked.has(row.parent_id) && !blocked.has(row.id)) {
							blocked.add(row.id);
							changed = true;
						}
					}
				}
				if (blocked.has(this.categoryForm.parent_id)) {
					this.error = '父分类不能是自己或自己的子分类';
					return;
				}
			}
			const payload = {
				site_key: this.siteKey,
				name,
				slug,
				parent_id: this.categoryForm.parent_id || null,
				position: Number(this.categoryForm.position) || 0,
				enabled: Boolean(this.categoryForm.enabled),
			};
			this.saving = true;
			try {
				if (this.categoryForm.id) {
					await this.api.patch(`/items/content_categories/${this.categoryForm.id}`, payload);
				} else {
					await this.api.post('/items/content_categories', payload);
				}
				this.categoryDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeCategory(row) {
			if (!confirm(`删除分类「${row.name}」？子分类会变成顶级分类。`)) return;
			try {
				await this.api.delete(`/items/content_categories/${row.id}`);
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openTagDialog(row = null) {
			this.error = null;
			this.tagForm = row
				? { id: row.id, name: row.name, slug: row.slug, enabled: row.enabled !== false }
				: { id: null, name: '', slug: '', enabled: true };
			this.tagDialogOpen = true;
		},
		async saveTag() {
			const name = String(this.tagForm.name || '').trim();
			const slug = String(this.tagForm.slug || '').trim();
			if (!name || !/^[a-z0-9_-]{1,128}$/i.test(slug)) {
				this.error = '标签名称必填，slug 只能包含字母、数字、下划线、中划线';
				return;
			}
			const payload = { site_key: this.siteKey, name, slug, enabled: Boolean(this.tagForm.enabled) };
			this.saving = true;
			try {
				if (this.tagForm.id) {
					await this.api.patch(`/items/content_tags/${this.tagForm.id}`, payload);
				} else {
					await this.api.post('/items/content_tags', payload);
				}
				this.tagDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeTag(row) {
			if (!confirm(`删除标签「${row.name}」？`)) return;
			try {
				await this.api.delete(`/items/content_tags/${row.id}`);
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openApiKeyDialog() {
			this.error = null;
			this.newApiKey = '';
			this.apiKeyForm = { name: '', scopes: ['content:write'], typeKeys: [] };
			this.apiKeyDialogOpen = true;
		},
		async createApiKey() {
			const name = String(this.apiKeyForm.name || '').trim();
			if (!name) {
				this.error = 'API Key 名称必填';
				return;
			}
			this.saving = true;
			try {
				const { data } = await this.api.post('/public-api/content/admin/api-keys', {
					site: this.siteKey,
					name,
					scopes: this.apiKeyForm.scopes,
					typeKeys: this.apiKeyForm.typeKeys,
				});
				this.newApiKey = data.key;
				await this.loadApiKeys();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async toggleApiKey(row) {
			try {
				await this.api.patch(`/public-api/content/admin/api-keys/${row.id}`, {
					enabled: !row.enabled,
				});
				await this.loadApiKeys();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		async removeApiKey(row) {
			if (!confirm(`删除 API Key「${row.name}」？`)) return;
			try {
				await this.api.delete(`/public-api/content/admin/api-keys/${row.id}`);
				await this.loadApiKeys();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		async copyApiKey() {
			if (!this.newApiKey) return;
			try {
				await navigator.clipboard.writeText(this.newApiKey);
			} catch {
				/* ignore */
			}
		},
		async openMediaPicker(field) {
			this.mediaField = field;
			this.mediaSearch = '';
			this.mediaDialogOpen = true;
			await this.loadMedia();
		},
		async uploadMedia(event) {
			const file = event?.target?.files?.[0];
			if (!file) return;
			const form = new FormData();
			form.append('file', file);
			try {
				const folder = encodeURIComponent(this.mediaFolder || '/');
				await this.api.post(
					`/public-api/content/admin/media?site=${encodeURIComponent(this.siteKey)}&folder=${folder}`,
					form,
				);
				event.target.value = '';
				await this.loadMedia();
				await this.loadLibraryMedia();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		async uploadMediaToLibrary(event) {
			await this.uploadMedia(event);
		},
		async loadMedia() {
			try {
				const q = encodeURIComponent(this.mediaSearch || '');
				const folder = encodeURIComponent(this.mediaFolder || '');
				const site = encodeURIComponent(this.siteKey);
				const { data } = await this.api.get(
					`/public-api/content/admin/media?site=${site}&search=${q}&folder=${folder}&limit=80`,
				);
				this.mediaItems = data.items || [];
				if (Array.isArray(data.folders) && data.folders.length) {
					this.mediaFolders = data.folders;
				}
			} catch (error) {
				this.mediaItems = [];
				this.error = this.apiError(error);
			}
		},
		async loadLibraryMedia() {
			try {
				const folder = encodeURIComponent(this.mediaFolder || '/');
				const site = encodeURIComponent(this.siteKey);
				const { data } = await this.api.get(
					`/public-api/content/admin/media?site=${site}&folder=${folder}&limit=80`,
				);
				this.libraryMediaItems = data.items || [];
				if (Array.isArray(data.folders) && data.folders.length) {
					this.mediaFolders = data.folders;
				}
			} catch {
				this.libraryMediaItems = [];
			}
		},
		async loadTexts() {
			try {
				const site = encodeURIComponent(this.siteKey);
				const folder = encodeURIComponent(this.textFolder || '');
				const { data } = await this.api.get(
					`/public-api/content/admin/texts?site=${site}&folder=${folder}&limit=200`,
				);
				this.textItems = data.items || [];
				if (Array.isArray(data.folders) && data.folders.length) {
					this.textFolders = data.folders;
				}
			} catch {
				this.textItems = [];
			}
		},
		openTextDialog(row) {
			this.error = null;
			if (row) {
				this.textForm = {
					id: row.id,
					folder: row.folder || '/',
					title: row.title || '',
					body: row.body || '',
					enabled: row.enabled !== false,
				};
			} else {
				this.textForm = {
					id: null,
					folder: this.textFolder || '/accounts',
					title: '',
					body: '',
					enabled: true,
				};
			}
			this.textDialogOpen = true;
		},
		async saveText() {
			this.saving = true;
			this.error = null;
			try {
				const payload = {
					folder: this.textForm.folder,
					title: this.textForm.title,
					body: this.textForm.body,
					enabled: this.textForm.enabled,
				};
				if (this.textForm.id) {
					await this.api.patch(`/public-api/content/admin/texts/${this.textForm.id}`, payload);
				} else {
					await this.api.post(
						`/public-api/content/admin/texts?site=${encodeURIComponent(this.siteKey)}`,
						payload,
					);
				}
				this.textDialogOpen = false;
				await this.loadTexts();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeText(row) {
			if (!confirm(`删除文本「${row.title || row.id}」？`)) return;
			try {
				await this.api.delete(`/public-api/content/admin/texts/${row.id}`);
				await this.loadTexts();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		async loadAiJobs() {
			try {
				const { data } = await this.api.get('/public-api/content/admin/ai-jobs');
				this.aiJobs = data.items || [];
			} catch {
				this.aiJobs = [];
			}
		},
		shortUrl(url) {
			if (!url) return '未配置';
			try {
				const parsed = new URL(url);
				return parsed.host + (parsed.pathname === '/' ? '' : parsed.pathname);
			} catch {
				return String(url).slice(0, 40);
			}
		},
		aiRunStatusLabel(status) {
			const map = {
				running: '运行中',
				done: '成功',
				partial: '部分失败',
				failed: '失败',
			};
			return map[status] || status || '—';
		},
		aiRunStatusClass(status) {
			if (status === 'done') return 'cm-on';
			if (status === 'partial') return 'cm-ai-partial';
			if (status === 'failed') return 'cm-off';
			return 'cm-muted';
		},
		defaultFieldConfigForType(typeId) {
			const fields = this.allFields.filter(
				(field) => field.type_id === typeId && field.ai_enabled && !field.is_system,
			);
			const config = {};
			for (const field of fields) {
				config[field.key] = emptyAiFieldConfig(field);
			}
			return config;
		},
		normalizeAiFieldConfig(typeId, existing = {}) {
			const base = this.defaultFieldConfigForType(typeId);
			const merged = { ...base };
			for (const [key, value] of Object.entries(existing || {})) {
				merged[key] = {
					...(merged[key] || {}),
					...(value && typeof value === 'object' ? value : {}),
				};
				if (merged[key].jitter && typeof merged[key].jitter !== 'object') {
					merged[key].jitter = { minSec: 3600, maxSec: 86400 };
				}
				if (merged[key].jitter) {
					merged[key].jitter = {
						minSec: Number(merged[key].jitter.minSec) || 3600,
						maxSec: Number(merged[key].jitter.maxSec) || 86400,
					};
				}
			}
			return merged;
		},
		onAiJobTypeChange(typeId) {
			const id = typeId || this.aiJobForm.typeId;
			this.aiJobForm.fieldConfig = this.normalizeAiFieldConfig(id, {});
			this.aiJobForm.fieldConfigText = JSON.stringify(this.aiJobForm.fieldConfig, null, 2);
		},
		syncFieldConfigFromText() {
			try {
				const parsed = JSON.parse(this.aiJobForm.fieldConfigText || '{}');
				this.aiJobForm.fieldConfig = this.normalizeAiFieldConfig(this.aiJobForm.typeId, parsed);
				this.aiJobForm.fieldConfigText = JSON.stringify(this.aiJobForm.fieldConfig, null, 2);
			} catch {
				this.error = '字段配置不是合法 JSON';
			}
		},
		syncFieldConfigText() {
			this.aiJobForm.fieldConfigText = JSON.stringify(this.aiJobForm.fieldConfig || {}, null, 2);
		},
		openAiJobDialog(row) {
			this.error = null;
			if (row) {
				const fieldConfig = this.normalizeAiFieldConfig(row.typeId, row.fieldConfig || {});
				this.aiJobForm = {
					id: row.id,
					name: row.name,
					typeId: row.typeId,
					dataApiUrl: row.dataApiUrl || '',
					dataApiPassword: '',
					dataApiPasswordSet: Boolean(row.dataApiPasswordSet),
					count: row.sampleCount || (row.productSource && row.productSource.count) || 5,
					dailyLimit: row.dailyLimit || 50,
					scheduleCron: row.scheduleCron || '',
					enabled: Boolean(row.enabled),
					showRawJson: false,
					fieldConfig,
					fieldConfigText: JSON.stringify(fieldConfig, null, 2),
				};
			} else {
				const typeId = this.aiJobTypeItems[0]?.value || '';
				const fieldConfig = this.normalizeAiFieldConfig(typeId, {});
				this.aiJobForm = {
					id: null,
					name: '',
					typeId,
					dataApiUrl: '',
					dataApiPassword: '',
					dataApiPasswordSet: false,
					count: 5,
					dailyLimit: 50,
					scheduleCron: '',
					enabled: false,
					showRawJson: false,
					fieldConfig,
					fieldConfigText: JSON.stringify(fieldConfig, null, 2),
				};
			}
			this.aiJobDialogOpen = true;
		},
		async saveAiJob() {
			this.saving = true;
			this.error = null;
			try {
				if (this.aiJobForm.showRawJson) {
					this.syncFieldConfigFromText();
					if (this.error) throw new Error(this.error);
				} else {
					this.syncFieldConfigText();
				}
				if (!String(this.aiJobForm.dataApiUrl || '').trim()) {
					throw new Error('请填写数据接口 URL');
				}
				const fieldConfig = this.aiJobForm.fieldConfig || {};
				const payload = {
					name: this.aiJobForm.name,
					typeId: this.aiJobForm.typeId,
					enabled: this.aiJobForm.enabled,
					fieldConfig,
					dataApiUrl: this.aiJobForm.dataApiUrl,
					sampleCount: Number(this.aiJobForm.count) || 5,
					scheduleCron: this.aiJobForm.scheduleCron || null,
					dailyLimit: Number(this.aiJobForm.dailyLimit) || 50,
				};
				if (this.aiJobForm.dataApiPassword) {
					payload.dataApiPassword = this.aiJobForm.dataApiPassword;
				}
				if (this.aiJobForm.id) {
					await this.api.patch(`/public-api/content/admin/ai-jobs/${this.aiJobForm.id}`, payload);
				} else {
					await this.api.post('/public-api/content/admin/ai-jobs', payload);
				}
				this.aiJobDialogOpen = false;
				await this.loadAiJobs();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async runAiJobNow(row) {
			if (!confirm(`立即运行「${row.name}」？结果只会写入草稿，请到「内容列表」发布。`)) return;
			if (this.aiRunningId) return;
			this.aiRunningId = row.id;
			this.error = null;
			try {
				const { data } = await this.api.post(
					`/public-api/content/admin/ai-jobs/${row.id}/run`,
					{ force: true },
				);
				const errHint =
					Array.isArray(data.errors) && data.errors.length
						? `\n首条错误：${data.errors[0].productSku || ''} ${data.errors[0].error || ''}`
						: '';
				alert(`完成：成功 ${data.created} 条，失败 ${data.failed || 0}${errHint}\n详情见「系统配置 → AI日志」`);
				await this.loadAiJobs();
				await this.loadEntries();
			} catch (error) {
				this.error = this.apiError(error);
				await this.loadAiJobs();
			} finally {
				this.aiRunningId = null;
			}
		},
		async toggleAiJob(row) {
			try {
				await this.api.patch(`/public-api/content/admin/ai-jobs/${row.id}`, {
					enabled: !row.enabled,
				});
				await this.loadAiJobs();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		async removeAiJob(row) {
			if (!confirm(`删除工作流「${row.name}」？`)) return;
			try {
				await this.api.delete(`/public-api/content/admin/ai-jobs/${row.id}`);
				await this.loadAiJobs();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		pickMedia(item) {
			const field = this.mediaField;
			if (!field) return;
			if (field.field_type === 'media_list') {
				const current = Array.isArray(this.entryForm.data[field.key]) ? this.entryForm.data[field.key] : [];
				this.entryForm.data[field.key] = [...new Set([...current, item.url])];
			} else {
				this.entryForm.data[field.key] = item.url;
			}
			this.mediaDialogOpen = false;
		},
		async previewEntry(row) {
			try {
				const { data } = await this.api.post('/public-api/content/admin/preview-link', {
					entryId: row.id,
				});
				const url = data.url || data.token;
				if (!url) throw new Error('没有预览地址');
				window.open(url, '_blank', 'noopener');
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openCreateEntry() {
			if (!this.selectedType) return;
			this.error = null;
			const data = {};
			for (const field of this.entryFields) {
				if (field.field_type === 'boolean') data[field.key] = false;
				else if (field.field_type === 'multi_select' || field.field_type === 'tags') data[field.key] = [];
				else if (field.field_type === 'media_list') data[field.key] = [];
				else data[field.key] = '';
			}
			this.entryForm = {
				id: null,
				status: 'draft',
				productSku: '',
				locale: '',
				publishAt: '',
				authorName: '',
				publishedAt: null,
				data,
			};
			this.entryDialogOpen = true;
		},
		openEditEntry(row) {
			this.error = null;
			this.entryForm = {
				id: row.id,
				status: row.status || 'draft',
				productSku: row.product_sku || '',
				locale: row.locale || '',
				publishAt: row.publish_at ? this.toLocalInput(row.publish_at) : '',
				authorName: row.author_name || '',
				publishedAt: row.published_at || null,
				data: { ...(row.data || {}) },
			};
			this.entryDialogOpen = true;
		},
		choiceItems(field) {
			const choices = field?.options?.choices;
			if (!Array.isArray(choices)) return [];
			return choices.map((choice) => {
				if (typeof choice === 'string') return { text: choice, value: choice };
				return {
					text: String(choice.text ?? choice.label ?? choice.value ?? ''),
					value: choice.value ?? choice.text ?? choice.label,
				};
			});
		},
		fieldText(field) {
			const value = this.entryForm.data[field.key];
			if (value == null) return '';
			if (Array.isArray(value)) return value.join(field.field_type === 'media_list' ? '\n' : ', ');
			if (typeof value === 'object') return JSON.stringify(value, null, 2);
			return String(value);
		},
		updateField(field, value) {
			const text = String(value ?? '');
			if (field.field_type === 'multi_select' || field.field_type === 'tags') {
				this.entryForm.data[field.key] = text
					.split(',')
					.map((item) => item.trim())
					.filter(Boolean);
				return;
			}
			if (field.field_type === 'media_list') {
				this.entryForm.data[field.key] = text
					.split(/\n+/)
					.map((item) => item.trim())
					.filter(Boolean);
				return;
			}
			if (field.field_type === 'json') {
				try {
					this.entryForm.data[field.key] = JSON.parse(text);
				} catch {
					this.entryForm.data[field.key] = text;
				}
				return;
			}
			if (field.field_type === 'number' || field.field_type === 'rating') {
				this.entryForm.data[field.key] = text === '' ? null : Number(text);
				return;
			}
			this.entryForm.data[field.key] = text;
		},
		cleanEntryData() {
			const data = { ...this.entryForm.data };
			for (const field of this.entryFields) {
				const value = data[field.key];
				if (value === '' || value == null) {
					delete data[field.key];
					continue;
				}
				if (Array.isArray(value) && value.length === 0) delete data[field.key];
			}
			return data;
		},
		async saveEntry() {
			if (!this.selectedTypeId) return;
			this.error = null;
			const payload = {
				status: this.entryForm.status,
				product_sku: this.entryForm.productSku.trim() || null,
				locale: this.entryForm.locale.trim() || null,
				publish_at: this.entryForm.publishAt
					? new Date(this.entryForm.publishAt).toISOString()
					: null,
				data: this.cleanEntryData(),
			};
			this.saving = true;
			try {
				if (this.entryForm.id) {
					await this.api.patch(`/items/content_entries/${this.entryForm.id}`, payload);
				} else {
					await this.api.post('/items/content_entries', {
						...payload,
						type_id: this.selectedTypeId,
						site_key: this.siteKey,
					});
				}
				this.entryDialogOpen = false;
				await this.loadEntries();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeEntry(row) {
			if (!confirm('删除这个内容条目？')) return;
			try {
				await this.api.delete(`/items/content_entries/${row.id}`);
				await this.loadEntries();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		entryStatusLabel(status) {
			const item = this.entryStatusItems.find((entry) => entry.value === status);
			return item?.text || status || '草稿';
		},
		entryPreview(data) {
			const text = JSON.stringify(data || {});
			return text.length > 90 ? `${text.slice(0, 90)}…` : text;
		},
		formatDate(value) {
			if (!value) return '—';
			return new Date(value).toLocaleString('zh-CN');
		},
		toLocalInput(value) {
			if (!value) return '';
			const date = new Date(value);
			if (Number.isNaN(date.getTime())) return '';
			const pad = (n) => String(n).padStart(2, '0');
			return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
		},
		openAiDraft() {
			if (!this.selectedType || this.selectedType.key === 'product_review') return;
			this.error = null;
			this.aiError = null;
			this.aiResult = null;
			this.aiForm = { productSku: '', locale: 'en', prompt: '' };
			this.aiDialogOpen = true;
		},
		async runAiDraft() {
			if (!this.selectedType) return;
			this.aiBusy = true;
			this.aiError = null;
			this.aiResult = null;
			try {
				const { data } = await this.api.post('/public-api/content/admin/ai-draft', {
					site: this.siteKey,
					typeKey: this.selectedType.key,
					productSku: this.aiForm.productSku.trim() || null,
					locale: this.aiForm.locale,
					prompt: this.aiForm.prompt.trim(),
				});
				this.aiResult = data;
				await this.loadEntries();
			} catch (error) {
				this.aiError =
					error?.response?.data?.error ||
					error?.response?.data?.errors?.[0]?.message ||
					error.message ||
					'生成失败';
			} finally {
				this.aiBusy = false;
			}
		},
		pretty(value) {
			return JSON.stringify(value || {}, null, 2);
		},
		openCreateType() {
			this.error = null;
			this.typeForm = emptyType();
			this.typeDialogOpen = true;
		},
		openEditType(row) {
			this.error = null;
			const settings = row.settings && typeof row.settings === 'object' ? row.settings : {};
			this.typeForm = {
				id: row.id,
				key: row.key,
				name: row.name,
				scope: row.scope || 'product',
				renderer: row.renderer || 'rich_text',
				enabled: row.enabled !== false,
				moderation: row.moderation === true || settings.moderation === true,
				domainsText: this.formatObject(row.domains || []),
				settingsText: this.formatObject(settings),
			};
			this.typeDialogOpen = true;
		},
		async saveType() {
			this.error = null;
			const key = String(this.typeForm.key || '').trim();
			const name = String(this.typeForm.name || '').trim();
			if (!/^[a-z0-9_-]{1,64}$/i.test(key)) {
				this.error = '标识 Key 只能包含字母、数字、下划线、中划线，长度 1–64';
				return;
			}
			if (!name) {
				this.error = '名称不能为空';
				return;
			}
			let settings;
			try {
				settings = this.parseObject(this.typeForm.settingsText || '{}', 'Settings');
			} catch (error) {
				this.error = error.message;
				return;
			}
			settings = { ...settings, moderation: Boolean(this.typeForm.moderation) };
			const payload = {
				site_key: null,
				key,
				name,
				scope: this.typeForm.scope || 'product',
				renderer: String(this.typeForm.renderer || '').trim() || 'rich_text',
				enabled: Boolean(this.typeForm.enabled),
				moderation: Boolean(this.typeForm.moderation),
				settings,
			};
			this.saving = true;
			try {
				if (this.typeForm.id) {
					await this.api.patch(`/items/content_types/${this.typeForm.id}`, payload);
				} else {
					const { data } = await this.api.post('/items/content_types', payload);
					this.selectedTypeId = data.data?.id ?? this.selectedTypeId;
				}
				this.typeDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeType(row) {
			if (row.key === 'product_review') {
				this.error = 'product_review 是内置评论类型，不能删除；可以停用或改字段能力。';
				return;
			}
			if (!confirm(`删除内容类型「${row.name}」？它的字段、内容位和内容条目会一起删除。`)) return;
			try {
				await this.api.delete(`/items/content_types/${row.id}`);
				if (this.selectedTypeId === row.id) this.selectedTypeId = null;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openCreateField() {
			if (!this.selectedType) return;
			this.error = null;
			this.fieldForm = { ...emptyField(), position: this.fields.length + 1 };
			this.fieldDialogOpen = true;
		},
		openEditField(row) {
			this.error = null;
			this.fieldForm = {
				id: row.id,
				key: row.key,
				label: row.label,
				field_type: row.field_type || 'text',
				required: Boolean(row.required),
				submit_enabled: Boolean(row.submit_enabled),
				read_enabled: Boolean(row.read_enabled),
				login_required: Boolean(row.login_required),
				read_login_required: Boolean(row.read_login_required),
				ai_enabled: Boolean(row.ai_enabled),
				is_system: Boolean(row.is_system),
				enabled: row.enabled !== false,
				position: Number(row.position || 0),
				optionsText: this.formatObject(row.options),
				validationText: this.formatObject(row.validation),
			};
			this.fieldDialogOpen = true;
		},
		async saveField() {
			if (!this.selectedTypeId) return;
			this.error = null;
			const key = String(this.fieldForm.key || '').trim();
			const label = String(this.fieldForm.label || '').trim();
			if (!/^[a-z0-9_-]{1,64}$/i.test(key)) {
				this.error = '字段 Key 只能包含字母、数字、下划线、中划线，长度 1–64';
				return;
			}
			if (!label) {
				this.error = '字段名称不能为空';
				return;
			}
			let options;
			let validation;
			try {
				options = this.parseObject(this.fieldForm.optionsText, 'Options');
				validation = this.parseObject(this.fieldForm.validationText, 'Validation');
			} catch (error) {
				this.error = error.message;
				return;
			}
			const payload = {
				type_id: this.selectedTypeId,
				key,
				label,
				field_type: this.fieldForm.field_type,
				required: Boolean(this.fieldForm.required),
				submit_enabled: Boolean(this.fieldForm.submit_enabled),
				read_enabled: Boolean(this.fieldForm.read_enabled),
				login_required: Boolean(this.fieldForm.login_required),
				read_login_required: Boolean(this.fieldForm.read_login_required),
				ai_enabled: Boolean(this.fieldForm.ai_enabled),
				is_system: Boolean(this.fieldForm.is_system),
				enabled: Boolean(this.fieldForm.enabled),
				position: Number(this.fieldForm.position) || 0,
				options,
				validation,
			};
			this.saving = true;
			try {
				if (this.fieldForm.id) {
					await this.api.patch(`/items/content_fields/${this.fieldForm.id}`, payload);
				} else {
					await this.api.post('/items/content_fields', payload);
				}
				this.fieldDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeField(row) {
			if (!confirm(`删除字段「${row.label}」？`)) return;
			try {
				await this.api.delete(`/items/content_fields/${row.id}`);
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openCreateSlot() {
			if (!this.types.length) return;
			this.error = null;
			this.slotForm = {
				...emptySlot(),
				type_id: this.selectedTypeId || this.types[0].id,
				position: this.slots.length + 1,
			};
			this.slotDialogOpen = true;
		},
		openEditSlot(row) {
			this.error = null;
			this.slotForm = {
				id: row.id,
				type_id: row.type_id,
				scope: row.scope || 'product',
				target_id: row.target_id || '',
				label: row.label || '',
				position: Number(row.position || 0),
				display_mode: row.display_mode || 'tab',
				enabled: row.enabled !== false,
			};
			this.slotDialogOpen = true;
		},
		async saveSlot() {
			this.error = null;
			if (!this.slotForm.type_id) {
				this.error = '请选择内容类型';
				return;
			}
			const payload = {
				site_key: this.siteKey,
				type_id: this.slotForm.type_id,
				scope: this.slotForm.scope,
				target_id: String(this.slotForm.target_id || '').trim() || null,
				label: String(this.slotForm.label || '').trim() || null,
				position: Number(this.slotForm.position) || 0,
				display_mode: this.slotForm.display_mode,
				enabled: Boolean(this.slotForm.enabled),
			};
			this.saving = true;
			try {
				if (this.slotForm.id) {
					await this.api.patch(`/items/content_slots/${this.slotForm.id}`, payload);
				} else {
					await this.api.post('/items/content_slots', payload);
				}
				this.slotDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeSlot(row) {
			if (!confirm('删除这个内容位？')) return;
			try {
				await this.api.delete(`/items/content_slots/${row.id}`);
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
	},
};

const _hoisted_1$2 = { class: "cm-page" };
const _hoisted_2$2 = { class: "cm-header" };
const _hoisted_3$2 = { class: "cm-header-actions" };
const _hoisted_75 = {
  class: "cm-section",
  id: "sec-ai-workflow"
};
const _hoisted_76 = { class: "cm-section-head" };
const _hoisted_77 = { class: "cm-section-actions" };
const _hoisted_78 = { class: "cm-table-wrap" };
const _hoisted_79 = { class: "cm-table" };
const _hoisted_80 = { key: 0 };
const _hoisted_81 = ["title"];
const _hoisted_82 = { class: "cm-muted" };
const _hoisted_83 = {
  key: 1,
  class: "cm-ai-err"
};
const _hoisted_84 = {
  key: 0,
  class: "cm-ai-err"
};
const _hoisted_85 = { class: "cm-col-actions" };
const _hoisted_86 = ["title", "disabled", "onClick"];
const _hoisted_87 = ["onClick"];
const _hoisted_88 = ["onClick"];
const _hoisted_89 = ["onClick"];
const _hoisted_90 = { class: "cm-form-grid" };
const _hoisted_91 = { class: "cm-form-field" };
const _hoisted_92 = { class: "cm-form-field" };
const _hoisted_93 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_94 = { class: "cm-form-grid" };
const _hoisted_95 = { class: "cm-form-field" };
const _hoisted_96 = { class: "cm-form-field" };
const _hoisted_97 = { class: "cm-form-field" };
const _hoisted_98 = { class: "cm-form-field" };
const _hoisted_99 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_100 = { class: "cm-checks" };
const _hoisted_101 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_102 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_103 = { class: "cm-form-grid" };
const _hoisted_104 = { class: "cm-form-field" };
const _hoisted_105 = { class: "cm-form-field" };
const _hoisted_106 = { class: "cm-form-field" };
const _hoisted_107 = { class: "cm-form-field" };
const _hoisted_108 = { class: "cm-form-field" };
const _hoisted_109 = { class: "cm-form-field" };
const _hoisted_110 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_111 = { class: "cm-form-grid" };
const _hoisted_112 = { class: "cm-form-field" };
const _hoisted_113 = { class: "cm-form-field" };
const _hoisted_114 = { class: "cm-form-field" };
const _hoisted_115 = { class: "cm-form-field" };
const _hoisted_116 = {
  key: 0,
  class: "cm-form-field cm-form-field-full"
};
const _hoisted_117 = { class: "cm-hint" };
const _hoisted_118 = { key: 0 };
const _hoisted_119 = { class: "cm-label" };
const _hoisted_120 = {
  key: 0,
  class: "cm-required"
};
const _hoisted_121 = { class: "cm-field-key" };
const _hoisted_122 = { class: "cm-form-grid" };
const _hoisted_123 = { class: "cm-form-field" };
const _hoisted_124 = { class: "cm-form-field" };
const _hoisted_125 = { class: "cm-form-field" };
const _hoisted_126 = { class: "cm-form-field" };
const _hoisted_127 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_128 = { class: "cm-form-grid" };
const _hoisted_129 = { class: "cm-form-field" };
const _hoisted_130 = { class: "cm-form-field" };
const _hoisted_131 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_132 = { class: "cm-form-grid" };
const _hoisted_133 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_134 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_135 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_136 = { class: "cm-media-toolbar" };
const _hoisted_137 = { class: "cm-media-upload" };
const _hoisted_138 = { class: "cm-media-grid" };
const _hoisted_139 = ["onClick"];
const _hoisted_140 = ["src", "alt"];
const _hoisted_141 = {
  key: 0,
  class: "cm-empty"
};
const _hoisted_142 = { class: "cm-form-grid" };
const _hoisted_143 = { class: "cm-form-field" };
const _hoisted_144 = { class: "cm-form-field" };
const _hoisted_145 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_146 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_147 = { class: "cm-form-grid" };
const _hoisted_148 = { class: "cm-form-field" };
const _hoisted_149 = { class: "cm-form-field" };
const _hoisted_150 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_151 = { class: "cm-form-field" };
const _hoisted_152 = { class: "cm-form-field" };
const _hoisted_153 = { class: "cm-form-field" };
const _hoisted_154 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_155 = {
  key: 0,
  class: "cm-muted"
};
const _hoisted_156 = { class: "cm-ai-field-title" };
const _hoisted_157 = { class: "cm-muted" };
const _hoisted_158 = {
  key: 2,
  class: "cm-form-grid"
};
const _hoisted_159 = { class: "cm-form-field" };
const _hoisted_160 = { class: "cm-form-field" };
const _hoisted_161 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_162 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_163 = { class: "cm-form-grid" };
const _hoisted_164 = { class: "cm-form-field" };
const _hoisted_165 = { class: "cm-form-field" };
const _hoisted_166 = { class: "cm-form-field cm-form-field-full" };
const _hoisted_167 = {
  key: 0,
  class: "cm-form-field cm-form-field-full"
};
const _hoisted_168 = { class: "cm-ai-json" };

function _sfc_render$2(_ctx, _cache, $props, $setup, $data, $options) {
  const _component_v_icon = resolveComponent("v-icon");
  const _component_v_button = resolveComponent("v-button");
  const _component_v_notice = resolveComponent("v-notice");
  const _component_v_input = resolveComponent("v-input");
  const _component_v_card_title = resolveComponent("v-card-title");
  const _component_v_checkbox = resolveComponent("v-checkbox");
  const _component_v_card_text = resolveComponent("v-card-text");
  const _component_v_card_actions = resolveComponent("v-card-actions");
  const _component_v_card = resolveComponent("v-card");
  const _component_v_dialog = resolveComponent("v-dialog");
  const _component_v_select = resolveComponent("v-select");
  const _component_v_textarea = resolveComponent("v-textarea");

  return (openBlock(), createElementBlock("div", _hoisted_1$2, [
    createElementVNode("div", _hoisted_2$2, [
      _cache[99] || (_cache[99] = createElementVNode("div", null, [
        createElementVNode("h1", { class: "cm-title" }, "AI 生成")
      ], -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_3$2, [
        createVNode(_component_v_button, {
          secondary: "",
          loading: $data.loading,
          onClick: $options.reloadAll
        }, {
          default: withCtx(() => [
            createVNode(_component_v_icon, {
              name: "refresh",
              small: "",
              left: ""
            }),
            _cache[98] || (_cache[98] = createTextVNode("刷新 "))
          ]),
          _: 1 /* STABLE */
        }, 8 /* PROPS */, ["loading", "onClick"])
      ])
    ]),
    ($data.error)
      ? (openBlock(), createBlock(_component_v_notice, {
          key: 0,
          type: "danger"
        }, {
          default: withCtx(() => [
            createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
          ]),
          _: 1 /* STABLE */
        }))
      : createCommentVNode("v-if", true),
    (!$data.types.length && !$data.loading)
      ? (openBlock(), createBlock(_component_v_notice, {
          key: 1,
          type: "warning"
        }, {
          default: withCtx(() => _cache[100] || (_cache[100] = [
            createTextVNode(" 还没有内容类型。请先到「扩展信息 → 内容类型 / 内容字段」创建，并给需要 AI 的字段勾选「允许 AI 生成」。 ")
          ])),
          _: 1 /* STABLE */
        }))
      : createCommentVNode("v-if", true),
    createCommentVNode(" 类型/字段新建已挪到扩展信息；本页只做 AI 任务 "),
    createCommentVNode("v-if", true),
    createCommentVNode("v-if", true),
    createCommentVNode("v-if", true),
    createCommentVNode("v-if", true),
    createCommentVNode("v-if", true),
    createCommentVNode("v-if", true),
    createCommentVNode("v-if", true),
    createCommentVNode("v-if", true),
    createElementVNode("section", _hoisted_75, [
      createElementVNode("div", _hoisted_76, [
        _cache[136] || (_cache[136] = createElementVNode("div", null, [
          createElementVNode("h2", { class: "cm-section-title" }, "AI 任务")
        ], -1 /* HOISTED */)),
        createElementVNode("div", _hoisted_77, [
          createVNode(_component_v_button, {
            disabled: !$data.types.length,
            onClick: _cache[5] || (_cache[5] = $event => ($options.openAiJobDialog()))
          }, {
            default: withCtx(() => [
              createVNode(_component_v_icon, {
                name: "add",
                small: "",
                left: ""
              }),
              _cache[134] || (_cache[134] = createTextVNode("创建 AI 任务 "))
            ]),
            _: 1 /* STABLE */
          }, 8 /* PROPS */, ["disabled"]),
          createVNode(_component_v_button, {
            secondary: "",
            onClick: $options.loadAiJobs
          }, {
            default: withCtx(() => _cache[135] || (_cache[135] = [
              createTextVNode("刷新")
            ])),
            _: 1 /* STABLE */
          }, 8 /* PROPS */, ["onClick"])
        ])
      ]),
      createElementVNode("div", _hoisted_78, [
        createElementVNode("table", _hoisted_79, [
          _cache[138] || (_cache[138] = createElementVNode("thead", null, [
            createElementVNode("tr", null, [
              createElementVNode("th", null, "名称"),
              createElementVNode("th", null, "内容类型"),
              createElementVNode("th", null, "数据接口"),
              createElementVNode("th", null, "抽样 N"),
              createElementVNode("th", null, "Cron"),
              createElementVNode("th", null, "状态"),
              createElementVNode("th", null, "上次结果"),
              createElementVNode("th", { class: "cm-col-actions" }, "操作")
            ])
          ], -1 /* HOISTED */)),
          createElementVNode("tbody", null, [
            (!$data.aiJobs.length)
              ? (openBlock(), createElementBlock("tr", _hoisted_80, _cache[137] || (_cache[137] = [
                  createElementVNode("td", {
                    colspan: "8",
                    class: "cm-empty"
                  }, "还没有 AI 任务，点击右上角创建", -1 /* HOISTED */)
                ])))
              : createCommentVNode("v-if", true),
            (openBlock(true), createElementBlock(Fragment, null, renderList($data.aiJobs, (row) => {
              return (openBlock(), createElementBlock("tr", {
                key: row.id
              }, [
                createElementVNode("td", null, toDisplayString(row.name), 1 /* TEXT */),
                createElementVNode("td", null, toDisplayString($options.typeName(row.typeId)), 1 /* TEXT */),
                createElementVNode("td", {
                  class: "cm-muted",
                  title: row.dataApiUrl || ''
                }, toDisplayString($options.shortUrl(row.dataApiUrl)), 9 /* TEXT, PROPS */, _hoisted_81),
                createElementVNode("td", null, toDisplayString(row.sampleCount || (row.productSource && row.productSource.count) || 5), 1 /* TEXT */),
                createElementVNode("td", null, [
                  createElementVNode("code", null, toDisplayString(row.scheduleCron || '—'), 1 /* TEXT */)
                ]),
                createElementVNode("td", null, [
                  createElementVNode("span", {
                    class: normalizeClass(row.enabled ? 'cm-on' : 'cm-off')
                  }, toDisplayString(row.enabled ? '启用' : '停用'), 3 /* TEXT, CLASS */)
                ]),
                createElementVNode("td", null, [
                  (row.lastRun)
                    ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
                        createElementVNode("span", {
                          class: normalizeClass($options.aiRunStatusClass(row.lastRun.status))
                        }, toDisplayString($options.aiRunStatusLabel(row.lastRun.status)), 3 /* TEXT, CLASS */),
                        createTextVNode(" · 成功 " + toDisplayString(row.lastRun.created) + " / 失败 " + toDisplayString(row.lastRun.failed), 1 /* TEXT */),
                        (row.lastRun.skipped)
                          ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
                              createTextVNode(" / 跳过 " + toDisplayString(row.lastRun.skipped), 1 /* TEXT */)
                            ], 64 /* STABLE_FRAGMENT */))
                          : createCommentVNode("v-if", true),
                        createElementVNode("div", _hoisted_82, toDisplayString($options.formatDate(row.lastRun.startedAt || row.lastRunAt)), 1 /* TEXT */),
                        (row.lastRun.error || row.lastError)
                          ? (openBlock(), createElementBlock("div", _hoisted_83, toDisplayString(row.lastRun.error || row.lastError), 1 /* TEXT */))
                          : createCommentVNode("v-if", true)
                      ], 64 /* STABLE_FRAGMENT */))
                    : (openBlock(), createElementBlock(Fragment, { key: 1 }, [
                        createTextVNode(toDisplayString($options.formatDate(row.lastRunAt) || '尚未运行') + " ", 1 /* TEXT */),
                        (row.lastError)
                          ? (openBlock(), createElementBlock("div", _hoisted_84, toDisplayString(row.lastError), 1 /* TEXT */))
                          : createCommentVNode("v-if", true)
                      ], 64 /* STABLE_FRAGMENT */))
                ]),
                createElementVNode("td", _hoisted_85, [
                  createElementVNode("button", {
                    type: "button",
                    class: "cm-act",
                    title: $data.aiRunningId === row.id ? '运行中…' : '立即运行',
                    disabled: $data.aiRunningId === row.id,
                    onClick: $event => ($options.runAiJobNow(row))
                  }, [
                    createVNode(_component_v_icon, {
                      name: $data.aiRunningId === row.id ? 'sync' : 'play_arrow',
                      small: "",
                      class: normalizeClass({ 'cm-spin': $data.aiRunningId === row.id })
                    }, null, 8 /* PROPS */, ["name", "class"])
                  ], 8 /* PROPS */, _hoisted_86),
                  createElementVNode("button", {
                    type: "button",
                    class: "cm-act",
                    title: "编辑",
                    onClick: $event => ($options.openAiJobDialog(row))
                  }, [
                    createVNode(_component_v_icon, {
                      name: "edit",
                      small: ""
                    })
                  ], 8 /* PROPS */, _hoisted_87),
                  createElementVNode("button", {
                    type: "button",
                    class: "cm-act",
                    title: "启用/停用",
                    onClick: $event => ($options.toggleAiJob(row))
                  }, [
                    createVNode(_component_v_icon, {
                      name: "toggle_on",
                      small: ""
                    })
                  ], 8 /* PROPS */, _hoisted_88),
                  createElementVNode("button", {
                    type: "button",
                    class: "cm-act cm-act-danger",
                    title: "删除",
                    onClick: $event => ($options.removeAiJob(row))
                  }, [
                    createVNode(_component_v_icon, {
                      name: "delete",
                      small: ""
                    })
                  ], 8 /* PROPS */, _hoisted_89)
                ])
              ]))
            }), 128 /* KEYED_FRAGMENT */))
          ])
        ])
      ])
    ]),
    createCommentVNode(" 内容类型 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.typeDialogOpen,
      "onUpdate:modelValue": _cache[11] || (_cache[11] = $event => (($data.typeDialogOpen) = $event)),
      onEsc: _cache[12] || (_cache[12] = $event => ($data.typeDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode(toDisplayString($data.typeForm.id ? '编辑内容类型' : '新建内容类型'), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_90, [
                  createElementVNode("div", _hoisted_91, [
                    _cache[139] || (_cache[139] = createElementVNode("div", { class: "cm-label" }, "标识 Key", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.typeForm.key,
                      "onUpdate:modelValue": _cache[6] || (_cache[6] = $event => (($data.typeForm.key) = $event)),
                      disabled: Boolean($data.typeForm.id),
                      placeholder: "pinglun"
                    }, null, 8 /* PROPS */, ["modelValue", "disabled"]),
                    _cache[140] || (_cache[140] = createElementVNode("div", { class: "cm-hint" }, "唯一标识（如 pinglun）；创建后不建议改。账号/正文等请在下方「字段」组装", -1 /* HOISTED */))
                  ]),
                  createElementVNode("div", _hoisted_92, [
                    _cache[141] || (_cache[141] = createElementVNode("div", { class: "cm-label" }, "名称", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.typeForm.name,
                      "onUpdate:modelValue": _cache[7] || (_cache[7] = $event => (($data.typeForm.name) = $event)),
                      placeholder: "产品评论"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_93, [
                    createVNode(_component_v_checkbox, {
                      modelValue: $data.typeForm.moderation,
                      "onUpdate:modelValue": _cache[8] || (_cache[8] = $event => (($data.typeForm.moderation) = $event)),
                      label: "需要审核（默认否）"
                    }, null, 8 /* PROPS */, ["modelValue"]),
                    createVNode(_component_v_checkbox, {
                      modelValue: $data.typeForm.enabled,
                      "onUpdate:modelValue": _cache[9] || (_cache[9] = $event => (($data.typeForm.enabled) = $event)),
                      label: "启用"
                    }, null, 8 /* PROPS */, ["modelValue"]),
                    _cache[142] || (_cache[142] = createElementVNode("div", { class: "cm-hint" }, "域名、创建/更新时间由系统在「内容列表」每条数据上自动带，建类型时不填", -1 /* HOISTED */))
                  ])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[10] || (_cache[10] = $event => ($data.typeDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[143] || (_cache[143] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveType
                }, {
                  default: withCtx(() => _cache[144] || (_cache[144] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" 字段 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.fieldDialogOpen,
      "onUpdate:modelValue": _cache[28] || (_cache[28] = $event => (($data.fieldDialogOpen) = $event)),
      onEsc: _cache[29] || (_cache[29] = $event => ($data.fieldDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode(toDisplayString($data.fieldForm.id ? '编辑字段' : '新建字段'), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_94, [
                  createElementVNode("div", _hoisted_95, [
                    _cache[145] || (_cache[145] = createElementVNode("div", { class: "cm-label" }, "Key", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.fieldForm.key,
                      "onUpdate:modelValue": _cache[13] || (_cache[13] = $event => (($data.fieldForm.key) = $event)),
                      disabled: Boolean($data.fieldForm.id),
                      placeholder: "content"
                    }, null, 8 /* PROPS */, ["modelValue", "disabled"])
                  ]),
                  createElementVNode("div", _hoisted_96, [
                    _cache[146] || (_cache[146] = createElementVNode("div", { class: "cm-label" }, "名称", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.fieldForm.label,
                      "onUpdate:modelValue": _cache[14] || (_cache[14] = $event => (($data.fieldForm.label) = $event)),
                      placeholder: "评论内容"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_97, [
                    _cache[147] || (_cache[147] = createElementVNode("div", { class: "cm-label" }, "字段类型", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.fieldForm.field_type,
                      "onUpdate:modelValue": _cache[15] || (_cache[15] = $event => (($data.fieldForm.field_type) = $event)),
                      items: $data.fieldTypeItems
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ]),
                  createElementVNode("div", _hoisted_98, [
                    _cache[148] || (_cache[148] = createElementVNode("div", { class: "cm-label" }, "排序", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.fieldForm.position,
                      "onUpdate:modelValue": _cache[16] || (_cache[16] = $event => (($data.fieldForm.position) = $event)),
                      type: "number"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_99, [
                    _cache[149] || (_cache[149] = createElementVNode("div", { class: "cm-label" }, "能力", -1 /* HOISTED */)),
                    createElementVNode("div", _hoisted_100, [
                      createVNode(_component_v_checkbox, {
                        modelValue: $data.fieldForm.submit_enabled,
                        "onUpdate:modelValue": _cache[17] || (_cache[17] = $event => (($data.fieldForm.submit_enabled) = $event)),
                        label: "允许提交"
                      }, null, 8 /* PROPS */, ["modelValue"]),
                      createVNode(_component_v_checkbox, {
                        modelValue: $data.fieldForm.read_enabled,
                        "onUpdate:modelValue": _cache[18] || (_cache[18] = $event => (($data.fieldForm.read_enabled) = $event)),
                        label: "允许读取"
                      }, null, 8 /* PROPS */, ["modelValue"]),
                      createVNode(_component_v_checkbox, {
                        modelValue: $data.fieldForm.login_required,
                        "onUpdate:modelValue": _cache[19] || (_cache[19] = $event => (($data.fieldForm.login_required) = $event)),
                        label: "提交需登录"
                      }, null, 8 /* PROPS */, ["modelValue"]),
                      createVNode(_component_v_checkbox, {
                        modelValue: $data.fieldForm.read_login_required,
                        "onUpdate:modelValue": _cache[20] || (_cache[20] = $event => (($data.fieldForm.read_login_required) = $event)),
                        label: "读取需登录"
                      }, null, 8 /* PROPS */, ["modelValue"]),
                      createVNode(_component_v_checkbox, {
                        modelValue: $data.fieldForm.ai_enabled,
                        "onUpdate:modelValue": _cache[21] || (_cache[21] = $event => (($data.fieldForm.ai_enabled) = $event)),
                        label: "允许 AI 生成"
                      }, null, 8 /* PROPS */, ["modelValue"]),
                      createVNode(_component_v_checkbox, {
                        modelValue: $data.fieldForm.required,
                        "onUpdate:modelValue": _cache[22] || (_cache[22] = $event => (($data.fieldForm.required) = $event)),
                        label: "必填"
                      }, null, 8 /* PROPS */, ["modelValue"]),
                      createVNode(_component_v_checkbox, {
                        modelValue: $data.fieldForm.is_system,
                        "onUpdate:modelValue": _cache[23] || (_cache[23] = $event => (($data.fieldForm.is_system) = $event)),
                        label: "系统字段"
                      }, null, 8 /* PROPS */, ["modelValue"]),
                      createVNode(_component_v_checkbox, {
                        modelValue: $data.fieldForm.enabled,
                        "onUpdate:modelValue": _cache[24] || (_cache[24] = $event => (($data.fieldForm.enabled) = $event)),
                        label: "启用"
                      }, null, 8 /* PROPS */, ["modelValue"])
                    ])
                  ]),
                  createElementVNode("div", _hoisted_101, [
                    _cache[150] || (_cache[150] = createElementVNode("div", { class: "cm-label" }, "Options（JSON）", -1 /* HOISTED */)),
                    createVNode(_component_v_textarea, {
                      modelValue: $data.fieldForm.optionsText,
                      "onUpdate:modelValue": _cache[25] || (_cache[25] = $event => (($data.fieldForm.optionsText) = $event)),
                      rows: 4,
                      placeholder: "{\"maxLength\":5000,\"allowHtml\":false}"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_102, [
                    _cache[151] || (_cache[151] = createElementVNode("div", { class: "cm-label" }, "Validation（JSON）", -1 /* HOISTED */)),
                    createVNode(_component_v_textarea, {
                      modelValue: $data.fieldForm.validationText,
                      "onUpdate:modelValue": _cache[26] || (_cache[26] = $event => (($data.fieldForm.validationText) = $event)),
                      rows: 3,
                      placeholder: "{}"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[27] || (_cache[27] = $event => ($data.fieldDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[152] || (_cache[152] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveField
                }, {
                  default: withCtx(() => _cache[153] || (_cache[153] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" 内容位 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.slotDialogOpen,
      "onUpdate:modelValue": _cache[38] || (_cache[38] = $event => (($data.slotDialogOpen) = $event)),
      onEsc: _cache[39] || (_cache[39] = $event => ($data.slotDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode(toDisplayString($data.slotForm.id ? '编辑内容位' : '新建内容位'), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_103, [
                  createElementVNode("div", _hoisted_104, [
                    _cache[154] || (_cache[154] = createElementVNode("div", { class: "cm-label" }, "内容类型", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.slotForm.type_id,
                      "onUpdate:modelValue": _cache[30] || (_cache[30] = $event => (($data.slotForm.type_id) = $event)),
                      items: $options.typeItems
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ]),
                  createElementVNode("div", _hoisted_105, [
                    _cache[155] || (_cache[155] = createElementVNode("div", { class: "cm-label" }, "位置", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.slotForm.position,
                      "onUpdate:modelValue": _cache[31] || (_cache[31] = $event => (($data.slotForm.position) = $event)),
                      type: "number"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_106, [
                    _cache[156] || (_cache[156] = createElementVNode("div", { class: "cm-label" }, "Scope", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.slotForm.scope,
                      "onUpdate:modelValue": _cache[32] || (_cache[32] = $event => (($data.slotForm.scope) = $event)),
                      items: $data.scopeItems
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ]),
                  createElementVNode("div", _hoisted_107, [
                    _cache[157] || (_cache[157] = createElementVNode("div", { class: "cm-label" }, "展示方式", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.slotForm.display_mode,
                      "onUpdate:modelValue": _cache[33] || (_cache[33] = $event => (($data.slotForm.display_mode) = $event)),
                      items: $data.displayModeItems
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ]),
                  createElementVNode("div", _hoisted_108, [
                    _cache[158] || (_cache[158] = createElementVNode("div", { class: "cm-label" }, "目标 SKU / 分类 slug", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.slotForm.target_id,
                      "onUpdate:modelValue": _cache[34] || (_cache[34] = $event => (($data.slotForm.target_id) = $event)),
                      placeholder: "product 填 SKU；category 填 slug；global 留空"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_109, [
                    _cache[159] || (_cache[159] = createElementVNode("div", { class: "cm-label" }, "标题", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.slotForm.label,
                      "onUpdate:modelValue": _cache[35] || (_cache[35] = $event => (($data.slotForm.label) = $event)),
                      placeholder: "评论 / 规格 / 常见问题"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_110, [
                    createVNode(_component_v_checkbox, {
                      modelValue: $data.slotForm.enabled,
                      "onUpdate:modelValue": _cache[36] || (_cache[36] = $event => (($data.slotForm.enabled) = $event)),
                      label: "启用"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[37] || (_cache[37] = $event => ($data.slotDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[160] || (_cache[160] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveSlot
                }, {
                  default: withCtx(() => _cache[161] || (_cache[161] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" 内容条目 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.entryDialogOpen,
      "onUpdate:modelValue": _cache[45] || (_cache[45] = $event => (($data.entryDialogOpen) = $event)),
      onEsc: _cache[46] || (_cache[46] = $event => ($data.entryDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode(toDisplayString($data.entryForm.id ? '编辑内容条目' : '新建内容条目'), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_111, [
                  createElementVNode("div", _hoisted_112, [
                    _cache[162] || (_cache[162] = createElementVNode("div", { class: "cm-label" }, "状态", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.entryForm.status,
                      "onUpdate:modelValue": _cache[40] || (_cache[40] = $event => (($data.entryForm.status) = $event)),
                      items: $data.entryStatusItems
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ]),
                  createElementVNode("div", _hoisted_113, [
                    _cache[163] || (_cache[163] = createElementVNode("div", { class: "cm-label" }, "产品 SKU（可选）", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.entryForm.productSku,
                      "onUpdate:modelValue": _cache[41] || (_cache[41] = $event => (($data.entryForm.productSku) = $event)),
                      placeholder: "留空 = 全站通用"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_114, [
                    _cache[164] || (_cache[164] = createElementVNode("div", { class: "cm-label" }, "语言（可选）", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.entryForm.locale,
                      "onUpdate:modelValue": _cache[42] || (_cache[42] = $event => (($data.entryForm.locale) = $event)),
                      placeholder: "en / ja / zh"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_115, [
                    _cache[165] || (_cache[165] = createElementVNode("div", { class: "cm-label" }, "计划发布时间", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.entryForm.publishAt,
                      "onUpdate:modelValue": _cache[43] || (_cache[43] = $event => (($data.entryForm.publishAt) = $event)),
                      type: "datetime-local"
                    }, null, 8 /* PROPS */, ["modelValue"]),
                    _cache[166] || (_cache[166] = createElementVNode("div", { class: "cm-hint" }, "状态选「定时发布」后到点自动上线；时区按浏览器本地时间。", -1 /* HOISTED */))
                  ]),
                  ($data.entryForm.id)
                    ? (openBlock(), createElementBlock("div", _hoisted_116, [
                        createElementVNode("div", _hoisted_117, [
                          createTextVNode(" 作者：" + toDisplayString($data.entryForm.authorName || '保存时自动带出当前管理员') + " ", 1 /* TEXT */),
                          ($data.entryForm.publishedAt)
                            ? (openBlock(), createElementBlock("span", _hoisted_118, " · 首次发布：" + toDisplayString($options.formatDate($data.entryForm.publishedAt)), 1 /* TEXT */))
                            : createCommentVNode("v-if", true)
                        ])
                      ]))
                    : createCommentVNode("v-if", true),
                  (openBlock(true), createElementBlock(Fragment, null, renderList($options.entryFields, (field) => {
                    return (openBlock(), createElementBlock("div", {
                      key: field.key,
                      class: normalizeClass(["cm-form-field", { 'cm-form-field-full': field.field_type === 'rich_text' || field.field_type === 'textarea' || field.field_type === 'json' || field.field_type === 'media_list' }])
                    }, [
                      createElementVNode("div", _hoisted_119, [
                        createTextVNode(toDisplayString(field.label) + " ", 1 /* TEXT */),
                        (field.required)
                          ? (openBlock(), createElementBlock("span", _hoisted_120, "*"))
                          : createCommentVNode("v-if", true),
                        createElementVNode("code", _hoisted_121, toDisplayString(field.key), 1 /* TEXT */)
                      ]),
                      (field.field_type === 'boolean')
                        ? (openBlock(), createBlock(_component_v_checkbox, {
                            key: 0,
                            modelValue: $data.entryForm.data[field.key],
                            "onUpdate:modelValue": $event => (($data.entryForm.data[field.key]) = $event),
                            label: field.label
                          }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue", "label"]))
                        : (field.field_type === 'select')
                          ? (openBlock(), createBlock(_component_v_select, {
                              key: 1,
                              "model-value": $data.entryForm.data[field.key],
                              items: $options.choiceItems(field),
                              "onUpdate:modelValue": $event => ($data.entryForm.data[field.key] = $event)
                            }, null, 8 /* PROPS */, ["model-value", "items", "onUpdate:modelValue"]))
                          : (field.field_type === 'category')
                            ? (openBlock(), createBlock(_component_v_select, {
                                key: 2,
                                "model-value": $data.entryForm.data[field.key],
                                items: $options.categoryItems,
                                "onUpdate:modelValue": $event => ($data.entryForm.data[field.key] = $event)
                              }, null, 8 /* PROPS */, ["model-value", "items", "onUpdate:modelValue"]))
                            : (field.field_type === 'tags')
                              ? (openBlock(), createBlock(_component_v_select, {
                                  key: 3,
                                  "model-value": $data.entryForm.data[field.key] || [],
                                  items: $options.tagItems,
                                  multiple: "",
                                  "onUpdate:modelValue": $event => ($data.entryForm.data[field.key] = $event)
                                }, null, 8 /* PROPS */, ["model-value", "items", "onUpdate:modelValue"]))
                              : (field.field_type === 'rich_text' || field.field_type === 'textarea' || field.field_type === 'json' || field.field_type === 'multi_select')
                                ? (openBlock(), createBlock(_component_v_textarea, {
                                    key: 4,
                                    "model-value": $options.fieldText(field),
                                    rows: field.field_type === 'rich_text' ? 6 : 3,
                                    "onUpdate:modelValue": $event => ($options.updateField(field, $event))
                                  }, null, 8 /* PROPS */, ["model-value", "rows", "onUpdate:modelValue"]))
                                : (field.field_type === 'media' || field.field_type === 'media_list')
                                  ? (openBlock(), createElementBlock(Fragment, { key: 5 }, [
                                      createVNode(_component_v_textarea, {
                                        "model-value": $options.fieldText(field),
                                        rows: field.field_type === 'media_list' ? 3 : 1,
                                        "onUpdate:modelValue": $event => ($options.updateField(field, $event))
                                      }, null, 8 /* PROPS */, ["model-value", "rows", "onUpdate:modelValue"]),
                                      createVNode(_component_v_button, {
                                        secondary: "",
                                        onClick: $event => ($options.openMediaPicker(field))
                                      }, {
                                        default: withCtx(() => [
                                          createVNode(_component_v_icon, {
                                            name: "perm_media",
                                            small: "",
                                            left: ""
                                          }),
                                          _cache[167] || (_cache[167] = createTextVNode("选择媒体 "))
                                        ]),
                                        _: 2 /* DYNAMIC */
                                      }, 1032 /* PROPS, DYNAMIC_SLOTS */, ["onClick"])
                                    ], 64 /* STABLE_FRAGMENT */))
                                  : (openBlock(), createBlock(_component_v_input, {
                                      key: 6,
                                      "model-value": $options.fieldText(field),
                                      type: field.field_type === 'number' || field.field_type === 'rating' ? 'number' : 'text',
                                      "onUpdate:modelValue": $event => ($options.updateField(field, $event))
                                    }, null, 8 /* PROPS */, ["model-value", "type", "onUpdate:modelValue"]))
                    ], 2 /* CLASS */))
                  }), 128 /* KEYED_FRAGMENT */))
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[44] || (_cache[44] = $event => ($data.entryDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[168] || (_cache[168] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveEntry
                }, {
                  default: withCtx(() => _cache[169] || (_cache[169] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" 分类 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.categoryDialogOpen,
      "onUpdate:modelValue": _cache[53] || (_cache[53] = $event => (($data.categoryDialogOpen) = $event)),
      onEsc: _cache[54] || (_cache[54] = $event => ($data.categoryDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode(toDisplayString($data.categoryForm.id ? '编辑分类' : '新建分类'), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_122, [
                  createElementVNode("div", _hoisted_123, [
                    _cache[170] || (_cache[170] = createElementVNode("div", { class: "cm-label" }, "名称", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.categoryForm.name,
                      "onUpdate:modelValue": _cache[47] || (_cache[47] = $event => (($data.categoryForm.name) = $event))
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_124, [
                    _cache[171] || (_cache[171] = createElementVNode("div", { class: "cm-label" }, "Slug", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.categoryForm.slug,
                      "onUpdate:modelValue": _cache[48] || (_cache[48] = $event => (($data.categoryForm.slug) = $event)),
                      placeholder: "guides"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_125, [
                    _cache[172] || (_cache[172] = createElementVNode("div", { class: "cm-label" }, "父分类", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.categoryForm.parent_id,
                      "onUpdate:modelValue": _cache[49] || (_cache[49] = $event => (($data.categoryForm.parent_id) = $event)),
                      items: $options.categoryParentItems
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ]),
                  createElementVNode("div", _hoisted_126, [
                    _cache[173] || (_cache[173] = createElementVNode("div", { class: "cm-label" }, "排序", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.categoryForm.position,
                      "onUpdate:modelValue": _cache[50] || (_cache[50] = $event => (($data.categoryForm.position) = $event)),
                      type: "number"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_127, [
                    createVNode(_component_v_checkbox, {
                      modelValue: $data.categoryForm.enabled,
                      "onUpdate:modelValue": _cache[51] || (_cache[51] = $event => (($data.categoryForm.enabled) = $event)),
                      label: "启用"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[52] || (_cache[52] = $event => ($data.categoryDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[174] || (_cache[174] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveCategory
                }, {
                  default: withCtx(() => _cache[175] || (_cache[175] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" 标签 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.tagDialogOpen,
      "onUpdate:modelValue": _cache[59] || (_cache[59] = $event => (($data.tagDialogOpen) = $event)),
      onEsc: _cache[60] || (_cache[60] = $event => ($data.tagDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode(toDisplayString($data.tagForm.id ? '编辑标签' : '新建标签'), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_128, [
                  createElementVNode("div", _hoisted_129, [
                    _cache[176] || (_cache[176] = createElementVNode("div", { class: "cm-label" }, "名称", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.tagForm.name,
                      "onUpdate:modelValue": _cache[55] || (_cache[55] = $event => (($data.tagForm.name) = $event))
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_130, [
                    _cache[177] || (_cache[177] = createElementVNode("div", { class: "cm-label" }, "Slug", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.tagForm.slug,
                      "onUpdate:modelValue": _cache[56] || (_cache[56] = $event => (($data.tagForm.slug) = $event)),
                      placeholder: "beginner"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_131, [
                    createVNode(_component_v_checkbox, {
                      modelValue: $data.tagForm.enabled,
                      "onUpdate:modelValue": _cache[57] || (_cache[57] = $event => (($data.tagForm.enabled) = $event)),
                      label: "启用"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[58] || (_cache[58] = $event => ($data.tagDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[178] || (_cache[178] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveTag
                }, {
                  default: withCtx(() => _cache[179] || (_cache[179] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" API Key "),
    createVNode(_component_v_dialog, {
      modelValue: $data.apiKeyDialogOpen,
      "onUpdate:modelValue": _cache[65] || (_cache[65] = $event => (($data.apiKeyDialogOpen) = $event)),
      onEsc: _cache[66] || (_cache[66] = $event => ($data.apiKeyDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => _cache[180] || (_cache[180] = [
                createTextVNode("新建 API Key")
              ])),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                ($data.newApiKey)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 1,
                      type: "success"
                    }, {
                      default: withCtx(() => [
                        _cache[182] || (_cache[182] = createTextVNode(" 完整 Key（只显示一次）：")),
                        createElementVNode("code", null, toDisplayString($data.newApiKey), 1 /* TEXT */),
                        createVNode(_component_v_button, {
                          secondary: "",
                          small: "",
                          onClick: $options.copyApiKey
                        }, {
                          default: withCtx(() => _cache[181] || (_cache[181] = [
                            createTextVNode("复制")
                          ])),
                          _: 1 /* STABLE */
                        }, 8 /* PROPS */, ["onClick"])
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_132, [
                  createElementVNode("div", _hoisted_133, [
                    _cache[183] || (_cache[183] = createElementVNode("div", { class: "cm-label" }, "名称", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.apiKeyForm.name,
                      "onUpdate:modelValue": _cache[61] || (_cache[61] = $event => (($data.apiKeyForm.name) = $event)),
                      placeholder: "ERP 同步 / 代运营"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_134, [
                    _cache[184] || (_cache[184] = createElementVNode("div", { class: "cm-label" }, "Scopes", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.apiKeyForm.scopes,
                      "onUpdate:modelValue": _cache[62] || (_cache[62] = $event => (($data.apiKeyForm.scopes) = $event)),
                      items: $data.apiScopeItems,
                      multiple: ""
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ]),
                  createElementVNode("div", _hoisted_135, [
                    _cache[185] || (_cache[185] = createElementVNode("div", { class: "cm-label" }, "允许的内容类型（不选 = 不允许）", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.apiKeyForm.typeKeys,
                      "onUpdate:modelValue": _cache[63] || (_cache[63] = $event => (($data.apiKeyForm.typeKeys) = $event)),
                      items: $options.typeKeyItems,
                      multiple: ""
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[64] || (_cache[64] = $event => ($data.apiKeyDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[186] || (_cache[186] = [
                    createTextVNode("关闭")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.createApiKey
                }, {
                  default: withCtx(() => _cache[187] || (_cache[187] = [
                    createTextVNode("生成")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" 媒体库 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.mediaDialogOpen,
      "onUpdate:modelValue": _cache[71] || (_cache[71] = $event => (($data.mediaDialogOpen) = $event)),
      onEsc: _cache[72] || (_cache[72] = $event => ($data.mediaDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => _cache[188] || (_cache[188] = [
                createTextVNode("选择媒体")
              ])),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_136, [
                  createVNode(_component_v_input, {
                    modelValue: $data.mediaFolder,
                    "onUpdate:modelValue": _cache[67] || (_cache[67] = $event => (($data.mediaFolder) = $event)),
                    placeholder: "文件夹 /covers",
                    style: {"max-width":"140px"}
                  }, null, 8 /* PROPS */, ["modelValue"]),
                  createVNode(_component_v_input, {
                    modelValue: $data.mediaSearch,
                    "onUpdate:modelValue": _cache[68] || (_cache[68] = $event => (($data.mediaSearch) = $event)),
                    placeholder: "搜索文件名"
                  }, null, 8 /* PROPS */, ["modelValue"]),
                  createVNode(_component_v_button, {
                    secondary: "",
                    onClick: $options.loadMedia
                  }, {
                    default: withCtx(() => _cache[189] || (_cache[189] = [
                      createTextVNode("搜索")
                    ])),
                    _: 1 /* STABLE */
                  }, 8 /* PROPS */, ["onClick"]),
                  createElementVNode("label", _hoisted_137, [
                    _cache[190] || (_cache[190] = createTextVNode(" 上传 ")),
                    createElementVNode("input", {
                      type: "file",
                      accept: "image/*",
                      onChange: _cache[69] || (_cache[69] = (...args) => ($options.uploadMedia && $options.uploadMedia(...args)))
                    }, null, 32 /* NEED_HYDRATION */)
                  ])
                ]),
                createElementVNode("div", _hoisted_138, [
                  (openBlock(true), createElementBlock(Fragment, null, renderList($data.mediaItems, (item) => {
                    return (openBlock(), createElementBlock("button", {
                      key: item.id,
                      type: "button",
                      class: "cm-media-item",
                      onClick: $event => ($options.pickMedia(item))
                    }, [
                      createElementVNode("img", {
                        src: item.url,
                        alt: item.title || '',
                        loading: "lazy"
                      }, null, 8 /* PROPS */, _hoisted_140),
                      createElementVNode("span", null, toDisplayString(item.title || item.url), 1 /* TEXT */)
                    ], 8 /* PROPS */, _hoisted_139))
                  }), 128 /* KEYED_FRAGMENT */)),
                  (!$data.mediaItems.length)
                    ? (openBlock(), createElementBlock("div", _hoisted_141, "还没有媒体，先上传评论图或 Directus 文件"))
                    : createCommentVNode("v-if", true)
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[70] || (_cache[70] = $event => ($data.mediaDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[191] || (_cache[191] = [
                    createTextVNode("关闭")
                  ])),
                  _: 1 /* STABLE */
                })
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" 文本库编辑 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.textDialogOpen,
      "onUpdate:modelValue": _cache[78] || (_cache[78] = $event => (($data.textDialogOpen) = $event)),
      onEsc: _cache[79] || (_cache[79] = $event => ($data.textDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode(toDisplayString($data.textForm.id ? '编辑文本' : '新建文本'), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_142, [
                  createElementVNode("div", _hoisted_143, [
                    _cache[192] || (_cache[192] = createElementVNode("div", { class: "cm-label" }, "文件夹", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.textForm.folder,
                      "onUpdate:modelValue": _cache[73] || (_cache[73] = $event => (($data.textForm.folder) = $event)),
                      placeholder: "/accounts/en"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_144, [
                    _cache[193] || (_cache[193] = createElementVNode("div", { class: "cm-label" }, "标题", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.textForm.title,
                      "onUpdate:modelValue": _cache[74] || (_cache[74] = $event => (($data.textForm.title) = $event)),
                      placeholder: "英文账号池"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_145, [
                    _cache[194] || (_cache[194] = createElementVNode("div", { class: "cm-label" }, "正文（多行则按行随机抽样）", -1 /* HOISTED */)),
                    createVNode(_component_v_textarea, {
                      modelValue: $data.textForm.body,
                      "onUpdate:modelValue": _cache[75] || (_cache[75] = $event => (($data.textForm.body) = $event)),
                      rows: 8,
                      placeholder: "Alice\nBob\nCarol"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_146, [
                    createVNode(_component_v_checkbox, {
                      modelValue: $data.textForm.enabled,
                      "onUpdate:modelValue": _cache[76] || (_cache[76] = $event => (($data.textForm.enabled) = $event)),
                      label: "启用"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[77] || (_cache[77] = $event => ($data.textDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[195] || (_cache[195] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveText
                }, {
                  default: withCtx(() => _cache[196] || (_cache[196] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" AI 工作流编辑 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.aiJobDialogOpen,
      "onUpdate:modelValue": _cache[90] || (_cache[90] = $event => (($data.aiJobDialogOpen) = $event)),
      onEsc: _cache[91] || (_cache[91] = $event => ($data.aiJobDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode(toDisplayString($data.aiJobForm.id ? '编辑 AI 任务' : '创建 AI 任务'), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.error)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_147, [
                  createElementVNode("div", _hoisted_148, [
                    _cache[197] || (_cache[197] = createElementVNode("div", { class: "cm-label" }, "任务名称", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.aiJobForm.name,
                      "onUpdate:modelValue": _cache[80] || (_cache[80] = $event => (($data.aiJobForm.name) = $event)),
                      placeholder: "FAQ 批量生成"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_149, [
                    _cache[198] || (_cache[198] = createElementVNode("div", { class: "cm-label" }, "内容类型", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.aiJobForm.typeId,
                      "onUpdate:modelValue": [
                        _cache[81] || (_cache[81] = $event => (($data.aiJobForm.typeId) = $event)),
                        $options.onAiJobTypeChange
                      ],
                      items: $options.aiJobTypeItems
                    }, null, 8 /* PROPS */, ["modelValue", "items", "onUpdate:modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_150, [
                    _cache[199] || (_cache[199] = createElementVNode("div", { class: "cm-label" }, "数据接口 URL", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.aiJobForm.dataApiUrl,
                      "onUpdate:modelValue": _cache[82] || (_cache[82] = $event => (($data.aiJobForm.dataApiUrl) = $event)),
                      placeholder: "https://你的站/api/public/random-products"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_151, [
                    _cache[200] || (_cache[200] = createElementVNode("div", { class: "cm-label" }, "每次抽样 N", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.aiJobForm.count,
                      "onUpdate:modelValue": _cache[83] || (_cache[83] = $event => (($data.aiJobForm.count) = $event)),
                      type: "number"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_152, [
                    _cache[201] || (_cache[201] = createElementVNode("div", { class: "cm-label" }, "Cron（可选）", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.aiJobForm.scheduleCron,
                      "onUpdate:modelValue": _cache[84] || (_cache[84] = $event => (($data.aiJobForm.scheduleCron) = $event)),
                      placeholder: "0 9 * * *"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_153, [
                    _cache[202] || (_cache[202] = createElementVNode("div", { class: "cm-label" }, "每日上限", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.aiJobForm.dailyLimit,
                      "onUpdate:modelValue": _cache[85] || (_cache[85] = $event => (($data.aiJobForm.dailyLimit) = $event)),
                      type: "number"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_154, [
                    _cache[209] || (_cache[209] = createElementVNode("div", { class: "cm-label" }, "字段配置（ai_enabled）", -1 /* HOISTED */)),
                    (!$options.aiJobFieldRows.length)
                      ? (openBlock(), createElementBlock("div", _hoisted_155, " 该类型没有标记「允许 AI 生成」的字段 "))
                      : createCommentVNode("v-if", true),
                    (openBlock(true), createElementBlock(Fragment, null, renderList($options.aiJobFieldRows, (row) => {
                      return (openBlock(), createElementBlock("div", {
                        key: row.key,
                        class: "cm-ai-field-block"
                      }, [
                        createElementVNode("div", _hoisted_156, [
                          createElementVNode("strong", null, toDisplayString(row.label), 1 /* TEXT */),
                          createElementVNode("code", null, toDisplayString(row.key), 1 /* TEXT */),
                          createElementVNode("span", _hoisted_157, toDisplayString(row.field_type), 1 /* TEXT */)
                        ]),
                        (row.field_type === 'account' || row.field_type === 'user')
                          ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
                              _cache[203] || (_cache[203] = createElementVNode("div", { class: "cm-label" }, "文本库文件夹", -1 /* HOISTED */)),
                              createVNode(_component_v_select, {
                                modelValue: $data.aiJobForm.fieldConfig[row.key].textFolder,
                                "onUpdate:modelValue": $event => (($data.aiJobForm.fieldConfig[row.key].textFolder) = $event),
                                items: $options.textFolderItems
                              }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue", "items"])
                            ], 64 /* STABLE_FRAGMENT */))
                          : (row.field_type === 'media' || row.field_type === 'media_list')
                            ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [
                                _cache[204] || (_cache[204] = createElementVNode("div", { class: "cm-label" }, "媒体文件夹", -1 /* HOISTED */)),
                                createVNode(_component_v_select, {
                                  modelValue: $data.aiJobForm.fieldConfig[row.key].mediaFolder,
                                  "onUpdate:modelValue": $event => (($data.aiJobForm.fieldConfig[row.key].mediaFolder) = $event),
                                  items: $options.mediaFolderItems
                                }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue", "items"])
                              ], 64 /* STABLE_FRAGMENT */))
                            : (row.field_type === 'datetime' || row.field_type === 'date')
                              ? (openBlock(), createElementBlock("div", _hoisted_158, [
                                  createElementVNode("div", _hoisted_159, [
                                    _cache[205] || (_cache[205] = createElementVNode("div", { class: "cm-label" }, "抖动最小秒", -1 /* HOISTED */)),
                                    createVNode(_component_v_input, {
                                      modelValue: $data.aiJobForm.fieldConfig[row.key].jitter.minSec,
                                      "onUpdate:modelValue": $event => (($data.aiJobForm.fieldConfig[row.key].jitter.minSec) = $event),
                                      type: "number"
                                    }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue"])
                                  ]),
                                  createElementVNode("div", _hoisted_160, [
                                    _cache[206] || (_cache[206] = createElementVNode("div", { class: "cm-label" }, "抖动最大秒", -1 /* HOISTED */)),
                                    createVNode(_component_v_input, {
                                      modelValue: $data.aiJobForm.fieldConfig[row.key].jitter.maxSec,
                                      "onUpdate:modelValue": $event => (($data.aiJobForm.fieldConfig[row.key].jitter.maxSec) = $event),
                                      type: "number"
                                    }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue"])
                                  ])
                                ]))
                              : (openBlock(), createElementBlock(Fragment, { key: 3 }, [
                                  _cache[207] || (_cache[207] = createElementVNode("div", { class: "cm-label" }, "提示词（标签会被数据接口字段替换）", -1 /* HOISTED */)),
                                  createVNode(_component_v_textarea, {
                                    modelValue: $data.aiJobForm.fieldConfig[row.key].prompt,
                                    "onUpdate:modelValue": $event => (($data.aiJobForm.fieldConfig[row.key].prompt) = $event),
                                    rows: 3,
                                    placeholder: '为 {{title}} 写一条 {{language}} 评论，参考 {{des}}'
                                  }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue"]),
                                  _cache[208] || (_cache[208] = createElementVNode("div", { class: "cm-hint" }, [
                                    createTextVNode(" 常用标签： "),
                                    createElementVNode("code", null, "{{title}}"),
                                    createElementVNode("code", null, "{{des}}"),
                                    createElementVNode("code", null, "{{language}}"),
                                    createElementVNode("code", null, "{{channel}}"),
                                    createElementVNode("code", null, "{{domain}}"),
                                    createElementVNode("code", null, "{{sku}}"),
                                    createTextVNode(" ；接口多出来的字段也能用 ")
                                  ], -1 /* HOISTED */))
                                ], 64 /* STABLE_FRAGMENT */))
                      ]))
                    }), 128 /* KEYED_FRAGMENT */))
                  ]),
                  createElementVNode("div", _hoisted_161, [
                    createVNode(_component_v_checkbox, {
                      modelValue: $data.aiJobForm.showRawJson,
                      "onUpdate:modelValue": _cache[86] || (_cache[86] = $event => (($data.aiJobForm.showRawJson) = $event)),
                      label: "显示高级 JSON（可选）"
                    }, null, 8 /* PROPS */, ["modelValue"]),
                    ($data.aiJobForm.showRawJson)
                      ? (openBlock(), createBlock(_component_v_textarea, {
                          key: 0,
                          modelValue: $data.aiJobForm.fieldConfigText,
                          "onUpdate:modelValue": _cache[87] || (_cache[87] = $event => (($data.aiJobForm.fieldConfigText) = $event)),
                          rows: 8,
                          onBlur: $options.syncFieldConfigFromText
                        }, null, 8 /* PROPS */, ["modelValue", "onBlur"]))
                      : createCommentVNode("v-if", true)
                  ]),
                  createElementVNode("div", _hoisted_162, [
                    createVNode(_component_v_checkbox, {
                      modelValue: $data.aiJobForm.enabled,
                      "onUpdate:modelValue": _cache[88] || (_cache[88] = $event => (($data.aiJobForm.enabled) = $event)),
                      label: "启用（定时才会跑；手工运行可强制）"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ])
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[89] || (_cache[89] = $event => ($data.aiJobDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[210] || (_cache[210] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveAiJob
                }, {
                  default: withCtx(() => _cache[211] || (_cache[211] = [
                    createTextVNode("保存")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"]),
    createCommentVNode(" AI 草稿 "),
    createVNode(_component_v_dialog, {
      modelValue: $data.aiDialogOpen,
      "onUpdate:modelValue": _cache[96] || (_cache[96] = $event => (($data.aiDialogOpen) = $event)),
      onEsc: _cache[97] || (_cache[97] = $event => ($data.aiDialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => [
                createTextVNode("AI 草稿 · " + toDisplayString($options.selectedType ? $options.selectedType.name : ''), 1 /* TEXT */)
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                ($data.aiError)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 0,
                      type: "danger"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(toDisplayString($data.aiError), 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                ($data.aiResult)
                  ? (openBlock(), createBlock(_component_v_notice, {
                      key: 1,
                      type: "success"
                    }, {
                      default: withCtx(() => [
                        createTextVNode(" 已生成草稿 " + toDisplayString($data.aiResult.entry.id) + "（status: " + toDisplayString($data.aiResult.entry.status) + "），不会自动发布；在下方「内容条目」里改为 published 后前台可见。 ", 1 /* TEXT */)
                      ]),
                      _: 1 /* STABLE */
                    }))
                  : createCommentVNode("v-if", true),
                createElementVNode("div", _hoisted_163, [
                  createElementVNode("div", _hoisted_164, [
                    _cache[212] || (_cache[212] = createElementVNode("div", { class: "cm-label" }, "产品 SKU（可选）", -1 /* HOISTED */)),
                    createVNode(_component_v_input, {
                      modelValue: $data.aiForm.productSku,
                      "onUpdate:modelValue": _cache[92] || (_cache[92] = $event => (($data.aiForm.productSku) = $event)),
                      placeholder: "BANG-001"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  createElementVNode("div", _hoisted_165, [
                    _cache[213] || (_cache[213] = createElementVNode("div", { class: "cm-label" }, "语言", -1 /* HOISTED */)),
                    createVNode(_component_v_select, {
                      modelValue: $data.aiForm.locale,
                      "onUpdate:modelValue": _cache[93] || (_cache[93] = $event => (($data.aiForm.locale) = $event)),
                      items: $data.localeItems
                    }, null, 8 /* PROPS */, ["modelValue", "items"])
                  ]),
                  createElementVNode("div", _hoisted_166, [
                    _cache[214] || (_cache[214] = createElementVNode("div", { class: "cm-label" }, "额外要求（可选）", -1 /* HOISTED */)),
                    createVNode(_component_v_textarea, {
                      modelValue: $data.aiForm.prompt,
                      "onUpdate:modelValue": _cache[94] || (_cache[94] = $event => (($data.aiForm.prompt) = $event)),
                      rows: 3,
                      placeholder: "例如：语气简洁，面向英国用户，不要出现医疗功效"
                    }, null, 8 /* PROPS */, ["modelValue"])
                  ]),
                  ($data.aiResult)
                    ? (openBlock(), createElementBlock("div", _hoisted_167, [
                        _cache[215] || (_cache[215] = createElementVNode("div", { class: "cm-label" }, "生成内容（只读）", -1 /* HOISTED */)),
                        createElementVNode("pre", _hoisted_168, toDisplayString($options.pretty($data.aiResult.entry.data)), 1 /* TEXT */)
                      ]))
                    : createCommentVNode("v-if", true)
                ])
              ]),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_actions, null, {
              default: withCtx(() => [
                createVNode(_component_v_button, {
                  secondary: "",
                  onClick: _cache[95] || (_cache[95] = $event => ($data.aiDialogOpen = false))
                }, {
                  default: withCtx(() => _cache[216] || (_cache[216] = [
                    createTextVNode("关闭")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.aiBusy,
                  onClick: $options.runAiDraft
                }, {
                  default: withCtx(() => _cache[217] || (_cache[217] = [
                    createTextVNode("生成草稿")
                  ])),
                  _: 1 /* STABLE */
                }, 8 /* PROPS */, ["loading", "onClick"])
              ]),
              _: 1 /* STABLE */
            })
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue"])
  ]))
}
var LayoutComponent$2 = /*#__PURE__*/_export_sfc(_sfc_main$2, [['render',_sfc_render$2],['__scopeId',"data-v-63c07e20"],['__file',"page.vue"]]);

const EmptySlot$2 = defineComponent({ template: '<span />' });

var e1 = defineLayout({
	id: 'content-models',
	name: 'AI生成',
	icon: 'auto_awesome',
	component: LayoutComponent$2,
	slots: {
		options: EmptySlot$2,
		sidebar: EmptySlot$2,
		actions: EmptySlot$2,
	},
	setup() {
		return {};
	},
});

var css$1 = "\n.ai-logs-page[data-v-ef4f8b62] {\n\tpadding: 24px 28px 48px;\n\tmax-width: 1200px;\n}\n.al-header[data-v-ef4f8b62] {\n\tdisplay: flex;\n\tjustify-content: space-between;\n\tgap: 16px;\n\talign-items: flex-start;\n\tmargin-bottom: 20px;\n}\n.al-title[data-v-ef4f8b62] {\n\tmargin: 0 0 6px;\n\tfont-size: 22px;\n\tfont-weight: 700;\n}\n.al-subtitle[data-v-ef4f8b62] {\n\tmargin: 0;\n\tcolor: var(--theme--foreground-subdued);\n\tline-height: 1.5;\n\tmax-width: 720px;\n}\n.al-actions[data-v-ef4f8b62] {\n\tdisplay: flex;\n\tgap: 10px;\n\talign-items: center;\n\tmin-width: 280px;\n}\n.al-section[data-v-ef4f8b62] {\n\tbackground: var(--theme--background-page);\n\tborder: 1px solid var(--theme--border-color);\n\tborder-radius: 10px;\n\tpadding: 8px 0 4px;\n}\n.al-table-wrap[data-v-ef4f8b62] {\n\toverflow-x: auto;\n}\n.al-table[data-v-ef4f8b62] {\n\twidth: 100%;\n\tborder-collapse: collapse;\n\tfont-size: 13px;\n}\n.al-table th[data-v-ef4f8b62],\n.al-table td[data-v-ef4f8b62] {\n\tpadding: 10px 14px;\n\tborder-bottom: 1px solid var(--theme--border-color-subdued);\n\ttext-align: left;\n\tvertical-align: top;\n}\n.al-table th[data-v-ef4f8b62] {\n\tcolor: var(--theme--foreground-subdued);\n\tfont-weight: 600;\n\twhite-space: nowrap;\n}\n.al-empty[data-v-ef4f8b62] {\n\tpadding: 28px;\n\ttext-align: center;\n\tcolor: var(--theme--foreground-subdued);\n}\n.al-on[data-v-ef4f8b62] {\n\tcolor: var(--theme--success);\n\tfont-weight: 600;\n}\n.al-partial[data-v-ef4f8b62] {\n\tcolor: var(--theme--warning, #b54708);\n\tfont-weight: 600;\n}\n.al-off[data-v-ef4f8b62] {\n\tcolor: var(--theme--danger, #b42318);\n\tfont-weight: 600;\n}\n.al-muted[data-v-ef4f8b62] {\n\tcolor: var(--theme--foreground-subdued);\n}\n.al-err[data-v-ef4f8b62] {\n\tmax-width: 420px;\n\tcolor: var(--theme--danger, #b42318);\n\tfont-size: 12px;\n\tline-height: 1.4;\n\tword-break: break-word;\n\tcursor: copy;\n}\n.al-pager[data-v-ef4f8b62] {\n\tdisplay: flex;\n\talign-items: center;\n\tjustify-content: flex-end;\n\tgap: 12px;\n\tpadding: 12px 14px;\n\tfont-size: 12px;\n\tcolor: var(--theme--foreground-subdued);\n}\n.al-pager[data-v-ef4f8b62] .v-select { inline-size: 72px;\n}\n.al-pager[data-v-ef4f8b62] .v-pagination { margin-inline-end: auto;\n}\n";
n(css$1,{});

const _sfc_main$1 = {
	inject: ['api'],
	data() {
		return {
			siteKey: '24kvape',
			jobs: [],
			runs: [],
			jobFilter: '',
			page: 1,
			pageSize: 50,
			total: 0,
			totalPages: 0,
			pageSizeItems: [
				{ text: '25', value: 25 },
				{ text: '50', value: 50 },
				{ text: '100', value: 100 },
			],
			loading: false,
			error: null,
		};
	},
	computed: {
		jobItems() {
			return [
				{ text: '全部任务', value: '' },
				...this.jobs.map((job) => ({ text: job.name, value: job.id })),
			];
		},
	},
	async mounted() {
		await this.reload();
	},
	methods: {
		apiError(error) {
			return (
				error?.response?.data?.errors?.[0]?.message ||
				error?.response?.data?.error ||
				error?.message ||
				'请求失败'
			);
		},
		formatDate(value) {
			if (!value) return '—';
			try {
				return new Date(value).toLocaleString('zh-CN', { hour12: false });
			} catch {
				return String(value);
			}
		},
		statusLabel(status) {
			const map = {
				running: '运行中',
				done: '成功',
				partial: '部分失败',
				failed: '失败',
			};
			return map[status] || status || '—';
		},
		statusClass(status) {
			if (status === 'done') return 'al-on';
			if (status === 'partial') return 'al-partial';
			if (status === 'failed') return 'al-off';
			return 'al-muted';
		},
		async reload() {
			this.loading = true;
			this.error = null;
			try {
				await Promise.all([this.loadJobs(), this.loadRuns()]);
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.loading = false;
			}
		},
		async loadJobs() {
			try {
				const { data } = await this.api.get('/public-api/content/admin/ai-jobs');
				this.jobs = data.items || [];
			} catch {
				this.jobs = [];
			}
		},
		async loadRuns() {
			const params = new URLSearchParams({
				limit: String(this.pageSize),
				page: String(this.page),
			});
			if (this.jobFilter) params.set('job', this.jobFilter);
			const { data } = await this.api.get(
				`/public-api/content/admin/ai-runs?${params.toString()}`,
			);
			this.runs = data.items || [];
			this.total = Number(data.total) || 0;
			this.totalPages = Number(data.totalPages) || 0;
		},
		onFilterChange() {
			this.page = 1;
			this.loadRuns();
		},
		onPageSizeChange() {
			this.page = 1;
			this.loadRuns();
		},
		async copyError(row) {
			if (!row?.error) return;
			try {
				await navigator.clipboard.writeText(row.error);
				alert('失败原因已复制');
			} catch {
				/* ignore */
			}
		},
	},
};

const _hoisted_1$1 = { class: "ai-logs-page" };
const _hoisted_2$1 = { class: "al-header" };
const _hoisted_3$1 = { class: "al-actions" };
const _hoisted_4$1 = { class: "al-section" };
const _hoisted_5$1 = { class: "al-table-wrap" };
const _hoisted_6$1 = { class: "al-table" };
const _hoisted_7$1 = { key: 0 };
const _hoisted_8$1 = { key: 1 };
const _hoisted_9$1 = ["title", "onClick"];
const _hoisted_10$1 = { class: "al-pager" };

function _sfc_render$1(_ctx, _cache, $props, $setup, $data, $options) {
  const _component_v_select = resolveComponent("v-select");
  const _component_v_icon = resolveComponent("v-icon");
  const _component_v_button = resolveComponent("v-button");
  const _component_v_notice = resolveComponent("v-notice");
  const _component_v_pagination = resolveComponent("v-pagination");

  return (openBlock(), createElementBlock("div", _hoisted_1$1, [
    createElementVNode("div", _hoisted_2$1, [
      _cache[4] || (_cache[4] = createElementVNode("div", null, [
        createElementVNode("h1", { class: "al-title" }, "AI 日志")
      ], -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_3$1, [
        ($options.jobItems.length)
          ? (openBlock(), createBlock(_component_v_select, {
              key: 0,
              modelValue: $data.jobFilter,
              "onUpdate:modelValue": [
                _cache[0] || (_cache[0] = $event => (($data.jobFilter) = $event)),
                $options.onFilterChange
              ],
              items: $options.jobItems,
              placeholder: "全部任务"
            }, null, 8 /* PROPS */, ["modelValue", "items", "onUpdate:modelValue"]))
          : createCommentVNode("v-if", true),
        createVNode(_component_v_button, {
          secondary: "",
          loading: $data.loading,
          onClick: $options.reload
        }, {
          default: withCtx(() => [
            createVNode(_component_v_icon, {
              name: "refresh",
              small: "",
              left: ""
            }),
            _cache[3] || (_cache[3] = createTextVNode("刷新 "))
          ]),
          _: 1 /* STABLE */
        }, 8 /* PROPS */, ["loading", "onClick"])
      ])
    ]),
    ($data.error)
      ? (openBlock(), createBlock(_component_v_notice, {
          key: 0,
          type: "danger"
        }, {
          default: withCtx(() => [
            createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
          ]),
          _: 1 /* STABLE */
        }))
      : createCommentVNode("v-if", true),
    createElementVNode("section", _hoisted_4$1, [
      createElementVNode("div", _hoisted_5$1, [
        createElementVNode("table", _hoisted_6$1, [
          _cache[7] || (_cache[7] = createElementVNode("thead", null, [
            createElementVNode("tr", null, [
              createElementVNode("th", null, "开始时间"),
              createElementVNode("th", null, "任务"),
              createElementVNode("th", null, "结果"),
              createElementVNode("th", null, "成功"),
              createElementVNode("th", null, "失败"),
              createElementVNode("th", null, "失败原因"),
              createElementVNode("th", null, "结束")
            ])
          ], -1 /* HOISTED */)),
          createElementVNode("tbody", null, [
            ($data.loading)
              ? (openBlock(), createElementBlock("tr", _hoisted_7$1, _cache[5] || (_cache[5] = [
                  createElementVNode("td", {
                    colspan: "7",
                    class: "al-empty"
                  }, "加载中…", -1 /* HOISTED */)
                ])))
              : (!$data.runs.length)
                ? (openBlock(), createElementBlock("tr", _hoisted_8$1, _cache[6] || (_cache[6] = [
                    createElementVNode("td", {
                      colspan: "7",
                      class: "al-empty"
                    }, "还没有运行记录", -1 /* HOISTED */)
                  ])))
                : createCommentVNode("v-if", true),
            (openBlock(true), createElementBlock(Fragment, null, renderList($data.runs, (row) => {
              return (openBlock(), createElementBlock("tr", {
                key: row.id
              }, [
                createElementVNode("td", null, toDisplayString($options.formatDate(row.startedAt)), 1 /* TEXT */),
                createElementVNode("td", null, toDisplayString(row.jobName || '—'), 1 /* TEXT */),
                createElementVNode("td", null, [
                  createElementVNode("span", {
                    class: normalizeClass($options.statusClass(row.status))
                  }, toDisplayString($options.statusLabel(row.status)), 3 /* TEXT, CLASS */)
                ]),
                createElementVNode("td", null, toDisplayString(row.created), 1 /* TEXT */),
                createElementVNode("td", null, toDisplayString(row.failed), 1 /* TEXT */),
                createElementVNode("td", {
                  class: "al-err",
                  title: row.error || '',
                  onClick: $event => ($options.copyError(row))
                }, toDisplayString(row.error || '—'), 9 /* TEXT, PROPS */, _hoisted_9$1),
                createElementVNode("td", null, toDisplayString($options.formatDate(row.finishedAt)), 1 /* TEXT */)
              ]))
            }), 128 /* KEYED_FRAGMENT */))
          ])
        ])
      ]),
      createElementVNode("div", _hoisted_10$1, [
        ($data.totalPages)
          ? (openBlock(), createBlock(_component_v_pagination, {
              key: 0,
              modelValue: $data.page,
              "onUpdate:modelValue": [
                _cache[1] || (_cache[1] = $event => (($data.page) = $event)),
                $options.loadRuns
              ],
              length: $data.totalPages,
              total: $data.total
            }, null, 8 /* PROPS */, ["modelValue", "length", "total", "onUpdate:modelValue"]))
          : createCommentVNode("v-if", true),
        createVNode(_component_v_select, {
          modelValue: $data.pageSize,
          "onUpdate:modelValue": [
            _cache[2] || (_cache[2] = $event => (($data.pageSize) = $event)),
            $options.onPageSizeChange
          ],
          items: $data.pageSizeItems
        }, null, 8 /* PROPS */, ["modelValue", "items", "onUpdate:modelValue"])
      ])
    ])
  ]))
}
var LayoutComponent$1 = /*#__PURE__*/_export_sfc(_sfc_main$1, [['render',_sfc_render$1],['__scopeId',"data-v-ef4f8b62"],['__file',"page.vue"]]);

const EmptySlot$1 = defineComponent({ template: '<span />' });

var e2 = defineLayout({
	id: 'ai-logs',
	name: 'AI日志',
	icon: 'history',
	component: LayoutComponent$1,
	slots: {
		options: EmptySlot$1,
		sidebar: EmptySlot$1,
		actions: EmptySlot$1,
	},
	setup() {
		return {};
	},
});

var css = "\n.ft-page[data-v-a33e6f8e] { padding: 24px 32px 60px;\n}\n.ft-toolbar[data-v-a33e6f8e] { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; overflow-x: auto; margin-bottom: 16px;\n}\n.ft-filter-wrap[data-v-a33e6f8e] {\n\tflex: 0 0 150px;\n\tinline-size: 150px;\n\tmax-inline-size: 150px;\n}\n.ft-filter-wrap[data-v-a33e6f8e] .v-select,\n.ft-filter-wrap[data-v-a33e6f8e] .v-input { inline-size: 100%; max-inline-size: 100%;\n}\n.ft-all[data-v-a33e6f8e] {\n\tdisplay: inline-flex;\n\talign-items: center;\n\tgap: 6px;\n\tfont-size: 12px;\n\tcolor: var(--theme--foreground-subdued);\n\twhite-space: nowrap;\n\tcursor: pointer;\n}\n.ft-all input[data-v-a33e6f8e], .ft-check input[data-v-a33e6f8e] { width: 15px; height: 15px; accent-color: var(--theme--primary); cursor: pointer;\n}\n.ft-count[data-v-a33e6f8e] { margin-left: auto; color: var(--theme--foreground-subdued); font-size: 12px;\n}\n.ft-table-wrap[data-v-a33e6f8e] { overflow: auto; border: 1px solid var(--theme--border-color); border-radius: 10px;\n}\n.ft-table[data-v-a33e6f8e] { width: 100%; border-collapse: collapse; font-size: 13px;\n}\n.ft-table th[data-v-a33e6f8e], .ft-table td[data-v-a33e6f8e] { padding: 10px 12px; border-bottom: 1px solid var(--theme--border-color); text-align: left; white-space: nowrap;\n}\n.ft-table th[data-v-a33e6f8e] { background: var(--theme--background-subdued); font-weight: 600;\n}\n.ft-check[data-v-a33e6f8e] { width: 36px;\n}\n.ft-actions a[data-v-a33e6f8e] { color: var(--theme--primary);\n}\n.ft-toggle[data-v-a33e6f8e] {\n\tpadding: 2px 8px;\n\tborder: 0;\n\tborder-radius: 999px;\n\tfont-size: 11px;\n\tcursor: pointer;\n\tcolor: #9ca3af;\n\tbackground: rgba(156,163,175,.15);\n}\n.ft-toggle.is-on[data-v-a33e6f8e] { color: #22c55e; background: rgba(34,197,94,.15);\n}\n.ft-empty[data-v-a33e6f8e] { text-align: center; color: var(--theme--foreground-subdued); padding: 28px;\n}\n.ft-status[data-v-a33e6f8e] { padding: 2px 8px; border-radius: 999px; font-size: 11px;\n}\n.ft-draft[data-v-a33e6f8e] { color: #9ca3af; background: rgba(156,163,175,.15);\n}\n.ft-published[data-v-a33e6f8e] { color: #22c55e; background: rgba(34,197,94,.15);\n}\n.ft-pending[data-v-a33e6f8e] { color: #f59e0b; background: rgba(245,158,11,.15);\n}\n.ft-rejected[data-v-a33e6f8e] { color: #ef4444; background: rgba(239,68,68,.15);\n}\n.ft-archived[data-v-a33e6f8e] { color: #6b7280; background: rgba(107,114,128,.15);\n}\n";
n(css,{});

const _sfc_main = {
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			rows: [],
			types: [],
			sites: [],
			typeId: '',
			site: '',
			status: '',
			selected: [],
			loading: false,
			error: null,
		};
	},
	computed: {
		collection() {
			// 用路由参数，切 collection 时组件会复用，不能只读 window.location
			return (
				this.$route?.params?.collection ||
				window.location.pathname.split('/').filter(Boolean).pop() ||
				''
			);
		},
		isEntries() {
			return this.collection === 'content_entries';
		},
		isFields() {
			return this.collection === 'content_fields';
		},
		typeItems() {
			return [{ text: '全部类型', value: '' }, ...this.types.map((t) => ({ text: `${t.name} (${t.key})`, value: t.id }))];
		},
		siteItems() {
			return [{ text: '全部站点', value: '' }, ...this.sites.map((s) => ({ text: `${s.name} (${s.key})`, value: s.key }))];
		},
		statusItems() {
			return [
				{ text: '全部状态', value: '' },
				{ text: '草稿', value: 'draft' },
				{ text: '待审核', value: 'pending' },
				{ text: '已发布', value: 'published' },
				{ text: '已拒绝', value: 'rejected' },
				{ text: '已归档', value: 'archived' },
			];
		},
		allSelected() {
			return this.rows.length > 0 && this.selected.length === this.rows.length;
		},
	},
	watch: {
		collection(next, prev) {
			if (!next || next === prev) return;
			this.typeId = '';
			this.site = '';
			this.status = '';
			this.selected = [];
			this.rows = [];
			this.loadMeta()
				.then(() => this.load())
				.catch((error) => {
					this.error = error?.response?.data?.errors?.[0]?.message || '加载失败';
				});
		},
	},
	async mounted() {
		await this.loadMeta();
		await this.load();
	},
	methods: {
		async loadMeta() {
			const [types, sites] = await Promise.all([
				this.api.get('/items/content_types', { params: { limit: -1, sort: 'key', fields: 'id,key,name' } }),
				this.api.get('/items/sites', { params: { limit: -1, sort: 'key', fields: 'key,name' } }),
			]);
			this.types = types.data.data || [];
			this.sites = sites.data.data || [];
		},
		async load() {
			this.loading = true;
			this.error = null;
			this.selected = [];
			try {
				const filter = {};
				if (this.typeId) filter.type_id = { _eq: this.typeId };
				if (this.isEntries) {
					if (this.site) filter.site_key = { _eq: this.site };
					if (this.status) filter.status = { _eq: this.status };
				}
				const params = {
					limit: 200,
					fields: '*',
					sort: this.isEntries ? '-date_updated' : 'position,key',
					filter: Object.keys(filter).length ? filter : undefined,
				};
				const res = await this.api.get(`/items/${this.collection}`, { params });
				this.rows = res.data.data || [];
			} catch (error) {
				this.error = error?.response?.data?.errors?.[0]?.message || error.message || '加载失败';
			} finally {
				this.loading = false;
			}
		},
		typeName(row) {
			const type = this.types.find((t) => t.id === (row.type_id || row.id));
			return type ? type.name : row.type_id || '—';
		},
		statusLabel(value) {
			return this.statusItems.find((s) => s.value === value)?.text || value || '—';
		},
		fmt(value) {
			if (!value) return '—';
			return new Date(value).toLocaleString('zh-CN');
		},
		itemUrl(row) {
			return `/admin/content/${this.collection}/${row.id}`;
		},
		toggleAll(event) {
			this.selected = event.target.checked ? this.rows.map((r) => r.id) : [];
		},
		async toggleField(row) {
			const enabled = row.enabled === false;
			try {
				await this.api.patch(`/items/content_fields/${row.id}`, { enabled });
				row.enabled = enabled;
			} catch (error) {
				this.error = error?.response?.data?.errors?.[0]?.message || '更新失败';
			}
		},
		async batchFields(enabled) {
			if (!this.selected.length) return;
			try {
				await this.api.patch('/items/content_fields', {
					keys: this.selected,
					data: { enabled },
				});
				await this.load();
			} catch (error) {
				this.error = error?.response?.data?.errors?.[0]?.message || '批量更新失败';
			}
		},
		async batchStatus(status) {
			if (!this.selected.length) return;
			try {
				await this.api.patch('/items/content_entries', {
					keys: this.selected,
					data: { status },
				});
				await this.load();
			} catch (error) {
				this.error = error?.response?.data?.errors?.[0]?.message || '批量更新失败';
			}
		},
	},
};

const _hoisted_1 = { class: "ft-page" };
const _hoisted_2 = { class: "ft-toolbar" };
const _hoisted_3 = {
  key: 0,
  class: "ft-filter-wrap"
};
const _hoisted_4 = { class: "ft-filter-wrap" };
const _hoisted_5 = {
  key: 1,
  class: "ft-filter-wrap"
};
const _hoisted_6 = { class: "ft-count" };
const _hoisted_7 = { class: "ft-table-wrap" };
const _hoisted_8 = { class: "ft-table" };
const _hoisted_9 = {
  key: 0,
  class: "ft-check"
};
const _hoisted_10 = ["checked"];
const _hoisted_11 = { key: 1 };
const _hoisted_12 = { key: 2 };
const _hoisted_13 = { key: 3 };
const _hoisted_14 = { key: 4 };
const _hoisted_15 = { key: 5 };
const _hoisted_16 = { key: 6 };
const _hoisted_17 = { key: 7 };
const _hoisted_18 = { key: 8 };
const _hoisted_19 = { key: 9 };
const _hoisted_20 = { key: 10 };
const _hoisted_21 = { key: 0 };
const _hoisted_22 = ["colspan"];
const _hoisted_23 = { key: 1 };
const _hoisted_24 = ["colspan"];
const _hoisted_25 = {
  key: 0,
  class: "ft-check"
};
const _hoisted_26 = ["value"];
const _hoisted_27 = { key: 1 };
const _hoisted_28 = { key: 2 };
const _hoisted_29 = { key: 3 };
const _hoisted_30 = { key: 4 };
const _hoisted_31 = { key: 5 };
const _hoisted_32 = { key: 6 };
const _hoisted_33 = { key: 0 };
const _hoisted_34 = ["onClick"];
const _hoisted_35 = { class: "ft-actions" };
const _hoisted_36 = ["href"];

function _sfc_render(_ctx, _cache, $props, $setup, $data, $options) {
  const _component_v_select = resolveComponent("v-select");
  const _component_v_icon = resolveComponent("v-icon");
  const _component_v_button = resolveComponent("v-button");
  const _component_v_notice = resolveComponent("v-notice");

  return (openBlock(), createElementBlock("div", _hoisted_1, [
    createElementVNode("div", _hoisted_2, [
      ($options.isEntries)
        ? (openBlock(), createElementBlock("div", _hoisted_3, [
            createVNode(_component_v_select, {
              modelValue: $data.site,
              "onUpdate:modelValue": [
                _cache[0] || (_cache[0] = $event => (($data.site) = $event)),
                $options.load
              ],
              items: $options.siteItems,
              placeholder: "站点"
            }, null, 8 /* PROPS */, ["modelValue", "items", "onUpdate:modelValue"])
          ]))
        : createCommentVNode("v-if", true),
      createElementVNode("div", _hoisted_4, [
        createVNode(_component_v_select, {
          modelValue: $data.typeId,
          "onUpdate:modelValue": [
            _cache[1] || (_cache[1] = $event => (($data.typeId) = $event)),
            $options.load
          ],
          items: $options.typeItems,
          placeholder: "内容类型"
        }, null, 8 /* PROPS */, ["modelValue", "items", "onUpdate:modelValue"])
      ]),
      ($options.isEntries)
        ? (openBlock(), createElementBlock("div", _hoisted_5, [
            createVNode(_component_v_select, {
              modelValue: $data.status,
              "onUpdate:modelValue": [
                _cache[2] || (_cache[2] = $event => (($data.status) = $event)),
                $options.load
              ],
              items: $options.statusItems,
              placeholder: "状态"
            }, null, 8 /* PROPS */, ["modelValue", "items", "onUpdate:modelValue"])
          ]))
        : createCommentVNode("v-if", true),
      createVNode(_component_v_button, {
        secondary: "",
        loading: $data.loading,
        onClick: $options.load
      }, {
        default: withCtx(() => [
          createVNode(_component_v_icon, {
            name: "refresh",
            small: "",
            left: ""
          }),
          _cache[9] || (_cache[9] = createTextVNode("刷新 "))
        ]),
        _: 1 /* STABLE */
      }, 8 /* PROPS */, ["loading", "onClick"]),
      ($options.isEntries)
        ? (openBlock(), createElementBlock(Fragment, { key: 2 }, [
            createVNode(_component_v_button, {
              disabled: !$data.selected.length,
              onClick: _cache[3] || (_cache[3] = $event => ($options.batchStatus('published')))
            }, {
              default: withCtx(() => _cache[10] || (_cache[10] = [
                createTextVNode("发布选中")
              ])),
              _: 1 /* STABLE */
            }, 8 /* PROPS */, ["disabled"]),
            createVNode(_component_v_button, {
              secondary: "",
              disabled: !$data.selected.length,
              onClick: _cache[4] || (_cache[4] = $event => ($options.batchStatus('draft')))
            }, {
              default: withCtx(() => _cache[11] || (_cache[11] = [
                createTextVNode("转为草稿")
              ])),
              _: 1 /* STABLE */
            }, 8 /* PROPS */, ["disabled"])
          ], 64 /* STABLE_FRAGMENT */))
        : createCommentVNode("v-if", true),
      ($options.isFields)
        ? (openBlock(), createElementBlock(Fragment, { key: 3 }, [
            createVNode(_component_v_button, {
              secondary: "",
              disabled: !$data.selected.length,
              onClick: _cache[5] || (_cache[5] = $event => ($options.batchFields(true)))
            }, {
              default: withCtx(() => _cache[12] || (_cache[12] = [
                createTextVNode("启用选中")
              ])),
              _: 1 /* STABLE */
            }, 8 /* PROPS */, ["disabled"]),
            createVNode(_component_v_button, {
              secondary: "",
              disabled: !$data.selected.length,
              onClick: _cache[6] || (_cache[6] = $event => ($options.batchFields(false)))
            }, {
              default: withCtx(() => _cache[13] || (_cache[13] = [
                createTextVNode("停用选中")
              ])),
              _: 1 /* STABLE */
            }, 8 /* PROPS */, ["disabled"])
          ], 64 /* STABLE_FRAGMENT */))
        : createCommentVNode("v-if", true),
      createElementVNode("span", _hoisted_6, toDisplayString($data.rows.length) + " 条", 1 /* TEXT */)
    ]),
    ($data.error)
      ? (openBlock(), createBlock(_component_v_notice, {
          key: 0,
          type: "danger"
        }, {
          default: withCtx(() => [
            createTextVNode(toDisplayString($data.error), 1 /* TEXT */)
          ]),
          _: 1 /* STABLE */
        }))
      : createCommentVNode("v-if", true),
    createElementVNode("div", _hoisted_7, [
      createElementVNode("table", _hoisted_8, [
        createElementVNode("thead", null, [
          createElementVNode("tr", null, [
            ($options.isEntries || $options.isFields)
              ? (openBlock(), createElementBlock("th", _hoisted_9, [
                  createElementVNode("input", {
                    type: "checkbox",
                    checked: $options.allSelected,
                    onChange: _cache[7] || (_cache[7] = (...args) => ($options.toggleAll && $options.toggleAll(...args)))
                  }, null, 40 /* PROPS, NEED_HYDRATION */, _hoisted_10)
                ]))
              : createCommentVNode("v-if", true),
            ($options.isEntries)
              ? (openBlock(), createElementBlock("th", _hoisted_11, "产品"))
              : createCommentVNode("v-if", true),
            ($options.isEntries)
              ? (openBlock(), createElementBlock("th", _hoisted_12, "渠道"))
              : createCommentVNode("v-if", true),
            _cache[14] || (_cache[14] = createElementVNode("th", null, "内容类型", -1 /* HOISTED */)),
            ($options.isEntries)
              ? (openBlock(), createElementBlock("th", _hoisted_13, "站点"))
              : createCommentVNode("v-if", true),
            ($options.isEntries)
              ? (openBlock(), createElementBlock("th", _hoisted_14, "语言"))
              : createCommentVNode("v-if", true),
            ($options.isEntries)
              ? (openBlock(), createElementBlock("th", _hoisted_15, "状态"))
              : createCommentVNode("v-if", true),
            ($options.isEntries)
              ? (openBlock(), createElementBlock("th", _hoisted_16, "更新时间"))
              : createCommentVNode("v-if", true),
            ($options.isFields)
              ? (openBlock(), createElementBlock("th", _hoisted_17, "Key / 字段"))
              : createCommentVNode("v-if", true),
            ($options.isFields)
              ? (openBlock(), createElementBlock("th", _hoisted_18, "名称 / 字段名"))
              : createCommentVNode("v-if", true),
            ($options.isFields)
              ? (openBlock(), createElementBlock("th", _hoisted_19, "类型"))
              : createCommentVNode("v-if", true),
            ($options.isFields)
              ? (openBlock(), createElementBlock("th", _hoisted_20, "启用"))
              : createCommentVNode("v-if", true),
            _cache[15] || (_cache[15] = createElementVNode("th", null, "操作", -1 /* HOISTED */))
          ])
        ]),
        createElementVNode("tbody", null, [
          ($data.loading)
            ? (openBlock(), createElementBlock("tr", _hoisted_21, [
                createElementVNode("td", {
                  colspan: $options.isEntries ? 9 : 7,
                  class: "ft-empty"
                }, "加载中…", 8 /* PROPS */, _hoisted_22)
              ]))
            : (!$data.rows.length)
              ? (openBlock(), createElementBlock("tr", _hoisted_23, [
                  createElementVNode("td", {
                    colspan: $options.isEntries ? 9 : 7,
                    class: "ft-empty"
                  }, "没有数据", 8 /* PROPS */, _hoisted_24)
                ]))
              : createCommentVNode("v-if", true),
          (openBlock(true), createElementBlock(Fragment, null, renderList($data.rows, (row) => {
            return (openBlock(), createElementBlock("tr", {
              key: row.id
            }, [
              ($options.isEntries || $options.isFields)
                ? (openBlock(), createElementBlock("td", _hoisted_25, [
                    withDirectives(createElementVNode("input", {
                      type: "checkbox",
                      value: row.id,
                      "onUpdate:modelValue": _cache[8] || (_cache[8] = $event => (($data.selected) = $event))
                    }, null, 8 /* PROPS */, _hoisted_26), [
                      [vModelCheckbox, $data.selected]
                    ])
                  ]))
                : createCommentVNode("v-if", true),
              ($options.isEntries)
                ? (openBlock(), createElementBlock("td", _hoisted_27, toDisplayString(row.product_sku || '—'), 1 /* TEXT */))
                : createCommentVNode("v-if", true),
              ($options.isEntries)
                ? (openBlock(), createElementBlock("td", _hoisted_28, toDisplayString(row.channel_slug || '—'), 1 /* TEXT */))
                : createCommentVNode("v-if", true),
              createElementVNode("td", null, toDisplayString($options.typeName(row)), 1 /* TEXT */),
              ($options.isEntries)
                ? (openBlock(), createElementBlock("td", _hoisted_29, toDisplayString(row.site_key || '—'), 1 /* TEXT */))
                : createCommentVNode("v-if", true),
              ($options.isEntries)
                ? (openBlock(), createElementBlock("td", _hoisted_30, toDisplayString(row.locale || '—'), 1 /* TEXT */))
                : createCommentVNode("v-if", true),
              ($options.isEntries)
                ? (openBlock(), createElementBlock("td", _hoisted_31, [
                    createElementVNode("span", {
                      class: normalizeClass(`ft-status ft-${row.status}`)
                    }, toDisplayString($options.statusLabel(row.status)), 3 /* TEXT, CLASS */)
                  ]))
                : createCommentVNode("v-if", true),
              ($options.isEntries)
                ? (openBlock(), createElementBlock("td", _hoisted_32, toDisplayString($options.fmt(row.date_updated)), 1 /* TEXT */))
                : createCommentVNode("v-if", true),
              (!$options.isEntries)
                ? (openBlock(), createElementBlock(Fragment, { key: 7 }, [
                    createElementVNode("td", null, [
                      createElementVNode("code", null, toDisplayString(row.key), 1 /* TEXT */)
                    ]),
                    createElementVNode("td", null, toDisplayString(row.label), 1 /* TEXT */),
                    createElementVNode("td", null, toDisplayString(row.field_type), 1 /* TEXT */),
                    ($options.isFields)
                      ? (openBlock(), createElementBlock("td", _hoisted_33, [
                          createElementVNode("button", {
                            type: "button",
                            class: normalizeClass(["ft-toggle", { 'is-on': row.enabled !== false }]),
                            onClick: $event => ($options.toggleField(row))
                          }, toDisplayString(row.enabled === false ? '停用' : '启用'), 11 /* TEXT, CLASS, PROPS */, _hoisted_34)
                        ]))
                      : createCommentVNode("v-if", true)
                  ], 64 /* STABLE_FRAGMENT */))
                : createCommentVNode("v-if", true),
              createElementVNode("td", _hoisted_35, [
                createElementVNode("a", {
                  href: $options.itemUrl(row)
                }, "编辑", 8 /* PROPS */, _hoisted_36)
              ])
            ]))
          }), 128 /* KEYED_FRAGMENT */))
        ])
      ])
    ])
  ]))
}
var LayoutComponent = /*#__PURE__*/_export_sfc(_sfc_main, [['render',_sfc_render],['__scopeId',"data-v-a33e6f8e"],['__file',"layout.vue"]]);

const EmptySlot = defineComponent({ template: '<span />' });

var e3 = defineLayout({
  id: 'filter-table',
  name: '筛选表格',
  icon: 'filter_list',
  component: LayoutComponent,
  slots: {
    options: EmptySlot,
    sidebar: EmptySlot,
    actions: EmptySlot,
  },
  setup() {
    return {};
  },
});

const interfaces = [];const displays = [];const layouts = [e0,e1,e2,e3];const modules = [];const panels = [];const themes = [];const operations = [];

export { displays, interfaces, layouts, modules, operations, panels, themes };
