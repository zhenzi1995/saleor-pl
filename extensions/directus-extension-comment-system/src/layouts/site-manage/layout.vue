<template>
	<div class="sm-page">
		<header class="sm-head">
			<div>
				<h1 class="sm-title">站点管理</h1>
				<p class="sm-sub">站点通过域名识别前台；前台不需要按站点重新构建。一个域名对应一个站点。</p>
			</div>
			<button type="button" class="sm-btn sm-btn-primary" @click="openForm()">＋ 新建站点</button>
		</header>

		<div v-if="error" class="sm-error">{{ error }}</div>
		<div v-if="loading" class="sm-empty">加载中…</div>
		<div v-else-if="!sites.length" class="sm-empty-card">
			<h2>还没有站点</h2>
			<p>先创建一个站点，填写域名，再给内容类型添加对应站点的内容位。</p>
			<button type="button" class="sm-btn sm-btn-primary" @click="openForm()">创建第一个站点</button>
		</div>
		<div v-else class="sm-grid">
			<article v-for="site in sites" :key="site.id" class="sm-card">
				<div class="sm-card-top">
					<div class="sm-icon"><v-icon name="public" /></div>
					<div class="sm-card-title">
						<h2>{{ site.name }}</h2>
						<code>{{ site.key }}</code>
					</div>
					<span class="sm-badge" :class="{ off: site.enabled === false }">{{ site.enabled === false ? '停用' : '启用' }}</span>
				</div>
				<div class="sm-domain">
					<span class="sm-label">域名</span>
					<strong>{{ site.domain || '未设置域名' }}</strong>
				</div>
				<div class="sm-card-foot">
					<span class="sm-muted">站点 Key 用于内容位；域名用于前台自动识别</span>
					<div class="sm-card-actions">
						<button type="button" class="sm-btn" @click="openForm(site)">编辑</button>
						<button
							type="button"
							class="sm-btn sm-btn-danger"
							:disabled="deletingId === site.id"
							@click="removeSite(site)"
						>
							{{ deletingId === site.id ? '删除中…' : '删除' }}
						</button>
					</div>
				</div>
			</article>
			<button type="button" class="sm-add" @click="openForm()">＋ 新建站点</button>
		</div>

		<div v-if="formOpen" class="sm-overlay" @click.self="formOpen = false">
			<div class="sm-dialog">
				<div class="sm-dialog-head">
					<h2>{{ form.id ? '编辑站点' : '新建站点' }}</h2>
					<span class="sm-muted">{{ form.id ? '修改后立即影响站点识别' : '保存后前台按域名自动识别' }}</span>
				</div>
				<div class="sm-form">
					<label class="sm-field">
						<span class="sm-label">站点 Key</span>
						<input v-model="form.key" :disabled="Boolean(form.id)" placeholder="例如：site2" />
						<span class="sm-hint">内容位和 AI 任务使用这个 Key；创建后尽量不要修改</span>
					</label>
					<label class="sm-field">
						<span class="sm-label">站点名</span>
						<input v-model="form.name" placeholder="例如：Site 2" />
					</label>
					<label class="sm-field sm-field-full">
						<span class="sm-label">域名</span>
						<input v-model="form.domain" placeholder="例如：site2.com" />
						<span class="sm-hint">不带 http://，例如 site2.com；www 前缀会自动归一化</span>
					</label>
					<label class="sm-switch"><input v-model="form.enabled" type="checkbox" /><span>启用</span></label>
				</div>
				<div class="sm-dialog-actions">
					<button type="button" class="sm-btn" @click="formOpen = false">取消</button>
					<button type="button" class="sm-btn sm-btn-primary" :disabled="saving" @click="save">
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
			sites: [],
			loading: false,
			saving: false,
			deletingId: null,
			error: '',
			formOpen: false,
			form: { id: null, key: '', name: '', domain: '', enabled: true },
		};
	},
	async mounted() {
		await this.load();
	},
	methods: {
		async load() {
			this.loading = true;
			this.error = '';
			try {
				const { data } = await this.api.get('/items/sites', {
					params: { limit: -1, sort: 'key', fields: 'id,key,name,domain,enabled' },
				});
				this.sites = data.data || [];
			} catch (error) {
				this.error = error?.response?.data?.errors?.[0]?.message || error?.message || '加载失败';
			} finally {
				this.loading = false;
			}
		},
		openForm(site = null) {
			this.form = site
				? {
						id: site.id,
						key: site.key || '',
						name: site.name || '',
						domain: site.domain || '',
						enabled: site.enabled !== false,
					}
				: { id: null, key: '', name: '', domain: '', enabled: true };
			this.formOpen = true;
		},
		async removeSite(site) {
			if (!site?.id || this.deletingId) return;
			try {
				const { data: impact } = await this.api.get(`/public-api/content/admin/sites/${site.id}/delete-impact`);
				if (impact?.blocked) {
					alert(`不能删除站点「${site.name || site.key}」：${(impact.reasons || []).join('；')}`);
					return;
				}
				const counts = impact?.counts || {};
				const message = `删除站点「${site.name || site.key}」？\n` +
					`将删除该站的 ${counts.slots || 0} 个内容位、${counts.channels || 0} 个渠道配置；` +
					`该站点当前没有内容。删除后不可恢复。`;
				if (!confirm(message)) return;
				this.deletingId = site.id;
				await this.api.delete(`/public-api/content/admin/sites/${site.id}`);
				await this.load();
			} catch (error) {
				alert(error?.response?.data?.error || error?.response?.data?.errors?.[0]?.message || error?.message || '删除失败');
			} finally {
				this.deletingId = null;
			}
		},
		async save() {
			if (!this.form.key.trim() || !this.form.name.trim()) {
				alert('站点 Key 和站点名必填');
				return;
			}
			this.saving = true;
			try {
				const payload = {
					key: this.form.key.trim(),
					name: this.form.name.trim(),
					domain: this.form.domain.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase() || null,
					enabled: Boolean(this.form.enabled),
				};
				if (this.form.id) {
					await this.api.patch(`/items/sites/${this.form.id}`, payload);
				} else {
					await this.api.post('/items/sites', payload);
				}
				this.formOpen = false;
				await this.load();
			} catch (error) {
				alert(error?.response?.data?.errors?.[0]?.message || error?.message || '保存失败');
			} finally {
				this.saving = false;
			}
		},
	},
};
</script>

