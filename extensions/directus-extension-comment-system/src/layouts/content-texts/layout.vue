<template>
	<div class="tx-page">
		<header class="tx-head">
			<h1 class="tx-title">文本库</h1>
			<p class="tx-sub">存放可复用的文本内容（如页面文案）；可按标题或内容搜索。</p>
		</header>

		<div class="tx-card">
			<div class="tx-toolbar">
				<input v-model="search" class="tx-search" placeholder="搜索标题 / 内容…" @keyup.enter="reload" />
				<span class="tx-grow" />
				<button type="button" class="tx-btn tx-btn-primary" @click="openNew">＋ 新建文本</button>
			</div>

			<div v-if="loading" class="tx-empty">加载中…</div>
			<div v-else-if="!items.length" class="tx-empty">
				<div class="tx-empty-title">还没有文本</div>
				<div class="tx-empty-sub">点击右上角「新建文本」开始添加</div>
			</div>
			<table v-else class="tx-table">
				<thead>
					<tr>
						<th>标题</th>
						<th>标识</th>
						<th>状态</th>
						<th>更新时间</th>
						<th class="tx-actions-col">操作</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="t in items" :key="t.id">
						<td class="tx-title-cell">
							<div class="tx-name">{{ t.title || '未命名' }}</div>
							<div class="tx-preview">{{ excerpt(t.body) }}</div>
						</td>
						<td class="tx-mono">{{ t.slug || '—' }}</td>
						<td>
							<span class="tx-badge" :class="t.enabled ? 'on' : 'off'">{{ t.enabled ? '启用' : '停用' }}</span>
						</td>
						<td class="tx-muted">{{ fmtDate(t.date_updated) }}</td>
						<td class="tx-actions">
							<button type="button" @click="openEdit(t)">编辑</button>
							<button type="button" class="danger" @click="removeText(t)">删除</button>
						</td>
					</tr>
				</tbody>
			</table>
		</div>

		<div v-if="dialogOpen" class="tx-overlay" @click.self="dialogOpen = false">
			<div class="tx-dialog">
				<h3 class="tx-dialog-title">{{ form.id ? '编辑文本' : '新建文本' }}</h3>
				<div class="tx-form-row">
					<label class="tx-field">
						<span class="tx-label">标题</span>
						<input v-model="form.title" class="tx-input" placeholder="方便识别，可不填" />
					</label>
					<label class="tx-field">
						<span class="tx-label">标识（slug）</span>
						<input v-model="form.slug" class="tx-input" placeholder="英文/数字，可不填" />
					</label>
				</div>
				<label class="tx-switch">
					<input v-model="form.enabled" type="checkbox" />
					<span>启用</span>
				</label>
				<label class="tx-field">
					<span class="tx-label">正文</span>
					<textarea v-model="form.body" class="tx-textarea" rows="10" placeholder="文本内容，不能为空"></textarea>
				</label>
				<div class="tx-dialog-actions">
					<button type="button" class="tx-btn" @click="dialogOpen = false">取消</button>
					<button type="button" class="tx-btn tx-btn-primary" :disabled="saving" @click="saveText">
						{{ saving ? '保存中…' : '保存' }}
					</button>
				</div>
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
			items: [],
			search: '',
			loading: false,
			dialogOpen: false,
			saving: false,
			form: { id: null, title: '', slug: '', enabled: true, body: '' },
		};
	},
	async mounted() {
		await this.reload();
	},
	methods: {
		async reload() {
			this.loading = true;
			try {
				const { data } = await this.api.get('/public-api/content/admin/texts', {
					params: {
						limit: 500,
						...(this.search.trim() ? { search: this.search.trim() } : {}),
					},
				});
				this.items = data.items || [];
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.loading = false;
			}
		},
		openNew() {
			this.form = { id: null, title: '', slug: '', enabled: true, body: '' };
			this.dialogOpen = true;
		},
		openEdit(t) {
			this.form = {
				id: t.id,
				title: t.title || '',
				slug: t.slug || '',
				enabled: t.enabled !== false,
				body: t.body || '',
			};
			this.dialogOpen = true;
		},
		async saveText() {
			if (!String(this.form.body || '').trim()) {
				alert('正文不能为空');
				return;
			}
			this.saving = true;
			try {
				const payload = {
					title: this.form.title.trim(),
					slug: this.form.slug.trim(),
					enabled: this.form.enabled,
					body: this.form.body,
				};
				if (this.form.id) {
					await this.api.patch(`/public-api/content/admin/texts/${this.form.id}`, payload);
				} else {
					await this.api.post('/public-api/content/admin/texts', payload);
				}
				this.dialogOpen = false;
				await this.reload();
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.saving = false;
			}
		},
		async removeText(t) {
			if (!confirm(`删除文本「${t.title || t.slug || '未命名'}」？`)) return;
			try {
				await this.api.delete(`/public-api/content/admin/texts/${t.id}`);
				await this.reload();
			} catch (error) {
				alert(this.err(error));
			}
		},
		excerpt(body) {
			const text = String(body || '').replace(/\s+/g, ' ').trim();
			return text.length > 60 ? `${text.slice(0, 60)}…` : text;
		},
		fmtDate(v) {
			if (!v) return '—';
			const d = new Date(v);
			if (Number.isNaN(d.getTime())) return '—';
			const p = (x) => String(x).padStart(2, '0');
			return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
		},
		err(error) {
			return error?.response?.data?.error || error?.response?.data?.errors?.[0]?.message || error?.message || '操作失败';
		},
	},
};
</script>

