<template>
	<div class="cf-page">
		<header class="cf-head">
			<h1 class="cf-title">内容字段</h1>
			<p class="cf-sub">字段可以在多个内容类型里共用；在「内容类型 → 圈选字段」里选择使用。</p>
		</header>

		<div class="cf-grid">
			<aside class="cf-side">
				<div class="cf-side-head">
					<span class="cf-side-title">字段 <span class="cf-count">{{ fields.length }}</span></span>
					<button type="button" class="cf-btn cf-btn-primary" @click="openNewField">＋ 新建字段</button>
				</div>
				<input v-model="search" class="cf-search" placeholder="搜索字段名 / 标识 / 类型…" />
				<ul class="cf-list">
					<li
						v-for="f in filteredFields"
						:key="f.id"
						:class="{ active: f.id === selectedId }"
						@click="selectField(f)"
					>
						<div class="cf-item-name">
							{{ f.label }}
							<span class="cf-key">{{ f.key }}</span>
						</div>
						<div class="cf-item-meta">
							<span class="cf-tag">{{ f.field_type }}</span>
							<span v-if="f.is_system" class="cf-tag sys">系统</span>
							<span v-if="f.ai_enabled" class="cf-tag ai">AI</span>
							<span v-if="f.list_hidden" class="cf-tag">列表隐藏</span>
						</div>
					</li>
				</ul>
				<p v-if="!filteredFields.length" class="cf-empty">没有匹配的字段</p>
			</aside>

			<section v-if="selected" class="cf-main">
				<div class="cf-card">
					<div class="cf-card-head">
						<div class="cf-card-title-wrap">
							<h2 class="cf-card-title">{{ selected.label }}</h2>
							<code class="cf-key lg">{{ selected.key }}</code>
						</div>
						<div class="cf-card-actions">
							<button type="button" class="cf-btn cf-btn-primary" :disabled="saving" @click="saveField">
								{{ saving ? '保存中…' : '保存' }}
							</button>
							<button
								type="button"
								class="cf-btn cf-btn-danger"
								:disabled="saving || deleting || deleteImpactLoading || !deleteImpact || deleteImpact.blocked"
								:title="deleteImpact?.blocked ? (deleteImpact.reasons || []).join('；') : '删除内容字段'"
								@click="removeField"
							>
								{{ deleting ? '删除中…' : '删除' }}
							</button>
						</div>
					</div>
					<p v-if="deleteImpact?.blocked" class="cf-delete-reason">
						禁止删除：{{ (deleteImpact.reasons || []).join('；') }}
					</p>

					<div class="cf-form">
						<label class="cf-field">
							<span class="cf-label">字段名</span>
							<input v-model="form.label" class="cf-input" placeholder="后台/前台显示名" />
						</label>
						<label class="cf-field">
							<span class="cf-label">字段标识</span>
							<input v-model="form.key" class="cf-input" :disabled="selected.is_system" placeholder="英文小写 + 下划线" />
							<span class="cf-hint">程序保存内容时使用的英文名；系统自带的字段不能修改</span>
						</label>
						<label class="cf-field">
							<span class="cf-label">字段类型</span>
							<select v-model="form.field_type" class="cf-input" :disabled="selected.is_system">
								<option v-for="t in fieldTypes" :key="t.value" :value="t.value">{{ t.text }}</option>
							</select>
						</label>
					</div>

					<div class="cf-switches">
						<label class="cf-switch"><input v-model="form.enabled" type="checkbox" /><span>启用</span></label>
						<label class="cf-switch"><input v-model="form.required" type="checkbox" /><span>必填</span></label>
						<label class="cf-switch"><input v-model="form.ai_enabled" type="checkbox" :disabled="selected.is_system" /><span>允许 AI 生成</span></label>
						<label class="cf-switch"><input v-model="form.list_hidden" type="checkbox" /><span>列表隐藏</span></label>
					</div>

					<label class="cf-field cf-options">
						<span class="cf-label">高级选项（可选）</span>
						<textarea v-model="form.optionsText" class="cf-textarea" rows="4" placeholder='例如：{"choices":[{"text":"好","value":"good"}]}'></textarea>
						<span class="cf-hint">只有下拉选择、多选或需要特殊设置的字段才需要填写；普通字段不用管。</span>
					</label>
					<p v-if="savedNote" class="cf-saved">{{ savedNote }}</p>
				</div>
			</section>

			<section v-else class="cf-main">
				<div class="cf-card cf-placeholder">
					<div class="cf-placeholder-title">选择左侧一个字段开始编辑</div>
					<div class="cf-hint">或者在左边点「新建字段」创建一个字段</div>
				</div>
			</section>
		</div>

		<!-- 新建字段 -->
		<div v-if="newOpen" class="cf-overlay" @click.self="newOpen = false">
			<div class="cf-dialog">
				<h3 class="cf-dialog-title">新建内容字段</h3>
				<label class="cf-field">
					<span class="cf-label">字段名</span>
					<input v-model="newField.label" class="cf-input" placeholder="例如：评分" />
				</label>
				<label class="cf-field">
					<span class="cf-label">字段标识</span>
					<input v-model="newField.key" class="cf-input" placeholder="例如：rating" />
					<span class="cf-hint">英文小写 + 下划线，创建后尽量不要改</span>
				</label>
				<label class="cf-field">
					<span class="cf-label">字段类型</span>
					<select v-model="newField.field_type" class="cf-input">
						<option v-for="t in fieldTypes" :key="t.value" :value="t.value">{{ t.text }}</option>
					</select>
				</label>
				<div class="cf-dialog-actions">
					<button type="button" class="cf-btn" @click="newOpen = false">取消</button>
					<button type="button" class="cf-btn cf-btn-primary" :disabled="creating" @click="createField">
						{{ creating ? '创建中…' : '创建' }}
					</button>
				</div>
			</div>
		</div>
	</div>
