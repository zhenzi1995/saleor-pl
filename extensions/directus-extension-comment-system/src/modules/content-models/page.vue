<template>
	<div class="cm-page">
		<div class="cm-header">
			<div>
				<h1 class="cm-title">AI 生成</h1>
				<p class="cm-sub">为内容类型配置 AI 任务；定时请求统一数据接口，返回数组有几条就生成几条，结果直接发布。</p>
			</div>
		</div>

				<v-notice v-if="error" type="danger">{{ error }}</v-notice>
				<v-notice v-if="!types.length && !loading" type="warning">
					还没有内容类型。请先到「扩展信息 → 内容类型 / 内容字段」创建，并给需要 AI 的字段勾选「允许 AI 生成」。
				</v-notice>

				<div class="cm-summary">
			<div class="cm-stat"><span>AI 任务</span><strong>{{ aiJobs.length }}</strong></div>
			<div class="cm-stat"><span>自动运行</span><strong>{{ enabledJobCount }}</strong></div>
			<div class="cm-stat" :class="{ bad: failedJobCount > 0 }"><span>上次有失败的任务</span><strong>{{ failedJobCount }}</strong></div>
		</div>

		<section class="cm-section" id="sec-ai-workflow">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">AI 任务</h2>
					<p class="cm-section-sub">每个任务绑定一个内容类型；可手动运行，也可每天定时运行。数据接口由系统统一配置。</p>
				</div>
				<div class="cm-section-actions">
					<v-button :disabled="!types.length" @click="openAiJobDialog()">
						<v-icon name="add" small left />创建 AI 任务
					</v-button>
					<v-button secondary :loading="loading" @click="loadAiJobs">
						<v-icon name="refresh" small left />刷新
					</v-button>
				</div>
			</div>

			<p class="cm-section-sub">
				统一数据接口：
				<code v-if="aiDataApiUrl">{{ aiDataApiUrl }}</code>
				<span v-else>未配置，请到 <a href="/admin/content/app_settings">系统配置 → OIDC / AI</a> 填写 URL 和固定密码</span>
				· 每天运行时间按北京时间
			</p>

			<div v-if="!aiJobs.length" class="cm-empty-card">
				<div class="cm-empty-icon"><v-icon name="auto_awesome" /></div>
				<div class="cm-empty-title">还没有 AI 任务</div>
				<div class="cm-empty-sub">创建任务后，点击「立即运行」或等到设定时间，按接口返回数组逐条生成。</div>
				<v-button :disabled="!types.length" @click="openAiJobDialog()">
					<v-icon name="add" small left />创建 AI 任务
				</v-button>
			</div>

			<div v-else class="cm-jobgrid">
				<article v-for="row in aiJobs" :key="row.id" class="cm-jobcard">
					<div class="cm-job-top">
						<div class="cm-job-title-wrap">
							<h3 class="cm-job-title">{{ row.name }}</h3>
							<div class="cm-job-tags">
								<span class="cm-chip type">{{ typeName(row.typeId) }}</span>
								<span class="cm-chip" :class="row.enabled ? 'on' : 'off'">{{ row.enabled ? (row.scheduleTime ? `每天 ${row.scheduleTime}` : '自动运行（旧任务随机）') : '仅手动' }}</span>
							</div>
						</div>
						<div class="cm-job-actions">
							<button
								type="button"
								class="cm-job-btn primary"
								:disabled="aiRunningId === row.id"
								@click="runAiJobNow(row)"
							>
								<v-icon
									:name="aiRunningId === row.id ? 'sync' : 'play_arrow'"
									small
									:class="{ 'cm-spin': aiRunningId === row.id }"
								/>
								{{ aiRunningId === row.id ? '运行中…' : '立即运行' }}
							</button>
							<button type="button" class="cm-job-btn" @click="openAiJobDialog(row)">编辑</button>
							<button type="button" class="cm-job-btn" @click="toggleAiJob(row)">
								{{ row.enabled ? '停用' : '启用' }}
							</button>
							<button type="button" class="cm-job-btn danger" @click="removeAiJob(row)">删除</button>
						</div>
					</div>

					<div class="cm-job-meta">
						<div class="cm-job-meta-item">
							<span>每天运行时间（北京时间）</span>
							<strong>{{ row.enabled ? (row.scheduleTime || '未设置（旧任务随机）') : '仅手动' }}</strong>
						</div>
					</div>

					<div class="cm-job-last">
						<template v-if="row.lastRun">
							<div class="cm-last-line">
								<span class="cm-run-chip" :class="aiRunStatusClass(row.lastRun.status)">{{ aiRunStatusLabel(row.lastRun.status) }}</span>
								<span class="cm-run-stats">
									成功 {{ row.lastRun.created }} · 失败 {{ row.lastRun.failed }}<template v-if="row.lastRun.skipped"> · 跳过 {{ row.lastRun.skipped }}</template>
								</span>
								<span class="cm-last-time">{{ formatDate(row.lastRun.startedAt || row.lastRunAt) }}</span>
							</div>
							<div
								v-if="row.lastRun.error || row.lastError"
								class="cm-ai-err"
								:title="row.lastRun.error || row.lastError"
							>{{ row.lastRun.error || row.lastError }}</div>
						</template>
						<template v-else>
							<div class="cm-last-line">
								<span class="cm-run-chip cm-idle">尚未运行</span>
								<span class="cm-last-time">{{ formatDate(row.lastRunAt) }}</span>
							</div>
							<div v-if="row.lastError" class="cm-ai-err" :title="row.lastError">{{ row.lastError }}</div>
						</template>
					</div>
				</article>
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

		<!-- AI 工作流编辑：右侧抽屉 -->
		<div v-if="aiJobDialogOpen" class="cm-drawer-overlay" @click.self="closeAiJobDrawer">
			<section class="cm-drawer" role="dialog" aria-modal="true" aria-label="AI 任务">
				<header class="cm-drawer-head">
					<div class="cm-drawer-head-main">
						<div class="cm-drawer-eyebrow">AI 任务</div>
						<h2 class="cm-drawer-title">{{ aiJobForm.id ? '编辑 AI 任务' : '创建 AI 任务' }}</h2>
						<div class="cm-drawer-meta">
							<span class="cm-drawer-tag">{{ typeName(aiJobForm.typeId) }}</span>
							<span v-if="aiJobForm.id" class="cm-drawer-tag cm-drawer-tag-muted">编辑中</span>
							<span class="cm-drawer-muted">保存后立即生效，不影响已生成内容</span>
						</div>
					</div>
					<button type="button" class="cm-drawer-close" aria-label="关闭" @click="closeAiJobDrawer">×</button>
				</header>
				<div class="cm-drawer-body">
					<div v-if="error" class="cm-drawer-error">{{ error }}</div>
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
								<template v-if="row.field_type === 'media' || row.field_type === 'media_list'">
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
										<code v-pre>{{category}}</code>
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
							<v-checkbox
								v-model="aiJobForm.enabled"
								label="启用每天定时运行（不勾选=只手动运行）"
							/>
						</div>
						<div class="cm-form-field">
							<div class="cm-label">每天运行时间（北京时间）</div>
							<v-input
								v-model="aiJobForm.scheduleTime"
								type="time"
								placeholder="HH:MM"
							/>
							<div class="cm-muted">仅在启用每天定时运行时生效；按北京时间每天运行一次。</div>
						</div>
					</div>
				</div>
				<footer class="cm-drawer-foot">
					<span class="cm-drawer-note">接口返回数组有几条就生成几条，字段和渠道/域名直接按每条数据使用；结果直接发布。</span>
					<div class="cm-drawer-foot-actions">
						<button type="button" class="cm-drawer-btn" :disabled="saving" @click="closeAiJobDrawer">取消</button>
						<button type="button" class="cm-drawer-btn cm-drawer-btn-primary" :disabled="saving" @click="saveAiJob">
							{{ saving ? '保存中…' : '保存' }}
						</button>
					</div>
				</footer>
			</section>
		</div>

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
		ai_enabled: false,
		is_system: false,
		enabled: true,
		position: 1,
		optionsText: '{}',
		validationText: '{}',
	};
}

