import { useApi, defineLayout } from '@directus/extensions-sdk';
import { resolveComponent, openBlock, createElementBlock, createElementVNode, createVNode, withKeys, withCtx, createTextVNode, Fragment, toDisplayString, createCommentVNode, createBlock, renderList, defineComponent } from 'vue';

var e=[],t=[];function n(n,r){if(n&&"undefined"!=typeof document){var a,s=!0===r.prepend?"prepend":"append",d=!0===r.singleTag,i="string"==typeof r.container?document.querySelector(r.container):document.getElementsByTagName("head")[0];if(d){var u=e.indexOf(i);-1===u&&(u=e.push(i)-1,t[u]={}),a=t[u]&&t[u][s]?t[u][s]:t[u][s]=c();}else a=c();65279===n.charCodeAt(0)&&(n=n.substring(1)),a.styleSheet?a.styleSheet.cssText+=n:a.appendChild(document.createTextNode(n));}function c(){var e=document.createElement("style");if(e.setAttribute("type","text/css"),r.attributes)for(var t=Object.keys(r.attributes),n=0;n<t.length;n++)e.setAttribute(t[n],r.attributes[t[n]]);var a="prepend"===s?"afterbegin":"beforeend";return i.insertAdjacentElement(a,e),e}}

var css$1 = "\n.pl-cmt-page > .pl-cmt-toolbar {\n\tdisplay: flex !important;\n\tflex-flow: row nowrap !important;\n\talign-items: center !important;\n\tgap: 8px !important;\n\twidth: 100% !important;\n\tmargin-bottom: 18px !important;\n\toverflow-x: auto;\n\t--v-button-height: 40px;\n\t--v-input-height: 40px;\n\t--theme--form--field--input--height: 40px;\n\t--v-button-min-width: auto;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-label {\n\tflex: 0 0 auto;\n\tmargin: 0 !important;\n\twhite-space: nowrap !important;\n\tfont-size: 13px !important;\n\tline-height: 40px !important;\n\tcolor: var(--theme--foreground-subdued);\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap {\n\tflex: 0 0 auto !important;\n\tmin-width: 0 !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--channel {\n\twidth: 140px !important;\n\tmax-width: 140px !important;\n\tflex-basis: 140px !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--sku,\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--email {\n\twidth: 140px !important;\n\tmax-width: 140px !important;\n\tflex-basis: 140px !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-input,\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-select {\n\twidth: 100% !important;\n\tmax-width: 100% !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl,\n.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-btn {\n\tflex: 0 0 auto !important;\n\tmin-width: 0 !important;\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n}\n.pl-cmt-page > .pl-cmt-toolbar .v-input,\n.pl-cmt-page > .pl-cmt-toolbar .v-select,\n.pl-cmt-page > .pl-cmt-toolbar .v-button {\n\tflex: 0 0 auto !important;\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n\t--v-button-height: 40px;\n\t--v-input-height: 40px;\n\t--v-button-min-width: auto;\n}\n.pl-cmt-page > .pl-cmt-toolbar .v-input .input,\n.pl-cmt-page > .pl-cmt-toolbar .v-select .input,\n.pl-cmt-page > .pl-cmt-toolbar .v-button .button {\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n\tblock-size: 40px !important;\n\tline-height: 40px !important;\n\tpadding-top: 0 !important;\n\tpadding-bottom: 0 !important;\n}\n";
n(css$1,{});