</template>

<script>
import { useApi } from '@directus/extensions-sdk';

const FIELD_TYPES = [
	{ text: '文本', value: 'text' },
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
	{ text: '标签', value: 'tags' },
	{ text: 'JSON', value: 'json' },
];

export default {
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			fields: [],
			selectedId: null,
			deleteImpact: null,
			deleteImpactLoading: false,
			deleting: false,
			search: '',
			form: {
				label: '',
				key: '',
				field_type: 'text',
				required: false,
				enabled: true,
				ai_enabled: false,
				list_hidden: false,
				optionsText: '{}',
			},
			saving: false,
			savedNote: '',
			newOpen: false,
			newField: { label: '', key: '', field_type: 'text' },
			creating: false,
			fieldTypes: FIELD_TYPES,
		};
	},
	computed: {
		filteredFields() {
			const q = this.search.trim().toLowerCase();
			const list = [...this.fields].sort((a, b) =>
				String(a.label || '').localeCompare(String(b.label || '')),
			);
			if (!q) return list;
			return list.filter((f) => `${f.label} ${f.key} ${f.field_type}`.toLowerCase().includes(q));
		},
		selected() {
			return this.fields.find((f) => f.id === this.selectedId) || null;
		},
	},
	async mounted() {
		await this.loadAll();
	},
	methods: {
		async loadAll() {
			const { data } = await this.api.get('/items/content_fields', { params: { limit: -1 } });
			this.fields = data.data || [];
			if (!this.selectedId && this.fields.length) this.selectField(this.filteredFields[0]);
		},
		selectField(f) {
			if (!f) return;
			this.selectedId = f.id;
			this.form = {
				label: f.label || '',
				key: f.key || '',
				field_type: f.field_type || 'text',
				required: Boolean(f.required),
				enabled: f.enabled !== false,
				ai_enabled: Boolean(f.ai_enabled),
				list_hidden: Boolean(f.list_hidden),
				optionsText: JSON.stringify(f.options || {}, null, 2),
			};
			this.savedNote = '';
			this.deleteImpact = null;
			void this.loadFieldImpact(f.id);
		},
		async loadFieldImpact(fieldId) {
			this.deleteImpactLoading = true;
			try {
				const { data } = await this.api.get(`/public-api/content/admin/fields/${fieldId}/delete-impact`);
				if (this.selectedId === fieldId) this.deleteImpact = data || null;
			} catch {
				if (this.selectedId === fieldId) this.deleteImpact = null;
			} finally {
				this.deleteImpactLoading = false;
			}
		},
		async removeField() {
			if (!this.selected || !this.deleteImpact || this.deleteImpact.blocked) return;
			const label = `${this.selected.label || ''} (${this.selected.key || ''})`;
			const counts = this.deleteImpact.counts || {};
			const message = `删除字段「${label}」？\n` +
				`绑定数：${counts.bindings || 0}，包含该字段的内容：${counts.contentValues || 0}。删除后不可恢复。`;
			if (!confirm(message)) return;
			this.deleting = true;
			try {
				await this.api.delete(`/public-api/content/admin/fields/${this.selected.id}`);
				this.selectedId = null;
				this.deleteImpact = null;
				await this.loadAll();
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.deleting = false;
			}
		},
		parseOptions(text) {
			const t = String(text || '').trim();
			if (!t) return {};
			const parsed = JSON.parse(t);
			if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
				throw new Error('高级选项格式不正确，请按示例格式填写');
			}
			return parsed;
		},
		async saveField() {
			if (!this.selected) return;
			this.saving = true;
			this.savedNote = '';
			try {
				const options = this.parseOptions(this.form.optionsText);
				const payload = {
					label: this.form.label.trim(),
					required: this.form.required,
					enabled: this.form.enabled,
					ai_enabled: this.form.ai_enabled,
					list_hidden: this.form.list_hidden,
					options,
				};
				if (!this.selected.is_system) {
					payload.key = this.form.key.trim();
					payload.field_type = this.form.field_type;
				}
				await this.api.patch(`/items/content_fields/${this.selected.id}`, payload);
				await this.reloadFields();
				this.savedNote = '已保存';
				setTimeout(() => { this.savedNote = ''; }, 1500);
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.saving = false;
			}
		},
		async reloadFields() {
			const { data } = await this.api.get('/items/content_fields', { params: { limit: -1 } });
			this.fields = data.data || [];
		},
		openNewField() {
			this.newField = { label: '', key: '', field_type: 'text' };
			this.newOpen = true;
		},
		async createField() {
			if (!this.newField.label.trim() || !this.newField.key.trim()) return;
			const key = this.newField.key.trim();
			if (!/^[a-z][a-z0-9_]*$/.test(key)) {
				alert('字段标识只能是小写英文、数字、下划线，且以字母开头');
				return;
			}
			if (this.fields.some((f) => f.key === key)) {
				alert(`字段标识「${key}」已存在，请换一个`);
				return;
			}
			this.creating = true;
			try {
				const { data } = await this.api.post('/items/content_fields', {
					type_id: null,
					key,
					label: this.newField.label.trim(),
					field_type: this.newField.field_type,
					required: false,
					enabled: true,
					ai_enabled: false,
					list_hidden: false,
					is_system: false,
					options: {},
					validation: {},
				});
				const fieldId = data?.data?.id;
				this.newOpen = false;
				await this.loadAll();
				const created = this.fields.find((f) => f.id === fieldId);
				if (created) this.selectField(created);
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.creating = false;
			}
		},
		err(error) {
			return error?.response?.data?.errors?.[0]?.message || error?.message || '操作失败';
		},
	},
};
</script>

