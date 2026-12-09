<template>
	<div class="pl-cmt-page">
		<div class="pl-cmt-toolbar">
			<span class="pl-cmt-label">渠道</span>
			<div class="pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--channel">
				<v-select
					v-model="channelSlug"
					class="pl-cmt-ctrl"
					:items="channelItems"
					@update:model-value="onChannelChange"
				/>
			</div>
			<span class="pl-cmt-label">产品 SKU</span>
			<div class="pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--sku">
				<v-input
					v-model="filterSku"
					class="pl-cmt-ctrl"
					placeholder="筛选 SKU"
					@keyup.enter="applyFilter"
				/>
			</div>
			<span class="pl-cmt-label">用户邮箱</span>
			<div class="pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--email">
				<v-input
					v-model="filterEmail"
					class="pl-cmt-ctrl"
					placeholder="筛选邮箱"
					@keyup.enter="applyFilter"
				/>
			</div>
			<span class="pl-cmt-label">状态</span>
			<div class="pl-cmt-ctrl-wrap pl-cmt-ctrl-wrap--status">
				<v-select
					v-model="filterStatus"
					class="pl-cmt-ctrl"
					:items="statusItems"
				/>
			</div>
			<v-button class="pl-cmt-btn" @click="applyFilter">
				<v-icon name="search" small left />筛选
			</v-button>
			<v-button class="pl-cmt-btn" secondary @click="resetFilter">
				<v-icon name="restart_alt" small left />重置
			</v-button>
			<v-button class="pl-cmt-btn" secondary :loading="loading" @click="loadComments">
				<v-icon name="refresh" small left />刷新
			</v-button>
			<v-button class="pl-cmt-btn" kind="danger" :disabled="!selection.length || loading" @click="batchDelete">
				<v-icon name="delete" small left />批量删除<template v-if="selection.length"> ({{ selection.length }})</template>
			</v-button>
		</div>

		<v-notice v-if="!channelSlug" type="info">请先选择渠道</v-notice>
		<v-notice v-else-if="error" type="danger">{{ error }}</v-notice>

		<div v-else class="table-wrap">
			<table class="table">
				<thead>
					<tr>
						<th class="col-check">
							<v-checkbox
								:model-value="allSelected"
								:indeterminate="someSelected && !allSelected"
								@update:model-value="toggleSelectAll"
							/>
						</th>
						<th>评分</th>
						<th>产品 SKU</th>
						<th>用户邮箱</th>
						<th>评论内容</th>
						<th class="col-media">图片</th>
						<th>状态</th>
						<th>创建时间</th>
						<th class="col-actions">操作</th>
					</tr>
				</thead>
				<tbody>
					<tr v-if="loading">
						<td colspan="9" class="empty">加载中…</td>
					</tr>
					<tr v-else-if="!comments.length">
						<td colspan="9" class="empty">暂无评论</td>
					</tr>
					<tr v-for="row in comments" :key="row.id">
						<td>
							<v-checkbox
								:model-value="selection.includes(row.id)"
								@update:model-value="toggleRow(row.id, $event)"
							/>
						</td>
						<td>{{ row.rating }}</td>
						<td>{{ row.product_sku || '—' }}</td>
						<td>{{ row.user_email || '—' }}</td>
						<td class="content-cell">{{ row.content }}</td>
						<td class="col-media">
							<div v-if="mediaOf(row).length" class="media-thumbs">
								<a
									v-for="(url, i) in mediaOf(row)"
									:key="i"
									:href="url"
									target="_blank"
									rel="noopener"
									class="media-thumb"
								>
									<img :src="url" :alt="`图片 ${i + 1}`" loading="lazy" />
								</a>
							</div>
							<span v-else class="media-none">—</span>
						</td>
						<td>
							<span :class="['cm-status', `cm-status--${row.status || 'published'}`]">
								{{ statusLabel(row.status) }}
							</span>
						</td>
						<td>{{ formatDate(row.date_created) }}</td>
						<td class="col-actions">
							<button type="button" class="act-btn act-edit" title="编辑" @click="openEdit(row)">
								<v-icon name="edit" small />
							</button>
							<button type="button" class="act-btn act-del" title="删除" @click="removeOne(row)">
								<v-icon name="delete" small />
							</button>
						</td>
					</tr>
				</tbody>
			</table>
		</div>

		<div v-if="channelSlug && total > 0" class="pager">
			<span>共 {{ total }} 条</span>
			<v-button small secondary :disabled="page <= 1 || loading" @click="goPage(page - 1)">上一页</v-button>
			<span>第 {{ page }} / {{ totalPages }} 页</span>
			<v-button small secondary :disabled="page >= totalPages || loading" @click="goPage(page + 1)">下一页</v-button>
		</div>

		<v-dialog v-model="dialogOpen" @esc="dialogOpen = false">
			<v-card>
				<v-card-title>编辑评论</v-card-title>
				<v-card-text>
					<div class="form-field">
						<div class="label">产品 SKU</div>
						<v-input :model-value="editingSku" disabled />
					</div>
					<div class="form-field">
						<div class="label">用户邮箱</div>
						<v-input :model-value="editingEmail" disabled />
					</div>
					<div class="form-field">
						<div class="label">评分（1-10）</div>
						<v-input v-model="form.rating" type="number" :min="1" :max="10" />
					</div>
					<div class="form-field">
						<div class="label">评论内容</div>
						<v-textarea v-model="form.content" />
					</div>
					<div class="form-field">
						<div class="label">状态</div>
						<v-select v-model="form.status" :items="statusItems.filter((item) => item.value)" />
					</div>
					<div class="form-field">
						<div class="label">媒体链接（每行一个 URL，可选）</div>
						<v-textarea v-model="form.mediaLinksText" placeholder="https://example.com/a.jpg" />
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="dialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveDialog">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>
	</div>
