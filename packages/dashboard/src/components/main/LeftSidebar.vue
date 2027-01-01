<template>
  <div class="sidebar-content">
    <div class="side-heading">工作区</div>
    <button class="create-btn" v-if="mainStore.canWrite(selectedBucket,folder) && selectedApp==='files'" @click="creating=!creating" :aria-expanded="creating"><Plus/>新建<ChevronDown class="ml-auto"/></button>
    <div v-else-if="!mainStore.canWrite(selectedBucket,folder)" class="read-only"><LockKeyhole/>只读</div>
    <div v-if="creating" class="menu create-menu" @click="creating=false" @keydown.esc="creating=false">
      <button @click="$refs.createFile.open()"><FilePlus/>新建文件</button><button @click="$refs.createFolder.open()"><FolderPlus/>新建文件夹</button>
      <hr/><button @click="$bus.emit('openFilesUploader')"><Upload/>上传文件</button><button @click="$bus.emit('openFoldersUploader')"><FolderUp/>上传文件夹</button>
    </div>
    <nav @click="$emit('navigate')">
      <button :class="{current:selectedApp==='files'&&!$route.query.view}" @click="gotoFiles"><Files/>文件</button>
      <button v-for="item in views" :key="item.name" :class="{current:$route.query.view===item.name}" @click="changeApp('files',item.name)"><component :is="item.icon"/>{{item.label}}</button>
      <button v-if="mainStore.config.emailRouting!==false" :class="{current:selectedApp==='email'}" @click="gotoEmail"><Mail/>邮件</button>
      <RecycleBin v-if="mainStore.config.recycleBin && mainStore.isAdmin(selectedBucket) && !mainStore.apiReadonly" :key="selectedBucket" :bucket="selectedBucket" @restored="$bus.emit('fetchFiles')"/>
    </nav>
    <div class="side-heading">存储桶</div>
    <nav @click="$emit('navigate')"><button v-for="bucket in mainStore.buckets" :key="bucket.name" :title="bucket.name" @click="$router.push({name:'files-home',params:{bucket:bucket.name}})"><Database/><span class="truncate">{{bucket.name}}</span><span v-if="selectedBucket===bucket.name" class="dot"/></button></nav>
    <div class="grow"/>
    <div class="sidebar-bottom"><button @click="showInfo"><Info/>关于</button><span>v{{mainStore.version}}</span></div>
  </div>
  <UiModal v-model="infoPopup" title="关于"><div class="card p-5 space-y-3"><h2>感谢使用 R2-Explorer！</h2><p>当前版本为 <b>{{mainStore.version}}</b></p><p v-if="mainStore.auth">{{mainStore.auth.username}} · {{mainStore.auth.type}}</p><p v-else>未登录</p><p v-if="updateAvailable"><a href="https://r2explorer.com/getting-started/updating-your-project/" target="_blank" rel="noopener">更新到 {{latestVersion}}</a></p><h3>服务器配置</h3><pre>{{JSON.stringify(mainStore.config,null,2)}}</pre><footer class="actions"><UiAction label="确定" data-dismiss/></footer></div></UiModal>
  <create-folder ref="createFolder"/><create-file ref="createFile"/>
</template>
<script>
import CreateFile from "components/files/CreateFile.vue";
import CreateFolder from "components/files/CreateFolder.vue";
import RecycleBin from "components/files/RecycleBin.vue";
import {
	ChevronDown,
	Clock,
	Database,
	FilePlus,
	Files,
	FolderPlus,
	FolderUp,
	HardDrive,
	Info,
	LockKeyhole,
	Mail,
	Plus,
	Star,
	Upload,
} from "lucide-vue-next";
import { ROOT_FOLDER, decode } from "src/appUtils";
import { useMainStore } from "stores/main-store";
import { defineComponent } from "vue";

export default defineComponent({
	name: "LeftSidebar",
	data: () => ({
		creating: false,
		infoPopup: false,
		updateAvailable: false,
		latestVersion: "",
	}),
	emits: ["navigate"],
	components: {
		CreateFolder,
		CreateFile,
		ChevronDown,
		Database,
		Files,
		FilePlus,
		FolderPlus,
		FolderUp,
		Info,
		LockKeyhole,
		Mail,
		Plus,
		Upload,
		RecycleBin,
	},
	mounted() {
		this.dismiss = (event) => {
			if (!event.target.closest(".create-menu,.create-btn"))
				this.creating = false;
		};
		document.addEventListener("pointerdown", this.dismiss);
		this.$bus.on("newFolder", this.newFolder);
		this.$bus.on("newFile", this.newFile);
		this.$bus.on("info", this.showInfo);
	},
	beforeUnmount() {
		document.removeEventListener("pointerdown", this.dismiss);
		this.$bus.off("newFolder", this.newFolder);
		this.$bus.off("newFile", this.newFile);
		this.$bus.off("info", this.showInfo);
	},
	methods: {
		async checkUpdates() {
			try {
				const resp = await fetch(
					"https://api.github.com/repos/G4brym/R2-Explorer/releases/latest",
				);
				if (!resp.ok) {
					console.log("Unable to retrieve latest r2-explorer updates :(");
					console.log(
						"Manually check them here: https://github.com/G4brym/R2-Explorer/releases",
					);
				} else {
					const parsed = await resp.json();
					const latestVersion = parsed.tag_name.replace("v", "");
					if (this.isUpdateAvailable(this.mainStore.version, latestVersion)) {
						this.latestVersion = latestVersion;
						this.updateAvailable = true;
					}
				}
			} catch {}
		},

		newFolder() {
			this.$refs.createFolder.open();
		},
		newFile() {
			this.$refs.createFile.open();
		},
		showInfo() {
			this.infoPopup = true;
			this.checkUpdates();
		},
		gotoEmail: function () {
			if (this.selectedApp !== "email") this.changeApp("email");
		},
		gotoFiles: function () {
			this.changeApp("files");
		},
		changeApp: function (app, view) {
			this.$router.push({
				name: `${app}-home`,
				query: view ? { view } : {},
				params: { bucket: this.selectedBucket },
			});
		},
		isUpdateAvailable: (currentVersion, latestVersion) => {
			// Split versions into parts and convert to numbers
			const current = currentVersion.split(".").map(Number);
			const latest = latestVersion.split(".").map(Number);

			// Compare major version
			if (latest[0] > current[0]) return true;
			if (latest[0] < current[0]) return false;

			// Compare minor version
			if (latest[1] > current[1]) return true;
			if (latest[1] < current[1]) return false;

			// Compare patch version
			if (latest[2] > current[2]) return true;

			return false;
		},
	},
	computed: {
		folder() {
			const path = this.$route.params.folder;
			return this.selectedApp === "files" && path && path !== ROOT_FOLDER
				? decode(path)
				: "";
		},
		selectedBucket: function () {
			return this.$route.params.bucket;
		},
		selectedApp: function () {
			return this.$route.name?.split("-")[0] || "files";
		},
	},
	setup() {
		const mainStore = useMainStore();

		return {
			views: [
				{ label: "收藏", name: "favorites", icon: Star },
				{ label: "最近", name: "recent", icon: Clock },
				{ label: "存储空间", name: "storage", icon: HardDrive },
			],
			mainStore,
		};
	},
});
</script>
