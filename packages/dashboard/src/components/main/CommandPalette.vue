<script setup lang="ts">
import { CornerDownLeft, Search } from "lucide-vue-next";
import {
	ListboxContent,
	ListboxFilter,
	ListboxItem,
	ListboxRoot,
} from "reka-ui";
import { ROOT_FOLDER, decode } from "src/appUtils";
import { useMainStore } from "stores/main-store";
import { computed, inject, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import Modal from "../ui/Modal.vue";
const open = defineModel<boolean>();
const filter = ref("");
const route = useRoute();
const router = useRouter();
const store = useMainStore();
const bus = inject<{ emit: (e: string) => void }>("bus");
watch(open, () => {
	filter.value = "";
});
const choices = computed(() => {
	const bucket = String(route.params.bucket);
	const folder = String(route.params.folder || ROOT_FOLDER);
	const commands = [
		{ key: "files", label: "文件" },
		{ key: "favorites", label: "收藏" },
		{ key: "recent", label: "最近" },
		{ key: "storage", label: "存储空间" },
		{ key: "info", label: "关于" },
	];
	if (route.name?.toString().startsWith("files-")) {
		commands.push(
			{ key: "search", label: "搜索文件" },
			{ key: "grid", label: "切换网格视图" },
			{ key: "columns", label: "管理列" },
		);
		if (store.isAdmin(bucket))
			commands.push({ key: "shares", label: "管理分享链接" });
		if (store.canWrite(bucket, folder === ROOT_FOLDER ? "" : decode(folder)))
			commands.push(
				{ key: "newFile", label: "新建文件" },
				{ key: "newFolder", label: "新建文件夹" },
				{ key: "upload", label: "上传文件" },
			);
	}
	const query = filter.value.toLowerCase();
	return commands.filter((cmd) => cmd.label.toLowerCase().includes(query));
});
function execute(key: string) {
	open.value = false;
	const actions: Record<string, string> = {
		newFile: "newFile",
		newFolder: "newFolder",
		upload: "openFilesUploader",
		search: "focusSearch",
		grid: "toggleGrid",
		shares: "shares",
		columns: "columns",
		info: "info",
	};
	if (actions[key]) {
		requestAnimationFrame(() => bus?.emit(actions[key]));
		return;
	}
	router.push({
		name: "files-home",
		params: { bucket: route.params.bucket },
		query: key === "files" ? {} : { view: key },
	});
}
</script>
<template><Modal v-model="open" title="命令"><ListboxRoot class="card palette" @update:model-value="v=>execute(String(v))"><div class="flex items-center gap-2 p-3"><Search/><ListboxFilter v-model="filter" auto-focus placeholder="查找命令…" aria-label="查找命令"/></div><ListboxContent><ListboxItem v-for="cmd in choices" :key="cmd.key" :value="cmd.key">{{cmd.label}}<CornerDownLeft/></ListboxItem><p v-if="!choices.length" class="p-4">没有匹配的命令</p></ListboxContent></ListboxRoot></Modal></template>