var css = "\n.pl-cmt-page[data-v-18263950] {\n\tpadding: var(--content-padding);\n}\n.hint[data-v-18263950] {\n\tmargin-bottom: 16px;\n}\n.toolbar[data-v-18263950],\n.pl-cmt-toolbar[data-v-18263950] {\n\t--v-input-height: 40px;\n\t--v-button-height: 40px;\n\t--theme--form--field--input--height: 40px;\n\t--v-button-min-width: auto;\n\tdisplay: flex;\n\tflex-flow: row nowrap;\n\talign-items: center;\n\tgap: 8px;\n\twidth: 100%;\n\tmargin-bottom: 18px;\n\toverflow-x: auto;\n}\n.pl-cmt-label[data-v-18263950] {\n\tflex: 0 0 auto;\n\tmargin: 0;\n\tfont-size: 13px;\n\tline-height: 40px;\n\twhite-space: nowrap;\n\tcolor: var(--theme--foreground-subdued);\n}\n.pl-cmt-ctrl-wrap[data-v-18263950] {\n\tflex: 0 0 auto;\n\tmin-width: 0;\n}\n.pl-cmt-ctrl-wrap--channel[data-v-18263950],\n.pl-cmt-ctrl-wrap--sku[data-v-18263950],\n.pl-cmt-ctrl-wrap--email[data-v-18263950] {\n\twidth: 140px;\n\tmax-width: 140px;\n\tflex-basis: 140px;\n}\n.pl-cmt-ctrl-wrap[data-v-18263950] .v-input,\n.pl-cmt-ctrl-wrap[data-v-18263950] .v-select {\n\twidth: 100%;\n\tmax-width: 100%;\n}\n.pl-cmt-toolbar[data-v-18263950] .pl-cmt-ctrl,\n.pl-cmt-toolbar[data-v-18263950] .pl-cmt-btn {\n\tflex: 0 0 auto;\n\tmin-width: 0;\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n}\n.pl-cmt-toolbar[data-v-18263950] .v-input,\n.pl-cmt-toolbar[data-v-18263950] .v-select,\n.pl-cmt-toolbar[data-v-18263950] .v-button,\n.toolbar[data-v-18263950] .v-input,\n.toolbar[data-v-18263950] .v-select,\n.toolbar[data-v-18263950] .v-button {\n\tflex: 0 0 auto;\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n\t--v-button-height: 40px;\n\t--v-input-height: 40px;\n\t--v-button-min-width: auto;\n}\n.pl-cmt-toolbar[data-v-18263950] .v-input .input,\n.pl-cmt-toolbar[data-v-18263950] .v-select .input,\n.pl-cmt-toolbar[data-v-18263950] .v-button .button,\n.toolbar[data-v-18263950] .v-input .input,\n.toolbar[data-v-18263950] .v-select .input,\n.toolbar[data-v-18263950] .v-button .button {\n\theight: 40px !important;\n\tmin-height: 40px !important;\n\tmax-height: 40px !important;\n\tblock-size: 40px !important;\n\tline-height: 40px !important;\n\tpadding-top: 0 !important;\n\tpadding-bottom: 0 !important;\n}\n.table-wrap[data-v-18263950] {\n\toverflow: auto;\n\tborder: var(--theme--border-width) solid var(--theme--border-color-subdued);\n\tborder-radius: var(--theme--border-radius);\n}\n.table[data-v-18263950] {\n\twidth: 100%;\n\tborder-collapse: collapse;\n\tfont-size: 14px;\n}\n.table th[data-v-18263950],\n.table td[data-v-18263950] {\n\tpadding: 10px 12px;\n\tborder-bottom: var(--theme--border-width) solid var(--theme--border-color-subdued);\n\ttext-align: left;\n\tvertical-align: top;\n}\n.table th[data-v-18263950] {\n\tbackground: var(--theme--background-subdued);\n\tfont-weight: 600;\n}\n.col-check[data-v-18263950] {\n\twidth: 44px;\n}\n.col-actions[data-v-18263950] {\n\twidth: 88px;\n\twhite-space: nowrap;\n}\n.content-cell[data-v-18263950] {\n\tmax-width: 360px;\n\tword-break: break-word;\n}\n\n/* 图片缩略图 */\n.col-media[data-v-18263950] {\n\twidth: 132px;\n}\n.media-thumbs[data-v-18263950] {\n\tdisplay: flex;\n\tflex-wrap: wrap;\n\tgap: 6px;\n}\n.media-thumb[data-v-18263950] {\n\tdisplay: block;\n\twidth: 40px;\n\theight: 40px;\n\tborder-radius: 6px;\n\toverflow: hidden;\n\tborder: var(--theme--border-width) solid var(--theme--border-color-subdued);\n\ttransition: transform 0.12s ease, border-color 0.12s ease;\n}\n.media-thumb[data-v-18263950]:hover {\n\ttransform: scale(1.05);\n\tborder-color: var(--theme--primary);\n}\n.media-thumb img[data-v-18263950] {\n\twidth: 100%;\n\theight: 100%;\n\tobject-fit: cover;\n\tdisplay: block;\n}\n.media-none[data-v-18263950] {\n\tcolor: var(--theme--foreground-subdued);\n}\n\n/* 操作按钮：幽灵图标，悬停才上色 */\n.act-btn[data-v-18263950] {\n\tdisplay: inline-flex;\n\talign-items: center;\n\tjustify-content: center;\n\twidth: 30px;\n\theight: 30px;\n\tmargin-right: 6px;\n\tpadding: 0;\n\tborder: none;\n\tborder-radius: 8px;\n\tbackground: transparent;\n\tcolor: var(--theme--foreground-subdued);\n\tcursor: pointer;\n\ttransition: background 0.12s ease, color 0.12s ease;\n}\n.act-btn[data-v-18263950]:last-child {\n\tmargin-right: 0;\n}\n.act-edit[data-v-18263950]:hover {\n\tbackground: var(--theme--primary-background);\n\tcolor: var(--theme--primary);\n}\n.act-del[data-v-18263950]:hover {\n\tbackground: var(--theme--danger-background, rgba(227, 81, 105, 0.12));\n\tcolor: var(--theme--danger);\n}\n.empty[data-v-18263950] {\n\ttext-align: center;\n\tcolor: var(--theme--foreground-subdued);\n\tpadding: 24px;\n}\n.pager[data-v-18263950] {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 12px;\n\tmargin-top: 16px;\n}\n.form-field[data-v-18263950] {\n\tmargin-bottom: 16px;\n}\n.form-field .label[data-v-18263950] {\n\tmargin-bottom: 4px;\n\tfont-size: 12px;\n\tcolor: var(--theme--foreground-subdued);\n}\n";
n(css,{});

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

