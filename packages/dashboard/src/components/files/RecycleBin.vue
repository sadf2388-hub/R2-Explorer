<template>
  <button @click="load()"><Trash2/>回收站</button>
  <UiModal v-model="open"><article class="card" style="width:600px;max-width:95vw">
    <section class="section text-h6">回收站</section>
    <div class="items" separator>
      <div class="list-item" v-for="item in items" :key="item.id"><span style="overflow-wrap:anywhere">{{item.key}}<span class="item-label">{{new Date(item.deleted).toLocaleString()}}</span></span>
        <span><UiAction flat color="primary" label="恢复" :disable="busy" @click="restore(item)" /></span></div>
    </div>
    <footer class="actions"><UiAction v-if="cursor" flat label="更多" @click="load(cursor)" :disable="busy"/><span class="grow"/><UiAction flat label="关闭" data-dismiss/></footer>
  </article></UiModal>
</template>
<script setup>
import { api } from "boot/axios";
import { Trash2 } from "lucide-vue-next";
import { feedback } from "src/lib/feedback";
import { ref } from "vue";
const props = defineProps({ bucket: String });
const emit = defineEmits(["restored"]);
const q = feedback;
const open = ref(false);
const items = ref([]);
const cursor = ref(null);
const busy = ref(false);
const url = `/buckets/${props.bucket}/trash`;
async function load(next) {
	busy.value = true;
	try {
		const { data } = await api.get(url, { params: { cursor: next } });
		items.value = next ? [...items.value, ...data.items] : data.items;
		cursor.value = data.cursor;
		open.value = true;
	} catch {
		q.notify({ type: "negative", message: "无法加载回收站" });
	} finally {
		busy.value = false;
	}
}
async function restore({ id }) {
	busy.value = true;
	try {
		await api.post(url, { id });
		items.value = items.value.filter((i) => i.id !== id);
		emit("restored");
	} catch (e) {
		q.notify({
			type: "negative",
			message:
				e.response?.status === 409
					? "名称冲突：已跳过恢复"
					: "恢复失败",
		});
	} finally {
		busy.value = false;
	}
}
</script>
