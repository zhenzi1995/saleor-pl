<template>
	<div class="cm-page">
		<div class="cm-header">
			<div>
				<h1 class="cm-title">AI 生成</h1>
			</div>
			<div class="cm-header-actions">
				<v-button secondary :loading="loading" @click="reloadAll">
					<v-icon name="refresh" small left />刷新
				</v-button>
			</div>
		</div>

				<v-notice v-if="error" type="danger">{{ error }}</v-notice>
				<v-notice v-if="!types.length && !loading" type="warning">
					还没有内容类型。请先到「扩展信息 → 内容类型 / 内容字段」创建，并给需要 AI 的字段勾选「允许 AI 生成」。
				</v-notice>

				<section class="cm-section" id="sec-ai-workflow">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">AI 任务</h2>
				</div>
				<div class="cm-section-actions">
					<v-button :disabled="!types.length" @click="openAiJobDialog()">
						<v-icon name="add" small left />创建 AI 任务
					</v-button>
					<v-button secondary @click="loadAiJobs">刷新</v-button>
				</div>
			</div>
			<div class="cm-table-wrap">
				<table class="cm-table">
					<thead>
						<tr>
							<th>名称</th>
							<th>内容类型</th>
							<th>数据接口</th>
							<th>抽样 N</th>
							<th>Cron</th>
							<th>状态</th>
							<th>上次结果</th>
							<th class="cm-col-actions">操作</th>
						</tr>
					</thead>
					<tbody>
						<tr v-if="!aiJobs.length"><td colspan="8" class="cm-empty">还没有 AI 任务，点击右上角创建</td></tr>
						<tr v-for="row in aiJobs" :key="row.id">
							<td>{{ row.name }}</td>
							<td>{{ typeName(row.typeId) }}</td>
							<td class="cm-muted" :title="row.dataApiUrl || ''">{{ shortUrl(row.dataApiUrl) }}</td>
							<td>{{ row.sampleCount || (row.productSource && row.productSource.count) || 5 }}</td>
							<td><code>{{ row.scheduleCron || '—' }}</code></td>
							<td><span :class="row.enabled ? 'cm-on' : 'cm-off'">{{ row.enabled ? '启用' : '停用' }}</span></td>
							<td>
								<template v-if="row.lastRun">
									<span :class="aiRunStatusClass(row.lastRun.status)">{{ aiRunStatusLabel(row.lastRun.status) }}</span>
									· 成功 {{ row.lastRun.created }} / 失败 {{ row.lastRun.failed }}<template v-if="row.lastRun.skipped"> / 跳过 {{ row.lastRun.skipped }}</template>
									<div class="cm-muted">{{ formatDate(row.lastRun.startedAt || row.lastRunAt) }}</div>
									<div v-if="row.lastRun.error || row.lastError" class="cm-ai-err">{{ row.lastRun.error || row.lastError }}</div>
								</template>
								<template v-else>
									{{ formatDate(row.lastRunAt) || '尚未运行' }}
									<div v-if="row.lastError" class="cm-ai-err">{{ row.lastError }}</div>
								</template>
							</td>
							<td class="cm-col-actions">
								<button
									type="button"
									class="cm-act"
									:title="aiRunningId === row.id ? '运行中…' : '立即运行'"
									:disabled="aiRunningId === row.id"
									@click="runAiJobNow(row)"
								>
									<v-icon
										:name="aiRunningId === row.id ? 'sync' : 'play_arrow'"
										small
										:class="{ 'cm-spin': aiRunningId === row.id }"
									/>
								</button>
								<button type="button" class="cm-act" title="编辑" @click="openAiJobDialog(row)"><v-icon name="edit" small /></button>
								<button type="button" class="cm-act" title="启用/停用" @click="toggleAiJob(row)"><v-icon name="toggle_on" small /></button>
								<button type="button" class="cm-act cm-act-danger" title="删除" @click="removeAiJob(row)"><v-icon name="delete" small /></button>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</section>

				<!-- 内容类型 -->

		<!-- 字段 -->

		<!-- 内容位 -->

		<!-- 内容条目 -->

		<!-- 分类 -->

		<!-- 标签 -->

		<!-- API Key -->

		<!-- 媒体库 -->

		<!-- 文本库编辑 -->

		<!-- AI 工作流编辑 -->
		<v-dialog v-model="aiJobDialogOpen" @esc="aiJobDialogOpen = false">
			<v-card>
				<v-card-title>{{ aiJobForm.id ? '编辑 AI 任务' : '创建 AI 任务' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field">
							<div class="cm-label">任务名称</div>
							<v-input v-model="aiJobForm.name" placeholder="FAQ 批量生成" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">内容类型</div>
							<v-select
								v-model="aiJobForm.typeId"
								:items="aiJobTypeItems"
								@update:model-value="onAiJobTypeChange"
							/>
						</div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">数据接口 URL</div>
							<v-input
								v-model="aiJobForm.dataApiUrl"
								placeholder="https://你的站/api/public/random-products"
							/>
						</div>
						<div class="cm-form-field">
							<div class="cm-label">每次抽样 N</div>
							<v-input v-model="aiJobForm.count" type="number" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">Cron（可选）</div>
							<v-input v-model="aiJobForm.scheduleCron" placeholder="0 9 * * *" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">每日上限</div>
							<v-input v-model="aiJobForm.dailyLimit" type="number" />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">字段配置（ai_enabled）</div>
							<div v-if="!aiJobFieldRows.length" class="cm-muted">
								该类型没有标记「允许 AI 生成」的字段
							</div>
							<div
								v-for="row in aiJobFieldRows"
								:key="row.key"
								class="cm-ai-field-block"
							>
								<div class="cm-ai-field-title">
									<strong>{{ row.label }}</strong>
									<code>{{ row.key }}</code>
									<span class="cm-muted">{{ row.field_type }}</span>
								</div>
								<template v-if="row.field_type === 'account' || row.field_type === 'user'">
									<div class="cm-label">文本库文件夹</div>
									<v-select
										v-model="aiJobForm.fieldConfig[row.key].textFolder"
										:items="textFolderItems"
									/>
								</template>
								<template v-else-if="row.field_type === 'media' || row.field_type === 'media_list'">
									<div class="cm-label">媒体文件夹</div>
									<v-select
										v-model="aiJobForm.fieldConfig[row.key].mediaFolder"
										:items="mediaFolderItems"
									/>
								</template>
								<template v-else-if="row.field_type === 'datetime' || row.field_type === 'date'">
									<div class="cm-form-grid">
										<div class="cm-form-field">
											<div class="cm-label">抖动最小秒</div>
											<v-input
												v-model="aiJobForm.fieldConfig[row.key].jitter.minSec"
												type="number"
											/>
										</div>
										<div class="cm-form-field">
											<div class="cm-label">抖动最大秒</div>
											<v-input
												v-model="aiJobForm.fieldConfig[row.key].jitter.maxSec"
												type="number"
											/>
										</div>
									</div>
								</template>
								<template v-else>
									<div class="cm-label">提示词（标签会被数据接口字段替换）</div>
									<v-textarea
										v-model="aiJobForm.fieldConfig[row.key].prompt"
										:rows="3"
										:placeholder="'为 {{title}} 写一条 {{language}} 评论，参考 {{des}}'"
									/>
									<div class="cm-hint">
										常用标签：
										<code v-pre>{{title}}</code>
										<code v-pre>{{des}}</code>
										<code v-pre>{{language}}</code>
										<code v-pre>{{channel}}</code>
										<code v-pre>{{domain}}</code>
										<code v-pre>{{sku}}</code>
										；接口多出来的字段也能用
									</div>
								</template>
							</div>
						</div>
						<div class="cm-form-field cm-form-field-full">
							<v-checkbox v-model="aiJobForm.showRawJson" label="显示高级 JSON（可选）" />
							<v-textarea
								v-if="aiJobForm.showRawJson"
								v-model="aiJobForm.fieldConfigText"
								:rows="8"
								@blur="syncFieldConfigFromText"
							/>
						</div>
						<div class="cm-form-field cm-form-field-full">
							<v-checkbox v-model="aiJobForm.enabled" label="启用（定时才会跑；手工运行可强制）" />
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="aiJobDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveAiJob">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- AI 草稿 -->
	</div>
</template>

<script>
import { useApi } from '@directus/extensions-sdk';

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

export default {
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			sites: [],
			siteKey: '24kvape',
			types: [],
			allFields: [],
			loading: false,
			saving: false,
			error: null,
			aiRunningId: null,
			textFolders: ['/'],
			mediaFolders: ['/Media', '/'],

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
		};
	},

	computed: {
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
		typeName(typeId) {
			return this.types.find((type) => type.id === typeId)?.name || typeId;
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
		formatDate(value) {
			if (!value) return '—';
			return new Date(value).toLocaleString('zh-CN');
		},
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
				await this.loadAiJobs();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.loading = false;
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
		// shortcut: 运行是同步等待的（20 条约 80 秒，只有按钮转圈），体验差时改后台异步+轮询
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
				alert(`完成：成功 ${data.created} 条，失败 ${data.failed || 0}${errHint}\n详情见「系统配置 → AI运行记录」`);
				await this.loadAiJobs();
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
	},
};
</script>

<style scoped>
.cm-spin {
	animation: cm-spin 1s linear infinite;
}
@keyframes cm-spin {
	to { transform: rotate(360deg); }
}
.cm-act:disabled { cursor: wait; opacity: .65; }
.cm-page {
	padding: var(--content-padding, 32px);
	max-width: 1280px;
	margin: 0 auto;
}

.cm-header {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 24px;
	margin-bottom: 24px;
}

.cm-title {
	margin: 0 0 6px;
	font-size: 24px;
	font-weight: 600;
	color: var(--theme--foreground);
}


.cm-header-actions {
	display: flex;
	align-items: flex-end;
	gap: 12px;
	flex: 0 0 auto;
}


.cm-label {
	margin-bottom: 6px;
	font-size: 12px;
	font-weight: 600;
	color: var(--theme--foreground);
}

.cm-section {
	margin-bottom: 28px;
	padding: 18px;
	border: 1px solid var(--theme--border-color);
	border-radius: var(--theme--border-radius);
	background: var(--theme--background);
}

.cm-section-actions {
	display: flex;
	gap: 8px;
	flex: 0 0 auto;
}


.cm-ai-field-block {
	margin-top: 12px;
	padding: 12px;
	border: 1px solid var(--theme--border-color, #d3d7de);
	border-radius: 8px;
	background: var(--theme--background-subdued, #f5f6f8);
}

.cm-ai-field-title {
	display: flex;
	align-items: center;
	gap: 8px;
	margin-bottom: 8px;
}

.cm-section-head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 16px;
	margin-bottom: 14px;
}

.cm-section-title {
	margin: 0 0 4px;
	font-size: 16px;
	font-weight: 600;
}

.cm-muted {
	color: var(--theme--foreground-subdued);
	font-size: 12px;
}

.cm-table-wrap {
	overflow-x: auto;
}

.cm-table {
	width: 100%;
	border-collapse: collapse;
	font-size: 13px;
}

.cm-table th,
.cm-table td {
	padding: 10px 12px;
	border-bottom: 1px solid var(--theme--border-color);
	text-align: left;
	white-space: nowrap;
}

.cm-table th {
	color: var(--theme--foreground-subdued);
	font-size: 11px;
	font-weight: 600;
	text-transform: uppercase;
	letter-spacing: 0.04em;
}

.cm-table tbody tr {
	cursor: pointer;
}

.cm-table tbody tr:hover, {
	background: var(--theme--background-subdued);
}

.cm-col-actions {
	width: 90px;
	text-align: right;
}


.cm-act {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 28px;
	height: 28px;
	border: 1px solid transparent;
	border-radius: 6px;
	background: transparent;
	color: var(--theme--foreground-subdued);
	cursor: pointer;
}

.cm-act:hover {
	background: var(--theme--background-normal);
	color: var(--theme--foreground);
}

.cm-act-danger:hover {
	color: var(--theme--danger);
}








.cm-empty {
	padding: 24px;
	text-align: center;
	color: var(--theme--foreground-subdued);
}

.cm-on {
	color: var(--theme--success);
	font-weight: 600;
}

.cm-off {
	color: var(--theme--foreground-subdued);
}


.cm-ai-err {
	max-width: 360px;
	color: var(--theme--danger, #b42318);
	font-size: 12px;
	line-height: 1.35;
	word-break: break-word;
	cursor: copy;
}

.cm-form-grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 16px;
}

.cm-form-field-full {
	grid-column: 1 / -1;
}



.cm-hint {
	margin-top: 4px;
	color: var(--theme--foreground-subdued);
	font-size: 11px;
	line-height: 1.5;
}


@media (max-width: 900px) {
	.cm-header,
	.cm-section-head {
		flex-direction: column;
	}

	.cm-header-actions {
		width: 100%;
	}

	.cm-form-grid {
		grid-template-columns: 1fr;
	}
}
</style>

<style scoped>
.cm-spin {
	animation: cm-spin 1s linear infinite;
}
@keyframes cm-spin {
	to { transform: rotate(360deg); }
}
.cm-act:disabled { cursor: wait; opacity: .65; }

</style>
