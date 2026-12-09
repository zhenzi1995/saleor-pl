<template>
	<div class="cm-page">
		<div class="cm-header">
			<div>
				<h1 class="cm-title">AI 生成</h1>
				<p class="cm-subtitle">
					只配置 AI 任务：选内容类型 → 给「允许 AI」字段写提示词 → 定时/手动跑。
					类型/字段在「扩展信息」；媒体/文本在「文件内容」；成败日志在「系统配置 → AI日志」；草稿发布在「内容列表」。
				</p>
			</div>
			<div class="cm-header-actions">
				<v-button secondary :loading="loading" @click="reloadAll">
					<v-icon name="refresh" small left />刷新
				</v-button>
			</div>
		</div>

				<v-notice v-if="error" type="danger">{{ error }}</v-notice>
				<v-notice v-if="!types.length && !loading" type="warning">
					还没有内容类型。请先到「扩展信息 → 内容类型 / 内容字段」创建，并给需要 AI 的字段勾选「允许 AI 生成」。
				</v-notice>

				<!-- 类型/字段新建已挪到扩展信息；本页只做 AI 任务 -->
				<section v-if="false" class="cm-section" id="sec-types"></section>
				<section v-if="false" class="cm-section" id="sec-fields"></section>
				<section v-if="false" class="cm-section" id="sec-entries">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">内容条目</h2>
					<span class="cm-muted">
						{{ selectedType ? selectedType.name + ' · ' + selectedType.key : '先在上方选一个内容类型' }}
					</span>
				</div>
				<div class="cm-section-actions">
					<v-button secondary :loading="entriesLoading" @click="loadEntries">
						<v-icon name="refresh" small left />刷新
					</v-button>
					<v-button :disabled="!selectedType" @click="openCreateEntry">
						<v-icon name="add" small left />新建条目
					</v-button>
				</div>
			</div>

			<div class="cm-table-wrap">
				<table class="cm-table">
					<thead>
						<tr>
							<th>状态</th>
							<th>作者</th>
							<th>产品</th>
							<th>语言</th>
							<th>数据</th>
							<th>创建 / 发布</th>
							<th class="cm-col-actions">操作</th>
						</tr>
					</thead>
					<tbody>
						<tr v-if="!selectedType">
							<td colspan="7" class="cm-empty">先选择一个内容类型</td>
						</tr>
						<tr v-else-if="!entries.length">
							<td colspan="7" class="cm-empty">还没有内容条目；可用 AI 草稿或 Directus 原生表单创建</td>
						</tr>
						<template v-else>
							<tr v-for="row in entries" :key="row.id">
								<td>
									<span :class="['cm-status', `cm-status--${row.status || 'draft'}`]">
										{{ entryStatusLabel(row.status) }}
									</span>
								</td>
								<td>{{ row.author_name || '—' }}</td>
								<td>{{ row.product_sku || '全站' }}</td>
								<td>{{ row.locale || '—' }}</td>
								<td class="cm-entry-preview">{{ entryPreview(row.data) }}</td>
								<td>
									{{ formatDate(row.date_created) }}
									<div v-if="row.published_at" class="cm-muted">发布 {{ formatDate(row.published_at) }}</div>
									<div v-if="row.publish_at" class="cm-muted">计划 {{ formatDate(row.publish_at) }}</div>
								</td>
								<td class="cm-col-actions">
									<button type="button" class="cm-act" title="预览" @click="previewEntry(row)">
										<v-icon name="visibility" small />
									</button>
									<button type="button" class="cm-act" title="编辑" @click="openEditEntry(row)">
										<v-icon name="edit" small />
									</button>
									<button type="button" class="cm-act cm-act-danger" title="删除" @click="removeEntry(row)">
										<v-icon name="delete" small />
									</button>
								</td>
							</tr>
						</template>
					</tbody>
				</table>
			</div>
		</section>

				<section v-if="false" class="cm-section" id="sec-slots">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">内容位</h2>
					<span class="cm-muted">按 position 渲染；product=产品 SKU，category=分类 slug，global=首页</span>
				</div>
				<v-button :disabled="!siteKey || !sites.length || !types.length" @click="openCreateSlot">
					<v-icon name="add" small left />新建内容位
				</v-button>
			</div>

			<div class="cm-table-wrap">
				<table class="cm-table">
					<thead>
						<tr>
							<th>position</th>
							<th>内容类型</th>
							<th>Scope</th>
							<th>目标</th>
							<th>标题</th>
							<th>展示</th>
							<th>状态</th>
							<th class="cm-col-actions">操作</th>
						</tr>
					</thead>
					<tbody>
						<tr v-if="!slots.length">
							<td colspan="8" class="cm-empty">还没有内容位</td>
						</tr>
						<template v-else>
							<tr v-for="row in slots" :key="row.id">
							<td>{{ row.position }}</td>
							<td>{{ typeName(row.type_id) }}</td>
							<td>{{ row.scope }}</td>
							<td><code>{{ row.target_id || '全站' }}</code></td>
							<td>{{ row.label || '—' }}</td>
							<td>{{ row.display_mode }}</td>
							<td>
								<span :class="row.enabled ? 'cm-on' : 'cm-off'">
									{{ row.enabled ? '启用' : '停用' }}
								</span>
							</td>
							<td class="cm-col-actions">
								<button type="button" class="cm-act" title="编辑" @click="openEditSlot(row)">
									<v-icon name="edit" small />
								</button>
								<button type="button" class="cm-act cm-act-danger" title="删除" @click="removeSlot(row)">
									<v-icon name="delete" small />
								</button>
							</td>
							</tr>
						</template>
					</tbody>
				</table>
			</div>
		</section>

				<section v-if="false" class="cm-section" id="sec-taxonomy">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">分类 / 标签</h2>
					<span class="cm-muted">按站点隔离；分类支持树形，标签扁平</span>
				</div>
				<div class="cm-section-actions">
					<v-button secondary @click="openCategoryDialog()">
						<v-icon name="add" small left />新建分类
					</v-button>
					<v-button secondary @click="openTagDialog()">
						<v-icon name="add" small left />新建标签
					</v-button>
				</div>
			</div>
			<div class="cm-taxonomy-grid">
				<div class="cm-taxonomy-card">
					<h3>分类树</h3>
					<table class="cm-table">
						<thead><tr><th>名称</th><th>Slug</th><th>排序</th><th>状态</th><th class="cm-col-actions">操作</th></tr></thead>
						<tbody>
							<tr v-if="!categories.length"><td colspan="5" class="cm-empty">还没有分类</td></tr>
							<tr v-for="row in categories" :key="row.id">
								<td>{{ categoryDepth(row) }}{{ row.name }}</td>
								<td><code>{{ row.slug }}</code></td>
								<td>{{ row.position }}</td>
								<td><span :class="row.enabled ? 'cm-on' : 'cm-off'">{{ row.enabled ? '启用' : '停用' }}</span></td>
								<td class="cm-col-actions">
									<button type="button" class="cm-act" title="编辑" @click="openCategoryDialog(row)"><v-icon name="edit" small /></button>
									<button type="button" class="cm-act cm-act-danger" title="删除" @click="removeCategory(row)"><v-icon name="delete" small /></button>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
				<div class="cm-taxonomy-card">
					<h3>标签库</h3>
					<table class="cm-table">
						<thead><tr><th>名称</th><th>Slug</th><th>状态</th><th class="cm-col-actions">操作</th></tr></thead>
						<tbody>
							<tr v-if="!tags.length"><td colspan="4" class="cm-empty">还没有标签</td></tr>
							<tr v-for="row in tags" :key="row.id">
								<td>{{ row.name }}</td>
								<td><code>{{ row.slug }}</code></td>
								<td><span :class="row.enabled ? 'cm-on' : 'cm-off'">{{ row.enabled ? '启用' : '停用' }}</span></td>
								<td class="cm-col-actions">
									<button type="button" class="cm-act" title="编辑" @click="openTagDialog(row)"><v-icon name="edit" small /></button>
									<button type="button" class="cm-act cm-act-danger" title="删除" @click="removeTag(row)"><v-icon name="delete" small /></button>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
		</section>

				<section v-if="false" class="cm-section" id="sec-api-keys">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">第三方 API Keys</h2>
					<span class="cm-muted">外部系统用 X-API-Key 提交；Key 只显示一次</span>
				</div>
				<div class="cm-section-actions">
					<v-button :disabled="!siteKey" @click="openApiKeyDialog">
						<v-icon name="key" small left />新建 API Key
					</v-button>
				</div>
			</div>
			<div class="cm-table-wrap">
				<table class="cm-table">
					<thead><tr><th>名称</th><th>前缀</th><th>Scopes</th><th>类型白名单</th><th>状态</th><th>最后使用</th><th class="cm-col-actions">操作</th></tr></thead>
					<tbody>
						<tr v-if="!apiKeys.length"><td colspan="7" class="cm-empty">还没有 API Key</td></tr>
						<tr v-for="row in apiKeys" :key="row.id">
							<td>{{ row.name }}</td>
							<td><code>{{ row.key_prefix }}…</code></td>
							<td>{{ Array.isArray(row.scopes) ? row.scopes.join(', ') : row.scopes }}</td>
							<td>{{ Array.isArray(row.type_keys) && row.type_keys.length ? row.type_keys.join(', ') : '全部允许' }}</td>
							<td><span :class="row.enabled ? 'cm-on' : 'cm-off'">{{ row.enabled ? '启用' : '停用' }}</span></td>
							<td>{{ formatDate(row.last_used_at) }}</td>
							<td class="cm-col-actions">
								<button type="button" class="cm-act" title="启用/停用" @click="toggleApiKey(row)"><v-icon name="toggle_on" small /></button>
								<button type="button" class="cm-act cm-act-danger" title="删除" @click="removeApiKey(row)"><v-icon name="delete" small /></button>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</section>

				<section v-if="false" class="cm-section" id="sec-media">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">媒体库</h2>
					<span class="cm-muted">按文件夹管理素材图；AI 工作流可从指定文件夹随机抽图</span>
				</div>
				<div class="cm-section-actions">
					<v-input v-model="mediaFolder" placeholder="/covers" style="max-width:160px" />
					<label class="cm-media-upload">
						上传到此文件夹
						<input type="file" accept="image/*" @change="uploadMediaToLibrary" />
					</label>
					<v-button secondary :disabled="!siteKey" @click="loadLibraryMedia">刷新</v-button>
				</div>
			</div>
			<div class="cm-media-toolbar" style="margin-bottom:12px">
				<span class="cm-muted">文件夹：</span>
				<button
					v-for="folder in mediaFolders"
					:key="folder"
					type="button"
					class="cm-act"
					:class="{ 'cm-on': mediaFolder === folder }"
					@click="mediaFolder = folder; loadLibraryMedia()"
				>{{ folder }}</button>
			</div>
			<div class="cm-media-grid">
				<div v-for="item in libraryMediaItems" :key="item.id" class="cm-media-item">
					<img :src="item.url" :alt="item.title || ''" loading="lazy" />
					<span>{{ item.title || item.url }}</span>
				</div>
				<div v-if="!libraryMediaItems.length" class="cm-empty">此文件夹还没有媒体</div>
			</div>
		</section>

				<section v-if="false" class="cm-section" id="sec-texts">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">文本库</h2>
					<span class="cm-muted">纯数据库素材（账号名等）；不对公开 API 开放；AI「账号」字段从此抽样</span>
				</div>
				<div class="cm-section-actions">
					<v-button :disabled="!siteKey" @click="openTextDialog()">
						<v-icon name="add" small left />新建文本
					</v-button>
					<v-button secondary :disabled="!siteKey" @click="loadTexts">刷新</v-button>
				</div>
			</div>
			<div class="cm-media-toolbar" style="margin-bottom:12px">
				<span class="cm-muted">文件夹：</span>
				<button
					v-for="folder in textFolders"
					:key="'t'+folder"
					type="button"
					class="cm-act"
					:class="{ 'cm-on': textFolder === folder }"
					@click="textFolder = folder; loadTexts()"
				>{{ folder }}</button>
			</div>
			<div class="cm-table-wrap">
				<table class="cm-table">
					<thead>
						<tr>
							<th>文件夹</th>
							<th>标题</th>
							<th>预览</th>
							<th>状态</th>
							<th class="cm-col-actions">操作</th>
						</tr>
					</thead>
					<tbody>
						<tr v-if="!textItems.length"><td colspan="5" class="cm-empty">还没有文本素材</td></tr>
						<tr v-for="row in textItems" :key="row.id">
							<td><code>{{ row.folder || '/' }}</code></td>
							<td>{{ row.title || '—' }}</td>
							<td class="cm-entry-preview">{{ String(row.body || '').slice(0, 80) }}</td>
							<td><span :class="row.enabled ? 'cm-on' : 'cm-off'">{{ row.enabled ? '启用' : '停用' }}</span></td>
							<td class="cm-col-actions">
								<button type="button" class="cm-act" title="编辑" @click="openTextDialog(row)"><v-icon name="edit" small /></button>
								<button type="button" class="cm-act cm-act-danger" title="删除" @click="removeText(row)"><v-icon name="delete" small /></button>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</section>

				<section class="cm-section" id="sec-ai-workflow">
			<div class="cm-section-head">
				<div>
					<h2 class="cm-section-title">AI 任务</h2>
					<span class="cm-muted">
						不绑站/渠。配<strong>数据接口</strong>（定时拉产品 JSON）+ 提示词标签（如
						<code v-pre>{{title}}</code> <code v-pre>{{language}}</code>）。
						账号/媒体/时间走文本库与媒体库。结果写<strong>草稿</strong>，去「内容列表」发布；日志在「系统配置 → AI日志」。
					</span>
				</div>
				<div class="cm-section-actions">
					<v-button :disabled="!types.length" @click="openAiJobDialog()">
						<v-icon name="add" small left />创建 AI 任务
					</v-button>
					<v-button secondary @click="loadAiJobs">刷新</v-button>
				</div>
			</div>
			<div class="cm-table-wrap">
				<table class="cm-table">
					<thead>
						<tr>
							<th>名称</th>
							<th>内容类型</th>
							<th>数据接口</th>
							<th>抽样 N</th>
							<th>Cron</th>
							<th>状态</th>
							<th>上次结果</th>
							<th class="cm-col-actions">操作</th>
						</tr>
					</thead>
					<tbody>
						<tr v-if="!aiJobs.length"><td colspan="8" class="cm-empty">还没有 AI 任务，点击右上角创建</td></tr>
						<tr v-for="row in aiJobs" :key="row.id">
							<td>{{ row.name }}</td>
							<td>{{ typeName(row.typeId) }}</td>
							<td class="cm-muted" :title="row.dataApiUrl || ''">{{ shortUrl(row.dataApiUrl) }}</td>
							<td>{{ row.sampleCount || (row.productSource && row.productSource.count) || 5 }}</td>
							<td><code>{{ row.scheduleCron || '—' }}</code></td>
							<td><span :class="row.enabled ? 'cm-on' : 'cm-off'">{{ row.enabled ? '启用' : '停用' }}</span></td>
							<td>
								<template v-if="row.lastRun">
									<span :class="aiRunStatusClass(row.lastRun.status)">{{ aiRunStatusLabel(row.lastRun.status) }}</span>
									· 成功 {{ row.lastRun.created }} / 失败 {{ row.lastRun.failed }}<template v-if="row.lastRun.skipped"> / 跳过 {{ row.lastRun.skipped }}</template>
									<div class="cm-muted">{{ formatDate(row.lastRun.startedAt || row.lastRunAt) }}</div>
									<div v-if="row.lastRun.error || row.lastError" class="cm-ai-err">{{ row.lastRun.error || row.lastError }}</div>
								</template>
								<template v-else>
									{{ formatDate(row.lastRunAt) || '尚未运行' }}
									<div v-if="row.lastError" class="cm-ai-err">{{ row.lastError }}</div>
								</template>
							</td>
							<td class="cm-col-actions">
								<button
									type="button"
									class="cm-act"
									:title="aiRunningId === row.id ? '运行中…' : '立即运行'"
									:disabled="aiRunningId === row.id"
									@click="runAiJobNow(row)"
								>
									<v-icon
										:name="aiRunningId === row.id ? 'sync' : 'play_arrow'"
										small
										:class="{ 'cm-spin': aiRunningId === row.id }"
									/>
								</button>
								<button type="button" class="cm-act" title="编辑" @click="openAiJobDialog(row)"><v-icon name="edit" small /></button>
								<button type="button" class="cm-act" title="启用/停用" @click="toggleAiJob(row)"><v-icon name="toggle_on" small /></button>
								<button type="button" class="cm-act cm-act-danger" title="删除" @click="removeAiJob(row)"><v-icon name="delete" small /></button>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
			<p class="cm-muted" style="margin: 10px 4px 0">详细成败日志：侧栏「系统配置 → AI日志」</p>
		</section>

				<!-- 内容类型 -->
		<v-dialog v-model="typeDialogOpen" @esc="typeDialogOpen = false">
			<v-card>
				<v-card-title>{{ typeForm.id ? '编辑内容类型' : '新建内容类型' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field">
							<div class="cm-label">标识 Key</div>
							<v-input v-model="typeForm.key" :disabled="Boolean(typeForm.id)" placeholder="pinglun" />
							<div class="cm-hint">唯一标识（如 pinglun）；创建后不建议改。账号/正文等请在下方「字段」组装</div>
						</div>
						<div class="cm-form-field">
							<div class="cm-label">名称</div>
							<v-input v-model="typeForm.name" placeholder="产品评论" />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<v-checkbox v-model="typeForm.moderation" label="需要审核（默认否）" />
							<v-checkbox v-model="typeForm.enabled" label="启用" />
							<div class="cm-hint">域名、创建/更新时间由系统在「内容列表」每条数据上自动带，建类型时不填</div>
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="typeDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveType">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- 字段 -->
		<v-dialog v-model="fieldDialogOpen" @esc="fieldDialogOpen = false">
			<v-card>
				<v-card-title>{{ fieldForm.id ? '编辑字段' : '新建字段' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field">
							<div class="cm-label">Key</div>
							<v-input v-model="fieldForm.key" :disabled="Boolean(fieldForm.id)" placeholder="content" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">名称</div>
							<v-input v-model="fieldForm.label" placeholder="评论内容" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">字段类型</div>
							<v-select v-model="fieldForm.field_type" :items="fieldTypeItems" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">排序</div>
							<v-input v-model="fieldForm.position" type="number" />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">能力</div>
							<div class="cm-checks">
								<v-checkbox v-model="fieldForm.submit_enabled" label="允许提交" />
								<v-checkbox v-model="fieldForm.read_enabled" label="允许读取" />
								<v-checkbox v-model="fieldForm.login_required" label="提交需登录" />
								<v-checkbox v-model="fieldForm.read_login_required" label="读取需登录" />
								<v-checkbox v-model="fieldForm.ai_enabled" label="允许 AI 生成" />
								<v-checkbox v-model="fieldForm.required" label="必填" />
								<v-checkbox v-model="fieldForm.is_system" label="系统字段" />
								<v-checkbox v-model="fieldForm.enabled" label="启用" />
							</div>
						</div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">Options（JSON）</div>
							<v-textarea v-model="fieldForm.optionsText" :rows="4" placeholder='{"maxLength":5000,"allowHtml":false}' />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">Validation（JSON）</div>
							<v-textarea v-model="fieldForm.validationText" :rows="3" placeholder="{}" />
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="fieldDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveField">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- 内容位 -->
		<v-dialog v-model="slotDialogOpen" @esc="slotDialogOpen = false">
			<v-card>
				<v-card-title>{{ slotForm.id ? '编辑内容位' : '新建内容位' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field">
							<div class="cm-label">内容类型</div>
							<v-select v-model="slotForm.type_id" :items="typeItems" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">位置</div>
							<v-input v-model="slotForm.position" type="number" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">Scope</div>
							<v-select v-model="slotForm.scope" :items="scopeItems" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">展示方式</div>
							<v-select v-model="slotForm.display_mode" :items="displayModeItems" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">目标 SKU / 分类 slug</div>
							<v-input v-model="slotForm.target_id" placeholder="product 填 SKU；category 填 slug；global 留空" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">标题</div>
							<v-input v-model="slotForm.label" placeholder="评论 / 规格 / 常见问题" />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<v-checkbox v-model="slotForm.enabled" label="启用" />
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="slotDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveSlot">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- 内容条目 -->
		<v-dialog v-model="entryDialogOpen" @esc="entryDialogOpen = false">
			<v-card>
				<v-card-title>{{ entryForm.id ? '编辑内容条目' : '新建内容条目' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field">
							<div class="cm-label">状态</div>
							<v-select v-model="entryForm.status" :items="entryStatusItems" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">产品 SKU（可选）</div>
							<v-input v-model="entryForm.productSku" placeholder="留空 = 全站通用" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">语言（可选）</div>
							<v-input v-model="entryForm.locale" placeholder="en / ja / zh" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">计划发布时间</div>
							<v-input v-model="entryForm.publishAt" type="datetime-local" />
							<div class="cm-hint">状态选「定时发布」后到点自动上线；时区按浏览器本地时间。</div>
						</div>
						<div class="cm-form-field cm-form-field-full" v-if="entryForm.id">
							<div class="cm-hint">
								作者：{{ entryForm.authorName || '保存时自动带出当前管理员' }}
								<span v-if="entryForm.publishedAt"> · 首次发布：{{ formatDate(entryForm.publishedAt) }}</span>
							</div>
						</div>
						<div
							v-for="field in entryFields"
							:key="field.key"
							class="cm-form-field"
							:class="{ 'cm-form-field-full': field.field_type === 'rich_text' || field.field_type === 'textarea' || field.field_type === 'json' || field.field_type === 'media_list' }"
						>
							<div class="cm-label">
								{{ field.label }}
								<span v-if="field.required" class="cm-required">*</span>
								<code class="cm-field-key">{{ field.key }}</code>
							</div>
							<v-checkbox
								v-if="field.field_type === 'boolean'"
								v-model="entryForm.data[field.key]"
								:label="field.label"
							/>
							<v-select
								v-else-if="field.field_type === 'select'"
								:model-value="entryForm.data[field.key]"
								:items="choiceItems(field)"
								@update:model-value="entryForm.data[field.key] = $event"
							/>
							<v-select
								v-else-if="field.field_type === 'category'"
								:model-value="entryForm.data[field.key]"
								:items="categoryItems"
								@update:model-value="entryForm.data[field.key] = $event"
							/>
							<v-select
								v-else-if="field.field_type === 'tags'"
								:model-value="entryForm.data[field.key] || []"
								:items="tagItems"
								multiple
								@update:model-value="entryForm.data[field.key] = $event"
							/>
							<v-textarea
								v-else-if="field.field_type === 'rich_text' || field.field_type === 'textarea' || field.field_type === 'json' || field.field_type === 'multi_select'"
								:model-value="fieldText(field)"
								:rows="field.field_type === 'rich_text' ? 6 : 3"
								@update:model-value="updateField(field, $event)"
							/>
							<template v-else-if="field.field_type === 'media' || field.field_type === 'media_list'">
								<v-textarea
									:model-value="fieldText(field)"
									:rows="field.field_type === 'media_list' ? 3 : 1"
									@update:model-value="updateField(field, $event)"
								/>
								<v-button secondary @click="openMediaPicker(field)">
									<v-icon name="perm_media" small left />选择媒体
								</v-button>
							</template>
							<v-input
								v-else
								:model-value="fieldText(field)"
								:type="field.field_type === 'number' || field.field_type === 'rating' ? 'number' : 'text'"
								@update:model-value="updateField(field, $event)"
							/>
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="entryDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveEntry">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- 分类 -->
		<v-dialog v-model="categoryDialogOpen" @esc="categoryDialogOpen = false">
			<v-card>
				<v-card-title>{{ categoryForm.id ? '编辑分类' : '新建分类' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field"><div class="cm-label">名称</div><v-input v-model="categoryForm.name" /></div>
						<div class="cm-form-field"><div class="cm-label">Slug</div><v-input v-model="categoryForm.slug" placeholder="guides" /></div>
						<div class="cm-form-field"><div class="cm-label">父分类</div><v-select v-model="categoryForm.parent_id" :items="categoryParentItems" /></div>
						<div class="cm-form-field"><div class="cm-label">排序</div><v-input v-model="categoryForm.position" type="number" /></div>
						<div class="cm-form-field cm-form-field-full"><v-checkbox v-model="categoryForm.enabled" label="启用" /></div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="categoryDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveCategory">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- 标签 -->
		<v-dialog v-model="tagDialogOpen" @esc="tagDialogOpen = false">
			<v-card>
				<v-card-title>{{ tagForm.id ? '编辑标签' : '新建标签' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field"><div class="cm-label">名称</div><v-input v-model="tagForm.name" /></div>
						<div class="cm-form-field"><div class="cm-label">Slug</div><v-input v-model="tagForm.slug" placeholder="beginner" /></div>
						<div class="cm-form-field cm-form-field-full"><v-checkbox v-model="tagForm.enabled" label="启用" /></div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="tagDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveTag">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- API Key -->
		<v-dialog v-model="apiKeyDialogOpen" @esc="apiKeyDialogOpen = false">
			<v-card>
				<v-card-title>新建 API Key</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<v-notice v-if="newApiKey" type="success">
						完整 Key（只显示一次）：<code>{{ newApiKey }}</code>
						<v-button secondary small @click="copyApiKey">复制</v-button>
					</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field cm-form-field-full"><div class="cm-label">名称</div><v-input v-model="apiKeyForm.name" placeholder="ERP 同步 / 代运营" /></div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">Scopes</div>
							<v-select v-model="apiKeyForm.scopes" :items="apiScopeItems" multiple />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">允许的内容类型（不选 = 不允许）</div>
							<v-select v-model="apiKeyForm.typeKeys" :items="typeKeyItems" multiple />
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="apiKeyDialogOpen = false">关闭</v-button>
					<v-button :loading="saving" @click="createApiKey">生成</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- 媒体库 -->
		<v-dialog v-model="mediaDialogOpen" @esc="mediaDialogOpen = false">
			<v-card>
				<v-card-title>选择媒体</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-media-toolbar">
						<v-input v-model="mediaFolder" placeholder="文件夹 /covers" style="max-width:140px" />
						<v-input v-model="mediaSearch" placeholder="搜索文件名" />
						<v-button secondary @click="loadMedia">搜索</v-button>
						<label class="cm-media-upload">
							上传
							<input type="file" accept="image/*" @change="uploadMedia" />
						</label>
					</div>
					<div class="cm-media-grid">
						<button
							v-for="item in mediaItems"
							:key="item.id"
							type="button"
							class="cm-media-item"
							@click="pickMedia(item)"
						>
							<img :src="item.url" :alt="item.title || ''" loading="lazy" />
							<span>{{ item.title || item.url }}</span>
						</button>
						<div v-if="!mediaItems.length" class="cm-empty">还没有媒体，先上传评论图或 Directus 文件</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="mediaDialogOpen = false">关闭</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- 文本库编辑 -->
		<v-dialog v-model="textDialogOpen" @esc="textDialogOpen = false">
			<v-card>
				<v-card-title>{{ textForm.id ? '编辑文本' : '新建文本' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field">
							<div class="cm-label">文件夹</div>
							<v-input v-model="textForm.folder" placeholder="/accounts/en" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">标题</div>
							<v-input v-model="textForm.title" placeholder="英文账号池" />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">正文（多行则按行随机抽样）</div>
							<v-textarea v-model="textForm.body" :rows="8" placeholder="Alice&#10;Bob&#10;Carol" />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<v-checkbox v-model="textForm.enabled" label="启用" />
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="textDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveText">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- AI 工作流编辑 -->
		<v-dialog v-model="aiJobDialogOpen" @esc="aiJobDialogOpen = false">
			<v-card>
				<v-card-title>{{ aiJobForm.id ? '编辑 AI 任务' : '创建 AI 任务' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="error" type="danger">{{ error }}</v-notice>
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
							<div class="cm-label">数据接口 URL</div>
							<v-input
								v-model="aiJobForm.dataApiUrl"
								placeholder="https://你的站/api/public/random-products"
							/>
							<div class="cm-hint">不绑站/渠。定时或手动运行时 POST { count }，用接口返回的产品字段替换提示词标签。</div>
						</div>
						<div class="cm-form-field">
							<div class="cm-label">接口密码</div>
							<v-input
								v-model="aiJobForm.dataApiPassword"
								type="password"
								:placeholder="aiJobForm.dataApiPasswordSet ? '已保存，留空不改' : 'X-Internal-Key'"
							/>
						</div>
						<div class="cm-form-field">
							<div class="cm-label">每次抽样 N</div>
							<v-input v-model="aiJobForm.count" type="number" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">Cron（可选）</div>
							<v-input v-model="aiJobForm.scheduleCron" placeholder="0 9 * * *" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">每日上限</div>
							<v-input v-model="aiJobForm.dailyLimit" type="number" />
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
								<template v-if="row.field_type === 'account' || row.field_type === 'user'">
									<div class="cm-label">文本库文件夹</div>
									<v-select
										v-model="aiJobForm.fieldConfig[row.key].textFolder"
										:items="textFolderItems"
									/>
								</template>
								<template v-else-if="row.field_type === 'media' || row.field_type === 'media_list'">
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
										；接口多出来的字段也能用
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
							<v-checkbox v-model="aiJobForm.enabled" label="启用（定时才会跑；手工运行可强制）" />
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="aiJobDialogOpen = false">取消</v-button>
					<v-button :loading="saving" @click="saveAiJob">保存</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- AI 草稿 -->
		<v-dialog v-model="aiDialogOpen" @esc="aiDialogOpen = false">
			<v-card>
				<v-card-title>AI 草稿 · {{ selectedType ? selectedType.name : '' }}</v-card-title>
				<v-card-text>
					<v-notice v-if="aiError" type="danger">{{ aiError }}</v-notice>
					<v-notice v-if="aiResult" type="success">
						已生成草稿 {{ aiResult.entry.id }}（status: {{ aiResult.entry.status }}），不会自动发布；在下方「内容条目」里改为 published 后前台可见。
					</v-notice>
					<div class="cm-form-grid">
						<div class="cm-form-field">
							<div class="cm-label">产品 SKU（可选）</div>
							<v-input v-model="aiForm.productSku" placeholder="BANG-001" />
						</div>
						<div class="cm-form-field">
							<div class="cm-label">语言</div>
							<v-select v-model="aiForm.locale" :items="localeItems" />
						</div>
						<div class="cm-form-field cm-form-field-full">
							<div class="cm-label">额外要求（可选）</div>
							<v-textarea
								v-model="aiForm.prompt"
								:rows="3"
								placeholder="例如：语气简洁，面向英国用户，不要出现医疗功效"
							/>
						</div>
						<div v-if="aiResult" class="cm-form-field cm-form-field-full">
							<div class="cm-label">生成内容（只读）</div>
							<pre class="cm-ai-json">{{ pretty(aiResult.entry.data) }}</pre>
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="aiDialogOpen = false">关闭</v-button>
					<v-button :loading="aiBusy" @click="runAiDraft">生成草稿</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>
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
		moderation: false,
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
		submit_enabled: true,
		read_enabled: true,
		login_required: false,
		read_login_required: false,
		ai_enabled: false,
		is_system: false,
		enabled: true,
		position: 1,
		optionsText: '{}',
		validationText: '{}',
	};
}

function emptyAiFieldConfig(field) {
	if (field.field_type === 'account' || field.field_type === 'user') {
		return { textFolder: '/accounts' };
	}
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
			sites: [],
			siteKey: '24kvape',
			types: [],
			allFields: [],
			slots: [],
			categories: [],
			tags: [],
			apiKeys: [],
			entries: [],
			entriesLoading: false,
			selectedTypeId: null,
			loading: false,
			saving: false,
			error: null,
			libraryMediaItems: [],
			mediaFolders: ['/Media', '/'],
			mediaFolder: '/Media',
			textItems: [],
			textFolders: ['/'],
			textFolder: '/',
			textDialogOpen: false,
			textForm: { id: null, folder: '/accounts', title: '', body: '', enabled: true },
			aiJobs: [],
			aiJobDialogOpen: false,
			aiJobForm: {
				id: null,
				name: '',
				typeId: '',
				dataApiUrl: '',
				dataApiPassword: '',
				dataApiPasswordSet: false,
				fieldConfig: {},
				fieldConfigText: '{}',
				showRawJson: false,
				count: 5,
				dailyLimit: 50,
				scheduleCron: '',
				enabled: false,
			},
			typeDialogOpen: false,
			fieldDialogOpen: false,
			slotDialogOpen: false,
			entryDialogOpen: false,
			entryForm: { id: null, status: 'draft', productSku: '', locale: '', publishAt: '', data: {} },
			categoryDialogOpen: false,
			categoryForm: { id: null, name: '', slug: '', parent_id: '', position: 1, enabled: true },
			tagDialogOpen: false,
			tagForm: { id: null, name: '', slug: '', enabled: true },
			apiKeyDialogOpen: false,
			apiKeyForm: { name: '', scopes: ['content:write'], typeKeys: [] },
			newApiKey: '',
			mediaDialogOpen: false,
			mediaItems: [],
			mediaField: null,
			mediaSearch: '',
			aiDialogOpen: false,
			aiBusy: false,
			aiRunningId: null,
			aiError: null,
			aiResult: null,
			aiForm: { productSku: '', locale: 'en', prompt: '' },
			typeForm: emptyType(),
			fieldForm: emptyField(),
			slotForm: emptySlot(),
			scopeItems: [
				{ text: '产品页', value: 'product' },
				{ text: '分类页', value: 'category' },
				{ text: '全站', value: 'global' },
			],
			fieldTypeItems: [
				{ text: '单行文本', value: 'text' },
				{ text: '多行文本', value: 'textarea' },
				{ text: '富文本', value: 'rich_text' },
				{ text: '数字', value: 'number' },
				{ text: '评分', value: 'rating' },
				{ text: '日期', value: 'date' },
				{ text: '日期时间', value: 'datetime' },
				{ text: '布尔', value: 'boolean' },
				{ text: '单选', value: 'select' },
				{ text: '多选', value: 'multi_select' },
				{ text: '媒体', value: 'media' },
				{ text: '媒体列表', value: 'media_list' },
				{ text: '用户', value: 'user' },
				{ text: '账号', value: 'account' },
				{ text: '标签', value: 'tags' },
				{ text: '分类', value: 'category' },
				{ text: 'JSON', value: 'json' },
			],
			apiScopeItems: [
				{ text: '内容写入', value: 'content:write' },
				{ text: '内容读取', value: 'content:read' },
				{ text: '产品抽样', value: 'products:sample' },
			],
			displayModeItems: [
				{ text: 'Tab', value: 'tab' },
				{ text: '区块', value: 'section' },
				{ text: '折叠', value: 'accordion' },
				{ text: '侧栏', value: 'sidebar' },
			],
			entryStatusItems: [
				{ text: '草稿', value: 'draft' },
				{ text: '待审核', value: 'pending' },
				{ text: '定时发布', value: 'scheduled' },
				{ text: '已发布', value: 'published' },
				{ text: '已拒绝', value: 'rejected' },
				{ text: '已归档', value: 'archived' },
			],
			localeItems: [
				{ text: 'English', value: 'en' },
				{ text: '日本語', value: 'ja' },
				{ text: '中文', value: 'zh' },
				{ text: 'Deutsch', value: 'de' },
				{ text: 'Français', value: 'fr' },
				{ text: 'Español', value: 'es' },
				{ text: 'Polski', value: 'pl' },
			],
		};
	},
	computed: {
		siteItems() {
			return this.sites.map((site) => ({
				text: `${site.name} (${site.key})`,
				value: site.key,
			}));
		},
		selectedType() {
			return this.types.find((type) => type.id === this.selectedTypeId) || null;
		},
		fields() {
			return this.allFields
				.filter((field) => field.type_id === this.selectedTypeId)
				.sort((a, b) => {
					const byPosition = Number(a.position || 0) - Number(b.position || 0);
					return byPosition || String(a.key).localeCompare(String(b.key));
				});
		},
		entryFields() {
			return this.fields.filter((field) => field.enabled !== false);
		},
		categoryItems() {
			return this.categories.map((row) => ({
				text: `${this.categoryDepth(row)}${row.name} (${row.slug})`,
				value: row.slug,
			}));
		},
		tagItems() {
			return this.tags.map((row) => ({ text: `${row.name} (${row.slug})`, value: row.slug }));
		},
		categoryParentItems() {
			const blocked = new Set([this.categoryForm.id].filter(Boolean));
			let changed = true;
			while (changed) {
				changed = false;
				for (const row of this.categories) {
					if (row.parent_id && blocked.has(row.parent_id) && !blocked.has(row.id)) {
						blocked.add(row.id);
						changed = true;
					}
				}
			}
			return this.categories
				.filter((row) => !blocked.has(row.id))
				.map((row) => ({ text: `${this.categoryDepth(row)}${row.name}`, value: row.id }));
		},
		typeItems() {
			return this.types.map((type) => ({
				text: `${type.name} (${type.key})`,
				value: type.id,
			}));
		},
		typeKeyItems() {
			return this.types.map((type) => ({
				text: `${type.name} (${type.key})`,
				value: type.key,
			}));
		},
		aiJobTypeItems() {
			return this.types.map((type) => ({
				text: `${type.name} (${type.key})`,
				value: type.id,
			}));
		},
		aiJobFieldRows() {
			const typeId = this.aiJobForm.typeId;
			if (!typeId) return [];
			return this.allFields.filter(
				(field) => field.type_id === typeId && field.ai_enabled && !field.is_system,
			);
		},
		textFolderItems() {
			return (this.textFolders || ['/']).map((folder) => ({ text: folder, value: folder }));
		},
		mediaFolderItems() {
			return (this.mediaFolders || ['/']).map((folder) => ({ text: folder, value: folder }));
		},
	},
	async mounted() {
		await this.loadSites();
		await this.loadAll();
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
		async getItems(collection, options = {}) {
			const params = new URLSearchParams();
			params.set('limit', String(options.limit ?? -1));
			params.set('fields', options.fields || '*');
			if (options.sort) params.set('sort', options.sort);
			if (options.filter) params.set('filter', JSON.stringify(options.filter));
			const { data } = await this.api.get(`/items/${collection}?${params.toString()}`);
			return data.data ?? [];
		},
		async loadSites() {
			try {
				this.sites = await this.getItems('sites', {
					fields: 'key,name,enabled',
					sort: 'key',
				});
				if (this.sites.length && !this.sites.some((site) => site.key === this.siteKey)) {
					this.siteKey = this.sites[0].key;
				}
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		categoryDepth(row) {
			let depth = 0;
			let current = row;
			const seen = new Set();
			while (current?.parent_id && !seen.has(current.id) && depth < 6) {
				seen.add(current.id);
				current = this.categories.find((item) => item.id === current.parent_id);
				depth += 1;
			}
			return '— '.repeat(depth);
		},
		async loadApiKeys() {
			try {
				const { data } = await this.api.get(
					`/public-api/content/admin/api-keys?site=${encodeURIComponent(this.siteKey)}`,
				);
				this.apiKeys = data.items || [];
			} catch {
				this.apiKeys = [];
			}
		},
		async reloadAll() {
			await this.loadSites();
			await this.loadAll();
		},
		async loadAll() {
			if (!this.siteKey) return;
			this.loading = true;
			this.error = null;
			try {
				// Phase 6：类型全局共享（site_key 为空）；兼容迁移期站点残留
				const sharedTypes = await this.getItems('content_types', {
					filter: { site_key: { _null: true } },
					sort: 'key',
				});
				const siteTypes = await this.getItems('content_types', {
					filter: { site_key: { _eq: this.siteKey } },
					sort: 'key',
				});
				const typeByKey = new Map();
				for (const row of [...siteTypes, ...sharedTypes]) {
					typeByKey.set(row.key, row);
				}
				this.types = [...typeByKey.values()].sort((a, b) =>
					String(a.key).localeCompare(String(b.key)),
				);
				const typeIds = this.types.map((type) => type.id);
				this.allFields = typeIds.length
					? await this.getItems('content_fields', {
							filter: { type_id: { _in: typeIds } },
							sort: 'position,key',
						})
					: [];
				this.slots = await this.getItems('content_slots', {
					filter: { site_key: { _eq: this.siteKey } },
					sort: 'position',
				});
				this.categories = await this.getItems('content_categories', {
					filter: { site_key: { _eq: this.siteKey } },
					sort: 'position,name',
				});
				this.tags = await this.getItems('content_tags', {
					filter: { site_key: { _eq: this.siteKey } },
					sort: 'name',
				});
				await this.loadApiKeys();
				await this.loadLibraryMedia();
				await this.loadTexts();
				await this.loadAiJobs();
				if (!this.selectedTypeId || !this.types.some((type) => type.id === this.selectedTypeId)) {
					this.selectedTypeId = this.types[0]?.id ?? null;
				}
				await this.loadEntries();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.loading = false;
			}
		},
		onSiteChange() {
			this.selectedTypeId = null;
			this.loadAll();
		},
		fieldCount(typeId) {
			return this.allFields.filter((field) => field.type_id === typeId).length;
		},
		typeName(typeId) {
			return this.types.find((type) => type.id === typeId)?.name || typeId;
		},
		yesNo(value) {
			return value ? '✓' : '—';
		},
		parseObject(text, label) {
			const raw = String(text || '').trim();
			if (!raw) return {};
			try {
				const value = JSON.parse(raw);
				if (!value || typeof value !== 'object' || Array.isArray(value)) {
					throw new Error('必须是 JSON 对象');
				}
				return value;
			} catch (error) {
				throw new Error(`${label} 不是合法 JSON：${error.message}`);
			}
		},
		formatObject(value) {
			return JSON.stringify(value || {}, null, 2);
		},
		selectType(typeId) {
			this.selectedTypeId = typeId;
			void this.loadEntries();
		},
		async loadEntries() {
			if (!this.selectedTypeId) {
				this.entries = [];
				return;
			}
			this.entriesLoading = true;
			try {
				this.entries = await this.getItems('content_entries', {
					filter: {
						type_id: { _eq: this.selectedTypeId },
						site_key: { _eq: this.siteKey },
					},
					sort: '-date_created',
					limit: 100,
				});
			} catch (error) {
				this.error = this.apiError(error);
				this.entries = [];
			} finally {
				this.entriesLoading = false;
			}
		},
		openCategoryDialog(row = null) {
			this.error = null;
			this.categoryForm = row
				? {
						id: row.id,
						name: row.name,
						slug: row.slug,
						parent_id: row.parent_id || '',
						position: Number(row.position || 0),
						enabled: row.enabled !== false,
					}
				: { id: null, name: '', slug: '', parent_id: '', position: this.categories.length + 1, enabled: true };
			this.categoryDialogOpen = true;
		},
		async saveCategory() {
			const name = String(this.categoryForm.name || '').trim();
			const slug = String(this.categoryForm.slug || '').trim();
			if (!name || !/^[a-z0-9_-]{1,128}$/i.test(slug)) {
				this.error = '分类名称必填，slug 只能包含字母、数字、下划线、中划线';
				return;
			}
			if (this.categoryForm.parent_id) {
				const blocked = new Set([this.categoryForm.id].filter(Boolean));
				let changed = true;
				while (changed) {
					changed = false;
					for (const row of this.categories) {
						if (row.parent_id && blocked.has(row.parent_id) && !blocked.has(row.id)) {
							blocked.add(row.id);
							changed = true;
						}
					}
				}
				if (blocked.has(this.categoryForm.parent_id)) {
					this.error = '父分类不能是自己或自己的子分类';
					return;
				}
			}
			const payload = {
				site_key: this.siteKey,
				name,
				slug,
				parent_id: this.categoryForm.parent_id || null,
				position: Number(this.categoryForm.position) || 0,
				enabled: Boolean(this.categoryForm.enabled),
			};
			this.saving = true;
			try {
				if (this.categoryForm.id) {
					await this.api.patch(`/items/content_categories/${this.categoryForm.id}`, payload);
				} else {
					await this.api.post('/items/content_categories', payload);
				}
				this.categoryDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeCategory(row) {
			if (!confirm(`删除分类「${row.name}」？子分类会变成顶级分类。`)) return;
			try {
				await this.api.delete(`/items/content_categories/${row.id}`);
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openTagDialog(row = null) {
			this.error = null;
			this.tagForm = row
				? { id: row.id, name: row.name, slug: row.slug, enabled: row.enabled !== false }
				: { id: null, name: '', slug: '', enabled: true };
			this.tagDialogOpen = true;
		},
		async saveTag() {
			const name = String(this.tagForm.name || '').trim();
			const slug = String(this.tagForm.slug || '').trim();
			if (!name || !/^[a-z0-9_-]{1,128}$/i.test(slug)) {
				this.error = '标签名称必填，slug 只能包含字母、数字、下划线、中划线';
				return;
			}
			const payload = { site_key: this.siteKey, name, slug, enabled: Boolean(this.tagForm.enabled) };
			this.saving = true;
			try {
				if (this.tagForm.id) {
					await this.api.patch(`/items/content_tags/${this.tagForm.id}`, payload);
				} else {
					await this.api.post('/items/content_tags', payload);
				}
				this.tagDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeTag(row) {
			if (!confirm(`删除标签「${row.name}」？`)) return;
			try {
				await this.api.delete(`/items/content_tags/${row.id}`);
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openApiKeyDialog() {
			this.error = null;
			this.newApiKey = '';
			this.apiKeyForm = { name: '', scopes: ['content:write'], typeKeys: [] };
			this.apiKeyDialogOpen = true;
		},
		async createApiKey() {
			const name = String(this.apiKeyForm.name || '').trim();
			if (!name) {
				this.error = 'API Key 名称必填';
				return;
			}
			this.saving = true;
			try {
				const { data } = await this.api.post('/public-api/content/admin/api-keys', {
					site: this.siteKey,
					name,
					scopes: this.apiKeyForm.scopes,
					typeKeys: this.apiKeyForm.typeKeys,
				});
				this.newApiKey = data.key;
				await this.loadApiKeys();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async toggleApiKey(row) {
			try {
				await this.api.patch(`/public-api/content/admin/api-keys/${row.id}`, {
					enabled: !row.enabled,
				});
				await this.loadApiKeys();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		async removeApiKey(row) {
			if (!confirm(`删除 API Key「${row.name}」？`)) return;
			try {
				await this.api.delete(`/public-api/content/admin/api-keys/${row.id}`);
				await this.loadApiKeys();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		async copyApiKey() {
			if (!this.newApiKey) return;
			try {
				await navigator.clipboard.writeText(this.newApiKey);
			} catch {
				/* ignore */
			}
		},
		async openMediaPicker(field) {
			this.mediaField = field;
			this.mediaSearch = '';
			this.mediaDialogOpen = true;
			await this.loadMedia();
		},
		async uploadMedia(event) {
			const file = event?.target?.files?.[0];
			if (!file) return;
			const form = new FormData();
			form.append('file', file);
			try {
				const folder = encodeURIComponent(this.mediaFolder || '/');
				await this.api.post(
					`/public-api/content/admin/media?site=${encodeURIComponent(this.siteKey)}&folder=${folder}`,
					form,
				);
				event.target.value = '';
				await this.loadMedia();
				await this.loadLibraryMedia();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		async uploadMediaToLibrary(event) {
			await this.uploadMedia(event);
		},
		async loadMedia() {
			try {
				const q = encodeURIComponent(this.mediaSearch || '');
				const folder = encodeURIComponent(this.mediaFolder || '');
				const site = encodeURIComponent(this.siteKey);
				const { data } = await this.api.get(
					`/public-api/content/admin/media?site=${site}&search=${q}&folder=${folder}&limit=80`,
				);
				this.mediaItems = data.items || [];
				if (Array.isArray(data.folders) && data.folders.length) {
					this.mediaFolders = data.folders;
				}
			} catch (error) {
				this.mediaItems = [];
				this.error = this.apiError(error);
			}
		},
		async loadLibraryMedia() {
			try {
				const folder = encodeURIComponent(this.mediaFolder || '/');
				const site = encodeURIComponent(this.siteKey);
				const { data } = await this.api.get(
					`/public-api/content/admin/media?site=${site}&folder=${folder}&limit=80`,
				);
				this.libraryMediaItems = data.items || [];
				if (Array.isArray(data.folders) && data.folders.length) {
					this.mediaFolders = data.folders;
				}
			} catch {
				this.libraryMediaItems = [];
			}
		},
		async loadTexts() {
			try {
				const site = encodeURIComponent(this.siteKey);
				const folder = encodeURIComponent(this.textFolder || '');
				const { data } = await this.api.get(
					`/public-api/content/admin/texts?site=${site}&folder=${folder}&limit=200`,
				);
				this.textItems = data.items || [];
				if (Array.isArray(data.folders) && data.folders.length) {
					this.textFolders = data.folders;
				}
			} catch {
				this.textItems = [];
			}
		},
		openTextDialog(row) {
			this.error = null;
			if (row) {
				this.textForm = {
					id: row.id,
					folder: row.folder || '/',
					title: row.title || '',
					body: row.body || '',
					enabled: row.enabled !== false,
				};
			} else {
				this.textForm = {
					id: null,
					folder: this.textFolder || '/accounts',
					title: '',
					body: '',
					enabled: true,
				};
			}
			this.textDialogOpen = true;
		},
		async saveText() {
			this.saving = true;
			this.error = null;
			try {
				const payload = {
					folder: this.textForm.folder,
					title: this.textForm.title,
					body: this.textForm.body,
					enabled: this.textForm.enabled,
				};
				if (this.textForm.id) {
					await this.api.patch(`/public-api/content/admin/texts/${this.textForm.id}`, payload);
				} else {
					await this.api.post(
						`/public-api/content/admin/texts?site=${encodeURIComponent(this.siteKey)}`,
						payload,
					);
				}
				this.textDialogOpen = false;
				await this.loadTexts();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeText(row) {
			if (!confirm(`删除文本「${row.title || row.id}」？`)) return;
			try {
				await this.api.delete(`/public-api/content/admin/texts/${row.id}`);
				await this.loadTexts();
			} catch (error) {
				this.error = this.apiError(error);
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
		shortUrl(url) {
			if (!url) return '未配置';
			try {
				const parsed = new URL(url);
				return parsed.host + (parsed.pathname === '/' ? '' : parsed.pathname);
			} catch {
				return String(url).slice(0, 40);
			}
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
		defaultFieldConfigForType(typeId) {
			const fields = this.allFields.filter(
				(field) => field.type_id === typeId && field.ai_enabled && !field.is_system,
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
					dataApiUrl: row.dataApiUrl || '',
					dataApiPassword: '',
					dataApiPasswordSet: Boolean(row.dataApiPasswordSet),
					count: row.sampleCount || (row.productSource && row.productSource.count) || 5,
					dailyLimit: row.dailyLimit || 50,
					scheduleCron: row.scheduleCron || '',
					enabled: Boolean(row.enabled),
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
					dataApiUrl: '',
					dataApiPassword: '',
					dataApiPasswordSet: false,
					count: 5,
					dailyLimit: 50,
					scheduleCron: '',
					enabled: false,
					showRawJson: false,
					fieldConfig,
					fieldConfigText: JSON.stringify(fieldConfig, null, 2),
				};
			}
			this.aiJobDialogOpen = true;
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
				if (!String(this.aiJobForm.dataApiUrl || '').trim()) {
					throw new Error('请填写数据接口 URL');
				}
				const fieldConfig = this.aiJobForm.fieldConfig || {};
				const payload = {
					name: this.aiJobForm.name,
					typeId: this.aiJobForm.typeId,
					enabled: this.aiJobForm.enabled,
					fieldConfig,
					dataApiUrl: this.aiJobForm.dataApiUrl,
					sampleCount: Number(this.aiJobForm.count) || 5,
					scheduleCron: this.aiJobForm.scheduleCron || null,
					dailyLimit: Number(this.aiJobForm.dailyLimit) || 50,
				};
				if (this.aiJobForm.dataApiPassword) {
					payload.dataApiPassword = this.aiJobForm.dataApiPassword;
				} else if (!this.aiJobForm.id) {
					throw new Error('新建任务请填写接口密码');
				}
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
		async runAiJobNow(row) {
			if (!confirm(`立即运行「${row.name}」？结果只会写入草稿，请到「内容列表」发布。`)) return;
			if (this.aiRunningId) return;
			this.aiRunningId = row.id;
			this.error = null;
			try {
				const { data } = await this.api.post(
					`/public-api/content/admin/ai-jobs/${row.id}/run`,
					{ force: true },
				);
				const errHint =
					Array.isArray(data.errors) && data.errors.length
						? `\n首条错误：${data.errors[0].productSku || ''} ${data.errors[0].error || ''}`
						: '';
				alert(`完成：成功 ${data.created} 条，失败 ${data.failed || 0}${errHint}\n详情见「系统配置 → AI日志」`);
				await this.loadAiJobs();
				await this.loadEntries();
			} catch (error) {
				this.error = this.apiError(error);
				await this.loadAiJobs();
			} finally {
				this.aiRunningId = null;
			}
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
		pickMedia(item) {
			const field = this.mediaField;
			if (!field) return;
			if (field.field_type === 'media_list') {
				const current = Array.isArray(this.entryForm.data[field.key]) ? this.entryForm.data[field.key] : [];
				this.entryForm.data[field.key] = [...new Set([...current, item.url])];
			} else {
				this.entryForm.data[field.key] = item.url;
			}
			this.mediaDialogOpen = false;
		},
		async previewEntry(row) {
			try {
				const { data } = await this.api.post('/public-api/content/admin/preview-link', {
					entryId: row.id,
				});
				const url = data.url || data.token;
				if (!url) throw new Error('没有预览地址');
				window.open(url, '_blank', 'noopener');
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openCreateEntry() {
			if (!this.selectedType) return;
			this.error = null;
			const data = {};
			for (const field of this.entryFields) {
				if (field.field_type === 'boolean') data[field.key] = false;
				else if (field.field_type === 'multi_select' || field.field_type === 'tags') data[field.key] = [];
				else if (field.field_type === 'media_list') data[field.key] = [];
				else data[field.key] = '';
			}
			this.entryForm = {
				id: null,
				status: 'draft',
				productSku: '',
				locale: '',
				publishAt: '',
				authorName: '',
				publishedAt: null,
				data,
			};
			this.entryDialogOpen = true;
		},
		openEditEntry(row) {
			this.error = null;
			this.entryForm = {
				id: row.id,
				status: row.status || 'draft',
				productSku: row.product_sku || '',
				locale: row.locale || '',
				publishAt: row.publish_at ? this.toLocalInput(row.publish_at) : '',
				authorName: row.author_name || '',
				publishedAt: row.published_at || null,
				data: { ...(row.data || {}) },
			};
			this.entryDialogOpen = true;
		},
		choiceItems(field) {
			const choices = field?.options?.choices;
			if (!Array.isArray(choices)) return [];
			return choices.map((choice) => {
				if (typeof choice === 'string') return { text: choice, value: choice };
				return {
					text: String(choice.text ?? choice.label ?? choice.value ?? ''),
					value: choice.value ?? choice.text ?? choice.label,
				};
			});
		},
		fieldText(field) {
			const value = this.entryForm.data[field.key];
			if (value == null) return '';
			if (Array.isArray(value)) return value.join(field.field_type === 'media_list' ? '\n' : ', ');
			if (typeof value === 'object') return JSON.stringify(value, null, 2);
			return String(value);
		},
		updateField(field, value) {
			const text = String(value ?? '');
			if (field.field_type === 'multi_select' || field.field_type === 'tags') {
				this.entryForm.data[field.key] = text
					.split(',')
					.map((item) => item.trim())
					.filter(Boolean);
				return;
			}
			if (field.field_type === 'media_list') {
				this.entryForm.data[field.key] = text
					.split(/\n+/)
					.map((item) => item.trim())
					.filter(Boolean);
				return;
			}
			if (field.field_type === 'json') {
				try {
					this.entryForm.data[field.key] = JSON.parse(text);
				} catch {
					this.entryForm.data[field.key] = text;
				}
				return;
			}
			if (field.field_type === 'number' || field.field_type === 'rating') {
				this.entryForm.data[field.key] = text === '' ? null : Number(text);
				return;
			}
			this.entryForm.data[field.key] = text;
		},
		cleanEntryData() {
			const data = { ...this.entryForm.data };
			for (const field of this.entryFields) {
				const value = data[field.key];
				if (value === '' || value == null) {
					delete data[field.key];
					continue;
				}
				if (Array.isArray(value) && value.length === 0) delete data[field.key];
			}
			return data;
		},
		async saveEntry() {
			if (!this.selectedTypeId) return;
			this.error = null;
			const payload = {
				status: this.entryForm.status,
				product_sku: this.entryForm.productSku.trim() || null,
				locale: this.entryForm.locale.trim() || null,
				publish_at: this.entryForm.publishAt
					? new Date(this.entryForm.publishAt).toISOString()
					: null,
				data: this.cleanEntryData(),
			};
			this.saving = true;
			try {
				if (this.entryForm.id) {
					await this.api.patch(`/items/content_entries/${this.entryForm.id}`, payload);
				} else {
					await this.api.post('/items/content_entries', {
						...payload,
						type_id: this.selectedTypeId,
						site_key: this.siteKey,
					});
				}
				this.entryDialogOpen = false;
				await this.loadEntries();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeEntry(row) {
			if (!confirm('删除这个内容条目？')) return;
			try {
				await this.api.delete(`/items/content_entries/${row.id}`);
				await this.loadEntries();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		entryStatusLabel(status) {
			const item = this.entryStatusItems.find((entry) => entry.value === status);
			return item?.text || status || '草稿';
		},
		entryPreview(data) {
			const text = JSON.stringify(data || {});
			return text.length > 90 ? `${text.slice(0, 90)}…` : text;
		},
		formatDate(value) {
			if (!value) return '—';
			return new Date(value).toLocaleString('zh-CN');
		},
		toLocalInput(value) {
			if (!value) return '';
			const date = new Date(value);
			if (Number.isNaN(date.getTime())) return '';
			const pad = (n) => String(n).padStart(2, '0');
			return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
		},
		openAiDraft() {
			if (!this.selectedType || this.selectedType.key === 'product_review') return;
			this.error = null;
			this.aiError = null;
			this.aiResult = null;
			this.aiForm = { productSku: '', locale: 'en', prompt: '' };
			this.aiDialogOpen = true;
		},
		async runAiDraft() {
			if (!this.selectedType) return;
			this.aiBusy = true;
			this.aiError = null;
			this.aiResult = null;
			try {
				const { data } = await this.api.post('/public-api/content/admin/ai-draft', {
					site: this.siteKey,
					typeKey: this.selectedType.key,
					productSku: this.aiForm.productSku.trim() || null,
					locale: this.aiForm.locale,
					prompt: this.aiForm.prompt.trim(),
				});
				this.aiResult = data;
				await this.loadEntries();
			} catch (error) {
				this.aiError =
					error?.response?.data?.error ||
					error?.response?.data?.errors?.[0]?.message ||
					error.message ||
					'生成失败';
			} finally {
				this.aiBusy = false;
			}
		},
		pretty(value) {
			return JSON.stringify(value || {}, null, 2);
		},
		openCreateType() {
			this.error = null;
			this.typeForm = emptyType();
			this.typeDialogOpen = true;
		},
		openEditType(row) {
			this.error = null;
			const settings = row.settings && typeof row.settings === 'object' ? row.settings : {};
			this.typeForm = {
				id: row.id,
				key: row.key,
				name: row.name,
				scope: row.scope || 'product',
				renderer: row.renderer || 'rich_text',
				enabled: row.enabled !== false,
				moderation: row.moderation === true || settings.moderation === true,
				domainsText: this.formatObject(row.domains || []),
				settingsText: this.formatObject(settings),
			};
			this.typeDialogOpen = true;
		},
		async saveType() {
			this.error = null;
			const key = String(this.typeForm.key || '').trim();
			const name = String(this.typeForm.name || '').trim();
			if (!/^[a-z0-9_-]{1,64}$/i.test(key)) {
				this.error = '标识 Key 只能包含字母、数字、下划线、中划线，长度 1–64';
				return;
			}
			if (!name) {
				this.error = '名称不能为空';
				return;
			}
			let settings;
			try {
				settings = this.parseObject(this.typeForm.settingsText || '{}', 'Settings');
			} catch (error) {
				this.error = error.message;
				return;
			}
			settings = { ...settings, moderation: Boolean(this.typeForm.moderation) };
			const payload = {
				site_key: null,
				key,
				name,
				scope: this.typeForm.scope || 'product',
				renderer: String(this.typeForm.renderer || '').trim() || 'rich_text',
				enabled: Boolean(this.typeForm.enabled),
				moderation: Boolean(this.typeForm.moderation),
				settings,
			};
			this.saving = true;
			try {
				if (this.typeForm.id) {
					await this.api.patch(`/items/content_types/${this.typeForm.id}`, payload);
				} else {
					const { data } = await this.api.post('/items/content_types', payload);
					this.selectedTypeId = data.data?.id ?? this.selectedTypeId;
				}
				this.typeDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeType(row) {
			if (row.key === 'product_review') {
				this.error = 'product_review 是内置评论类型，不能删除；可以停用或改字段能力。';
				return;
			}
			if (!confirm(`删除内容类型「${row.name}」？它的字段、内容位和内容条目会一起删除。`)) return;
			try {
				await this.api.delete(`/items/content_types/${row.id}`);
				if (this.selectedTypeId === row.id) this.selectedTypeId = null;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openCreateField() {
			if (!this.selectedType) return;
			this.error = null;
			this.fieldForm = { ...emptyField(), position: this.fields.length + 1 };
			this.fieldDialogOpen = true;
		},
		openEditField(row) {
			this.error = null;
			this.fieldForm = {
				id: row.id,
				key: row.key,
				label: row.label,
				field_type: row.field_type || 'text',
				required: Boolean(row.required),
				submit_enabled: Boolean(row.submit_enabled),
				read_enabled: Boolean(row.read_enabled),
				login_required: Boolean(row.login_required),
				read_login_required: Boolean(row.read_login_required),
				ai_enabled: Boolean(row.ai_enabled),
				is_system: Boolean(row.is_system),
				enabled: row.enabled !== false,
				position: Number(row.position || 0),
				optionsText: this.formatObject(row.options),
				validationText: this.formatObject(row.validation),
			};
			this.fieldDialogOpen = true;
		},
		async saveField() {
			if (!this.selectedTypeId) return;
			this.error = null;
			const key = String(this.fieldForm.key || '').trim();
			const label = String(this.fieldForm.label || '').trim();
			if (!/^[a-z0-9_-]{1,64}$/i.test(key)) {
				this.error = '字段 Key 只能包含字母、数字、下划线、中划线，长度 1–64';
				return;
			}
			if (!label) {
				this.error = '字段名称不能为空';
				return;
			}
			let options;
			let validation;
			try {
				options = this.parseObject(this.fieldForm.optionsText, 'Options');
				validation = this.parseObject(this.fieldForm.validationText, 'Validation');
			} catch (error) {
				this.error = error.message;
				return;
			}
			const payload = {
				type_id: this.selectedTypeId,
				key,
				label,
				field_type: this.fieldForm.field_type,
				required: Boolean(this.fieldForm.required),
				submit_enabled: Boolean(this.fieldForm.submit_enabled),
				read_enabled: Boolean(this.fieldForm.read_enabled),
				login_required: Boolean(this.fieldForm.login_required),
				read_login_required: Boolean(this.fieldForm.read_login_required),
				ai_enabled: Boolean(this.fieldForm.ai_enabled),
				is_system: Boolean(this.fieldForm.is_system),
				enabled: Boolean(this.fieldForm.enabled),
				position: Number(this.fieldForm.position) || 0,
				options,
				validation,
			};
			this.saving = true;
			try {
				if (this.fieldForm.id) {
					await this.api.patch(`/items/content_fields/${this.fieldForm.id}`, payload);
				} else {
					await this.api.post('/items/content_fields', payload);
				}
				this.fieldDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeField(row) {
			if (!confirm(`删除字段「${row.label}」？`)) return;
			try {
				await this.api.delete(`/items/content_fields/${row.id}`);
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			}
		},
		openCreateSlot() {
			if (!this.types.length) return;
			this.error = null;
			this.slotForm = {
				...emptySlot(),
				type_id: this.selectedTypeId || this.types[0].id,
				position: this.slots.length + 1,
			};
			this.slotDialogOpen = true;
		},
		openEditSlot(row) {
			this.error = null;
			this.slotForm = {
				id: row.id,
				type_id: row.type_id,
				scope: row.scope || 'product',
				target_id: row.target_id || '',
				label: row.label || '',
				position: Number(row.position || 0),
				display_mode: row.display_mode || 'tab',
				enabled: row.enabled !== false,
			};
			this.slotDialogOpen = true;
		},
		async saveSlot() {
			this.error = null;
			if (!this.slotForm.type_id) {
				this.error = '请选择内容类型';
				return;
			}
			const payload = {
				site_key: this.siteKey,
				type_id: this.slotForm.type_id,
				scope: this.slotForm.scope,
				target_id: String(this.slotForm.target_id || '').trim() || null,
				label: String(this.slotForm.label || '').trim() || null,
				position: Number(this.slotForm.position) || 0,
				display_mode: this.slotForm.display_mode,
				enabled: Boolean(this.slotForm.enabled),
			};
			this.saving = true;
			try {
				if (this.slotForm.id) {
					await this.api.patch(`/items/content_slots/${this.slotForm.id}`, payload);
				} else {
					await this.api.post('/items/content_slots', payload);
				}
				this.slotDialogOpen = false;
				await this.loadAll();
			} catch (error) {
				this.error = this.apiError(error);
			} finally {
				this.saving = false;
			}
		},
		async removeSlot(row) {
			if (!confirm('删除这个内容位？')) return;
			try {
				await this.api.delete(`/items/content_slots/${row.id}`);
				await this.loadAll();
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
.cm-run-busy {
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 12px 4px 0;
	padding: 10px 12px;
	border: 1px solid rgba(255, 193, 7, 0.35);
	border-radius: 10px;
	background: rgba(255, 193, 7, 0.08);
	color: #f5c542;
	font-size: 12px;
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

.cm-subtitle {
	margin: 0;
	color: var(--theme--foreground-subdued);
	font-size: 13px;
	line-height: 1.6;
}

.cm-header-actions {
	display: flex;
	align-items: flex-end;
	gap: 12px;
	flex: 0 0 auto;
}

.cm-site-select {
	width: 240px;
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

.cm-ai-json {
	max-height: 280px;
	overflow: auto;
	padding: 12px;
	border-radius: 6px;
	background: var(--theme--background-subdued, #f5f6f8);
	font-size: 12px;
	line-height: 1.5;
	white-space: pre-wrap;
	word-break: break-word;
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

.cm-table tbody tr:hover,
.cm-table tbody tr.is-active {
	background: var(--theme--background-subdued);
}

.cm-col-actions {
	width: 90px;
	text-align: right;
}

.cm-actions {
	display: flex;
	gap: 6px;
	justify-content: flex-end;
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

.cm-entry-preview {
	max-width: 420px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 12px;
	color: var(--theme--foreground-subdued);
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

.cm-status--draft {
	color: #475467;
	background: rgba(71, 84, 103, 0.12);
}

.cm-status--archived {
	color: #6941c6;
	background: rgba(105, 65, 198, 0.12);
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

.cm-ai-partial {
	color: var(--theme--warning, #b54708);
	font-weight: 600;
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

.cm-required {
	margin-left: 3px;
	color: var(--theme--danger, #b42318);
}

.cm-field-key {
	margin-left: 6px;
	font-size: 10px;
	font-weight: 400;
	color: var(--theme--foreground-subdued);
}

.cm-hint {
	margin-top: 4px;
	color: var(--theme--foreground-subdued);
	font-size: 11px;
	line-height: 1.5;
}

.cm-checks {
	display: flex;
	flex-wrap: wrap;
	gap: 8px 18px;
}

@media (max-width: 900px) {
	.cm-header,
	.cm-section-head {
		flex-direction: column;
	}

	.cm-header-actions {
		width: 100%;
	}

	.cm-site-select {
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
.cm-run-busy {
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 12px 4px 0;
	padding: 10px 12px;
	border: 1px solid rgba(255, 193, 7, 0.35);
	border-radius: 10px;
	background: rgba(255, 193, 7, 0.08);
	color: #f5c542;
	font-size: 12px;
}
.cm-act:disabled { cursor: wait; opacity: .65; }
.cm-taxonomy-grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 20px;
}

.cm-taxonomy-card {
	min-width: 0;
	padding: 14px;
	border: 1px solid var(--theme--border-color);
	border-radius: 10px;
	background: var(--theme--background-subdued);
}

.cm-taxonomy-card h3 {
	margin: 0 0 10px;
	font-size: 14px;
}

.cm-media-toolbar {
	display: flex;
	gap: 8px;
	margin-bottom: 12px;
}

.cm-media-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
	gap: 10px;
	max-height: 52vh;
	overflow: auto;
}

.cm-media-item {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 6px;
	border: 1px solid var(--theme--border-color);
	border-radius: 8px;
	background: var(--theme--background);
	cursor: pointer;
	text-align: left;
}

.cm-media-item img {
	width: 100%;
	aspect-ratio: 1;
	object-fit: cover;
	border-radius: 5px;
	background: var(--theme--background-subdued);
}

.cm-media-item span {
	overflow: hidden;
	color: var(--theme--foreground-subdued);
	font-size: 11px;
	white-space: nowrap;
	text-overflow: ellipsis;
}

@media (max-width: 900px) {
	.cm-taxonomy-grid {
		grid-template-columns: 1fr;
	}
}
</style>
