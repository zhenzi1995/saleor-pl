<template>
	<div class="ct-page">
		<header class="ct-head">
			<div>
				<h1 class="ct-title">内容类型</h1>
				<p class="ct-sub">一个内容类型由若干字段组成；同一个字段可以被多个类型共用。</p>
			</div>
		</header>

		<div class="ct-grid">
			<aside class="ct-side">
				<div class="ct-side-head">
					<span class="ct-side-title">类型 <span class="ct-count">{{ types.length }}</span></span>
					<button type="button" class="ct-btn ct-btn-primary" @click="openNewType">＋ 新建类型</button>
				</div>
				<input v-model="typeSearch" class="ct-search" placeholder="搜索类型名称 / 标识…" />
				<ul class="ct-types">
					<li
						v-for="t in filteredTypes"
						:key="t.id"
						:class="{ active: t.id === selectedId }"
						@click="selectType(t)"
					>
						<div class="ct-type-name">
							{{ t.name }}
							<span class="ct-key">{{ t.key }}</span>
						</div>
						<div class="ct-type-meta">
							<span class="ct-badge" :class="t.enabled ? 'ok' : 'off'">{{ t.enabled ? '启用' : '停用' }}</span>
							<span v-if="typeOnePerProduct(t)" class="ct-badge">单评限制</span>
							<span class="ct-muted">{{ boundOf(t.id).length }} 个字段</span>
						</div>
					</li>
				</ul>
				<p v-if="!filteredTypes.length" class="ct-empty ct-empty-side">没有匹配的类型</p>
			</aside>

			<section v-if="selected" class="ct-main">
				<div class="ct-card">
					<div class="ct-card-head">
						<div class="ct-card-title-wrap">
							<h2 class="ct-card-title">{{ selected.name }}</h2>
							<code class="ct-key lg">{{ selected.key }}</code>
						</div>
						<div class="ct-card-actions">
							<button type="button" class="ct-btn ct-btn-primary" :disabled="saving" @click="saveType">
								{{ saving ? '保存中…' : '保存' }}
							</button>
							<button
								type="button"
								class="ct-btn ct-btn-danger"
								:disabled="saving || deleting || deleteImpactLoading || !deleteImpact || deleteImpact.blocked"
								:title="deleteImpact?.blocked ? (deleteImpact.reasons || []).join('；') : '删除内容类型'"
								@click="removeType"
							>
								{{ deleting ? '删除中…' : '删除' }}
							</button>
						</div>
					</div>
					<p v-if="deleteImpact?.blocked" class="ct-delete-reason">
						禁止删除：{{ (deleteImpact.reasons || []).join('；') }}
					</p>

					<div class="ct-form">
						<label class="ct-field">
							<span class="ct-label">类型名称</span>
							<input v-model="form.name" class="ct-input" placeholder="例如：产品评论摘要" />
						</label>
						<label class="ct-field">
							<span class="ct-label">类型标识</span>
							<input v-model="form.key" class="ct-input" placeholder="例如：product_summary" />
							<span class="ct-hint">程序调用这个类型时使用的名称，创建后尽量不要改</span>
						</label>
					</div>

					<div class="ct-switches">
						<label class="ct-switch"><input v-model="form.enabled" type="checkbox" /><span>启用</span></label>
						<label class="ct-switch"><input v-model="form.onePerUserProduct" type="checkbox" /><span>单评限制</span></label>
					</div>
					<p class="ct-hint">开启后：同一账号对同一商品只能提交一条；提交后进入审核，后台会拒绝重复提交。</p>
					<p v-if="savedNote" class="ct-saved">{{ savedNote }}</p>
				</div>

				<div class="ct-card">
					<div class="ct-card-head">
						<div class="ct-card-title-wrap">
							<h2 class="ct-card-title">圈选字段</h2>
							<p class="ct-sub small">这个类型要用到哪些字段；同一个字段可以被多个类型共用。</p>
						</div>
						<button type="button" class="ct-btn" @click="openPicker">＋ 添加字段</button>
					</div>

					<div v-if="!boundFields.length" class="ct-empty">
						还没有字段，点击右上角「添加字段」从已有字段里选
					</div>

					<ul v-else class="ct-fields">
						<li v-for="(row, idx) in boundFields" :key="row.bind.id">
							<span class="ct-handle">⠿</span>
							<div class="ct-field-info">
								<div class="ct-field-label">
									{{ row.field.label }}
									<code>{{ row.field.key }}</code>
								</div>
								<div class="ct-tags">
									<span class="ct-tag">{{ row.field.field_type }}</span>
									<span v-if="row.field.required" class="ct-tag req">必填</span>
									<span v-if="row.field.ai_enabled" class="ct-tag ai">AI</span>
									<span v-if="row.field.list_hidden" class="ct-tag">列表隐藏</span>
								</div>
							</div>
							<div class="ct-row-actions">
								<button type="button" :disabled="idx === 0" title="上移" @click="moveBind(row, -1)">↑</button>
								<button type="button" :disabled="idx === boundFields.length - 1" title="下移" @click="moveBind(row, 1)">↓</button>
								<button
									v-if="row.field.key !== 'account'"
									type="button"
									class="danger"
									@click="removeBind(row)"
								>移除</button>
								<span v-else class="ct-muted">自动绑定</span>
							</div>
						</li>
					</ul>
				</div>

				<div class="ct-card">
					<div class="ct-card-head">
						<div class="ct-card-title-wrap">
							<h2 class="ct-card-title">前台内容位</h2>
							<p class="ct-sub small">这个类型在哪个站点、哪种页面出现；不用再手动改数据库。</p>
						</div>
						<button type="button" class="ct-btn" @click="openSlotDialog()">＋ 添加内容位</button>
					</div>

					<div v-if="!selectedSlots.length" class="ct-empty">
						还没有内容位，添加后前台才会显示这个类型
					</div>

					<ul v-else class="ct-fields ct-slots">
						<li v-for="slot in selectedSlots" :key="slot.id">
							<span class="ct-handle">▣</span>
							<div class="ct-field-info">
								<div class="ct-field-label">
									{{ slot.label || '未填写标题' }}
									<code>{{ slot.site_key }}</code>
								</div>
								<div class="ct-tags">
									<span class="ct-tag">{{ scopeLabel(slot.scope) }}</span>
									<span class="ct-tag">{{ displayModeLabel(slot.display_mode) }}</span>
									<span class="ct-tag">排序 {{ slot.position }}</span>
									<span class="ct-tag" :class="{ off: !slot.enabled }">{{ slot.enabled === false ? '停用' : '启用' }}</span>
								</div>
								<div v-if="slotI18nSummary(slot)" class="ct-i18n-summary">
									多语言标题：{{ slotI18nSummary(slot) }}
								</div>
							</div>
							<div class="ct-row-actions">
								<button type="button" @click="openSlotDialog(slot)">编辑</button>
								<button type="button" class="danger" @click="removeSlot(slot)">删除</button>
							</div>
						</li>
					</ul>
				</div>
			</section>

			<section v-else class="ct-main">
				<div class="ct-card ct-placeholder">
					<div class="ct-placeholder-title">选择左侧一个类型开始编辑</div>
					<div class="ct-sub small">或者在左边点「新建类型」创建一个</div>
				</div>
			</section>
		</div>

		<!-- 新建类型 -->
		<div v-if="newTypeOpen" class="ct-overlay" @click.self="newTypeOpen = false">
			<div class="ct-dialog">
				<h3 class="ct-dialog-title">新建内容类型</h3>
				<label class="ct-field">
					<span class="ct-label">类型名称</span>
					<input v-model="newType.name" class="ct-input" placeholder="例如：产品评论" />
				</label>
				<label class="ct-field">
					<span class="ct-label">类型标识</span>
					<input v-model="newType.key" class="ct-input" placeholder="例如：product_review" />
					<span class="ct-hint">英文小写 + 下划线，创建后尽量不要改</span>
				</label>
				<div class="ct-dialog-actions">
					<button type="button" class="ct-btn" @click="newTypeOpen = false">取消</button>
					<button type="button" class="ct-btn ct-btn-primary" :disabled="creating" @click="createType">
						{{ creating ? '创建中…' : '创建' }}
					</button>
				</div>
			</div>
		</div>

		<!-- 内容位 -->
		<div v-if="slotDialogOpen" class="ct-overlay" @click.self="slotDialogOpen = false">
			<div class="ct-dialog lg">
				<div class="ct-dialog-head">
					<h3 class="ct-dialog-title">{{ slotForm.id ? '编辑内容位' : '添加内容位' }}</h3>
					<span class="ct-muted">保存后立即影响前台</span>
				</div>
				<div class="ct-form">
					<label class="ct-field">
						<span class="ct-label">站点</span>
						<select v-model="slotForm.site_key" class="ct-input">
							<option v-for="site in siteOptions" :key="site.value" :value="site.value">{{ site.text }}</option>
						</select>
					</label>
					<label class="ct-field">
						<span class="ct-label">作用域</span>
						<select v-model="slotForm.scope" class="ct-input">
							<option value="product">产品页</option>
							<option value="category">分类页</option>
							<option value="global">全站</option>
						</select>
					</label>
					<label class="ct-field">
						<span class="ct-label">目标 ID</span>
						<input v-model="slotForm.target_id" class="ct-input" placeholder="留空 = 所有产品 / 全站" />
					</label>
					<label class="ct-field">
						<span class="ct-label">展示方式</span>
						<select v-model="slotForm.display_mode" class="ct-input">
							<option value="section">独立区块</option>
							<option value="tab">标签页</option>
							<option value="accordion">折叠区块</option>
							<option value="sidebar">侧边栏</option>
						</select>
					</label>
					<label class="ct-field">
						<span class="ct-label">排序</span>
						<input v-model.number="slotForm.position" class="ct-input" type="number" />
					</label>
					<label class="ct-field">
						<span class="ct-label">前台标题</span>
						<input v-model="slotForm.label" class="ct-input" placeholder="例如：产品问答" />
					</label>
					<label class="ct-field ct-field-full">
						<span class="ct-label">多语言标题 JSON（可选）</span>
						<textarea
							v-model="slotForm.label_i18n_text"
							class="ct-input ct-textarea"
							rows="5"
							placeholder='{"sl":"Vprašanja in odgovori","hu":"Kérdések és válaszok"}'
						></textarea>
						<span class="ct-hint">语言代码：sl / sk / pl / hu / hr / cs / de / fr / es / it / pt / ro / bg / en / ja。只填需要的语言，其余回退到上面的「前台标题」。</span>
					</label>
				</div>
				<div class="ct-switches">
					<label class="ct-switch"><input v-model="slotForm.enabled" type="checkbox" /><span>启用</span></label>
				</div>
				<div class="ct-dialog-actions">
					<button type="button" class="ct-btn" @click="slotDialogOpen = false">取消</button>
					<button type="button" class="ct-btn ct-btn-primary" :disabled="slotSaving" @click="saveSlot">
						{{ slotSaving ? '保存中…' : '保存' }}
					</button>
				</div>
			</div>
		</div>

		<!-- 添加字段 -->
		<div v-if="pickerOpen" class="ct-overlay" @click.self="pickerOpen = false">
			<div class="ct-dialog lg">
				<div class="ct-dialog-head">
					<h3 class="ct-dialog-title">添加字段</h3>
					<input v-model="fieldSearch" class="ct-search" placeholder="搜索字段名 / 标识 / 类型…" />
				</div>
				<div class="ct-picker-list">
					<label v-for="f in pickerFields" :key="f.id" class="ct-pick">
						<input v-model="picked" type="checkbox" :value="f.id" />
						<span class="ct-pick-name">{{ f.label }} <code>{{ f.key }}</code></span>
						<span class="ct-tag">{{ f.field_type }}</span>
					</label>
					<p v-if="!pickerFields.length" class="ct-empty">没有可添加的字段</p>
				</div>
				<div class="ct-dialog-actions">
					<span class="ct-muted">已选 {{ picked.length }} 个</span>
					<button type="button" class="ct-btn" @click="pickerOpen = false">取消</button>
					<button type="button" class="ct-btn ct-btn-primary" :disabled="!picked.length || adding" @click="addPicked">
						{{ adding ? '添加中…' : '添加' }}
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
			types: [],
			fields: [],
			bindings: [],
			sites: [],
			slots: [],
			siteDialogOpen: false,
			siteFormOpen: false,
			siteSaving: false,
			siteForm: { id: null, key: '', name: '', domain: '', enabled: true },
			selectedId: null,
			deleteImpact: null,
			deleteImpactLoading: false,
			deleting: false,
			typeSearch: '',
			fieldSearch: '',
			form: { name: '', key: '', enabled: true, onePerUserProduct: false },
			saving: false,
			savedNote: '',
			newTypeOpen: false,
			newType: { name: '', key: '' },
			creating: false,
			pickerOpen: false,
			picked: [],
			adding: false,
			loading: false,
			slotDialogOpen: false,
			slotSaving: false,
			slotForm: {
				id: null,
				site_key: '24kvape',
				scope: 'product',
				target_id: '',
				display_mode: 'section',
				position: 10,
				label: '',
				label_i18n_text: '{}',
				enabled: true,
			},
		};
	},
	computed: {
		filteredTypes() {
			const q = this.typeSearch.trim().toLowerCase();
			const list = [...this.types].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
			if (!q) return list;
			return list.filter((t) => `${t.name} ${t.key}`.toLowerCase().includes(q));
		},
		selected() {
			return this.types.find((t) => t.id === this.selectedId) || null;
		},
		boundFields() {
			if (!this.selectedId) return [];
			return this.bindings
				.filter((b) => b.type_id === this.selectedId)
				.slice()
				.sort((a, b) => (a.position || 0) - (b.position || 0))
				.map((bind) => ({ bind, field: this.fields.find((f) => f.id === bind.field_id) }))
				.filter((row) => row.field);
		},
		selectedSlots() {
			return this.slots
				.filter((slot) => slot.type_id === this.selectedId)
				.slice()
				.sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0));
		},
		siteOptions() {
			const list = (this.sites || [])
				.slice()
				.sort((a, b) => {
					if (a.key === '24kvape') return -1;
					if (b.key === '24kvape') return 1;
					return String(a.key).localeCompare(String(b.key));
				})
				.map((site) => ({
					value: site.key,
					text: site.name ? `${site.name} (${site.key})` : site.key,
				}));
			if (!list.some((site) => site.value === this.slotForm.site_key)) {
				list.unshift({ value: this.slotForm.site_key || '24kvape', text: this.slotForm.site_key || '24kvape' });
			}
			return list;
		},
		pickerFields() {
			const bound = new Set(this.bindings.filter((b) => b.type_id === this.selectedId).map((b) => b.field_id));
			const q = this.fieldSearch.trim().toLowerCase();
			return this.fields
				.filter((f) => !bound.has(f.id))
				.filter((f) => !q || `${f.label} ${f.key} ${f.field_type}`.toLowerCase().includes(q))
				.slice()
				.sort((a, b) => (a.label || '').localeCompare(b.label || ''));
		},
	},
	async mounted() {
		await this.loadAll();
	},
	methods: {
		async loadAll() {
			this.loading = true;
			try {
				const [types, fields, bindings, sites, slots] = await Promise.all([
					this.api.get('/items/content_types', { params: { limit: -1 } }),
					this.api.get('/items/content_fields', { params: { limit: -1 } }),
					this.api.get('/items/content_type_fields', { params: { limit: -1 } }),
					this.api.get('/items/sites', { params: { limit: -1, fields: 'id,key,name,domain,enabled' } }),
					this.api.get('/items/content_slots', { params: { limit: -1 } }),
				]);
				this.types = types.data.data || [];
				this.fields = fields.data.data || [];
				this.bindings = bindings.data.data || [];
				this.sites = sites.data.data || [];
				this.slots = slots.data.data || [];
				if (!this.selectedId && this.types.length) this.selectType(this.types[0]);
			} finally {
				this.loading = false;
			}
		},
		async reloadBindings() {
			const { data } = await this.api.get('/items/content_type_fields', { params: { limit: -1 } });
			this.bindings = data.data || [];
		},
		async reloadTypes() {
			const { data } = await this.api.get('/items/content_types', { params: { limit: -1 } });
			this.types = data.data || [];
		},
		boundOf(typeId) {
			return this.bindings.filter((b) => b.type_id === typeId);
		},
		selectType(t) {
			this.selectedId = t.id;
			const settings = this.settingsObject(t.settings);
			this.form = {
				name: t.name || '',
				key: t.key || '',
				enabled: t.enabled !== false,
				onePerUserProduct: settings.onePerUserProduct === true,
			};
			this.savedNote = '';
			this.deleteImpact = null;
			void this.loadTypeImpact(t.id);
		},
		async loadTypeImpact(typeId) {
			this.deleteImpactLoading = true;
			try {
				const { data } = await this.api.get(`/public-api/content/admin/types/${typeId}/delete-impact`);
				if (this.selectedId === typeId) this.deleteImpact = data || null;
			} catch {
				if (this.selectedId === typeId) this.deleteImpact = null;
			} finally {
				this.deleteImpactLoading = false;
			}
		},
		async removeType() {
			if (!this.selected || !this.deleteImpact || this.deleteImpact.blocked) return;
			const counts = this.deleteImpact.counts || {};
			const label = `${this.selected.name || ''} (${this.selected.key || ''})`;
			const message = `删除内容类型「${label}」？\n` +
				`将清理 ${counts.slots || 0} 个内容位、${counts.aiJobs || 0} 个 AI 任务、${counts.bindings || 0} 个字段绑定；` +
				`字段定义本身会保留。删除后不可恢复。`;
			if (!confirm(message)) return;
			this.deleting = true;
			try {
				await this.api.delete(`/public-api/content/admin/types/${this.selected.id}`);
				this.selectedId = null;
				this.deleteImpact = null;
				await this.loadAll();
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.deleting = false;
			}
		},
		openNewType() {
			this.newType = { name: '', key: '' };
			this.newTypeOpen = true;
		},
		async createType() {
			if (!this.newType.name.trim() || !this.newType.key.trim()) return;
			this.creating = true;
			try {
				const { data } = await this.api.post('/items/content_types', {
					name: this.newType.name.trim(),
					key: this.newType.key.trim(),
					site_key: null,
					enabled: true,
					settings: { onePerUserProduct: false },
					domains: [],
				});
				this.newTypeOpen = false;
				await this.reloadTypes();
				const newId = data?.data?.id;
				const accountField = this.fields.find((f) => f.key === 'account');
				if (newId && accountField) {
					try {
						await this.api.post('/items/content_type_fields', {
							type_id: newId,
							field_id: accountField.id,
							position: 1,
						});
					} catch {
						// 服务端 hook 可能已自动绑定
					}
				}
				await this.reloadBindings();
				if (newId) this.selectType(this.types.find((t) => t.id === newId) || this.types[0]);
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.creating = false;
			}
		},
		settingsObject(value) {
			if (value && typeof value === 'object' && !Array.isArray(value)) return { ...value };
			if (typeof value === 'string') {
				try {
					const parsed = JSON.parse(value || '{}');
					return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
				} catch {
					return {};
				}
			}
			return {};
		},
		typeOnePerProduct(t) {
			return this.settingsObject(t?.settings).onePerUserProduct === true;
		},
		async saveType() {
			if (!this.selected) return;
			this.saving = true;
			this.savedNote = '';
			try {
				await this.api.patch(`/items/content_types/${this.selected.id}`, {
					name: this.form.name.trim(),
					key: this.form.key.trim(),
					enabled: this.form.enabled,
					settings: {
						...this.settingsObject(this.selected.settings),
						onePerUserProduct: this.form.onePerUserProduct === true,
					},
				});
				await this.reloadTypes();
				this.savedNote = '已保存';
				setTimeout(() => { this.savedNote = ''; }, 1500);
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.saving = false;
			}
		},
		openPicker() {
			this.picked = [];
			this.fieldSearch = '';
			this.pickerOpen = true;
		},
		async addPicked() {
			if (!this.selectedId || !this.picked.length) return;
			this.adding = true;
			try {
				let pos = this.boundFields.reduce((max, row) => Math.max(max, Number(row.bind.position) || 0), 0);
				for (const fieldId of this.picked) {
					pos += 1;
					await this.api.post('/items/content_type_fields', {
						type_id: this.selectedId,
						field_id: fieldId,
						position: pos,
					});
				}
				this.pickerOpen = false;
				this.picked = [];
				await this.reloadBindings();
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.adding = false;
			}
		},
		async removeBind(row) {
			if (!confirm(`从该类型移除字段「${row.field.label}」？`)) return;
			try {
				await this.api.delete(`/items/content_type_fields/${row.bind.id}`);
				await this.reloadBindings();
			} catch (error) {
				alert(this.err(error));
			}
		},
		async moveBind(row, dir) {
			const list = this.boundFields;
			const idx = list.findIndex((r) => r.bind.id === row.bind.id);
			const other = list[idx + dir];
			if (!other) return;
			try {
				await this.api.patch(`/items/content_type_fields/${row.bind.id}`, {
					position: other.bind.position,
				});
				await this.api.patch(`/items/content_type_fields/${other.bind.id}`, {
					position: row.bind.position,
				});
				await this.reloadBindings();
			} catch (error) {
				alert(this.err(error));
			}
		},
		openSiteDialog() {
			this.siteFormOpen = false;
			this.siteDialogOpen = true;
		},
		openSiteForm(site = null) {
			this.siteForm = site
				? {
						id: site.id,
						key: site.key || '',
						name: site.name || '',
						domain: site.domain || '',
						enabled: site.enabled !== false,
					}
				: { id: null, key: '', name: '', domain: '', enabled: true };
			this.siteFormOpen = true;
		},
		async reloadSites() {
			const { data } = await this.api.get('/items/sites', {
				params: { limit: -1, fields: 'id,key,name,domain,enabled' },
			});
			this.sites = data.data || [];
		},
		async saveSite() {
			if (!this.siteForm.key.trim() || !this.siteForm.name.trim()) {
				alert('站点 Key 和站点名必填');
				return;
			}
			this.siteSaving = true;
			try {
				const payload = {
					key: this.siteForm.key.trim(),
					name: this.siteForm.name.trim(),
					domain: this.siteForm.domain.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '') || null,
					enabled: Boolean(this.siteForm.enabled),
				};
				if (this.siteForm.id) {
					await this.api.patch(`/items/sites/${this.siteForm.id}`, payload);
				} else {
					await this.api.post('/items/sites', payload);
				}
				this.siteFormOpen = false;
				await this.reloadSites();
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.siteSaving = false;
			}
		},
		scopeLabel(scope) {
			return { product: '产品页', category: '分类页', global: '全站' }[scope] || scope || '产品页';
		},
		displayModeLabel(mode) {
			return { tab: '标签页', section: '独立区块', accordion: '折叠区块', sidebar: '侧边栏' }[mode] || mode || '独立区块';
		},
		slotI18nSummary(slot) {
			const map = slot && slot.label_i18n;
			if (!map || typeof map !== 'object') return '';
			const pairs = Object.entries(map).filter(([, value]) => String(value || '').trim());
			if (!pairs.length) return '';
			return pairs.slice(0, 3).map(([lang, value]) => `${lang}: ${value}`).join(' · ')
				+ (pairs.length > 3 ? ` … +${pairs.length - 3}` : '');
		},
		async reloadSlots() {
			const { data } = await this.api.get('/items/content_slots', { params: { limit: -1 } });
			this.slots = data.data || [];
		},
		openSlotDialog(slot = null) {
			if (slot) {
				this.slotForm = {
					id: slot.id,
					site_key: slot.site_key || '24kvape',
					scope: slot.scope || 'product',
					target_id: slot.target_id || '',
					display_mode: slot.display_mode || 'section',
					position: Number(slot.position) || 0,
					label: slot.label || '',
					label_i18n_text: JSON.stringify(slot.label_i18n && typeof slot.label_i18n === 'object' ? slot.label_i18n : {}, null, 2),
					enabled: slot.enabled !== false,
				};
			} else {
				const fallbackSite =
					this.selectedSlots[0]?.site_key ||
					this.sites.find((site) => site.key === '24kvape')?.key ||
					this.sites[0]?.key ||
					'24kvape';
				this.slotForm = {
					id: null,
					site_key: fallbackSite,
					scope: this.selected?.scope || 'product',
					target_id: '',
					display_mode: 'section',
					position: 10,
					label: this.form.name || '',
					label_i18n_text: '{}',
					enabled: true,
				};
			}
			this.slotDialogOpen = true;
		},
		async saveSlot() {
			if (!this.selectedId || !this.slotForm.site_key) return;
			let labelI18n = {};
			const text = String(this.slotForm.label_i18n_text || '').trim();
			if (text) {
				try {
					const parsed = JSON.parse(text);
					if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
						throw new Error('必须是 JSON 对象');
					}
					labelI18n = parsed;
				} catch (error) {
					alert('多语言标题 JSON 格式错误：' + (error?.message || '请检查'));
					return;
				}
			}
			this.slotSaving = true;
			try {
				const payload = {
					site_key: this.slotForm.site_key,
					scope: this.slotForm.scope || 'product',
					target_id: String(this.slotForm.target_id || '').trim() || null,
					type_id: this.selectedId,
					label: String(this.slotForm.label || '').trim() || null,
					label_i18n: labelI18n,
					position: Number(this.slotForm.position) || 0,
					display_mode: this.slotForm.display_mode || 'section',
					enabled: Boolean(this.slotForm.enabled),
				};
				if (this.slotForm.id) {
					await this.api.patch(`/items/content_slots/${this.slotForm.id}`, payload);
				} else {
					await this.api.post('/items/content_slots', payload);
				}
				this.slotDialogOpen = false;
				await this.reloadSlots();
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.slotSaving = false;
			}
		},
		async removeSlot(slot) {
			if (!slot || !confirm(`删除内容位「${slot.label || slot.site_key}」？前台将不再显示这个类型。`)) return;
			try {
				await this.api.delete(`/items/content_slots/${slot.id}`);
				await this.reloadSlots();
			} catch (error) {
				alert(this.err(error));
			}
		},
		err(error) {
			return error?.response?.data?.errors?.[0]?.message || error?.message || '操作失败';
		},
	},
};
</script>

