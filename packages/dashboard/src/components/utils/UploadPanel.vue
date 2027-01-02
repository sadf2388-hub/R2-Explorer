<template>
  <article class="card upload-panel" v-if="uploads.items.length > 0" data-testid="upload-panel">
    <section class="section py-2 text-subtitle2">
      <button class="flex items-center justify-between w-full" :aria-expanded="!collapsed" @click="collapsed=!collapsed">上传（{{ uploads.items.length }}）<span>{{collapsed?"展开":"收起"}}</span></button>
    </section>
    <hr />
    <div v-show="!collapsed" separator class="items upload-list">
      <div class="list-item" v-for="item in uploads.items" :key="item.id" data-testid="upload-item">
        <span>
          <span class="item-label ellipsis" :title="`${item.bucket}/${item.key}`">{{ item.name }}</span>
          <progress max="1"
            :value="progress(item)"
            :color="item.status === 'error' ? 'negative' : 'primary'"
            :aria-label="`上传进度：${item.name}`"
            class="my-1"
          />
          <span class="item-label" data-testid="upload-status">{{ describe(item) }}</span>
          <span v-if="item.error" caption class="item-label text-negative" role="alert">{{ item.error }}</span>
        </span>
        <span>
          <div class="row no-wrap">
            <UiAction
              v-if="['queued', 'uploading'].includes(item.status)"
              flat round dense icon="pause" title="暂停" aria-label="暂停上传" @click="pause(item)"
            />
            <UiAction
              v-if="item.status === 'paused'"
              flat round dense icon="play_arrow" title="继续" aria-label="继续上传" @click="resume(item)"
            />
            <UiAction
              v-if="item.status === 'error'"
              flat round dense icon="refresh" title="重试" aria-label="重试上传" @click="resume(item)"
            />
            <UiAction
              v-if="item.status === 'needs-file'"
              flat round dense icon="attach_file" title="选择文件以继续上传" aria-label="选择文件以继续上传"
              @click="selectFile(item)"
            />
            <UiAction
              flat round dense icon="close" title="取消" aria-label="取消上传"
              :disable="['completing', 'cancelling'].includes(item.status)"
              @click="cancel(item)"
            />
          </div>
        </span>
      </div>
    </div>
  </article>
</template>

<script>
import { bytesToSize } from "src/appUtils";
import { attachFile, cancel, pause, resume, uploads } from "./uploadManager";

const LABELS = {
	queued: "等待中",
	completing: "即将完成",
	paused: "已暂停",
	error: "失败",
	"needs-file": "请选择同一文件以继续上传",
	cancelling: "正在取消",
};

function formatDuration(seconds) {
	const total = Math.ceil(seconds);
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	if (hours > 0) return `${hours}小时${minutes}分钟`;
	return minutes > 0 ? `${minutes}分${total % 60}秒` : `${total}秒`;
}

export default {
	name: "UploadPanel",
	data: () => ({ uploads, collapsed: false }),
	methods: {
		attachFile,
		cancel,
		pause,
		resume,
		progress(item) {
			return item.size > 0 ? item.loaded / item.size : 0;
		},
		describe(item) {
			const percent = `${Math.floor(this.progress(item) * 100)}%`;
			if (item.status !== "uploading") {
				return `${LABELS[item.status]} · ${percent}`;
			}
			if (item.speed <= 0) return percent;
			const eta = formatDuration((item.size - item.loaded) / item.speed);
			// bytesToSize doesn't support values below 1
			const speed = bytesToSize(Math.max(1, item.speed));
			return `${percent} · ${speed}/秒 · 剩余 ${eta}`;
		},
		selectFile(item) {
			// Kept in the instance so it isn't garbage collected while choosing
			this.picker = document.createElement("input");
			this.picker.type = "file";
			this.picker.onchange = (event) => {
				const file = event.target.files[0];
				if (file) this.attachFile(item, file);
			};
			this.picker.click();
		},
	},
};
</script>

<style lang="scss" scoped>
.upload-panel {
  position: fixed;
  right: 16px;
  bottom: 16px;
  width: 380px;
  max-width: calc(100vw - 32px);
  z-index: 35;box-shadow:var(--shadow);border:1px solid var(--border);@media(max-width:799px){bottom:84px;}
}

.upload-list {
  max-height: 40vh;
  overflow-y: auto;
}
</style>
