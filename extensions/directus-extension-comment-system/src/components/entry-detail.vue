<template>
	<div class="ed-overlay" @click.self="close">
		<section class="ed-drawer" role="dialog" aria-modal="true" aria-label="内容详情">
			<header class="ed-head">
				<div class="ed-head-main">
					<div class="ed-eyebrow">内容详情</div>
					<h2 class="ed-title">{{ entry.product_sku || entry.slug || '未命名内容' }}</h2>
					<div class="ed-head-meta">
						<span class="ed-tag">{{ type?.name || '—' }}</span>
						<span v-if="type?.key" class="ed-tag ed-tag-muted">{{ type.key }}</span>
						<span class="ed-status" :class="`ed-status-${entry.status || 'draft'}`">{{ statusLabel }}</span>
						<span class="ed-muted">更新于 {{ fmt(entry.date_updated) }}</span>
					</div>
				</div>
				<button type="button" class="ed-close" aria-label="关闭" @click="close">×</button>
			</header>

			<div class="ed-body">
				<div v-if="error" class="ed-error">{{ error }}</div>

				<section class="ed-section">
					<div class="ed-section-head">
						<h3>基础信息</h3>
						<span>位置和系统信息</span>
					</div>

					<div class="ed-readonly-row">
						<span class="ed-label">内容类型</span>
						<span class="ed-type-value">{{ type?.name || '—' }}<code v-if="type?.key">{{ type.key }}</code></span>
						<span class="ed-readonly-pill">不可修改</span>
					</div>

					<div class="ed-grid">
						<label class="ed-field">
							<span class="ed-label">页面 Slug</span>
							<input v-model="form.product_sku" class="ed-input" placeholder="例如：bang-leader-6" />
							<span class="ed-hint">用于定位产品页面，不是这条内容自己的标识</span>
						</label>
						<label class="ed-field">
							<span class="ed-label">UUID</span>
							<input v-model="form.slug" class="ed-input" readonly />
							<span class="ed-hint">系统自动生成，不需要修改</span>
						</label>
						<label class="ed-field">
							<span class="ed-label">域名</span>
							<input v-model="form.domain" class="ed-input" placeholder="例如 24kvape.com" />
							<span class="ed-hint">这条内容所属的域名</span>
						</label>
						<label class="ed-field">
							<span class="ed-label">渠道 Slug</span>
							<input v-model="form.channel_slug" class="ed-input" placeholder="例如 jp-market" />
							<span class="ed-hint">这条内容面向的渠道标识</span>
						</label>
						<label class="ed-field">
							<span class="ed-label">状态</span>
							<select v-model="form.status" class="ed-input">
								<option v-for="item in statusOptions" :key="item.value" :value="item.value">{{ item.text }}</option>
							</select>
						</label>
						<label class="ed-field">
							<span class="ed-label">计划发布时间</span>
							<input v-model="form.publish_at" type="datetime-local" class="ed-input" />
							<span class="ed-hint">留空表示不设置定时发布</span>
						</label>
					</div>
				</section>

				<section v-if="accountField" class="ed-section">
					<div class="ed-section-head">
						<h3>用户账号</h3>
						<span>根据内容里的账号自动显示用户资料</span>
					</div>
					<div class="ed-user">
						<img v-if="userInfo?.avatar" :src="userInfo.avatar" alt="" class="ed-avatar" />
						<div v-else class="ed-avatar ed-avatar-fallback">{{ accountInitial }}</div>
						<div class="ed-user-main">
							<div class="ed-user-name">{{ userInfo?.name || '暂未找到对应用户' }}</div>
							<div v-if="userInfo?.account" class="ed-user-line">
								<span class="ed-user-label">账号</span>
								<code>{{ userInfo.account }}</code>
							</div>
							<div v-if="userInfo?.email" class="ed-user-line">
								<span class="ed-user-label">邮箱</span>
								<span>{{ userInfo.email }}</span>
							</div>
							<div v-if="!userInfo" class="ed-user-warning">没有保存用户账号，暂时无法显示用户资料</div>
							<div v-else-if="!accountUser" class="ed-user-warning">这个账号在「用户管理」里找不到</div>
						</div>
						<span class="ed-readonly-pill">只读</span>
					</div>
					<div class="ed-hint ed-user-note">
						头像、昵称和邮箱来自「用户管理」，会随用户资料自动更新；这里只保存账号。
					</div>
				</section>

				<section class="ed-section">
					<div class="ed-section-head">
						<h3>内容数据</h3>
						<span>这里只显示这个内容类型用到的字段</span>
					</div>

					<div v-if="!editableFields.length" class="ed-empty">这个内容类型还没有可编辑的字段。</div>

					<div v-else class="ed-fields">
						<div
							v-for="field in editableFields"
							:key="field.key"
							class="ed-field"
							:class="{ 'ed-field-wide': isWideField(field) }"
						>
							<div class="ed-field-head">
								<span class="ed-label">
									{{ field.label || field.key }}
									<span v-if="field.required" class="ed-req">*</span>
								</span>
								<code class="ed-key">{{ field.key }}</code>
							</div>

							<template v-if="field.field_type === 'textarea' || field.field_type === 'rich_text'">
								<textarea
									v-model="values[field.key]"
									class="ed-textarea"
									:rows="field.field_type === 'rich_text' ? 7 : 3"
								></textarea>
							</template>

							<template v-else-if="field.field_type === 'json'">
								<textarea
									v-model="values[field.key]"
									class="ed-textarea ed-mono"
									rows="6"
									spellcheck="false"
									placeholder="{ }"
								></textarea>
							</template>

							<template v-else-if="field.field_type === 'media_list'">
								<div v-if="mediaList(field.key).length" class="ed-media-grid">
									<a
										v-for="(mediaUrl, index) in mediaList(field.key)"
										:key="`${field.key}-${index}-${mediaUrl}`"
										class="ed-media-thumb"
										:href="adminMediaUrl(mediaUrl)"
										target="_blank"
										rel="noreferrer"
									>
										<img :src="adminMediaUrl(mediaUrl)" alt="" />
									</a>
								</div>
								<details v-if="mediaList(field.key).length" class="ed-media-edit">
									<summary>编辑媒体地址</summary>
									<textarea
										v-model="values[field.key]"
										class="ed-textarea ed-mono"
										rows="4"
										placeholder="每行一个媒体 URL"
									></textarea>
								</details>
								<textarea
									v-else
									v-model="values[field.key]"
									class="ed-textarea ed-mono"
									rows="4"
									placeholder="每行一个媒体 URL"
								></textarea>
							</template>

							<template v-else-if="field.field_type === 'tags'">
								<input
									v-model="values[field.key]"
									class="ed-input"
									placeholder="多个标签用英文逗号分隔"
								/>
							</template>

							<template
								v-else-if="
									(field.field_type === 'select' || field.field_type === 'category') &&
									hasChoices(field)
								"
							>
								<select v-model="values[field.key]" class="ed-input">
									<option value="">请选择</option>
									<option v-for="choice in choicesFor(field)" :key="choice.value" :value="choice.value">
										{{ choice.text }}
									</option>
								</select>
							</template>

							<template v-else-if="field.field_type === 'multi_select'">
								<div v-if="hasChoices(field)" class="ed-choices">
									<label v-for="choice in choicesFor(field)" :key="choice.value" class="ed-choice">
										<input
											type="checkbox"
											:value="choice.value"
											:checked="isMultiChecked(field, choice.value)"
											@change="toggleMulti(field, choice.value, $event.target.checked)"
										/>
										<span>{{ choice.text }}</span>
									</label>
								</div>
								<input
									v-else
									v-model="values[field.key]"
									class="ed-input"
									placeholder="多个选项用英文逗号分隔"
								/>
							</template>

							<template v-else-if="field.field_type === 'number' || field.field_type === 'rating'">
								<input
									v-model="values[field.key]"
									type="number"
									class="ed-input"
									:min="numberOption(field, 'min')"
									:max="numberOption(field, 'max')"
									:step="field.field_type === 'rating' ? 1 : 'any'"
								/>
							</template>

							<template v-else-if="field.field_type === 'date' || field.field_type === 'datetime'">
								<input
									v-model="values[field.key]"
									:type="field.field_type === 'date' ? 'date' : 'datetime-local'"
									class="ed-input"
								/>
							</template>

							<template v-else-if="field.field_type === 'boolean'">
								<label class="ed-switch">
									<input v-model="values[field.key]" type="checkbox" />
									<span>{{ values[field.key] ? '是' : '否' }}</span>
								</label>
							</template>

							<template v-else-if="field.field_type === 'media'">
								<div v-if="mediaPreview(values[field.key])" class="ed-media-preview">
									<img :src="adminMediaUrl(values[field.key])" alt="" />
								</div>
								<input v-model="values[field.key]" class="ed-input" placeholder="媒体 URL" />
							</template>

							<template v-else>
								<input v-model="values[field.key]" class="ed-input" />
							</template>

							<span v-if="fieldHint(field)" class="ed-hint">{{ fieldHint(field) }}</span>
						</div>
					</div>
				</section>
			</div>

			<footer class="ed-foot">
				<span class="ed-foot-note">
					保存后会立即更新这条内容；不会改动用户账号和系统自动维护的信息。
				</span>
				<div class="ed-foot-actions">
					<button type="button" class="ed-btn" :disabled="saving || previewing" @click="openPreview">
						{{ previewing ? '生成预览…' : '预览' }}
					</button>
					<button type="button" class="ed-btn" :disabled="saving" @click="close">取消</button>
					<button type="button" class="ed-btn ed-btn-primary" :disabled="saving" @click="save">
						{{ saving ? '保存中…' : '保存修改' }}
					</button>
				</div>
			</footer>
		</section>
	</div>
