<template>
	<div class="md-page">
		<header class="md-head">
			<h1 class="md-title">媒体库</h1>
			<p class="md-sub">上传并管理图片/视频素材；AI 任务的「媒体文件」字段会从这里随机抽取。</p>
		</header>

		<div class="md-card">
			<div class="md-toolbar">
				<input v-model="search" class="md-search" placeholder="搜索标题…" @keyup.enter="reload" />
				<select v-model="folder" class="md-select" @change="reload">
					<option value="">全部文件夹</option>
					<option v-for="f in folders" :key="f" :value="f">{{ f }}</option>
				</select>
				<span class="md-grow" />
				<span class="md-count">{{ items.length }} 个文件</span>
				<input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/ogg" class="md-file" @change="onFile" />
				<button type="button" class="md-btn md-btn-primary" :disabled="uploading" @click="chooseFile">
					{{ uploading ? '上传中…' : '＋ 上传素材' }}
				</button>
			</div>
			<p class="md-hint">支持 jpg / png / webp / gif 和 mp4 / webm / ogg；图片最大 5MB，视频最大 50MB；上传到当前选择的文件夹（未选则上传到根目录）。</p>

			<div v-if="loading" class="md-empty">加载中…</div>
			<div v-else-if="!items.length" class="md-empty">
				<div class="md-empty-title">还没有图片</div>
				<div class="md-empty-sub">点击右上角「上传素材」添加素材</div>
			</div>
			<div v-else class="md-grid">
				<article v-for="m in items" :key="m.id" class="md-item">
					<div v-if="m.type === 'video'" class="md-thumb md-video-thumb">
						<video :src="m.url" controls preload="metadata" playsinline></video>
					</div>
					<a v-else class="md-thumb" :href="m.url" target="_blank" rel="noreferrer">
						<img :src="m.url" :alt="m.title || 'media'" loading="lazy" />
					</a>
					<div class="md-meta">
						<div class="md-name" :title="displayTitle(m.title)">{{ displayTitle(m.title) }}</div>
						<div class="md-tags">
							<span class="md-tag">{{ m.type === 'video' ? '视频' : '图片' }}</span>
							<span class="md-tag">{{ m.folder }}</span>
							<span class="md-muted">{{ fmtDate(m.date_created) }}</span>
						</div>
						<div class="md-actions">
							<button type="button" class="md-copy" @click="copyUrl(m)">复制地址</button>
							<button type="button" class="md-copy md-danger" @click="removeMedia(m)">删除</button>
						</div>
					</div>
				</article>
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
			folders: [],
			folder: '',
			search: '',
			loading: false,
			uploading: false,
		};
	},
	async mounted() {
		await this.reload();
	},
	methods: {
		async reload() {
			this.loading = true;
			try {
				const { data } = await this.api.get('/public-api/content/admin/media', {
					params: {
						limit: 200,
						...(this.folder ? { folder: this.folder } : {}),
						...(this.search.trim() ? { search: this.search.trim() } : {}),
					},
				});
				this.items = data.items || [];
				this.folders = data.folders || [];
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.loading = false;
			}
		},
		chooseFile() {
			this.$refs.fileInput?.click();
		},
		async onFile(event) {
			const file = event.target.files?.[0];
			event.target.value = '';
			if (!file) return;
			const isImage = /^image\/(jpeg|png|webp|gif)$/.test(file.type);
			const isVideo = /^video\/(mp4|webm|ogg)$/.test(file.type);
			if (!isImage && !isVideo) {
				alert('只支持 jpg / png / webp / gif 图片或 mp4 / webm / ogg 视频');
				return;
			}
			const maxBytes = isVideo ? 50 * 1024 * 1024 : 5 * 1024 * 1024;
			if (file.size > maxBytes) {
				alert(isVideo ? '视频不能超过 50MB' : '图片不能超过 5MB');
				return;
			}
			this.uploading = true;
			try {
				const fd = new FormData();
				fd.append('file', file);
				const target = this.folder || '/';
				await this.api.post(`/public-api/content/admin/media?folder=${encodeURIComponent(target)}`, fd);
				await this.reload();
			} catch (error) {
				alert(this.err(error));
			} finally {
				this.uploading = false;
			}
		},
		async removeMedia(m) {
			if (!m?.id) return;
			try {
				const impactRes = await this.api.get(`/public-api/content/admin/media/${m.id}/delete-impact`);
				const impact = impactRes.data || {};
				if (impact.blocked) {
					alert(`不能删除：${(impact.reasons || []).join('；') || '仍被引用'}`);
					return;
				}
				const label = this.displayTitle(m.title) || m.url;
				if (!confirm(`删除媒体「${label}」？会同时删除直接关联的 Directus 文件，删除后不可恢复。`)) return;
				await this.api.delete(`/public-api/content/admin/media/${m.id}`);
				await this.reload();
			} catch (error) {
				alert(this.err(error));
			}
		},
		async copyUrl(m) {
			try {
				await navigator.clipboard.writeText(m.url);
				alert('已复制地址');
			} catch {
				alert(m.url);
			}
		},
		displayTitle(value) {
			const text = String(value || '').trim();
			if (!text) return '未命名';
			// 旧文件标题可能是 UTF-8 被按 latin1 解析后的乱码，显示时尝试还原。
			if (/[ÃÂÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ]/.test(text)) {
				try {
					const bytes = Uint8Array.from(Array.from(text, (ch) => ch.charCodeAt(0) & 0xff));
					const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
					if (decoded && !decoded.includes('\uFFFD')) return decoded;
				} catch {
					/* keep original */
				}
			}
			return text;
		},
		fmtDate(v) {
			if (!v) return '—';
			const d = new Date(v);
			if (Number.isNaN(d.getTime())) return '—';
			const p = (x) => String(x).padStart(2, '0');
			return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
		},
		err(error) {
			return error?.response?.data?.error || error?.response?.data?.errors?.[0]?.message || error?.message || '操作失败';
		},
	},
};
</script>