<style scoped>
.cf-page { max-width: 1280px; margin: 0 auto; padding: 28px 32px 60px; }
.cf-head { margin-bottom: 22px; }
.cf-title { margin: 0 0 6px; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
.cf-sub { margin: 0; color: var(--theme--foreground-subdued); font-size: 13px; line-height: 1.6; }
.cf-grid { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 20px; align-items: start; }
.cf-side { background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 14px; position: sticky; top: 0; }
.cf-side-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.cf-side-title { font-size: 13px; font-weight: 600; }
.cf-count { color: var(--theme--foreground-subdued); font-weight: 500; margin-left: 4px; }
.cf-search { width: 100%; box-sizing: border-box; height: 38px; margin-bottom: 10px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 13px; outline: none; }
.cf-search:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.cf-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; max-height: 64vh; overflow: auto; }
.cf-list li { padding: 10px 12px; border-radius: 12px; border: 1px solid transparent; background: var(--theme--background); cursor: pointer; transition: border-color .15s ease, background .15s ease; }
.cf-list li:hover { border-color: var(--theme--border-normal); }
.cf-list li.active { border-color: var(--theme--primary); background: color-mix(in srgb, var(--theme--primary) 12%, var(--theme--background)); }
.cf-item-name { font-size: 14px; font-weight: 600; margin-bottom: 6px; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.cf-key { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; font-weight: 500; color: var(--theme--foreground-subdued); }
.cf-key.lg { font-size: 12px; }
.cf-item-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cf-tag { padding: 1px 7px; border-radius: 999px; font-size: 11px; background: var(--theme--background-subdued); color: var(--theme--foreground-subdued); border: 1px solid var(--theme--border-color); }
.cf-tag.sys { color: #f59e0b; border-color: rgba(245, 158, 11, .3); }
.cf-tag.ai { color: #a78bfa; border-color: rgba(167, 139, 250, .3); }
.cf-main { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.cf-card { background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 18px; }
.cf-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.cf-card-title-wrap { min-width: 0; }
.cf-card-title { margin: 0; font-size: 17px; font-weight: 650; }
.cf-card-actions { display: flex; align-items: center; gap: 8px; }
.cf-btn-danger { border-color: rgba(239,68,68,.45); color: #ef4444; }
.cf-btn-danger:hover:not(:disabled) { border-color: #ef4444; background: rgba(239,68,68,.08); }
.cf-btn:disabled { opacity: .45; cursor: not-allowed; }
.cf-delete-reason { margin: 8px 0 0; padding: 8px 10px; border-radius: 8px; background: rgba(239,68,68,.08); color: #fca5a5; font-size: 12px; line-height: 1.5; }
.cf-form { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.cf-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.cf-label { font-size: 12px; font-weight: 600; color: var(--theme--foreground-subdued); }
.cf-input { height: 40px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 14px; outline: none; }
.cf-input:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.cf-input:disabled { opacity: .55; }
.cf-textarea { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.6; outline: none; resize: vertical; }
.cf-textarea:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.cf-options { margin-top: 14px; }
.cf-hint { font-size: 11px; color: var(--theme--foreground-subdued); }
.cf-switches { display: flex; gap: 20px; margin: 14px 0 4px; flex-wrap: wrap; }
.cf-switch { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; }
.cf-switch input { width: 16px; height: 16px; accent-color: var(--theme--primary); }
.cf-saved { color: #22c55e; font-size: 12px; margin: 10px 0 0; }
.cf-usage { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 40px; }
.cf-typechip { padding: 3px 9px; border-radius: 999px; font-size: 11px; background: color-mix(in srgb, var(--theme--primary) 16%, transparent); color: var(--theme--foreground); border: 1px solid color-mix(in srgb, var(--theme--primary) 35%, transparent); }
.cf-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 36px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--theme--border-normal); background: transparent; color: var(--theme--foreground); font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.cf-btn:hover { border-color: var(--theme--primary); color: var(--theme--primary); }
.cf-btn:disabled { opacity: .5; cursor: not-allowed; }
.cf-btn-primary { border-color: transparent; background: var(--theme--primary); color: #fff; }
.cf-btn-primary:hover { color: #fff; filter: brightness(1.08); }
.cf-empty { padding: 16px 4px; text-align: center; color: var(--theme--foreground-subdued); font-size: 13px; }
.cf-placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 220px; gap: 6px; }
.cf-placeholder-title { font-size: 15px; font-weight: 600; }
.cf-overlay { position: fixed; inset: 0; z-index: 100; background: rgba(0, 0, 0, .55); display: flex; align-items: center; justify-content: center; padding: 24px; }
.cf-dialog { width: min(520px, 100%); max-height: 86vh; overflow: auto; background: var(--theme--background); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 14px; box-shadow: 0 24px 60px rgba(0, 0, 0, .5); }
.cf-dialog-title { margin: 0; font-size: 17px; font-weight: 650; }
.cf-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; }
.cf-types-pick { display: flex; flex-wrap: wrap; gap: 8px 16px; padding: 8px 0; }
.cf-check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer; }
.cf-check input { width: 15px; height: 15px; accent-color: var(--theme--primary); }
@media (max-width: 900px) {
	.cf-grid { grid-template-columns: 1fr; }
	.cf-form { grid-template-columns: 1fr; }
}
</style>
