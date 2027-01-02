<script setup lang="ts">
import { api } from "boot/axios";
import { Files, HardDrive, RefreshCw } from "lucide-vue-next";
import { bytesToSize, encode, mapFile } from "src/appUtils";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { Button } from "../ui/button";
const props = defineProps<{ bucket: string; hidden: boolean }>();
const emit = defineEmits(["open"]);
type Entry = { key: string; size: number; uploaded: string };
const types: Record<string, string> = {
	图片: "png jpg jpeg avif webp svg gif",
	视频: "mp4 mov webm mkv",
	文档: "pdf md txt doc docx csv xlsx",
	压缩包: "zip rar gz tar",
	音频: "wav mp3 flac",
};
const colors = [
	"#7467ed",
	"#31b298",
	"#f5ae45",
	"#5e9eed",
	"#ee708e",
	"#97a4b7",
];
const total = ref(0);
const count = ref(0);
const breakdown = ref<Record<string, number>>({});
const largest = ref<Entry[]>([]);
const busy = ref(false);
const error = ref(false);
const cursor = ref<string>();
let controller: AbortController;
const groups = computed(() =>
	Object.entries(breakdown.value)
		.sort((a, b) => b[1] - a[1])
		.map(([label, size], i) => ({
			label,
			size,
			color: colors[i],
			percent: total.value ? (100 * size) / total.value : 0,
		})),
);
async function scan(reset = false) {
	if (busy.value) return;
	if (reset) {
		count.value = 0;
		total.value = 0;
		largest.value = [];
		breakdown.value = {};
		cursor.value = undefined;
	}
	controller = new AbortController();
	busy.value = true;
	error.value = false;
	try {
		for (let n = 0; n < 10; n++) {
			const { data } = await api.get(`/buckets/${props.bucket}`, {
				params: { delimiter: "", cursor: cursor.value },
				signal: controller.signal,
			});
			const files: Entry[] = data.objects.filter(
				(o: Entry) =>
					!o.key.endsWith("/") &&
					!o.key.startsWith(".r2-explorer/") &&
					(props.hidden || !/(^|\/)\./.test(o.key)),
			);
			for (const item of files) {
				const ext = item.key.split(".").pop()?.toLowerCase() || "";
				const type =
					Object.keys(types).find((k) => types[k].split(" ").includes(ext)) ||
					"其他";
				breakdown.value[type] = (breakdown.value[type] || 0) + item.size;
				total.value += item.size;
				count.value++;
			}
			largest.value = [...largest.value, ...files]
				.sort((a, b) => b.size - a.size)
				.slice(0, 8);
			cursor.value = data.truncated ? data.cursor : undefined;
			if (!cursor.value) break;
		}
	} catch {
		error.value = !controller.signal.aborted;
	} finally {
		busy.value = false;
	}
}
onMounted(() => scan());
onUnmounted(() => controller?.abort());
</script>
<template><div class="storage"><div class="page-title"><h1>存储空间</h1><Button variant="outline" :disabled="busy" @click="scan(true)"><RefreshCw/>刷新</Button></div>
<p class="muted">{{bucket}} · 仅统计可见文件，不含内部数据和回收站。</p>
<div class="stats"><article><HardDrive/>{{bytesToSize(total)}}<small>已用存储</small></article><article><Files/>{{count.toLocaleString()}}<small>文件</small></article></div>
<div v-if="busy" class="skeleton"/><p v-if="error" role="alert">扫描未完成，请刷新重试。</p><Button v-if="cursor&&!busy" @click="scan()">部分结果 · 扫描下一页</Button>
<h2>按文件类型</h2><div class="usage"><span v-for="g in groups" :key="g.label" :style="{width:g.percent+'%',background:g.color}"/></div>
<div class="flex flex-wrap gap-5"><span v-for="g in groups" :key="g.label" class="flex items-center gap-2"><i class="dot" :style="{background:g.color}"/>{{g.label}} · {{bytesToSize(g.size)}}</span></div>
<h2>最大文件</h2><button v-for="o in largest" :key="o.key" class="storage-item" @click="emit('open',{...mapFile(o,''),nameHash:encode(o.key)})"><span class="truncate">{{o.key}}</span><span>{{bytesToSize(o.size)}}</span></button><p v-if="!busy&&!count">没有可见文件</p></div></template>
