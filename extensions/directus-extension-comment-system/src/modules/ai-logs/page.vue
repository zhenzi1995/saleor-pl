<template>
	<div class="ai-logs-page">
		<div class="al-header">
			<div>
				<h1 class="al-title">AI 运行记录</h1>
				<p class="al-subtitle">每次 AI 任务的运行结果与失败原因；失败原因点击即可复制。有任务运行中时会自动刷新。</p>
			</div>
			<div class="al-actions">
				<span v-if="hasRunning" class="al-live">运行中…</span>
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
			<div class="al-tabs">
				<button
					v-for="tab in statusTabs"
					:key="tab.value"
					type="button"
					class="al-tab"
					:class="{ active: status === tab.value }"
					@click="setStatus(tab.value)"
				>
					{{ tab.label }}
					<span class="al-tab-count">{{ tab.count }}</span>
				</button>
			</div>

			<div v-if="loading" class="al-empty">加载中…</div>
			<div v-else-if="!runs.length" class="al-empty">
				<div class="al-empty-title">还没有运行记录</div>
				<div class="al-empty-sub">到「AI 生成」运行一次任务后，这里会出现记录</div>
				<a class="al-empty-link" href="/admin/content/content_models">去 AI 生成 →</a>
			</div>
			<div v-else class="al-list">
				<article v-for="row in runs" :key="row.id" class="al-run">
					<div class="al-run-head">
						<span class="al-status" :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span>
						<span class="al-run-job">{{ row.jobName || '—' }}</span>
						<span class="al-run-time">{{ formatDate(row.startedAt) }}</span>
						<button v-if="row.error" type="button" class="al-copy" @click="copyError(row)">
							复制失败原因
						</button>
					</div>
					<div class="al-run-meta">
						<span class="al-pill ok">成功 {{ row.created }}</span>
						<span class="al-pill" :class="{ bad: row.failed > 0 }">失败 {{ row.failed }}</span>
						<span v-if="row.skipped" class="al-pill">跳过 {{ row.skipped }}</span>
						<span class="al-run-end">{{ row.finishedAt ? `结束 ${formatDate(row.finishedAt)}` : '运行中…' }}</span>
					</div>
					<div v-if="row.error" class="al-run-error">{{ row.error }}</div>
				</article>
			</div>

			<div v-if="total > 0" class="al-pager">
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
			status: '',
			statusCounts: {},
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
			refreshTimer: null,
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
		statusTabs() {
			const counts = this.statusCounts || {};
			const total = Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0);
			return [
				{ value: '', label: '全部', count: total },
				{ value: 'done', label: '成功', count: Number(counts.done) || 0 },
				{ value: 'partial', label: '部分失败', count: Number(counts.partial) || 0 },
				{ value: 'failed', label: '失败', count: Number(counts.failed) || 0 },
				{ value: 'running', label: '运行中', count: Number(counts.running) || 0 },
			];
		},
		hasRunning() {
			return (this.runs || []).some((run) => run.status === 'running');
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
	beforeUnmount() {
		this.clearAutoRefresh();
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
			if (this.status) params.set('status', this.status);
			const { data } = await this.api.get(
				`/public-api/content/admin/ai-runs?${params.toString()}`,
			);
			this.runs = data.items || [];
			this.total = Number(data.total) || 0;
			this.totalPages = Number(data.totalPages) || 0;
			this.statusCounts = data.statusCounts || this.statusCounts;
			this.scheduleAutoRefresh();
		},
		scheduleAutoRefresh() {
			this.clearAutoRefresh();
			if ((this.runs || []).some((run) => run.status === 'running')) {
				this.refreshTimer = setTimeout(() => {
					this.refreshTimer = null;
					this.loadRuns().catch(() => {});
				}, 5000);
			}
		},
		clearAutoRefresh() {
			if (this.refreshTimer) {
				clearTimeout(this.refreshTimer);
				this.refreshTimer = null;
			}
		},
		onFilterChange() {
			this.page = 1;
			this.loadRuns();
		},
		setStatus(value) {
			if (this.status === value) return;
			this.status = value;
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
.ai-logs-page { padding: 28px 32px 60px; max-width: 1280px; margin: 0 auto; }
.al-header { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin-bottom: 20px; }
.al-title { margin: 0 0 6px; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
.al-subtitle { margin: 0; color: var(--theme--foreground-subdued); font-size: 13px; line-height: 1.6; max-width: 720px; }
.al-actions { display: flex; gap: 10px; align-items: center; min-width: 280px; justify-content: flex-end; }
.al-live { font-size: 12px; color: #f59e0b; white-space: nowrap; }
.al-section { background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 16px; }
.al-tabs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid var(--theme--border-color); }
.al-tab { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--theme--foreground-subdued); font-size: 12.5px; cursor: pointer; }
.al-tab:hover { color: var(--theme--foreground); }
.al-tab.active { background: color-mix(in srgb, var(--theme--primary) 18%, transparent); color: #fff; }
.al-tab-count { padding: 0 6px; border-radius: 999px; background: var(--theme--background); font-size: 11px; color: var(--theme--foreground-subdued); }
.al-tab.active .al-tab-count { color: #fff; background: rgba(255, 255, 255, .12); }
.al-list { display: flex; flex-direction: column; gap: 10px; }
.al-run { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border: 1px solid var(--theme--border-color); border-radius: 14px; background: var(--theme--background); }
.al-run-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.al-run-job { font-size: 13.5px; font-weight: 600; }
.al-run-time { margin-left: auto; font-size: 12px; color: var(--theme--foreground-subdued); }
.al-copy { height: 26px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground-subdued); font-size: 11px; cursor: pointer; }
.al-copy:hover { color: var(--theme--foreground); border-color: var(--theme--foreground-subdued); }
.al-run-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; }
.al-pill { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 11px; color: var(--theme--foreground-subdued); background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); }
.al-pill.ok { color: #22c55e; border-color: rgba(34, 197, 94, .3); background: rgba(34, 197, 94, .1); }
.al-pill.bad { color: #ef4444; border-color: rgba(239, 68, 68, .3); background: rgba(239, 68, 68, .1); }
.al-run-end { margin-left: auto; font-size: 11.5px; color: var(--theme--foreground-subdued); }
.al-run-error { font-size: 12px; line-height: 1.55; color: #f87171; background: rgba(239, 68, 68, .08); border: 1px solid rgba(239, 68, 68, .18); border-radius: 8px; padding: 8px 10px; word-break: break-word; }
.al-status { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
.al-status.al-on { color: #22c55e; background: rgba(34, 197, 94, .15); }
.al-status.al-partial { color: #f59e0b; background: rgba(245, 158, 11, .15); }
.al-status.al-off { color: #ef4444; background: rgba(239, 68, 68, .15); }
.al-status.al-muted { color: #9ca3af; background: rgba(156, 163, 175, .15); }
.al-empty { padding: 46px 20px; text-align: center; color: var(--theme--foreground-subdued); }
.al-empty-title { font-size: 15px; font-weight: 600; color: var(--theme--foreground); margin-bottom: 6px; }
.al-empty-sub { font-size: 12px; margin-bottom: 6px; }
.al-empty-link { display: inline-flex; align-items: center; height: 30px; margin-top: 6px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--theme--border-color); color: var(--theme--foreground) !important; text-decoration: none; font-size: 12px; }
.al-empty-link:hover { border-color: var(--theme--primary); color: var(--theme--primary) !important; }
.al-pager { display: flex; align-items: center; justify-content: flex-end; gap: 16px; padding: 14px 4px 0; font-size: 12px; color: var(--theme--foreground-subdued); }
.al-pager-total { margin-right: auto; }
.al-pager-pages { display: flex; align-items: center; gap: 4px; }
.al-pager-size { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.al-pager-size :deep(.v-select) { inline-size: 80px; }
</style>