<style scoped>
.tx-page { max-width: 1280px; margin: 0 auto; padding: 28px 32px 60px; }
.tx-head { margin-bottom: 20px; }
.tx-title { margin: 0 0 6px; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
.tx-sub { margin: 0; color: var(--theme--foreground-subdued); font-size: 13px; line-height: 1.6; }
.tx-card { background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 16px; }
.tx-toolbar { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
.tx-search { flex: 0 1 300px; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 13px; outline: none; }
.tx-search:focus, .tx-select:focus, .tx-input:focus, .tx-textarea:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.tx-select { height: 38px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 13px; outline: none; }
.tx-grow { flex: 1; }
.tx-btn { display: inline-flex; align-items: center; justify-content: center; height: 36px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--theme--border-normal); background: transparent; color: var(--theme--foreground); font-size: 13px; font-weight: 600; cursor: pointer; }
.tx-btn:hover { border-color: var(--theme--primary); color: var(--theme--primary); }
.tx-btn:disabled { opacity: .5; cursor: not-allowed; }
.tx-btn-primary { border-color: transparent; background: var(--theme--primary); color: #fff; }
.tx-btn-primary:hover { color: #fff; filter: brightness(1.08); }
.tx-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.tx-table th { text-align: left; padding: 10px 12px; font-size: 11px; font-weight: 600; letter-spacing: .04em; color: var(--theme--foreground-subdued); border-bottom: 1px solid var(--theme--border-color); }
.tx-table td { padding: 11px 12px; border-bottom: 1px solid var(--theme--border-color); vertical-align: top; }
.tx-table tbody tr:hover { background: rgba(255, 255, 255, .02); }
.tx-name { font-weight: 600; margin-bottom: 3px; }
.tx-preview { font-size: 11.5px; color: var(--theme--foreground-subdued); max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tx-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--theme--foreground-subdued); }
.tx-muted { color: var(--theme--foreground-subdued); white-space: nowrap; }
.tx-tag { padding: 2px 8px; border-radius: 999px; font-size: 11px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground-subdued); }
.tx-badge { padding: 2px 9px; border-radius: 999px; font-size: 11px; }
.tx-badge.on { color: #22c55e; background: rgba(34, 197, 94, .12); }
.tx-badge.off { color: #9ca3af; background: rgba(156, 163, 175, .15); }
.tx-actions-col { width: 130px; }
.tx-actions { white-space: nowrap; }
.tx-actions button { height: 28px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground-subdued); font-size: 12px; cursor: pointer; margin-right: 6px; }
.tx-actions button:hover { color: var(--theme--foreground); border-color: var(--theme--foreground-subdued); }
.tx-actions button.danger:hover { color: #ef4444; border-color: rgba(239, 68, 68, .5); }
.tx-empty { padding: 46px 20px; text-align: center; color: var(--theme--foreground-subdued); }
.tx-empty-title { font-size: 15px; font-weight: 600; color: var(--theme--foreground); margin-bottom: 6px; }
.tx-empty-sub { font-size: 12px; }
.tx-overlay { position: fixed; inset: 0; z-index: 100; background: rgba(0, 0, 0, .55); display: flex; align-items: center; justify-content: center; padding: 24px; }
.tx-dialog { width: min(680px, 100%); max-height: 88vh; overflow: auto; background: var(--theme--background); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 14px; box-shadow: 0 24px 60px rgba(0, 0, 0, .5); }
.tx-dialog-title { margin: 0; font-size: 17px; font-weight: 650; }
.tx-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-items: end; }
.tx-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.tx-label { font-size: 12px; font-weight: 600; color: var(--theme--foreground-subdued); }
.tx-input { height: 40px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background-subdued); color: var(--theme--foreground); font-size: 13px; outline: none; }
.tx-textarea { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background-subdued); color: var(--theme--foreground); font-size: 13px; line-height: 1.6; outline: none; resize: vertical; }
.tx-switch { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; padding-bottom: 10px; }
.tx-switch input { width: 16px; height: 16px; accent-color: var(--theme--primary); }
.tx-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; }
@media (max-width: 760px) {
	.tx-form-row { grid-template-columns: 1fr; }
}
</style>