<style scoped>
.sm-page { max-width: 1280px; margin: 0 auto; padding: 28px 32px 60px; }
.sm-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 22px; }
.sm-title { margin: 0 0 6px; font-size: 26px; font-weight: 700; letter-spacing: -.02em; }
.sm-sub { margin: 0; color: var(--theme--foreground-subdued); font-size: 13px; line-height: 1.6; }
.sm-btn { height: 36px; padding: 0 15px; border-radius: 10px; border: 1px solid var(--theme--border-normal); background: transparent; color: var(--theme--foreground); font-size: 13px; font-weight: 600; cursor: pointer; }
.sm-btn:hover { border-color: var(--theme--primary); color: var(--theme--primary); }
.sm-btn:disabled { opacity: .5; cursor: not-allowed; }
.sm-btn-primary { border-color: transparent; background: var(--theme--primary); color: #fff; }
.sm-btn-primary:hover { color: #fff; filter: brightness(1.08); }
.sm-error { padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(239,68,68,.35); background: rgba(239,68,68,.1); color: #fecaca; margin-bottom: 16px; }
.sm-empty { padding: 50px; text-align: center; color: var(--theme--foreground-subdued); }
.sm-empty-card { border: 1px dashed var(--theme--border-color); border-radius: 16px; padding: 50px 20px; text-align: center; }
.sm-empty-card h2 { margin: 0 0 8px; font-size: 17px; }
.sm-empty-card p { margin: 0 0 18px; color: var(--theme--foreground-subdued); font-size: 13px; }
.sm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
.sm-card { border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 18px; background: var(--theme--background-subdued); display: flex; flex-direction: column; gap: 16px; }
.sm-card-top { display: flex; align-items: center; gap: 12px; }
.sm-icon { width: 42px; height: 42px; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--theme--primary) 16%, transparent); color: var(--theme--primary); flex: 0 0 auto; }
.sm-card-title { flex: 1; min-width: 0; }
.sm-card-title h2 { margin: 0 0 3px; font-size: 16px; }
.sm-card-title code { font-size: 11px; color: var(--theme--foreground-subdued); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.sm-badge { padding: 2px 8px; border-radius: 999px; font-size: 11px; color: #22c55e; background: rgba(34,197,94,.14); }
.sm-badge.off { color: #9ca3af; background: rgba(156,163,175,.15); }
.sm-domain { padding: 10px 12px; border-radius: 10px; background: var(--theme--background); border: 1px solid var(--theme--border-color); display: flex; flex-direction: column; gap: 3px; }
.sm-label { font-size: 11px; color: var(--theme--foreground-subdued); }
.sm-domain strong { font-size: 14px; font-weight: 600; word-break: break-all; }
.sm-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.sm-card-actions { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
.sm-btn-danger { border-color: rgba(239,68,68,.45); color: #ef4444; }
.sm-btn-danger:hover:not(:disabled) { border-color: #ef4444; color: #ef4444; background: rgba(239,68,68,.08); }
.sm-muted { color: var(--theme--foreground-subdued); font-size: 11.5px; line-height: 1.45; }
.sm-add { min-height: 190px; border: 1px dashed var(--theme--border-normal); border-radius: 16px; background: transparent; color: var(--theme--foreground-subdued); font-size: 14px; cursor: pointer; }
.sm-add:hover { border-color: var(--theme--primary); color: var(--theme--primary); }
.sm-overlay { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(4,7,16,.66); backdrop-filter: blur(3px); }
.sm-dialog { width: min(560px, 100%); border-radius: 16px; border: 1px solid var(--theme--border-color); background: var(--theme--background); padding: 22px; box-shadow: 0 24px 70px rgba(0,0,0,.5); }
.sm-dialog-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
.sm-dialog-head h2 { margin: 0; font-size: 18px; }
.sm-form { display: flex; flex-direction: column; gap: 14px; }
.sm-field { display: flex; flex-direction: column; gap: 6px; }
.sm-field input { height: 40px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 14px; outline: none; }
.sm-field input:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.sm-field input:disabled { opacity: .6; }
.sm-field-full { grid-column: 1 / -1; }
.sm-hint { font-size: 11px; color: var(--theme--foreground-subdued); }
.sm-switch { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; }
.sm-switch input { width: 16px; height: 16px; accent-color: var(--theme--primary); }
.sm-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 22px; }
@media (max-width: 700px) { .sm-head { flex-direction: column; } .sm-page { padding: 20px 16px 50px; } }
</style>
