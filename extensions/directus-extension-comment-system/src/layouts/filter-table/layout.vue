<template>
	<div class="ft-page">
		<header class="ft-head">
			<div>
				<h1 class="ft-title">内容列表</h1>
				<p class="ft-sub">按类型、渠道、状态筛选；用户提交待审核，AI 生成直接发布。点「编辑」打开详情。</p>
			</div>
			<div class="ft-head-count">
				<strong>{{ totalCount }}</strong>
				<span>条内容</span>
			</div>
		</header>

		<div class="ft-card">
			<div v-if="isEntries" class="ft-tabs">
				<button
					v-for="tab in statusTabs"
					:key="tab.value"
					type="button"
					class="ft-tab"
					:class="{ active: status === tab.value }"
					@click="setStatus(tab.value)"
				>
					{{ tab.label }}
					<span class="ft-tab-count">{{ tab.count }}</span>
				</button>
			</div>

			<div class="ft-toolbar">
				<input v-model="search" class="ft-search" placeholder="搜索页面 Slug / UUID / 域名 / 账号…" />
				<div v-if="isEntries" class="ft-filter-wrap">
					<v-select v-model="channel" :items="channelItems" placeholder="全部渠道" @update:model-value="applyFilters" />
				</div>
				<div class="ft-filter-wrap">
					<v-select v-model="typeId" :items="typeItems" placeholder="内容类型" @update:model-value="applyFilters" />
				</div>
				<span class="ft-grow" />
				<span v-if="selected.length" class="ft-selected">已选 {{ selected.length }} 条</span>
				<v-button secondary :loading="loading" @click="load">
					<v-icon name="refresh" small left />刷新
				</v-button>
				<v-button v-if="isEntries" :disabled="!selected.length" @click="batchStatus('published')">
					发布选中
				</v-button>
				<v-button v-if="isEntries" secondary :disabled="!selected.length" @click="batchStatus('draft')">
					转为草稿
				</v-button>
				<v-button v-if="isEntries" secondary :disabled="!selected.length" @click="batchDelete">
					删除选中
				</v-button>
				<v-button v-if="isFields" secondary :disabled="!selected.length" @click="batchFields(true)">
					启用选中
				</v-button>
				<v-button v-if="isFields" secondary :disabled="!selected.length" @click="batchFields(false)">
					停用选中
				</v-button>
			</div>

			<v-notice v-if="error" type="danger">{{ error }}</v-notice>

			<div class="ft-table-wrap">
				<table class="ft-table">
					<thead>
						<tr>
							<th v-if="isEntries || isFields" class="ft-check">
								<input type="checkbox" :checked="allSelected" @change="toggleAll" />
							</th>
							<th v-if="isEntries">页面 Slug / UUID</th>
							<th v-if="isEntries">渠道 Slug</th>
							<th>内容类型</th>
							<th v-if="isEntries">用户账号</th>
							<th v-if="isEntries">状态</th>
							<th v-if="isEntries">更新时间</th>
							<th v-if="isFields">Key / 字段</th>
							<th v-if="isFields">名称 / 字段名</th>
							<th v-if="isFields">类型</th>
							<th v-if="isFields">启用</th>
							<th>操作</th>
						</tr>
					</thead>
					<tbody>
						<tr v-if="loading">
							<td :colspan="isEntries ? 8 : 7" class="ft-empty">正在加载…</td>
						</tr>
						<tr v-else-if="!rows.length">
							<td :colspan="isEntries ? 8 : 7" class="ft-empty">
								<div class="ft-empty-title">还没有内容</div>
								<div class="ft-empty-sub">到「AI生成」创建任务生成内容，或等前台提交 / 定时任务写入</div>
								<a v-if="isEntries" class="ft-empty-link" href="/admin/content/content_models">去 AI 生成 →</a>
							</td>
						</tr>
						<tr v-for="row in rows" :key="row.id">
							<td v-if="isEntries || isFields" class="ft-check">
								<input type="checkbox" :value="row.id" v-model="selected" />
							</td>
							<td v-if="isEntries">
								<div class="ft-product">{{ row.product_sku || '—' }}</div>
								<div v-if="row.slug" class="ft-product-meta"><span>UUID</span>{{ row.slug }}</div>
							</td>
							<td v-if="isEntries">{{ row.channel_slug || '—' }}</td>
							<td>
								<div>{{ typeName(row) }}</div>
							</td>
							<td v-if="isEntries" class="ft-user">
								<div class="ft-user-main">{{ accountDisplay(row) }}</div>
								<div v-if="accountName(row)" class="ft-user-sub">{{ accountName(row) }}</div>
							</td>
							<td v-if="isEntries">
								<span :class="`ft-status ft-${row.status}`">{{ statusLabel(row.status) }}</span>
							</td>
							<td v-if="isEntries" class="ft-date">{{ fmt(row.date_updated) }}</td>
							<template v-if="!isEntries">
								<td><code>{{ row.key }}</code></td>
								<td>{{ row.label }}</td>
								<td>{{ row.field_type }}</td>
								<td v-if="isFields">
									<button
										type="button"
										class="ft-toggle"
										:class="{ 'is-on': row.enabled !== false }"
										@click="toggleField(row)"
									>{{ row.enabled === false ? '停用' : '启用' }}</button>
								</td>
							</template>
							<td class="ft-actions">
								<div class="ft-row-actions">
									<button
										v-if="isEntries"
										type="button"
										class="ft-quick"
										@click="setRowStatus(row, row.status === 'published' ? 'draft' : 'published')"
									>{{ row.status === 'published' ? '撤回' : '发布' }}</button>
									<button
										v-if="isEntries"
										type="button"
										class="ft-edit"
										@click="openDetail(row)"
									>编辑</button>
									<a v-else class="ft-edit" :href="itemUrl(row)">编辑</a>
								</div>
							</td>
						</tr>
					</tbody>
				</table>
			</div>

			<div v-if="isEntries" class="ft-pager">
				<span class="ft-pager-total">共 {{ totalCount }} 条</span>
				<button type="button" :disabled="page <= 1 || loading" @click="goPage(page - 1)">上一页</button>
				<span class="ft-pager-info">第 {{ page }} / {{ pageCount }} 页</span>
				<button type="button" :disabled="page >= pageCount || loading" @click="goPage(page + 1)">下一页</button>
				<label class="ft-pager-size">
					每页
					<select v-model.number="pageSize" @change="changePageSize">
						<option v-for="n in pageSizeOptions" :key="n" :value="n">{{ n }}</option>
					</select>
					条
				</label>
			</div>
		</div>

		<entry-detail
			v-if="detailEntry"
			:entry="detailEntry"
			:type="detailType"
			:fields="detailFields"
			@close="closeDetail"
			@saved="onDetailSaved"
		/>
	</div>
