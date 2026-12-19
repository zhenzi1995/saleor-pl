<template>
	<div class="cu-page">
		<header class="cu-head">
			<h1 class="cu-title">用户管理</h1>
			<p class="cu-sub">管理前台登录用户，以及 AI 自动生成内容时使用的虚拟用户。用户登录后会自动出现在这里，AI 生成的内容会自动关联虚拟用户。</p>
		</header>

		<div class="cu-stats">
			<div class="cu-stat">
				<span class="cu-stat-label">用户总数</span>
				<strong class="cu-stat-value">{{ users.length }}</strong>
			</div>
			<div class="cu-stat">
				<span class="cu-stat-label">登录用户</span>
				<strong class="cu-stat-value green">{{ logtoCount }}</strong>
			</div>
			<div class="cu-stat">
				<span class="cu-stat-label">AI 虚拟用户</span>
				<strong class="cu-stat-value violet">{{ aiCount }}</strong>
			</div>
			<div v-if="unboundCount" class="cu-stat">
				<span class="cu-stat-label">未关联账号</span>
				<strong class="cu-stat-value amber">{{ unboundCount }}</strong>
			</div>
		</div>

		<div class="cu-card">
			<div class="cu-toolbar">
				<div class="cu-tabs">
					<button type="button" :class="{ active: filter === 'all' }" @click="setFilter('all')">全部</button>
					<button type="button" :class="{ active: filter === 'real' }" @click="setFilter('real')">登录用户</button>
					<button type="button" :class="{ active: filter === 'ai' }" @click="setFilter('ai')">AI 虚拟用户</button>
					<button v-if="unboundCount" type="button" :class="{ active: filter === 'unbound' }" @click="setFilter('unbound')">未关联账号 · {{ unboundCount }}</button>
				</div>
				<input v-model="search" class="cu-search" placeholder="搜索邮箱 / 账号 / 名称…" />
			</div>

			<div v-if="unboundCount" class="cu-warning">
				<div>
					<strong>有 {{ unboundCount }} 个用户尚未关联登录账号</strong>
					<span>这些账号既不是 AI 虚拟用户，也没有关联登录账号，通常是早期测试留下的数据。前台用户登录后会自动关联。</span>
				</div>
				<button type="button" class="cu-clean-btn" @click="cleanupUnbound">清理未关联账号</button>
			</div>

			<div class="cu-table-wrap">
				<table class="cu-table">
					<thead>
						<tr>
							<th>邮箱 / 名称</th>
							<th>账号 / 登录标识</th>
							<th>来源</th>
							<th>创建时间</th>
						</tr>
					</thead>
				<tbody>
					<tr v-for="u in paged" :key="u.id">
						<td class="cu-email" :title="`内部编号：${u.id}`">
							<div class="cu-ellipsis">{{ u.email }}</div>
							<div v-if="u.name" class="cu-subline">{{ u.name }}</div>
						</td>
						<td class="cu-mono">
							<div class="cu-ellipsis" :title="u.user_account || ''">{{ u.user_account || '—' }}</div>
							<div v-if="u.oidc_sub" class="cu-subline cu-sub-cell" :title="u.oidc_sub">登录标识：{{ u.oidc_sub }}</div>
						</td>
						<td>
							<span class="cu-badge" :class="sourceClass(u)">{{ sourceLabel(u) }}</span>
						</td>
						<td class="cu-muted cu-nowrap">{{ fmtDate(u.date_created) }}</td>
					</tr>
				</tbody>
			</table>
			</div>
			<p v-if="!filtered.length" class="cu-empty">没有匹配的用户</p>

			<div v-if="filtered.length > pageSize" class="cu-pager">
				<button type="button" :disabled="page <= 1" @click="page -= 1">上一页</button>
				<span class="cu-muted">第 {{ page }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
				<button type="button" :disabled="page >= pageCount" @click="page += 1">下一页</button>
			</div>
		</div>
	</div>
</template>

<script>
import { useApi } from '@directus/extensions-sdk';

export default {
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			users: [],
			filter: 'all',
			search: '',
			page: 1,
			pageSize: 25,
		};
	},
	computed: {
		logtoCount() {
			return this.users.filter((u) => !u.is_ai_user && u.oidc_sub).length;
		},
		unboundCount() {
			return this.users.filter((u) => !u.is_ai_user && !u.oidc_sub).length;
		},
		aiCount() {
			return this.users.filter((u) => u.is_ai_user).length;
		},
		filtered() {
			const q = this.search.trim().toLowerCase();
			return [...this.users]
				.filter((u) => {
					if (this.filter === 'ai' && !u.is_ai_user) return false;
					if (this.filter === 'real' && (u.is_ai_user || !u.oidc_sub)) return false;
					if (this.filter === 'unbound' && (u.is_ai_user || u.oidc_sub)) return false;
					if (!q) return true;
					return `${u.email} ${u.user_account} ${u.name} ${u.oidc_sub}`.toLowerCase().includes(q);
				})
				.sort((a, b) => {
					if (Boolean(a.is_ai_user) !== Boolean(b.is_ai_user)) return a.is_ai_user ? 1 : -1;
					return new Date(b.date_created).getTime() - new Date(a.date_created).getTime();
				});
		},
		pageCount() {
			return Math.max(1, Math.ceil(this.filtered.length / this.pageSize));
		},
		paged() {
			const safePage = Math.min(Math.max(this.page, 1), this.pageCount);
			return this.filtered.slice((safePage - 1) * this.pageSize, safePage * this.pageSize);
		},
	},
	watch: {
		search() { this.page = 1; },
		filter() { this.page = 1; },
		pageCount(n) { if (this.page > n) this.page = n; },
	},
	async mounted() {
		await this.load();
	},
	methods: {
		async load() {
			const { data } = await this.api.get('/items/comment_users', {
				params: {
					limit: -1,
					fields: 'id,email,is_ai_user,oidc_sub,user_account,name,date_created',
					sort: '-date_created',
				},
			});
			this.users = data.data || [];
		},
		setFilter(v) {
			this.filter = v;
			this.page = 1;
		},
		sourceLabel(u) {
			if (u.is_ai_user) return 'AI 虚拟用户';
			if (u.oidc_sub) return '登录用户';
			return '未关联账号';
		},
		sourceClass(u) {
			if (u.is_ai_user) return 'ai';
			if (u.oidc_sub) return 'real';
			return 'unbound';
		},
		async cleanupUnbound() {
			const list = this.users.filter((u) => !u.is_ai_user && !u.oidc_sub);
			if (!list.length) return;
			if (!confirm(`删除 ${list.length} 个未关联账号的非 AI 用户？通常是测试数据，删除后不可恢复。`)) return;
			let failed = 0;
			for (const u of list) {
				try {
					await this.api.delete(`/items/comment_users/${u.id}`);
				} catch {
					failed += 1;
				}
			}
			this.filter = 'all';
			this.page = 1;
			await this.load();
			if (failed) alert(`${failed} 个用户删除失败`);
		},
		fmtDate(v) {
			if (!v) return '—';
			const d = new Date(v);
			if (Number.isNaN(d.getTime())) return '—';
			const p = (x) => String(x).padStart(2, '0');
			return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
		},
	},
};
</script>