const _sfc_main$1 = {
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			channels: [],
			channelSlug: null,
			filterSku: '',
			filterEmail: '',
			activeSku: '',
			activeEmail: '',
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
			this.page = 1;
			this.loadComments();
		},
		resetFilter() {
			this.filterSku = '';
			this.filterEmail = '';
			this.activeSku = '';
			this.activeEmail = '';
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

const _hoisted_1 = { class: "pl-cmt-page" };
const _hoisted_2 = { class: "pl-cmt-toolbar" };
const _hoisted_3 = { class: "pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--channel" };
const _hoisted_4 = { class: "pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--sku" };
const _hoisted_5 = { class: "pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--email" };
const _hoisted_6 = {
  key: 2,
  class: "table-wrap"
};
const _hoisted_7 = { class: "table" };
const _hoisted_8 = { class: "col-check" };
const _hoisted_9 = { key: 0 };
const _hoisted_10 = { key: 1 };
const _hoisted_11 = { class: "content-cell" };
const _hoisted_12 = { class: "col-media" };
const _hoisted_13 = {
  key: 0,
  class: "media-thumbs"
};
const _hoisted_14 = ["href"];
const _hoisted_15 = ["src", "alt"];
const _hoisted_16 = {
  key: 1,
  class: "media-none"
};
const _hoisted_17 = { class: "col-actions" };
const _hoisted_18 = ["onClick"];
const _hoisted_19 = ["onClick"];
const _hoisted_20 = {
  key: 3,
  class: "pager"
};
const _hoisted_21 = { class: "form-field" };
const _hoisted_22 = { class: "form-field" };
const _hoisted_23 = { class: "form-field" };
const _hoisted_24 = { class: "form-field" };
const _hoisted_25 = { class: "form-field" };

function _sfc_render$1(_ctx, _cache, $props, $setup, $data, $options) {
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

  return (openBlock(), createElementBlock("div", _hoisted_1, [
    createElementVNode("div", _hoisted_2, [
      _cache[15] || (_cache[15] = createElementVNode("span", { class: "pl-cmt-label" }, "渠道", -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_3, [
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
      _cache[16] || (_cache[16] = createElementVNode("span", { class: "pl-cmt-label" }, "产品 SKU", -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_4, [
        createVNode(_component_v_input, {
          modelValue: $data.filterSku,
          "onUpdate:modelValue": _cache[1] || (_cache[1] = $event => (($data.filterSku) = $event)),
          class: "pl-cmt-ctrl",
          placeholder: "筛选 SKU",
          onKeyup: withKeys($options.applyFilter, ["enter"])
        }, null, 8 /* PROPS */, ["modelValue", "onKeyup"])
      ]),
      _cache[17] || (_cache[17] = createElementVNode("span", { class: "pl-cmt-label" }, "用户邮箱", -1 /* HOISTED */)),
      createElementVNode("div", _hoisted_5, [
        createVNode(_component_v_input, {
          modelValue: $data.filterEmail,
          "onUpdate:modelValue": _cache[2] || (_cache[2] = $event => (($data.filterEmail) = $event)),
          class: "pl-cmt-ctrl",
          placeholder: "筛选邮箱",
          onKeyup: withKeys($options.applyFilter, ["enter"])
        }, null, 8 /* PROPS */, ["modelValue", "onKeyup"])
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
          _cache[11] || (_cache[11] = createTextVNode("筛选 "))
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
          _cache[12] || (_cache[12] = createTextVNode("重置 "))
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
          _cache[13] || (_cache[13] = createTextVNode("刷新 "))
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
          _cache[14] || (_cache[14] = createTextVNode("批量删除")),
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
          default: withCtx(() => _cache[18] || (_cache[18] = [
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
        : (openBlock(), createElementBlock("div", _hoisted_6, [
            createElementVNode("table", _hoisted_7, [
              createElementVNode("thead", null, [
                createElementVNode("tr", null, [
                  createElementVNode("th", _hoisted_8, [
                    createVNode(_component_v_checkbox, {
                      "model-value": $options.allSelected,
                      indeterminate: $options.someSelected && !$options.allSelected,
                      "onUpdate:modelValue": $options.toggleSelectAll
                    }, null, 8 /* PROPS */, ["model-value", "indeterminate", "onUpdate:modelValue"])
                  ]),
                  _cache[19] || (_cache[19] = createElementVNode("th", null, "评分", -1 /* HOISTED */)),
                  _cache[20] || (_cache[20] = createElementVNode("th", null, "产品 SKU", -1 /* HOISTED */)),
                  _cache[21] || (_cache[21] = createElementVNode("th", null, "用户邮箱", -1 /* HOISTED */)),
                  _cache[22] || (_cache[22] = createElementVNode("th", null, "评论内容", -1 /* HOISTED */)),
                  _cache[23] || (_cache[23] = createElementVNode("th", { class: "col-media" }, "图片", -1 /* HOISTED */)),
                  _cache[24] || (_cache[24] = createElementVNode("th", null, "创建时间", -1 /* HOISTED */)),
                  _cache[25] || (_cache[25] = createElementVNode("th", { class: "col-actions" }, "操作", -1 /* HOISTED */))
                ])
              ]),
              createElementVNode("tbody", null, [
                ($data.loading)
                  ? (openBlock(), createElementBlock("tr", _hoisted_9, _cache[26] || (_cache[26] = [
                      createElementVNode("td", {
                        colspan: "8",
                        class: "empty"
                      }, "加载中…", -1 /* HOISTED */)
                    ])))
                  : (!$data.comments.length)
                    ? (openBlock(), createElementBlock("tr", _hoisted_10, _cache[27] || (_cache[27] = [
                        createElementVNode("td", {
                          colspan: "8",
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
                    createElementVNode("td", _hoisted_11, toDisplayString(row.content), 1 /* TEXT */),
                    createElementVNode("td", _hoisted_12, [
                      ($options.mediaOf(row).length)
                        ? (openBlock(), createElementBlock("div", _hoisted_13, [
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
                                }, null, 8 /* PROPS */, _hoisted_15)
                              ], 8 /* PROPS */, _hoisted_14))
                            }), 128 /* KEYED_FRAGMENT */))
                          ]))
                        : (openBlock(), createElementBlock("span", _hoisted_16, "—"))
                    ]),
                    createElementVNode("td", null, toDisplayString($options.formatDate(row.date_created)), 1 /* TEXT */),
                    createElementVNode("td", _hoisted_17, [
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
                      ], 8 /* PROPS */, _hoisted_18),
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
                      ], 8 /* PROPS */, _hoisted_19)
                    ])
                  ]))
                }), 128 /* KEYED_FRAGMENT */))
              ])
            ])
          ])),
    ($data.channelSlug && $data.total > 0)
      ? (openBlock(), createElementBlock("div", _hoisted_20, [
          createElementVNode("span", null, "共 " + toDisplayString($data.total) + " 条", 1 /* TEXT */),
          createVNode(_component_v_button, {
            small: "",
            secondary: "",
            disabled: $data.page <= 1 || $data.loading,
            onClick: _cache[3] || (_cache[3] = $event => ($options.goPage($data.page - 1)))
          }, {
            default: withCtx(() => _cache[28] || (_cache[28] = [
              createTextVNode("上一页")
            ])),
            _: 1 /* STABLE */
          }, 8 /* PROPS */, ["disabled"]),
          createElementVNode("span", null, "第 " + toDisplayString($data.page) + " / " + toDisplayString($options.totalPages) + " 页", 1 /* TEXT */),
          createVNode(_component_v_button, {
            small: "",
            secondary: "",
            disabled: $data.page >= $options.totalPages || $data.loading,
            onClick: _cache[4] || (_cache[4] = $event => ($options.goPage($data.page + 1)))
          }, {
            default: withCtx(() => _cache[29] || (_cache[29] = [
              createTextVNode("下一页")
            ])),
            _: 1 /* STABLE */
          }, 8 /* PROPS */, ["disabled"])
        ]))
      : createCommentVNode("v-if", true),
    createVNode(_component_v_dialog, {
      modelValue: $data.dialogOpen,
      "onUpdate:modelValue": _cache[9] || (_cache[9] = $event => (($data.dialogOpen) = $event)),
      onEsc: _cache[10] || (_cache[10] = $event => ($data.dialogOpen = false))
    }, {
      default: withCtx(() => [
        createVNode(_component_v_card, null, {
          default: withCtx(() => [
            createVNode(_component_v_card_title, null, {
              default: withCtx(() => _cache[30] || (_cache[30] = [
                createTextVNode("编辑评论")
              ])),
              _: 1 /* STABLE */
            }),
            createVNode(_component_v_card_text, null, {
              default: withCtx(() => [
                createElementVNode("div", _hoisted_21, [
                  _cache[31] || (_cache[31] = createElementVNode("div", { class: "label" }, "产品 SKU", -1 /* HOISTED */)),
                  createVNode(_component_v_input, {
                    "model-value": $data.editingSku,
                    disabled: ""
                  }, null, 8 /* PROPS */, ["model-value"])
                ]),
                createElementVNode("div", _hoisted_22, [
                  _cache[32] || (_cache[32] = createElementVNode("div", { class: "label" }, "用户邮箱", -1 /* HOISTED */)),
                  createVNode(_component_v_input, {
                    "model-value": $data.editingEmail,
                    disabled: ""
                  }, null, 8 /* PROPS */, ["model-value"])
                ]),
                createElementVNode("div", _hoisted_23, [
                  _cache[33] || (_cache[33] = createElementVNode("div", { class: "label" }, "评分（1-10）", -1 /* HOISTED */)),
                  createVNode(_component_v_input, {
                    modelValue: $data.form.rating,
                    "onUpdate:modelValue": _cache[5] || (_cache[5] = $event => (($data.form.rating) = $event)),
                    type: "number",
                    min: 1,
                    max: 10
                  }, null, 8 /* PROPS */, ["modelValue"])
                ]),
                createElementVNode("div", _hoisted_24, [
                  _cache[34] || (_cache[34] = createElementVNode("div", { class: "label" }, "评论内容", -1 /* HOISTED */)),
                  createVNode(_component_v_textarea, {
                    modelValue: $data.form.content,
                    "onUpdate:modelValue": _cache[6] || (_cache[6] = $event => (($data.form.content) = $event))
                  }, null, 8 /* PROPS */, ["modelValue"])
                ]),
                createElementVNode("div", _hoisted_25, [
                  _cache[35] || (_cache[35] = createElementVNode("div", { class: "label" }, "媒体链接（每行一个 URL，可选）", -1 /* HOISTED */)),
                  createVNode(_component_v_textarea, {
                    modelValue: $data.form.mediaLinksText,
                    "onUpdate:modelValue": _cache[7] || (_cache[7] = $event => (($data.form.mediaLinksText) = $event)),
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
                  onClick: _cache[8] || (_cache[8] = $event => ($data.dialogOpen = false))
                }, {
                  default: withCtx(() => _cache[36] || (_cache[36] = [
                    createTextVNode("取消")
                  ])),
                  _: 1 /* STABLE */
                }),
                createVNode(_component_v_button, {
                  loading: $data.saving,
                  onClick: $options.saveDialog
                }, {
                  default: withCtx(() => _cache[37] || (_cache[37] = [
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
var CommentManagerPanel = /*#__PURE__*/_export_sfc(_sfc_main$1, [['render',_sfc_render$1],['__scopeId',"data-v-18263950"],['__file',"comment-manager-panel.vue"]]);

const _sfc_main = {
	components: { CommentManagerPanel },
};

function _sfc_render(_ctx, _cache, $props, $setup, $data, $options) {
  const _component_comment_manager_panel = resolveComponent("comment-manager-panel");

  return (openBlock(), createBlock(_component_comment_manager_panel))
}
var LayoutComponent = /*#__PURE__*/_export_sfc(_sfc_main, [['render',_sfc_render],['__file',"layout.vue"]]);

const EmptySlot = defineComponent({ template: '<span />' });

var e0 = defineLayout({
	id: 'comment-manager',
	name: '评论管理',
	icon: 'rate_review',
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

const interfaces = [];const displays = [];const layouts = [e0];const modules = [];const panels = [];const themes = [];const operations = [];

export { displays, interfaces, layouts, modules, operations, panels, themes };
