<template>
  <UiModal v-model="modal" @hide="cancel">
    <article class="card" style="width: 390px">
      <form
        @submit.prevent="onSubmit"
      >
        <section class="section">
          <div class="text-h6">新建文件夹名</div>
        </section>

        <section class="section pt-0">
          <UiField dense v-model="newFolderName" autofocus
                   lazy-rules
                   :rules="[ val => val && val.length > 0 || '请输入内容']" />
        </section>

        <footer align="right" class="actions text-primary">
          <UiAction flat label="取消" data-dismiss />
          <UiAction flat label="创建" type="submit" :loading="loading" />
        </footer>
      </form>
    </article>
  </UiModal>
</template>

<script>
import { ROOT_FOLDER, apiHandler, decode } from "src/appUtils";
import { useMainStore } from "stores/main-store";
import { defineComponent } from "vue";

export default defineComponent({
	name: "CreateFolder",
	data: () => ({
		modal: false,
		newFolderName: "",
		loading: false,
	}),
	methods: {
		cancel: function () {
			this.modal = false;
			this.newFolderName = "";
			this.loading = false;
		},
		onSubmit: async function () {
			this.loading = true;
			await apiHandler.createFolder(
				`${this.selectedFolder + this.newFolderName.replace(/^\/+/, "")}/`,
				this.selectedBucket,
			);
			this.$bus.emit("fetchFiles");
			this.loading = false;
			this.modal = false;
			this.newFolderName = "";
		},
		open: function () {
			this.modal = true;
		},
	},
	computed: {
		selectedBucket: function () {
			return this.$route.params.bucket;
		},
		selectedFolder: function () {
			if (
				this.$route.params.folder &&
				this.$route.params.folder !== ROOT_FOLDER
			) {
				return decode(this.$route.params.folder);
			}
			return "";
		},
	},
	setup() {
		const mainStore = useMainStore();

		return {
			mainStore,
		};
	},
});
</script>