</template>

<script>
import { useApi } from '@directus/extensions-sdk';

const STATUS_OPTIONS = [
	{ text: '草稿', value: 'draft' },
	{ text: '待审核', value: 'pending' },
	{ text: '定时发布', value: 'scheduled' },
	{ text: '已发布', value: 'published' },
	{ text: '已拒绝', value: 'rejected' },
	{ text: '已归档', value: 'archived' },
];

function parseOptions(field) {
	const options = field?.options;
	if (!options) return {};
	if (typeof options === 'string') {
		try {
			return JSON.parse(options);
		} catch {
			return {};
		}
	}
	return typeof options === 'object' ? options : {};
}

function pad(value) {
	return String(value).padStart(2, '0');
}

function toDateInput(input) {
	if (!input) return '';
	const date = new Date(input);
	if (Number.isNaN(date.getTime())) return String(input);
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toDateTimeLocal(input) {
	if (!input) return '';
	const date = new Date(input);
	if (Number.isNaN(date.getTime())) return String(input);
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isFilled(value) {
	if (value === undefined || value === null) return false;
	if (typeof value === 'string') return value.trim().length > 0;
	if (Array.isArray(value)) return value.length > 0;
	return true;
}

export default {
	setup() {
		return { api: useApi() };
	},
	props: {
		entry: { type: Object, required: true },
		type: { type: Object, default: null },
		fields: { type: Array, default: () => [] },
	},
	emits: ['close', 'saved'],
	data() {
		return {
			form: {
				product_sku: '',
				slug: '',
				domain: '',
				channel_slug: '',
				status: 'draft',
				publish_at: '',
			},
			values: {},
			saving: false,
			previewing: false,
			error: null,
			statusOptions: STATUS_OPTIONS,
		};
	},
	computed: {
		typeName() {
			return this.type?.name || this.type?.key || '—';
		},
		statusLabel() {
			return this.statusOptions.find((item) => item.value === this.entry.status)?.text || this.entry.status || '—';
		},
		accountField() {
			const enabled = this.fields.filter((field) => field && field.enabled !== false);
			return (
				enabled.find((field) => field.key === 'account') ||
				enabled.find((field) => field.field_type === 'account') ||
				null
			);
		},
		userInfo() {
			return this.entry?.user || null;
		},
		accountUser() {
			return this.entry?.user_matched && this.entry?.user ? this.entry.user : null;
		},
		accountInitial() {
			const label = this.userInfo?.name || this.userInfo?.account || '用户';
			return String(label).slice(0, 1).toUpperCase();
		},
		editableFields() {
			const accountKey = this.accountField?.key;
			return this.fields.filter(
				(field) =>
					field &&
					field.enabled !== false &&
					!field.is_system &&
					field.key !== accountKey,
			);
		},
	},
	watch: {
		entry: {
			immediate: true,
			handler() {
				this.init();
			},
		},
	},
	mounted() {
		this.onKeydown = (event) => {
			if (event.key === 'Escape') this.close();
		};
		window.addEventListener('keydown', this.onKeydown);
	},
	beforeUnmount() {
		if (this.onKeydown) window.removeEventListener('keydown', this.onKeydown);
	},
	methods: {
		init() {
			const entry = this.entry || {};
			const data = entry.data && typeof entry.data === 'object' ? entry.data : {};
			this.form = {
				product_sku: entry.product_sku || '',
				slug: entry.slug || '',
				domain: entry.domain || '',
				channel_slug: entry.channel_slug || '',
				status: entry.status || 'draft',
				publish_at: toDateTimeLocal(entry.publish_at),
			};

			const values = {};
			for (const field of this.editableFields) {
				const raw = data[field.key];
				switch (field.field_type) {
					case 'json':
						values[field.key] =
							raw === undefined || raw === null ? '' : JSON.stringify(raw, null, 2);
						break;
					case 'tags':
						values[field.key] = Array.isArray(raw) ? raw.join(', ') : raw == null ? '' : String(raw);
						break;
					case 'media_list':
						values[field.key] = Array.isArray(raw) ? raw.join('\n') : raw == null ? '' : String(raw);
						break;
					case 'multi_select':
						if (this.hasChoices(field)) {
							values[field.key] = Array.isArray(raw) ? [...raw] : [];
						} else {
							values[field.key] = Array.isArray(raw) ? raw.join(', ') : raw == null ? '' : String(raw);
						}
						break;
					case 'date':
						values[field.key] = toDateInput(raw);
						break;
					case 'datetime':
						values[field.key] = toDateTimeLocal(raw);
						break;
					case 'boolean':
						values[field.key] = Boolean(raw);
						break;
					case 'number':
					case 'rating':
						values[field.key] = raw == null ? '' : raw;
						break;
					default:
						if (raw !== null && typeof raw === 'object') {
							values[field.key] = JSON.stringify(raw);
						} else {
							values[field.key] = raw == null ? '' : String(raw);
						}
				}
			}
			this.values = values;
			this.error = null;
		},
		close() {
			this.$emit('close');
		},
		hasChoices(field) {
			return this.choicesFor(field).length > 0;
		},
		choicesFor(field) {
			const options = parseOptions(field);
			const raw = Array.isArray(options.choices) ? options.choices : [];
			return raw
				.map((choice) => {
					if (typeof choice === 'string') return { text: choice, value: choice };
					if (!choice || typeof choice !== 'object') return null;
					const value = choice.value ?? choice.text ?? choice.label;
					if (value === undefined || value === null) return null;
					return {
						text: String(choice.text ?? choice.label ?? value),
						value,
					};
				})
				.filter(Boolean);
		},
		isMultiChecked(field, value) {
			const current = this.values[field.key];
			return Array.isArray(current) && current.includes(value);
		},
		toggleMulti(field, value, checked) {
			const current = Array.isArray(this.values[field.key]) ? [...this.values[field.key]] : [];
			const next = checked ? [...new Set([...current, value])] : current.filter((item) => item !== value);
			this.values[field.key] = next;
		},
		numberOption(field, name) {
			const options = parseOptions(field);
			const value = options[name];
			return value === undefined || value === null ? undefined : Number(value);
		},
		isWideField(field) {
			return ['textarea', 'rich_text', 'json', 'media_list', 'media'].includes(field.field_type);
		},
		fieldHint(field) {
			if (field.field_type === 'json') return '需要合法 JSON';
			if (field.field_type === 'tags') return '按英文逗号分隔';
			if (field.field_type === 'media_list') return '每行一个媒体地址';
			if (field.field_type === 'rich_text') return '支持富文本源内容';
			if (field.field_type === 'media') return '填写媒体 URL';
			return '';
		},
		adminMediaUrl(value) {
			const raw = String(value || '').trim();
			if (!raw) return '';
			// 后台直接显示 Directus /assets；storefront 的 /api/pl-file 前缀在 review 域名下不存在。
			if (raw.startsWith('/api/pl-file/')) return raw.replace(/^\/api\/pl-file/, '');
			if (raw.startsWith('assets/')) return `/${raw}`;
			return raw;
		},
		mediaList(key) {
			const value = this.values[key];
			if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean);
			return String(value || '')
				.split(/\r?\n/)
				.map((item) => item.trim())
				.filter(Boolean);
		},
		mediaPreview(value) {
			const text = String(value || '').trim();
			if (!text) return false;
			if (/^(https?:\/\/|\/)/i.test(text)) return /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(text) || text.includes('/assets/');
			return text.startsWith('data:image/');
		},
		fmt(value) {
			if (!value) return '—';
			const date = new Date(value);
			if (Number.isNaN(date.getTime())) return '—';
			return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
		},
		readFieldValue(field) {
			let value = this.values[field.key];
			if (field.field_type === 'json') {
				if (!isFilled(value)) return undefined;
				try {
					return JSON.parse(String(value));
				} catch {
					throw new Error(`${field.label || field.key} 需要合法 JSON`);
				}
			}
			if (field.field_type === 'tags') {
				if (!isFilled(value)) return undefined;
				return String(value)
					.split(',')
					.map((item) => item.trim())
					.filter(Boolean);
			}
			if (field.field_type === 'media_list') {
				if (!isFilled(value)) return undefined;
				return String(value)
					.split(/\r?\n/)
					.map((item) => item.trim())
					.filter(Boolean);
			}
			if (field.field_type === 'multi_select') {
				if (this.hasChoices(field)) {
					return Array.isArray(value) && value.length ? value : undefined;
				}
				if (!isFilled(value)) return undefined;
				return String(value)
					.split(',')
					.map((item) => item.trim())
					.filter(Boolean);
			}
			if (field.field_type === 'number' || field.field_type === 'rating') {
				if (value === '' || value === undefined || value === null) return undefined;
				const number = Number(value);
				if (!Number.isFinite(number)) throw new Error(`${field.label || field.key} 需要数字`);
				return number;
			}
			if (field.field_type === 'boolean') return Boolean(value);
			if (field.field_type === 'datetime') {
				if (!isFilled(value)) return undefined;
				const date = new Date(value);
				if (Number.isNaN(date.getTime())) throw new Error(`${field.label || field.key} 日期格式不正确`);
				return date.toISOString();
			}
			if (field.field_type === 'date') {
				return isFilled(value) ? String(value) : undefined;
			}
			if (value === undefined || value === null) return undefined;
			if (typeof value === 'string' && value.length === 0) return undefined;
			return value;
		},
		async openPreview() {
			if (this.previewing || !this.entry?.id) return;
			this.error = null;
			const popup = window.open('', '_blank', 'noopener');
			this.previewing = true;
			try {
				const { data } = await this.api.post('/public-api/content/admin/preview-link', {
					entryId: this.entry.id,
				});
				const url = data?.url;
				if (!url) throw new Error('预览地址为空');
				if (!/^https?:\/\//i.test(url)) {
					throw new Error('CONTENT_PREVIEW_BASE_URL 未配置，无法生成完整预览地址');
				}
				if (popup) popup.location.href = url;
				else window.open(url, '_blank', 'noopener');
			} catch (error) {
				if (popup) popup.close();
				this.error =
					error?.response?.data?.error ||
					error?.response?.data?.errors?.[0]?.message ||
					error?.message ||
					'生成预览失败';
			} finally {
				this.previewing = false;
			}
		},

		async save() {
			if (this.saving) return;
			this.error = null;

			const missing = this.editableFields.find(
				(field) => field.required && !isFilled(this.values[field.key]),
			);
			if (missing) {
				this.error = `${missing.label || missing.key} 必填`;
				return;
			}

			let data;
			try {
				data = { ...(this.entry.data && typeof this.entry.data === 'object' ? this.entry.data : {}) };
				for (const field of this.editableFields) {
					const value = this.readFieldValue(field);
					if (value === undefined) {
						delete data[field.key];
					} else {
						data[field.key] = value;
					}
				}
			} catch (error) {
				this.error = error.message || '字段格式不正确';
				return;
			}

			const payload = {
				product_sku: this.form.product_sku.trim() || null,
				domain: this.form.domain.trim() || null,
				channel_slug: this.form.channel_slug.trim() || null,
				status: this.form.status || 'draft',
				publish_at: this.form.publish_at ? new Date(this.form.publish_at).toISOString() : null,
				data,
			};

			this.saving = true;
			try {
				await this.api.patch(`/items/content_entries/${this.entry.id}`, payload);
				this.$emit('saved');
			} catch (error) {
				this.error =
					error?.response?.data?.errors?.[0]?.message || error?.message || '保存失败';
			} finally {
				this.saving = false;
			}
		},
	},
};
</script>

<style scoped>
.ed-overlay {
	position: fixed;
	inset: 0;
	z-index: 1000;
	display: flex;
	justify-content: flex-end;
	background: rgba(4, 7, 16, .66);
	backdrop-filter: blur(3px);
}
.ed-drawer {
	width: min(860px, 100vw);
	height: 100%;
	display: flex;
	flex-direction: column;
	background: var(--theme--background);
	border-left: 1px solid var(--theme--border-color);
	box-shadow: -24px 0 80px rgba(0, 0, 0, .45);
}
.ed-head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 20px;
	padding: 24px 28px 18px;
	border-bottom: 1px solid var(--theme--border-color);
	background: linear-gradient(180deg, color-mix(in srgb, var(--theme--primary) 8%, transparent), transparent);
}
.ed-head-main { min-width: 0; }
.ed-eyebrow { margin-bottom: 6px; font-size: 12px; color: var(--theme--foreground-subdued); letter-spacing: .08em; }
.ed-title { margin: 0 0 10px; font-size: 25px; line-height: 1.25; font-weight: 700; letter-spacing: -.02em; overflow-wrap: anywhere; }
.ed-head-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 12px; color: var(--theme--foreground-subdued); }
.ed-tag { display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 999px; background: color-mix(in srgb, var(--theme--primary) 18%, transparent); color: var(--theme--foreground); font-size: 11.5px; }
.ed-tag-muted { background: var(--theme--background-subdued); color: var(--theme--foreground-subdued); }
.ed-status { display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 999px; font-size: 11.5px; }
.ed-status-draft { color: #9ca3af; background: rgba(156, 163, 175, .15); }
.ed-status-pending { color: #f59e0b; background: rgba(245, 158, 11, .15); }
.ed-status-scheduled { color: #60a5fa; background: rgba(96, 165, 250, .15); }
.ed-status-published { color: #22c55e; background: rgba(34, 197, 94, .15); }
.ed-status-rejected { color: #ef4444; background: rgba(239, 68, 68, .15); }
.ed-status-archived { color: #6b7280; background: rgba(107, 114, 128, .15); }
.ed-close { flex: 0 0 auto; width: 34px; height: 34px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground-subdued); font-size: 22px; line-height: 1; cursor: pointer; }
.ed-close:hover { color: var(--theme--foreground); border-color: var(--theme--primary); }
.ed-body { flex: 1; overflow: auto; padding: 22px 28px 30px; }
.ed-error { margin-bottom: 16px; padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(239, 68, 68, .35); background: rgba(239, 68, 68, .1); color: #fecaca; font-size: 13px; }
.ed-section { margin-bottom: 20px; padding: 18px; border: 1px solid var(--theme--border-color); border-radius: 14px; background: var(--theme--background-subdued); }
.ed-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 15px; margin-bottom: 15px; }
.ed-section-head h3 { margin: 0; font-size: 15px; font-weight: 650; }
.ed-section-head span { color: var(--theme--foreground-subdued); font-size: 11.5px; text-align: right; }
.ed-readonly-row { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
.ed-type-value { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; }
.ed-type-value code { padding: 2px 7px; border-radius: 6px; background: var(--theme--background); color: var(--theme--foreground-subdued); font-size: 11.5px; font-weight: 500; }
.ed-readonly-pill { display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 999px; background: var(--theme--background); color: var(--theme--foreground-subdued); font-size: 11.5px; }
.ed-hint { color: var(--theme--foreground-subdued); font-size: 11.5px; }
.ed-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 16px; }
.ed-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ed-field-wide { grid-column: 1 / -1; }
.ed-field-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.ed-label { font-size: 12px; font-weight: 600; color: var(--theme--foreground); }
.ed-key { color: var(--theme--foreground-subdued); font-size: 11px; font-weight: 500; }
.ed-req { color: #f87171; }
.ed-input, .ed-textarea { width: 100%; box-sizing: border-box; padding: 0 12px; border-radius: 9px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 13px; outline: none; }
.ed-input { height: 38px; }
select.ed-input { padding-right: 30px; }
.ed-textarea { padding: 10px 12px; line-height: 1.55; resize: vertical; }
.ed-input:focus, .ed-textarea:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.ed-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.ed-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 15px 16px; }
.ed-choices { display: flex; flex-wrap: wrap; gap: 8px 14px; padding: 5px 0; }
.ed-choice, .ed-switch { display: inline-flex; align-items: center; gap: 7px; font-size: 13px; color: var(--theme--foreground); cursor: pointer; }
.ed-choice input, .ed-switch input { width: 15px; height: 15px; accent-color: var(--theme--primary); }
.ed-media-preview { margin-top: 2px; padding: 6px; border: 1px solid var(--theme--border-color); border-radius: 8px; background: var(--theme--background); }
.ed-media-preview img { display: block; max-width: 100%; max-height: 180px; border-radius: 5px; }
.ed-media-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 8px; margin-bottom: 8px; }
.ed-media-thumb { display: block; aspect-ratio: 1 / 1; border: 1px solid var(--theme--border-color); border-radius: 8px; background: var(--theme--background); overflow: hidden; }
.ed-media-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ed-media-edit { margin-top: 4px; }
.ed-media-edit summary { cursor: pointer; font-size: 12px; color: var(--theme--foreground-subdued); margin-bottom: 6px; }
.ed-empty { padding: 16px; text-align: center; color: var(--theme--foreground-subdued); font-size: 12.5px; }
.ed-user { display: flex; align-items: flex-start; gap: 14px; padding: 14px; border: 1px solid var(--theme--border-color); border-radius: 12px; background: var(--theme--background); }
.ed-avatar { flex: 0 0 auto; width: 46px; height: 46px; border-radius: 50%; object-fit: cover; background: var(--theme--background-subdued); }
.ed-avatar-fallback { display: flex; align-items: center; justify-content: center; color: #fff; font-size: 17px; font-weight: 700; background: linear-gradient(135deg, var(--theme--primary), #7c3aed); }
.ed-user-main { flex: 1; min-width: 0; }
.ed-user-name { margin-bottom: 7px; font-size: 15px; font-weight: 600; }
.ed-user-line { display: flex; align-items: baseline; gap: 8px; margin-top: 4px; font-size: 12.5px; color: var(--theme--foreground-subdued); }
.ed-user-label { flex: 0 0 auto; color: var(--theme--foreground-subdued); }
.ed-user-line code { color: var(--theme--foreground); font-size: 12px; }
.ed-user-warning { margin-top: 8px; color: #fbbf24; font-size: 12px; }
.ed-user-note { margin-top: 9px; }
.ed-foot { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 15px 28px; border-top: 1px solid var(--theme--border-color); background: var(--theme--background); }
.ed-foot-note { color: var(--theme--foreground-subdued); font-size: 11.5px; line-height: 1.5; }
.ed-foot-actions { display: flex; gap: 9px; flex: 0 0 auto; }
.ed-btn { height: 36px; padding: 0 15px; border-radius: 9px; border: 1px solid var(--theme--border-normal); background: transparent; color: var(--theme--foreground); font-size: 13px; font-weight: 600; cursor: pointer; }
.ed-btn:hover { border-color: var(--theme--primary); color: var(--theme--primary); }
.ed-btn:disabled { opacity: .55; cursor: not-allowed; }
.ed-btn-primary { border-color: transparent; background: var(--theme--primary); color: #fff; }
.ed-btn-primary:hover { color: #fff; filter: brightness(1.08); }
@media (max-width: 760px) {
	.ed-grid, .ed-fields { grid-template-columns: 1fr; }
	.ed-head, .ed-body, .ed-foot { padding-left: 18px; padding-right: 18px; }
	.ed-foot { align-items: flex-end; }
	.ed-foot-note { display: none; }
}
</style>
