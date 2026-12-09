<template>
	<div class="ai-logs-page">
		<div class="al-header">
			<div>
				<h1 class="al-title">AI 运行记录</h1>
			</div>
			<div class="al-actions">
				<v-select
					v-if="jobItems.length"
					v-model="jobFilter"
					:items="jobItems"
					placeholder="全部任务"
					@update:model-value="onFilterChange"
				/>
				<v-button secondary :loading="loading" @click="reload">
					<v-icon name="refresh" small left />刷新
				</v-button>
			</div>
		</div>

		<v-notice v-if="error" type="danger">{{ error }}</v-notice>

		<section class="al-section">
			<div class="al-table-wrap">
				<table class="al-table">
					<thead>
						<tr>
							<th>开始时间</th>
							<th>任务</th>
							<th>结果</th>
							<th>成功</th>
							<th>失败</th>
							<th>失败原因</th>
							<th>结束</th>
						</tr>
					</thead>
					<tbody>
						<tr v-if="loading">
							<td colspan="7" class="al-empty">加载中…</td>
						</tr>
						<tr v-else-if="!runs.length">
							<td colspan="7" class="al-empty">还没有运行记录</td>
						</tr>
						<tr v-for="row in runs" :key="row.id">
							<td>{{ formatDate(row.startedAt) }}</td>
							<td>{{ row.jobName || '—' }}</td>
							<td>
								<span :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span>
							</td>
							<td>{{ row.created }}</td>
							<td>{{ row.failed }}</td>
							<td
								class="al-err"
								:title="row.error || ''"
								@click="copyError(row)"
							>
								{{ row.error || '—' }}
							</td>
							<td>{{ formatDate(row.finishedAt) }}</td>
						</tr>
					</tbody>
				</table>
			</div>
			<div class="al-pager">
				<span class="al-pager-total">共 {{ total }} 条</span>
				<div class="al-pager-pages">
					<v-button small secondary icon :disabled="page <= 1" @click="goPage(page - 1)"><v-icon name="chevron_left" /></v-button>
					<v-button v-for="p in pageNumbers" :key="p" small :secondary="p !== page" @click="goPage(p)">{{ p }}</v-button>
					<v-button small secondary icon :disabled="page >= totalPages" @click="goPage(page + 1)"><v-icon name="chevron_right" /></v-button>
				</div>
				<div class="al-pager-size">
					每页
					<v-select v-model="pageSize" :items="pageSizeItems" @update:model-value="onPageSizeChange" />
					条
				</div>
			</div>
		</section>
	</div>
</template>

<script>
export default {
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
		pageNumbers() {
			const n = this.totalPages || 0;
			if (!n) return [];
			if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
			let start = Math.max(1, this.page - 3);
			const end = Math.min(n, start + 6);
			start = Math.max(1, end - 6);
			return Array.from({ length: end - start + 1 }, (_, i) => start + i);
		},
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
		goPage(p) {
			if (p < 1 || p > this.totalPages || p === this.page) return;
			this.page = p;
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
</script>

<style scoped>
.ai-logs-page {
	padding: 24px 28px 48px;
	max-width: 1200px;
}

.al-header {
	display: flex;
	justify-content: space-between;
	gap: 16px;
	align-items: flex-start;
	margin-bottom: 20px;
}

.al-title {
	margin: 0 0 6px;
	font-size: 22px;
	font-weight: 700;
}

.al-subtitle {
	margin: 0;
	color: var(--theme--foreground-subdued);
	line-height: 1.5;
	max-width: 720px;
}

.al-actions {
	display: flex;
	gap: 10px;
	align-items: center;
	min-width: 280px;
}

.al-section {
	background: var(--theme--background-page);
	border: 1px solid var(--theme--border-color);
	border-radius: 10px;
	padding: 8px 0 4px;
}

.al-table-wrap {
	overflow-x: auto;
}

.al-table {
	width: 100%;
	border-collapse: collapse;
	font-size: 13px;
}

.al-table th,
.al-table td {
	padding: 10px 14px;
	border-bottom: 1px solid var(--theme--border-color-subdued);
	text-align: left;
	vertical-align: top;
}

.al-table th {
	color: var(--theme--foreground-subdued);
	font-weight: 600;
	white-space: nowrap;
}

.al-empty {
	padding: 28px;
	text-align: center;
	color: var(--theme--foreground-subdued);
}

.al-on {
	color: var(--theme--success);
	font-weight: 600;
}

.al-partial {
	color: var(--theme--warning, #b54708);
	font-weight: 600;
}

.al-off {
	color: var(--theme--danger, #b42318);
	font-weight: 600;
}

.al-muted {
	color: var(--theme--foreground-subdued);
}

.al-err {
	max-width: 420px;
	color: var(--theme--danger, #b42318);
	font-size: 12px;
	line-height: 1.4;
	word-break: break-word;
	cursor: copy;
}

.al-pager {
	display: flex;
	align-items: center;
	justify-content: flex-end;
	gap: 16px;
	padding: 12px 14px;
	font-size: 12px;
	color: var(--theme--foreground-subdued);
}
.al-pager-pages { display: flex; align-items: center; gap: 4px; }
.al-pager-size { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.al-pager-size :deep(.v-select) { inline-size: 80px; }
</style>