<style scoped>
.md-page { max-width: 1280px; margin: 0 auto; padding: 28px 32px 60px; }
.md-head { margin-bottom: 20px; }
.md-title { margin: 0 0 6px; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
.md-sub { margin: 0; color: var(--theme--foreground-subdued); font-size: 13px; line-height: 1.6; }
.md-card { background: var(--theme--background-subdued); border: 1px solid var(--theme--border-color); border-radius: 16px; padding: 16px; }
.md-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.md-search { flex: 0 1 280px; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 13px; outline: none; }
.md-search:focus, .md-select:focus { border-color: var(--theme--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme--primary) 20%, transparent); }
.md-select { height: 38px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--theme--border-color); background: var(--theme--background); color: var(--theme--foreground); font-size: 13px; outline: none; }
.md-grow { flex: 1; }
.md-count { font-size: 12px; color: var(--theme--foreground-subdued); }
.md-file { display: none; }
.md-btn { display: inline-flex; align-items: center; justify-content: center; height: 36px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--theme--border-normal); background: transparent; color: var(--theme--foreground); font-size: 13px; font-weight: 600; cursor: pointer; }
.md-btn:hover { border-color: var(--theme--primary); color: var(--theme--primary); }
.md-btn:disabled { opacity: .5; cursor: not-allowed; }
.md-btn-primary { border-color: transparent; background: var(--theme--primary); color: #fff; }
.md-btn-primary:hover { color: #fff; filter: brightness(1.08); }
.md-hint { margin: 8px 0 14px; font-size: 11.5px; color: var(--theme--foreground-subdued); }
.md-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; }
.md-item { border: 1px solid var(--theme--border-color); border-radius: 14px; overflow: hidden; background: var(--theme--background); transition: border-color .15s ease, transform .15s ease; }
.md-item:hover { border-color: var(--theme--primary); }
.md-thumb { display: block; aspect-ratio: 4 / 3; background: #080a10; overflow: hidden; }
.md-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.md-meta { padding: 10px 12px 12px; }
.md-name { font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 6px; }
.md-tags { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.md-tag { padding: 1px 7px; border-radius: 999px; font-size: 10.5px; border: 1px solid var(--theme--border-color); color: var(--theme--foreground-subdued); background: var(--theme--background-subdued); }
.md-muted { font-size: 11px; color: var(--theme--foreground-subdued); }
.md-actions { display: flex; gap: 6px; }
.md-copy { flex: 1; width: 100%; height: 28px; border-radius: 8px; border: 1px solid var(--theme--border-color); background: transparent; color: var(--theme--foreground-subdued); font-size: 12px; cursor: pointer; }
.md-copy.md-danger:hover { color: #ef4444; border-color: rgba(239,68,68,.5); }
.md-video-thumb video { width: 100%; height: 100%; object-fit: cover; display: block; background: #000; }
.md-copy:hover { color: var(--theme--foreground); border-color: var(--theme--foreground-subdued); }
.md-empty { padding: 50px 20px; text-align: center; color: var(--theme--foreground-subdued); }
.md-empty-title { font-size: 15px; font-weight: 600; color: var(--theme--foreground); margin-bottom: 6px; }
.md-empty-sub { font-size: 12px; }
</style>