</template>

<script>
import { useApi } from '@directus/extensions-sdk';
import EntryDetail from '../../components/entry-detail.vue';

export default {
	components: { EntryDetail },
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			rows: [],
			types: [],
			channels: [],
			fieldsByType: {},
			detailEntry: null,
			typeId: '',
			channel: '',
			status: '',
			selected: [],
			loading: false,
			error: null,
			page: 1,
			pageSize: 25,
			pageSizeOptions: [10, 25, 50, 100],
			totalCount: 0,
			statusCounts: {},
			search: '',
			searchTimer: null,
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
		channelItems() {
			return [
				{ text: '全部渠道', value: '' },
				...this.channels.map((c) => ({
					text: c.name && c.name !== c.slug ? `${c.name} (${c.slug})` : c.slug,
					value: c.slug,
				})),
			];
		},
		statusItems() {
			return [
				{ text: '全部状态', value: '' },
				{ text: '草稿', value: 'draft' },
				{ text: '待审核', value: 'pending' },
				{ text: '定时发布', value: 'scheduled' },
				{ text: '已发布', value: 'published' },
				{ text: '已拒绝', value: 'rejected' },
				{ text: '已归档', value: 'archived' },
			];
		},
		allSelected() {
			return this.rows.length > 0 && this.selected.length === this.rows.length;
		},
		statusTabs() {
			const total = Object.values(this.statusCounts).reduce((sum, n) => sum + (Number(n) || 0), 0);
			const tabs = [{ value: '', label: '全部', count: total || this.totalCount }];
			for (const item of this.statusItems.slice(1)) {
				tabs.push({ ...item, label: item.text, count: Number(this.statusCounts[item.value]) || 0 });
			}
			return tabs;
		},
		pageCount() {
			return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
		},
		detailType() {
			if (!this.detailEntry) return null;
			return this.types.find((type) => type.id === this.detailEntry.type_id) || null;
		},
		detailFields() {
			if (!this.detailEntry) return [];
			return this.typeFields(this.detailEntry.type_id);
		},
	},
	watch: {
		search() {
			clearTimeout(this.searchTimer);
			this.searchTimer = setTimeout(() => this.applyFilters(), 350);
		},
		collection(next, prev) {
			if (!next || next === prev) return;
			this.typeId = '';
			this.channel = '';
			this.status = '';
			this.selected = [];
			this.rows = [];
			this.page = 1;
			this.totalCount = 0;
			this.detailEntry = null;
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
			const [types, channels, fields, bindings, channelValues] = await Promise.all([
				this.api.get('/items/content_types', { params: { limit: -1, sort: 'key', fields: 'id,key,name' } }),
				this.api.get('/items/channels', { params: { limit: -1, sort: 'slug', fields: 'slug,name' } }),
				this.api.get('/items/content_fields', {
					params: {
						limit: -1,
						sort: 'key',
						fields: 'id,key,label,field_type,required,is_system,enabled,ai_enabled,list_hidden,options',
					},
				}),
				this.api.get('/items/content_type_fields', {
					params: { limit: -1, fields: 'type_id,field_id,position' },
				}),
				this.isEntries
					? this.api.get('/items/content_entries', {
							params: {
								limit: -1,
								fields: 'channel_slug',
							},
						})
					: Promise.resolve({ data: { data: [] } }),
			]);
			this.types = types.data.data || [];
			const channelMap = new Map();
			for (const row of channels.data.data || []) {
				const slug = String(row.slug || '').trim();
				if (slug) channelMap.set(slug, { slug, name: row.name || slug });
			}
			for (const row of channelValues.data.data || []) {
				const slug = String(row.channel_slug || '').trim();
				if (slug && !channelMap.has(slug)) channelMap.set(slug, { slug, name: slug });
			}
			this.channels = [...channelMap.values()].sort((a, b) => String(a.slug).localeCompare(String(b.slug)));

			const fieldRows = fields.data.data || [];
			const fieldsById = new Map(fieldRows.map((field) => [field.id, field]));
			const byType = {};
			const sortedBindings = [...(bindings.data.data || [])].sort(
				(a, b) => (Number(a.position) || 0) - (Number(b.position) || 0),
			);
			for (const binding of sortedBindings) {
				const field = fieldsById.get(binding.field_id);
				if (!field) continue;
				if (!byType[binding.type_id]) byType[binding.type_id] = [];
				if (!byType[binding.type_id].some((item) => item.id === field.id)) {
					byType[binding.type_id].push(field);
				}
			}
			this.fieldsByType = byType;
		},
		typeFields(typeId) {
			return this.fieldsByType[typeId] || [];
		},
		accountInfo(row) {
			return row?.user || null;
		},
		accountDisplay(row) {
			return this.accountInfo(row)?.account || '—';
		},
		accountName(row) {
			const info = this.accountInfo(row);
			if (!info?.name || info.name === info.account) return '';
			return info.name;
		},
		openDetail(row) {
			this.detailEntry = row;
		},
		closeDetail() {
			this.detailEntry = null;
		},
		async onDetailSaved() {
			this.detailEntry = null;
			await this.load();
		},
		async accountSearchIds(keyword) {
			try {
				const res = await this.api.get('/public-api/content/admin/entry-account-ids', {
					params: { keyword },
				});
				return res.data.ids || [];
			} catch {
				return [];
			}
		},
		async baseFilter() {
			const filter = {};
			if (this.typeId) filter.type_id = { _eq: this.typeId };
			if (this.isEntries && this.channel) filter.channel_slug = { _eq: this.channel };
			const keyword = this.search.trim();
			if (keyword) {
				if (this.isEntries) {
					const conditions = [
						{ product_sku: { _icontains: keyword } },
						{ slug: { _icontains: keyword } },
						{ domain: { _icontains: keyword } },
						{ channel_slug: { _icontains: keyword } },
					];
					const accountIds = await this.accountSearchIds(keyword);
					if (accountIds.length) conditions.push({ id: { _in: accountIds } });
					filter._or = conditions;
				} else {
					filter._or = [
						{ key: { _icontains: keyword } },
						{ label: { _icontains: keyword } },
					];
				}
			}
			return filter;
		},
		async load() {
			this.loading = true;
			this.error = null;
			this.selected = [];
			try {
				const filter = await this.baseFilter();
				if (this.isEntries && this.status) filter.status = { _eq: this.status };
				const params = {
					limit: this.isEntries ? this.pageSize : 200,
					page: this.isEntries ? this.page : 1,
					meta: 'filter_count,total_count',
					fields: this.isEntries
						? 'id,type_id,status,product_sku,slug,domain,channel_slug,data,date_updated,publish_at,parent_uuid'
						: '*',
					sort: this.isEntries ? '-date_updated' : 'position,key',
					filter: Object.keys(filter).length ? filter : undefined,
				};
				const res = await this.api.get(`/items/${this.collection}`, { params });
				this.rows = res.data.data || [];
				if (this.isEntries) {
					this.totalCount = Number(res.data.meta?.filter_count ?? this.rows.length) || 0;
					this.loadStatusCounts().catch(() => {});
					if (!this.rows.length && this.page > 1) {
						this.page -= 1;
						this.loading = false;
						return this.load();
					}
				}
			} catch (error) {
				this.error = error?.response?.data?.errors?.[0]?.message || error.message || '加载失败';
			} finally {
				this.loading = false;
			}
		},
		applyFilters() {
			this.page = 1;
			return this.load();
		},
		setStatus(value) {
			if (this.status === value) return;
			this.status = value;
			this.page = 1;
			return this.load();
		},
		changePageSize() {
			this.page = 1;
			return this.load();
		},
		async loadStatusCounts() {
			if (!this.isEntries) return;
			const filter = await this.baseFilter();
			const res = await this.api.get('/items/content_entries', {
				params: {
					'aggregate[count]': 'id',
					'groupBy[]': ['status'],
					filter: Object.keys(filter).length ? filter : undefined,
				},
			});
			const map = {};
			for (const row of res.data.data || []) {
				const count = row.count?.id ?? row.count ?? 0;
				map[row.status] = Number(count) || 0;
			}
			this.statusCounts = map;
		},
		goPage(p) {
			this.page = Math.min(Math.max(p, 1), this.pageCount);
			return this.load();
		},
		async setRowStatus(row, status) {
			try {
				await this.api.patch(`/items/content_entries/${row.id}`, { status });
				await this.load();
			} catch (error) {
				this.error = error?.response?.data?.errors?.[0]?.message || '操作失败';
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
			const d = new Date(value);
			if (Number.isNaN(d.getTime())) return '—';
			const p = (x) => String(x).padStart(2, '0');
			return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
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
		async batchDelete() {
			if (!this.selected.length) return;
			if (!confirm(`删除选中的 ${this.selected.length} 条内容？删除后不可恢复。`)) return;
			try {
				await this.api.delete('/items/content_entries', {
					data: { keys: this.selected },
				});
				this.selected = [];
				await this.load();
			} catch (error) {
				this.error = error?.response?.data?.errors?.[0]?.message || '批量删除失败';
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
</script>

<style scoped>
.ft-page { max-width: 1280px; margin: 0 auto; padding: 28px 32px 60px; }
.ft-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 20px; }
.ft-title { margin: 0 0 6px; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
.ft-sub { margin: 0; color: var(--theme--foreground-subdued); font-size: 13px; line-height: 1.6; }
.ft-head-count { flex: 0 0 auto; display: flex; align-items: baseline; gap: 6px; padding-top: 8px; color: var(--theme--foreground-subdued); font-size: 12px; }
.ft-head-count strong { font-size: 22px; font-weight: 700; color: var(--theme--foreground); letter-spacing: -0.02em; }
.ft-card { background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 16px; }
.ft-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; row-gap: 8px; margin-bottom: 14px; }
.ft-filter-wrap { flex: 0 0 168px; inline-size: 168px; max-inline-size: 168px; }
.ft-filter-wrap :deep(.v-select), .ft-filter-wrap :deep(.v-input) { inline-size: 100%; max-inline-size: 100%; }
.ft-grow { flex: 1; }
.ft-check input { width: 15px; height: 15px; accent-color: var(--theme--primary); cursor: pointer; }
.ft-table-wrap { overflow: auto; border: 1px solid var(--theme--border-color); border-radius: 12px; }
.ft-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.ft-table th, .ft-table td { padding: 11px 10px; border-bottom: 1px solid var(--theme--border-color); text-align: left; white-space: nowrap; }
.ft-table th { background: var(--theme--background); font-size: 11px; font-weight: 600; letter-spacing: .04em; color: var(--theme--foreground-subdued); }
.ft-table tbody tr:hover { background: rgba(255, 255, 255, .02); }
.ft-table tbody tr:last-child td { border-bottom: none; }
.ft-table code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; color: var(--theme--foreground-subdued); }
.ft-check { width: 36px; }
.ft-product { font-weight: 600; }
.ft-product-slug { font-size: 11px; color: var(--theme--foreground-subdued); margin-top: 2px; }
.ft-product-meta { display: flex; gap: 6px; align-items: baseline; font-size: 11px; color: var(--theme--foreground-subdued); margin-top: 3px; }
.ft-product-meta span { color: var(--theme--foreground-subdued); opacity: .72; }
.ft-user-main { font-size: 12.5px; }
.ft-user-sub { margin-top: 2px; font-size: 11px; color: var(--theme--foreground-subdued); }
.ft-date { color: var(--theme--foreground-subdued); }
.ft-edit { display: inline-flex; align-items: center; height: 28px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground) !important; text-decoration: none; font-size: 12px; font-family: inherit; cursor: pointer; }
.ft-edit:hover { border-color: var(--theme--primary); color: var(--theme--primary) !important; }
.ft-toggle { padding: 2px 8px; border: 0; border-radius: 999px; font-size: 11px; cursor: pointer; color: #9ca3af; background: rgba(156, 163, 175, .15); }
.ft-toggle.is-on { color: #22c55e; background: rgba(34, 197, 94, .15); }
.ft-empty { text-align: center; color: var(--theme--foreground-subdued); padding: 46px 20px; white-space: normal; }
.ft-empty-title { font-size: 15px; font-weight: 600; color: var(--theme--foreground); margin-bottom: 6px; }
.ft-empty-sub { font-size: 12px; }
.ft-status { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11px; }
.ft-draft { color: #9ca3af; background: rgba(156, 163, 175, .15); }
.ft-published { color: #22c55e; background: rgba(34, 197, 94, .15); }
.ft-pending { color: #f59e0b; background: rgba(245, 158, 11, .15); }
.ft-scheduled { color: #60a5fa; background: rgba(96, 165, 250, .15); }
.ft-rejected { color: #ef4444; background: rgba(239, 68, 68, .15); }
.ft-archived { color: #6b7280; background: rgba(107, 114, 128, .15); }
.ft-pager { display: flex; align-items: center; justify-content: center; gap: 14px; padding-top: 14px; font-size: 12px; color: var(--theme--foreground-subdued); }
.ft-pager button { height: 30px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground); font-size: 12px; cursor: pointer; }
.ft-pager button:disabled { opacity: .4; cursor: default; }

.ft-tabs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid var(--theme--border-color); }
.ft-tab { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--theme--foreground-subdued); font-size: 12.5px; cursor: pointer; }
.ft-tab:hover { color: var(--theme--foreground); }
.ft-tab.active { background: color-mix(in srgb, var(--theme--primary) 18%, transparent); color: #fff; }
.ft-tab-count { padding: 0 6px; border-radius: 999px; background: var(--theme--background); font-size: 11px; color: var(--theme--foreground-subdued); }
.ft-tab.active .ft-tab-count { color: #fff; background: rgba(255, 255, 255, .12); }
.ft-selected { font-size: 12px; color: var(--theme--primary); }
.ft-empty-link { display: inline-flex; align-items: center; height: 30px; margin-top: 10px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--theme--border-color); color: var(--theme--foreground) !important; text-decoration: none; font-size: 12px; }
.ft-empty-link:hover { border-color: var(--theme--primary); color: var(--theme--primary) !important; }
.ft-pager-total { margin-right: auto; }
.ft-pager-size { display: inline-flex; align-items: center; gap: 6px; }
.ft-pager-size select { height: 28px; padding: 0 6px; border-radius: 6px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 12px; outline: none; }

.ft-search { flex: 0 1 260px; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 13px; outline: none; }
.ft-search:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.ft-user { max-width: 150px; overflow: hidden; text-overflow: ellipsis; }
.ft-type-site { margin-top: 2px; font-size: 11px; color: var(--theme--foreground-subdued); }
.ft-row-actions { display: flex; align-items: center; gap: 6px; }
.ft-quick { height: 28px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground-subdued); font-size: 12px; cursor: pointer; }
.ft-quick:hover { color: var(--theme--primary); border-color: var(--theme--primary); }
</style>