<style scoped>
.ct-page {
	max-width: 1280px;
	margin: 0 auto;
	padding: 28px 32px 60px;
}
.ct-head { margin-bottom: 22px; }
.ct-title { margin: 0 0 6px; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
.ct-sub { margin: 0; color: var(--theme--foreground-subdued); font-size: 13px; line-height: 1.6; }
.ct-sub.small { font-size: 12px; margin-top: 2px; }
.ct-grid { display: grid; grid-template-columns: 330px minmax(0, 1fr); gap: 20px; align-items: start; }

.ct-side {
	background: var(--theme--background-subdued);
	border: 1px solid var(--theme--border-color);
	border-radius: 16px;
	padding: 14px;
	position: sticky;
	top: 0;
}
.ct-side-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.ct-side-title { font-size: 13px; font-weight: 600; }
.ct-count { color: var(--theme--foreground-subdued); font-weight: 500; margin-left: 4px; }
.ct-search {
	width: 100%;
	box-sizing: border-box;
	height: 38px;
	margin-bottom: 10px;
	padding: 0 12px;
	border-radius: 10px;
	border: 1px solid var(--theme--border-color);
	background: var(--theme--background);
	color: var(--theme--foreground);
	font-size: 13px;
	outline: none;
}
.ct-search:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.ct-types { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; max-height: 60vh; overflow: auto; }
.ct-types li {
	padding: 10px 12px;
	border-radius: 12px;
	border: 1px solid transparent;
	background: var(--theme--background);
	cursor: pointer;
	transition: border-color .15s ease, background .15s ease;
}
.ct-types li:hover { border-color: var(--theme--border-normal); }
.ct-types li.active { border-color: var(--theme--primary); background: color-mix(in srgb, var(--theme--primary) 12%, var(--theme--background)); }
.ct-type-name { font-size: 14px; font-weight: 600; margin-bottom: 6px; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.ct-key { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; font-weight: 500; color: var(--theme--foreground-subdued); }
.ct-key.lg { font-size: 12px; }
.ct-type-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11px; }
.ct-badge { padding: 2px 7px; border-radius: 999px; font-size: 11px; line-height: 1.4; }
.ct-badge.ok { color: #22c55e; background: rgba(34, 197, 94, .14); }
.ct-badge.off { color: #9ca3af; background: rgba(156, 163, 175, .15); }
.ct-badge.warn { color: #f59e0b; background: rgba(245, 158, 11, .15); }
.ct-muted { color: var(--theme--foreground-subdued); }

.ct-main { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.ct-card {
	background: var(--theme--background-subdued);
	border: 1px solid var(--theme--border-color);
	border-radius: 16px;
	padding: 18px;
}
.ct-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.ct-card-title-wrap { min-width: 0; }
.ct-card-title { margin: 0; font-size: 17px; font-weight: 650; }
.ct-card-actions { display: flex; align-items: center; gap: 8px; }
.ct-btn-danger { border-color: rgba(239,68,68,.45); color: #ef4444; }
.ct-btn-danger:hover:not(:disabled) { border-color: #ef4444; background: rgba(239,68,68,.08); }
.ct-btn:disabled { opacity: .45; cursor: not-allowed; }
.ct-delete-reason { margin: 8px 0 0; padding: 8px 10px; border-radius: 8px; background: rgba(239,68,68,.08); color: #fca5a5; font-size: 12px; line-height: 1.5; }
.ct-form { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.ct-field { display: flex; flex-direction: column; gap: 6px; }
.ct-label { font-size: 12px; font-weight: 600; color: var(--theme--foreground-subdued); }
.ct-input {
	height: 40px;
	padding: 0 12px;
	border-radius: 10px;
	border: 1px solid var(--theme--border-color);
	background: var(--theme--background);
	color: var(--theme--foreground);
	font-size: 14px;
	outline: none;
}
.ct-input:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.ct-hint { font-size: 11px; color: var(--theme--foreground-subdued); }
.ct-switches { display: flex; gap: 22px; margin-top: 14px; }
.ct-switch { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; }
.ct-switch input { width: 16px; height: 16px; accent-color: var(--theme--primary); }
.ct-saved { color: #22c55e; font-size: 12px; margin: 10px 0 0; }

.ct-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
	height: 36px;
	padding: 0 14px;
	border-radius: 10px;
	border: 1px solid var(--theme--border-normal);
	background: transparent;
	color: var(--theme--foreground);
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	white-space: nowrap;
}
.ct-btn:hover { border-color: var(--theme--primary); color: var(--theme--primary); }
.ct-btn:disabled { opacity: .5; cursor: not-allowed; }
.ct-btn-primary { border-color: transparent; background: var(--theme--primary); color: #fff; }
.ct-btn-primary:hover { color: #fff; filter: brightness(1.08); }

.ct-fields { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.ct-fields li {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 12px 14px;
	border-radius: 12px;
	border: 1px solid var(--theme--border-color);
	background: var(--theme--background);
	transition: border-color .15s ease;
}
.ct-fields li:hover { border-color: var(--theme--primary); }
.ct-handle { color: var(--theme--foreground-subdued); font-size: 14px; cursor: default; }
.ct-field-info { flex: 1; min-width: 0; }
.ct-field-label { font-size: 14px; font-weight: 600; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.ct-field-label code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: var(--theme--foreground-subdued); }
.ct-tags { display: flex; gap: 6px; margin-top: 5px; flex-wrap: wrap; }
.ct-tag { padding: 1px 7px; border-radius: 999px; font-size: 11px; background: var(--theme--background-subdued); color: var(--theme--foreground-subdued); border: 1px solid var(--theme--border-color); }
.ct-tag.req { color: #f59e0b; border-color: rgba(245, 158, 11, .3); }
.ct-tag.ai { color: #a78bfa; border-color: rgba(167, 139, 250, .3); }
.ct-row-actions { display: flex; gap: 6px; }
.ct-row-actions button {
	height: 28px;
	min-width: 28px;
	padding: 0 8px;
	border-radius: 8px;
	border: 1px solid var(--theme--border-color);
	background: transparent;
	color: var(--theme--foreground-subdued);
	font-size: 12px;
	cursor: pointer;
}
.ct-row-actions button:hover { color: var(--theme--foreground); border-color: var(--theme--foreground-subdued); }
.ct-row-actions button.danger:hover { color: #ef4444; border-color: rgba(239, 68, 68, .5); }
.ct-row-actions button:disabled { opacity: .3; cursor: default; }

.ct-empty { padding: 26px 14px; text-align: center; color: var(--theme--foreground-subdued); font-size: 13px; }
.ct-empty-side { padding: 16px 4px; }
.ct-placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 220px; gap: 6px; }
.ct-placeholder-title { font-size: 15px; font-weight: 600; }

.ct-overlay {
	position: fixed;
	inset: 0;
	z-index: 100;
	background: rgba(0, 0, 0, .55);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 24px;
}
.ct-dialog {
	width: min(460px, 100%);
	background: var(--theme--background);
	border: 1px solid var(--theme--border-color);
	border-radius: 16px;
	padding: 20px;
	display: flex;
	flex-direction: column;
	gap: 14px;
	box-shadow: 0 24px 60px rgba(0, 0, 0, .5);
}
.ct-dialog.lg { width: min(620px, 100%); }
.ct-dialog-title { margin: 0; font-size: 17px; font-weight: 650; }
.ct-dialog-actions { display: flex; justify-content: flex-end; align-items: center; gap: 10px; }
.ct-dialog-actions .ct-muted { margin-right: auto; font-size: 12px; }
.ct-dialog-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.ct-dialog-head .ct-search { margin: 0; max-width: 260px; }
.ct-picker-list { display: flex; flex-direction: column; gap: 6px; max-height: 50vh; overflow: auto; }
.ct-pick { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 10px; cursor: pointer; }
.ct-pick:hover { background: var(--theme--background-subdued); }
.ct-pick input { width: 16px; height: 16px; accent-color: var(--theme--primary); }
.ct-pick-name { flex: 1; font-size: 13px; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.ct-pick-name code { font-size: 11px; color: var(--theme--foreground-subdued); }
.ct-field-full { grid-column: 1 / -1; }
.ct-sites { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; max-height: 40vh; overflow: auto; }
.ct-sites li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid var(--theme--border-color); border-radius: 10px; background: var(--theme--background); }
.ct-sites li > div { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; font-size: 13px; min-width: 0; }
.ct-sites code { font-size: 11px; color: var(--theme--foreground-subdued); }
.ct-site-form { padding: 12px; border: 1px solid var(--theme--border-color); border-radius: 12px; background: var(--theme--background); margin-bottom: 12px; }
.ct-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.ct-textarea { height: auto; min-height: 108px; padding: 10px 12px; line-height: 1.55; resize: vertical; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.ct-tag.off { color: #9ca3af; }
.ct-i18n-summary { margin-top: 6px; font-size: 11px; line-height: 1.5; color: var(--theme--foreground-subdued); word-break: break-word; }
.ct-slots .ct-handle { color: var(--theme--primary); }
@media (max-width: 900px) {
	.ct-grid { grid-template-columns: 1fr; }
	.ct-form { grid-template-columns: 1fr; }
}
</style>