<style scoped>
.cu-page { max-width: 1280px; margin: 0 auto; padding: 28px 32px 60px; }
.cu-head { margin-bottom: 20px; }
.cu-title { margin: 0 0 6px; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
.cu-sub { margin: 0; color: var(--theme--foreground-subdued); font-size: 13px; line-height: 1.6; }
.cu-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; margin-bottom: 18px; }
.cu-stat { background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
.cu-stat-label { font-size: 12px; color: var(--theme--foreground-subdued); }
.cu-stat-value { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
.cu-stat-value.green { color: #22c55e; }
.cu-stat-value.violet { color: #a78bfa; }
.cu-stat-value.amber { color: #f59e0b; }
.cu-card { background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 16px; }
.cu-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 14px; flex-wrap: wrap; }
.cu-tabs { display: inline-flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--theme--background); border: 1px solid var(--theme--border-color); }
.cu-tabs button { height: 30px; padding: 0 12px; border: none; border-radius: 8px; background: transparent; color: var(--theme--foreground-subdued); font-size: 12.5px; font-weight: 600; cursor: pointer; }
.cu-tabs button.active { background: color-mix(in srgb, var(--theme--primary) 20%, transparent); color: #fff; }
.cu-search { flex: 0 1 280px; height: 36px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 13px; outline: none; }
.cu-search:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.cu-table-wrap { overflow-x: auto; }
.cu-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.cu-table th { text-align: left; padding: 10px 12px; font-size: 11px; font-weight: 600; letter-spacing: .04em; color: var(--theme--foreground-subdued); border-bottom: 1px solid var(--theme--border-color); white-space: nowrap; }
.cu-table td { padding: 11px 12px; border-bottom: 1px solid var(--theme--border-color); }
.cu-table tbody tr:hover { background: rgba(255, 255, 255, .02); }
.cu-email { font-weight: 500; }
.cu-ellipsis { max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-subline { margin-top: 2px; font-size: 11px; color: var(--theme--foreground-subdued); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.cu-nowrap { white-space: nowrap; }
.cu-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--theme--foreground-subdued); }
.cu-muted { color: var(--theme--foreground-subdued); }
.cu-sub-cell { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-badge { padding: 2px 9px; border-radius: 999px; font-size: 11px; white-space: nowrap; border: 1px solid transparent; }
.cu-badge.ai { color: #a78bfa; background: rgba(167, 139, 250, .12); border-color: rgba(167, 139, 250, .25); }
.cu-badge.real { color: #22c55e; background: rgba(34, 197, 94, .12); border-color: rgba(34, 197, 94, .25); }
.cu-badge.unbound { color: #f59e0b; background: rgba(245, 158, 11, .12); border-color: rgba(245, 158, 11, .25); }
.cu-empty { padding: 28px; text-align: center; color: var(--theme--foreground-subdued); }
.cu-warning { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 12px; padding: 10px 12px; border: 1px solid rgba(245, 158, 11, .3); background: rgba(245, 158, 11, .08); border-radius: 10px; font-size: 12px; color: var(--theme--foreground); }
.cu-warning div { display: flex; flex-direction: column; gap: 3px; }
.cu-warning strong { font-size: 12.5px; color: #f59e0b; }
.cu-warning span { color: var(--theme--foreground-subdued); line-height: 1.5; }
.cu-clean-btn { flex: 0 0 auto; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid rgba(245, 158, 11, .4); background: transparent; color: #f59e0b; font-size: 12px; cursor: pointer; }
.cu-clean-btn:hover { background: rgba(245, 158, 11, .12); }
.cu-pager { display: flex; align-items: center; justify-content: center; gap: 14px; padding-top: 14px; font-size: 12px; }
.cu-pager button { height: 30px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground); font-size: 12px; cursor: pointer; }
.cu-pager button:disabled { opacity: .4; cursor: default; }
@media (max-width: 760px) {
	.cu-stats { grid-template-columns: 1fr; }
}
</style>