</template>

<script>
import { useApi } from '@directus/extensions-sdk';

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

export default {
	setup() {
		return { api: useApi() };
	},
	data() {
		return {
			channels: [],
			channelSlug: null,
			filterSku: '',
			filterEmail: '',
			filterStatus: '',
			activeSku: '',
			activeEmail: '',
			activeStatus: '',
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
				status: 'published',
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
		statusItems() {
			return [
				{ text: '全部状态', value: '' },
				{ text: '已发布', value: 'published' },
				{ text: '待审核', value: 'pending' },
				{ text: '已拒绝', value: 'rejected' },
			];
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
						status: this.activeStatus || undefined,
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
			this.activeStatus = this.filterStatus || '';
			this.page = 1;
			this.loadComments();
		},
		resetFilter() {
			this.filterSku = '';
			this.filterEmail = '';
			this.filterStatus = '';
			this.activeSku = '';
			this.activeEmail = '';
			this.activeStatus = '';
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
				status: row.status || 'published',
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
						status: this.form.status,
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
		statusLabel(status) {
			if (status === 'pending') return '待审核';
			if (status === 'rejected') return '已拒绝';
			return '已发布';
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
</script>

<!-- 不加 scoped：样式打进 app.js，不依赖 api.js hooks 注入 -->
<style>
.pl-cmt-page > .pl-cmt-toolbar {
	display: flex !important;
	flex-flow: row nowrap !important;
	align-items: center !important;
	gap: 8px !important;
	width: 100% !important;
	margin-bottom: 18px !important;
	overflow-x: auto;
	--v-button-height: 40px;
	--v-input-height: 40px;
	--theme--form--field--input--height: 40px;
	--v-button-min-width: auto;
}

.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-label {
	flex: 0 0 auto;
	margin: 0 !important;
	white-space: nowrap !important;
	font-size: 13px !important;
	line-height: 40px !important;
	color: var(--theme--foreground-subdued);
}

.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap {
	flex: 0 0 auto !important;
	min-width: 0 !important;
}

.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--channel {
	width: 140px !important;
	max-width: 140px !important;
	flex-basis: 140px !important;
}

.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--sku,
.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--email {
	width: 140px !important;
	max-width: 140px !important;
	flex-basis: 140px !important;
}
.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--status {
	width: 120px !important;
	max-width: 120px !important;
	flex-basis: 120px !important;
}

.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-input,
.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-select {
	width: 100% !important;
	max-width: 100% !important;
}

.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl,
.pl-cmt-page > .pl-cmt-toolbar .pl-cmt-btn {
	flex: 0 0 auto !important;
	min-width: 0 !important;
	height: 40px !important;
	min-height: 40px !important;
	max-height: 40px !important;
}

.pl-cmt-page > .pl-cmt-toolbar .v-input,
.pl-cmt-page > .pl-cmt-toolbar .v-select,
.pl-cmt-page > .pl-cmt-toolbar .v-button {
	flex: 0 0 auto !important;
	height: 40px !important;
	min-height: 40px !important;
	max-height: 40px !important;
	--v-button-height: 40px;
	--v-input-height: 40px;
	--v-button-min-width: auto;
}

.pl-cmt-page > .pl-cmt-toolbar .v-input .input,
.pl-cmt-page > .pl-cmt-toolbar .v-select .input,
.pl-cmt-page > .pl-cmt-toolbar .v-button .button {
	height: 40px !important;
	min-height: 40px !important;
	max-height: 40px !important;
	block-size: 40px !important;
	line-height: 40px !important;
	padding-top: 0 !important;
	padding-bottom: 0 !important;
}
.cm-status {
	display: inline-flex;
	align-items: center;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 12px;
	line-height: 1.5;
	white-space: nowrap;
}
.cm-status--published {
	color: #1f7a4d;
	background: rgba(31, 122, 77, 0.12);
}
.cm-status--pending {
	color: #9a6700;
	background: rgba(154, 103, 0, 0.12);
}
.cm-status--rejected {
	color: #b42318;
	background: rgba(180, 35, 24, 0.12);
}
</style>

<style scoped>
.pl-cmt-page {
	padding: var(--content-padding);
}

.hint {
	margin-bottom: 16px;
}

.toolbar,
.pl-cmt-toolbar {
	--v-input-height: 40px;
	--v-button-height: 40px;
	--theme--form--field--input--height: 40px;
	--v-button-min-width: auto;
	display: flex;
	flex-flow: row nowrap;
	align-items: center;
	gap: 8px;
	width: 100%;
	margin-bottom: 18px;
	overflow-x: auto;
}

.pl-cmt-label {
	flex: 0 0 auto;
	margin: 0;
	font-size: 13px;
	line-height: 40px;
	white-space: nowrap;
	color: var(--theme--foreground-subdued);
}

.pl-cmt-ctrl-wrap {
	flex: 0 0 auto;
	min-width: 0;
}

.pl-cmt-ctrl-wrap--channel,
.pl-cmt-ctrl-wrap--sku,
.pl-cmt-ctrl-wrap--email {
	width: 140px;
	max-width: 140px;
	flex-basis: 140px;
}

.pl-cmt-ctrl-wrap :deep(.v-input),
.pl-cmt-ctrl-wrap :deep(.v-select) {
	width: 100%;
	max-width: 100%;
}

.pl-cmt-toolbar :deep(.pl-cmt-ctrl),
.pl-cmt-toolbar :deep(.pl-cmt-btn) {
	flex: 0 0 auto;
	min-width: 0;
	height: 40px !important;
	min-height: 40px !important;
	max-height: 40px !important;
}

.pl-cmt-toolbar :deep(.v-input),
.pl-cmt-toolbar :deep(.v-select),
.pl-cmt-toolbar :deep(.v-button),
.toolbar :deep(.v-input),
.toolbar :deep(.v-select),
.toolbar :deep(.v-button) {
	flex: 0 0 auto;
	height: 40px !important;
	min-height: 40px !important;
	max-height: 40px !important;
	--v-button-height: 40px;
	--v-input-height: 40px;
	--v-button-min-width: auto;
}

.pl-cmt-toolbar :deep(.v-input .input),
.pl-cmt-toolbar :deep(.v-select .input),
.pl-cmt-toolbar :deep(.v-button .button),
.toolbar :deep(.v-input .input),
.toolbar :deep(.v-select .input),
.toolbar :deep(.v-button .button) {
	height: 40px !important;
	min-height: 40px !important;
	max-height: 40px !important;
	block-size: 40px !important;
	line-height: 40px !important;
	padding-top: 0 !important;
	padding-bottom: 0 !important;
}

.table-wrap {
	overflow: auto;
	border: var(--theme--border-width) solid var(--theme--border-color-subdued);
	border-radius: var(--theme--border-radius);
}

.table {
	width: 100%;
	border-collapse: collapse;
	font-size: 14px;
}

.table th,
.table td {
	padding: 10px 12px;
	border-bottom: var(--theme--border-width) solid var(--theme--border-color-subdued);
	text-align: left;
	vertical-align: top;
}

.table th {
	background: var(--theme--background-subdued);
	font-weight: 600;
}

.col-check {
	width: 44px;
}

.col-actions {
	width: 88px;
	white-space: nowrap;
}

.content-cell {
	max-width: 360px;
	word-break: break-word;
}

/* 图片缩略图 */
.col-media {
	width: 132px;
}

.media-thumbs {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.media-thumb {
	display: block;
	width: 40px;
	height: 40px;
	border-radius: 6px;
	overflow: hidden;
	border: var(--theme--border-width) solid var(--theme--border-color-subdued);
	transition: transform 0.12s ease, border-color 0.12s ease;
}

.media-thumb:hover {
	transform: scale(1.05);
	border-color: var(--theme--primary);
}

.media-thumb img {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.media-none {
	color: var(--theme--foreground-subdued);
}

/* 操作按钮：幽灵图标，悬停才上色 */
.act-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 30px;
	height: 30px;
	margin-right: 6px;
	padding: 0;
	border: none;
	border-radius: 8px;
	background: transparent;
	color: var(--theme--foreground-subdued);
	cursor: pointer;
	transition: background 0.12s ease, color 0.12s ease;
}

.act-btn:last-child {
	margin-right: 0;
}

.act-edit:hover {
	background: var(--theme--primary-background);
	color: var(--theme--primary);
}

.act-del:hover {
	background: var(--theme--danger-background, rgba(227, 81, 105, 0.12));
	color: var(--theme--danger);
}

.empty {
	text-align: center;
	color: var(--theme--foreground-subdued);
	padding: 24px;
}

.pager {
	display: flex;
	align-items: center;
	gap: 12px;
	margin-top: 16px;
}

.form-field {
	margin-bottom: 16px;
}

.form-field .label {
	margin-bottom: 4px;
	font-size: 12px;
	color: var(--theme--foreground-subdued);
}
</style>
