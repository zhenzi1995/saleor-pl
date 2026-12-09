<template>
	<div class="ft-page">
		<div class="ft-toolbar">
			<div v-if="isEntries" class="ft-filter-wrap">
				<v-select v-model="site" :items="siteItems" placeholder="站点" @update:model-value="load" />
			</div>
			<div class="ft-filter-wrap">
				<v-select v-model="typeId" :items="typeItems" placeholder="内容类型" @update:model-value="load" />
			</div>
			<template v-if="isEntries">
				<div class="ft-filter-wrap">
					<v-select v-model="status" :items="statusItems" placeholder="状态" @update:model-value="load" />
				</div>
				<div class="ft-filter-wrap">
					<v-select v-model="channel" :items="channelItems" placeholder="渠道" @update:model-value="load" />
				</div>
			</template>
			<v-button secondary :loading="loading" @click="load">
				<v-icon name="refresh" small left />刷新
			</v-button>
			<template v-if="isEntries">
				<v-button
					:disabled="!selected.length"
					@click="batchStatus('published')"
				>发布选中</v-button>
				<v-button
					secondary
					:disabled="!selected.length"
					@click="batchStatus('draft')"
				>转为草稿</v-button>
			</template>
			<template v-if="isFields">
				<v-button
					secondary
					:disabled="!selected.length"
					@click="batchFields(true)"
				>启用选中</v-button>
				<v-button
					secondary
					:disabled="!selected.length"
					@click="batchFields(false)"
				>停用选中</v-button>
			</template>
			<span class="ft-count">{{ rows.length }} 条</span>
		</div>

		<v-notice v-if="error" type="danger">{{ error }}</v-notice>

		<div class="ft-table-wrap">
			<table class="ft-table">
				<thead>
					<tr>
						<th v-if="isEntries || isFields" class="ft-check">
							<input
								type="checkbox"
								:checked="allSelected"
								@change="toggleAll"
							/>
						</th>
						<th v-if="isEntries">产品</th>
						<th v-if="isEntries">渠道</th>
						<th>内容类型</th>
						<th v-if="isEntries">站点</th>
						<th v-if="isEntries">语言</th>
						<th v-if="isEntries">状态</th>
						<th v-if="isEntries">更新时间</th>
						<th>Key / 字段</th>
						<th>名称 / 字段名</th>
						<th>类型</th>
						<th v-if="isFields">启用</th>
						<th>操作</th>
					</tr>
				</thead>
				<tbody>
					<tr v-if="loading">
						<td :colspan="isEntries ? 12 : 7" class="ft-empty">加载中…</td>
					</tr>
					<tr v-else-if="!rows.length">
						<td :colspan="isEntries ? 12 : 7" class="ft-empty">没有数据</td>
					</tr>
					<tr v-for="row in rows" :key="row.id">
						<td v-if="isEntries || isFields" class="ft-check">
							<input
								type="checkbox"
								:value="row.id"
								v-model="selected"
							/>
						</td>
						<td v-if="isEntries">{{ row.product_sku || '—' }}</td>
						<td v-if="isEntries">{{ row.channel_slug || '—' }}</td>
						<td>{{ typeName(row) }}</td>
						<td v-if="isEntries">{{ row.site_key || '—' }}</td>
						<td v-if="isEntries">{{ row.locale || '—' }}</td>
						<td v-if="isEntries">
							<span :class="`ft-status ft-${row.status}`">{{ statusLabel(row.status) }}</span>
						</td>
						<td v-if="isEntries">{{ fmt(row.date_updated) }}</td>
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
							<a :href="itemUrl(row)">编辑</a>
						</td>
					</tr>
				</tbody>
			</table>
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
			rows: [],
			types: [],
			sites: [],
			channels: [],
			typeId: '',
			site: '',
			status: '',
			channel: '',
			selected: [],
			loading: false,
			error: null,
		};
	},
	computed: {
		collection() {
			return window.location.pathname.split('/').filter(Boolean).pop() || '';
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
		channelItems() {
			return [{ text: '全部渠道', value: '' }, ...this.channels.map((c) => ({ text: `${c.name} (${c.slug})`, value: c.slug }))];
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
	async mounted() {
		await this.loadMeta();
		await this.load();
	},
	methods: {
		async loadMeta() {
			const [types, sites, channels] = await Promise.all([
				this.api.get('/items/content_types', { params: { limit: -1, sort: 'key', fields: 'id,key,name' } }),
				this.api.get('/items/sites', { params: { limit: -1, sort: 'key', fields: 'key,name' } }),
				this.api.get('/items/channels', { params: { limit: -1, sort: 'slug', fields: 'slug,name' } }),
			]);
			this.types = types.data.data || [];
			this.sites = sites.data.data || [];
			this.channels = channels.data.data || [];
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
					if (this.channel) filter.channel_slug = { _eq: this.channel };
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
</script>

<style scoped>
.ft-page { padding: 24px 32px 60px; }
.ft-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; overflow-x: auto; margin-bottom: 16px; }
.ft-filter-wrap {
	flex: 0 0 150px;
	inline-size: 150px;
	max-inline-size: 150px;
}
.ft-filter-wrap :deep(.v-select),
.ft-filter-wrap :deep(.v-input) { inline-size: 100%; max-inline-size: 100%; }
.ft-all {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-size: 12px;
	color: var(--theme--foreground-subdued);
	white-space: nowrap;
	cursor: pointer;
}
.ft-all input, .ft-check input { width: 15px; height: 15px; accent-color: var(--theme--primary); cursor: pointer; }
.ft-count { margin-left: auto; color: var(--theme--foreground-subdued); font-size: 12px; }
.ft-table-wrap { overflow: auto; border: 1px solid var(--theme--border-color); border-radius: 10px; }
.ft-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.ft-table th, .ft-table td { padding: 10px 12px; border-bottom: 1px solid var(--theme--border-color); text-align: left; white-space: nowrap; }
.ft-table th { background: var(--theme--background-subdued); font-weight: 600; }
.ft-check { width: 36px; }
.ft-actions a { color: var(--theme--primary); }
.ft-toggle {
	padding: 2px 8px;
	border: 0;
	border-radius: 999px;
	font-size: 11px;
	cursor: pointer;
	color: #9ca3af;
	background: rgba(156,163,175,.15);
}
.ft-toggle.is-on { color: #22c55e; background: rgba(34,197,94,.15); }
.ft-empty { text-align: center; color: var(--theme--foreground-subdued); padding: 28px; }
.ft-status { padding: 2px 8px; border-radius: 999px; font-size: 11px; }
.ft-draft { color: #9ca3af; background: rgba(156,163,175,.15); }
.ft-published { color: #22c55e; background: rgba(34,197,94,.15); }
.ft-pending { color: #f59e0b; background: rgba(245,158,11,.15); }
.ft-rejected { color: #ef4444; background: rgba(239,68,68,.15); }
.ft-archived { color: #6b7280; background: rgba(107,114,128,.15); }
</style>