function emptyAiFieldConfig(field) {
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
			aiDataApiUrl: '',
			types: [],
			allFields: [],
			fieldsByType: {},
			loading: false,
			saving: false,
			error: null,
			aiRunningId: null,
			mediaFolders: ['/Media', '/'],

			aiJobs: [],
			aiJobDialogOpen: false,
			aiJobForm: {
				id: null,
				name: '',
				typeId: '',
				fieldConfig: {},
				fieldConfigText: '{}',
				showRawJson: false,
				enabled: false,
				scheduleTime: '',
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
			const bound = new Set(this.fieldsByType[typeId] || []);
			return this.allFields.filter(
				(field) =>
					bound.has(field.id) &&
					field.ai_enabled &&
					!field.is_system &&
					field.key !== 'account' &&
					field.field_type !== 'account' &&
					field.field_type !== 'user',
			);
		},
		enabledJobCount() {
			return this.aiJobs.filter((job) => job.enabled).length;
		},
		failedJobCount() {
			return this.aiJobs.filter(
				(job) => job.lastRun && ['failed', 'partial'].includes(job.lastRun.status),
			).length;
		},
		mediaFolderItems() {
			return (this.mediaFolders || ['/']).map((folder) => ({ text: folder, value: folder }));
		},
	},
	async mounted() {
		this.onKeydown = (event) => {
			if (this.aiJobDialogOpen && event.key === 'Escape' && !this.saving) {
				this.aiJobDialogOpen = false;
			}
		};
		window.addEventListener('keydown', this.onKeydown);
		await this.loadAll();
		await this.loadAiDataConfig();
	},
	beforeUnmount() {
		if (this.onKeydown) window.removeEventListener('keydown', this.onKeydown);
	},
	methods: {
		typeName(typeId) {
			return this.types.find((type) => type.id === typeId)?.name || typeId;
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
		async loadAiDataConfig() {
			try {
				const result = await this.getItems('app_settings', {
					limit: 1,
					fields: 'ai_data_api_url',
				});
				// app_settings 是 singleton：Directus 可能返回对象，也可能返回单元素数组。
				const settings = Array.isArray(result) ? result[0] : result;
				this.aiDataApiUrl = settings?.ai_data_api_url || '';
			} catch {
				this.aiDataApiUrl = '';
			}
		},
		async reloadAll() {
			await this.loadAll();
			await this.loadAiDataConfig();
		},
		async loadAll() {
			this.loading = true;
			this.error = null;
			try {
				// 内容类型已经全局共享；AI 任务直接列出全部启用类型。
				this.types = await this.getItems('content_types', {
					sort: 'key',
					filter: { enabled: { _eq: true } },
				});
				const typeIds = this.types.map((type) => type.id);
				// 类型圈选的字段来自绑定表 content_type_fields（content_fields.type_id 已停用）
				const bindings = typeIds.length
					? await this.getItems('content_type_fields', {
							filter: { type_id: { _in: typeIds } },
							sort: 'position',
						})
					: [];
				const map = {};
				for (const row of bindings) {
					if (!map[row.type_id]) map[row.type_id] = [];
					map[row.type_id].push(row.field_id);
				}
				this.fieldsByType = map;
				const fieldIds = [...new Set(bindings.map((row) => row.field_id))];
				this.allFields = fieldIds.length
					? await this.getItems('content_fields', {
							filter: { id: { _in: fieldIds } },
							sort: 'key',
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
			const bound = new Set(this.fieldsByType[typeId] || []);
			const fields = this.allFields.filter(
				(field) => bound.has(field.id) && field.ai_enabled && !field.is_system,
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
					enabled: Boolean(row.enabled),
					scheduleTime: row.scheduleTime || '',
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
					enabled: false,
					scheduleTime: '',
					showRawJson: false,
					fieldConfig,
					fieldConfigText: JSON.stringify(fieldConfig, null, 2),
				};
			}
			this.aiJobDialogOpen = true;
		},
		closeAiJobDrawer() {
			if (this.saving) return;
			this.aiJobDialogOpen = false;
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
				if (this.aiJobForm.enabled && !String(this.aiJobForm.scheduleTime || '').trim()) {
					throw new Error('请设置每天运行时间（北京时间）');
				}
				const fieldConfig = this.aiJobForm.fieldConfig || {};
				const payload = {
					name: this.aiJobForm.name,
					typeId: this.aiJobForm.typeId,
					enabled: this.aiJobForm.enabled,
					scheduleTime: this.aiJobForm.scheduleTime || null,
					fieldConfig,
				};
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
		// 后台异步运行：POST 立即返回 202，再轮询列表里的「上次结果」直到出结果
		async runAiJobNow(row) {
			if (!confirm(`立即运行「${row.name}」？接口返回数组有几条就生成几条，结果直接发布。`)) return;
			if (this.aiRunningId) {
				alert('另一个 AI 任务正在运行或轮询尚未结束，请等待完成；如果长时间没有结果，请刷新页面后重试。');
				return;
			}
			this.aiRunningId = row.id;
			this.error = null;
			const beforeRunId = row.lastRun ? row.lastRun.id : null;
			const beforeError = row.lastError || '';
			try {
				await this.api.post(`/public-api/content/admin/ai-jobs/${row.id}/run`, { force: true });
				const finished = await this.pollAiRun(row.id, beforeRunId, beforeError);
				const job = this.aiJobs.find((item) => item.id === row.id);
				if (finished && job && job.lastRun) {
					const run = job.lastRun;
					const errHint = run.error ? `\n首条错误：${run.error}` : '';
					alert(
						`完成：成功 ${run.created || 0} 条，失败 ${run.failed || 0}${errHint}\n详情见「工作流 → AI运行记录」`,
					);
				} else if (job && job.lastError) {
					this.error = job.lastError;
				} else {
					this.error = '运行超时，请到「工作流 → AI运行记录」查看结果';
				}
			} catch (error) {
				this.error = this.apiError(error);
				alert('运行失败：' + this.error);
			} finally {
				this.aiRunningId = null;
				await this.loadAiJobs();
			}
		},
		/** 轮询该任务最新一次运行，最多 15 分钟 */
		async pollAiRun(jobId, beforeRunId, beforeError = '') {
			const deadline = Date.now() + 15 * 60 * 1000;
			while (Date.now() < deadline) {
				const job = this.aiJobs.find((item) => item.id === jobId);
				// 任务可能在轮询期间被删除；立即退出，不能让全局 aiRunningId 卡 15 分钟。
				if (!job) return true;
				const run = job.lastRun;
				if (run && run.status !== 'running' && run.id !== beforeRunId) return true;
				if (!run && job && job.lastError) return true;
				// 后台在创建 run 之后异常退出：run 可能仍为 running，但 job.last_error 已更新。
				if (run && run.status === 'running' && job.lastError && job.lastError !== beforeError) {
					return true;
				}
				await new Promise((resolve) => setTimeout(resolve, 3000));
				await this.loadAiJobs();
			}
			return false;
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
.cm-sub {
	margin: 0;
	font-size: 13px;
	line-height: 1.6;
	color: var(--theme--foreground-subdued);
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


/* AI 任务卡片 */
.cm-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
.cm-stat { display: flex; flex-direction: column; gap: 4px; padding: 12px 16px; border: 1px solid var(--theme--border-color); border-radius: 14px; background: var(--theme--background-subdued); }
.cm-stat span { font-size: 12px; color: var(--theme--foreground-subdued); }
.cm-stat strong { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
.cm-stat.bad strong { color: #ef4444; }
.cm-section-sub { margin: 0; font-size: 12px; color: var(--theme--foreground-subdued); }
.cm-jobgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(420px, 1fr)); gap: 14px; }
.cm-jobcard { display: flex; flex-direction: column; gap: 12px; padding: 16px; border: 1px solid var(--theme--border-color); border-radius: 16px; background: var(--theme--background); transition: border-color .15s ease; }
.cm-jobcard:hover { border-color: var(--theme--border-color-accent); }
.cm-job-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.cm-job-title-wrap { min-width: 0; }
.cm-job-title { margin: 0 0 6px; font-size: 15px; font-weight: 650; }
.cm-job-tags { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cm-chip { padding: 2px 8px; border-radius: 999px; font-size: 11px; border: 1px solid var(--theme--border-color); color: var(--theme--foreground-subdued); background: var(--theme--background-subdued); }
.cm-chip.site { background: rgba(59,130,246,.16); color: #60a5fa; }
.cm-chip.site.off { background: rgba(239,68,68,.15); color: #f87171; }
.cm-chip.type { color: var(--theme--foreground); }
.cm-chip.on { color: #22c55e; border-color: rgba(34, 197, 94, .3); background: rgba(34, 197, 94, .1); }
.cm-chip.off { color: #9ca3af; border-color: rgba(156, 163, 175, .3); background: rgba(156, 163, 175, .1); }
.cm-chip.pub { color: #38bdf8; border-color: rgba(56, 189, 248, .3); background: rgba(56, 189, 248, .1); }
.cm-chip.draft { color: #a78bfa; border-color: rgba(167, 139, 250, .3); background: rgba(167, 139, 250, .1); }
.cm-job-actions { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
.cm-job-btn { display: inline-flex; align-items: center; gap: 4px; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground-subdued); font-size: 12px; cursor: pointer; white-space: nowrap; }
.cm-job-btn:hover { color: var(--theme--foreground); border-color: var(--theme--foreground-subdued); }
.cm-job-btn.primary { background: var(--theme--primary); border-color: transparent; color: #fff; }
.cm-job-btn.primary:hover { color: #fff; filter: brightness(1.08); }
.cm-job-btn.danger:hover { color: #ef4444; border-color: rgba(239, 68, 68, .5); }
.cm-job-btn:disabled { opacity: .6; cursor: default; }
.cm-job-meta { display: flex; flex-wrap: wrap; gap: 8px 16px; padding: 10px 12px; border-radius: 10px; background: var(--theme--background-subdued); font-size: 12px; }
.cm-job-meta-item { display: flex; align-items: center; gap: 6px; min-width: 0; }
.cm-job-meta-item span { color: var(--theme--foreground-subdued); }
.cm-job-meta-item code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: var(--theme--foreground-subdued); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 300px; }
.cm-job-last { display: flex; flex-direction: column; gap: 8px; }
.cm-last-line { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 12px; }
.cm-run-chip { padding: 2px 8px; border-radius: 999px; font-size: 11px; }
.cm-run-chip.cm-on { color: #22c55e; background: rgba(34, 197, 94, .15); }
.cm-run-chip.cm-off { color: #ef4444; background: rgba(239, 68, 68, .15); }
.cm-run-chip.cm-ai-partial { color: #f59e0b; background: rgba(245, 158, 11, .15); }
.cm-run-chip.cm-idle { color: #9ca3af; background: rgba(156, 163, 175, .15); }
.cm-run-stats { color: var(--theme--foreground-subdued); }
.cm-last-time { color: var(--theme--foreground-subdued); margin-left: auto; }
.cm-ai-err { font-size: 11.5px; line-height: 1.5; color: #ef4444; background: rgba(239, 68, 68, .08); border: 1px solid rgba(239, 68, 68, .18); padding: 8px 10px; border-radius: 8px; overflow: hidden; word-break: break-word; }
.cm-empty-card { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 46px 20px; text-align: center; border: 1px dashed var(--theme--border-color); border-radius: 14px; }
.cm-empty-icon { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 14px; background: color-mix(in srgb, var(--theme--primary) 16%, transparent); color: #a78bfa; }
.cm-empty-title { font-size: 15px; font-weight: 600; }
.cm-empty-sub { font-size: 12px; color: var(--theme--foreground-subdued); margin-bottom: 6px; }
@media (max-width: 1100px) { .cm-jobgrid { grid-template-columns: 1fr; } }
@media (max-width: 700px) { .cm-summary { grid-template-columns: 1fr; } }

/* AI 任务右侧抽屉 */
.cm-drawer-overlay { position: fixed; inset: 0; z-index: 1000; display: flex; justify-content: flex-end; background: rgba(4, 7, 16, .66); backdrop-filter: blur(3px); }
.cm-drawer { width: min(780px, 100vw); height: 100%; display: flex; flex-direction: column; background: var(--theme--background); border-left: 1px solid var(--theme--border-color); box-shadow: -24px 0 80px rgba(0, 0, 0, .45); }
.cm-drawer-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding: 24px 28px 18px; border-bottom: 1px solid var(--theme--border-color); background: linear-gradient(180deg, color-mix(in srgb, var(--theme--primary) 8%, transparent), transparent); }
.cm-drawer-head-main { min-width: 0; }
.cm-drawer-eyebrow { margin-bottom: 6px; font-size: 12px; color: var(--theme--foreground-subdued); letter-spacing: .08em; }
.cm-drawer-title { margin: 0 0 10px; font-size: 25px; line-height: 1.25; font-weight: 700; letter-spacing: -.02em; }
.cm-drawer-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 12px; color: var(--theme--foreground-subdued); }
.cm-drawer-tag { display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 999px; background: color-mix(in srgb, var(--theme--primary) 18%, transparent); color: var(--theme--foreground); font-size: 11.5px; }
.cm-drawer-tag-muted { background: var(--theme--background-subdued); color: var(--theme--foreground-subdued); }
.cm-drawer-muted { color: var(--theme--foreground-subdued); font-size: 11.5px; }
.cm-drawer-close { flex: 0 0 auto; width: 34px; height: 34px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground-subdued); font-size: 22px; line-height: 1; cursor: pointer; }
.cm-drawer-close:hover { color: var(--theme--foreground); border-color: var(--theme--primary); }
.cm-drawer-body { flex: 1; overflow: auto; padding: 22px 28px 30px; }
.cm-drawer-error { margin-bottom: 16px; padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(239, 68, 68, .35); background: rgba(239, 68, 68, .1); color: #fecaca; font-size: 13px; line-height: 1.5; }
.cm-drawer-body .cm-form-grid { padding: 18px; border: 1px solid var(--theme--border-color); border-radius: 14px; background: var(--theme--background-subdued); }
.cm-drawer-foot { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 15px 28px; border-top: 1px solid var(--theme--border-color); background: var(--theme--background); }
.cm-drawer-note { color: var(--theme--foreground-subdued); font-size: 11.5px; line-height: 1.5; }
.cm-drawer-foot-actions { display: flex; gap: 9px; flex: 0 0 auto; }
.cm-drawer-btn { height: 36px; padding: 0 15px; border-radius: 9px; border: 1px solid var(--theme--border-normal); background: transparent; color: var(--theme--foreground); font-size: 13px; font-weight: 600; cursor: pointer; }
.cm-drawer-btn:hover { border-color: var(--theme--primary); color: var(--theme--primary); }
.cm-drawer-btn:disabled { opacity: .55; cursor: not-allowed; }
.cm-drawer-btn-primary { border-color: transparent; background: var(--theme--primary); color: #fff; }
.cm-drawer-btn-primary:hover { color: #fff; filter: brightness(1.08); }
@media (max-width: 760px) {
	.cm-drawer-head, .cm-drawer-body, .cm-drawer-foot { padding-left: 18px; padding-right: 18px; }
	.cm-drawer-note { display: none; }
}
</style>
