<template>

  <UiModal v-model="createShareModal" @hide="resetCreate">
    <article class="card" style="width:460px;">
      <section class="section row items-center">
        <UiIcon icon="share" color="blue" text-color="white" />
        <span class="ml-2 text-h6">{{editing?'编辑分享':row?.type==='folder'?'分享文件夹':'分享文件'}}</span>
      </section>

      <section class="section" v-if="row">
        <div class="text-subtitle2 mb-2"><div v-if="row.type==='folder'">此路径下当前及未来的所有文件将对持有链接者公开。</div>路径：<code>{{ row.name }}</code></div>

        <UiField
          v-model.number="expiresInHours"
          type="number"
          label="有效期（小时，0 = 永不过期）"
          :hint="editing?'留空保持当前有效期；填 0 取消有效期':'填 0 表示永久有效'"
          min="0"
          class="mb-4"
        />

        <UiField
          v-model="password"
          type="password"
          label="密码（可选）"
          :hint="editing?'留空保持原密码':'留空表示不设密码'"
          class="mb-4"
        />

        <label v-if="editing && !password"><input type="checkbox" v-model="removePassword" /> 移除密码</label>
        <UiField
          v-model.number="maxDownloads"
          type="number"
          label="最大下载次数（可选）"
          hint="填 0 表示不限下载次数"
          min="0"
          class="mb-4"
        />

        <div v-if="shareUrl" class="mt-4 p-4 bg-muted rounded-lg">
          <div class="text-subtitle2 mb-2">分享链接已创建！</div>
          <div class="flex items-center">
            <UiField
              v-model="shareUrl"
              readonly
              dense
              outlined
              class="col"
            />
            <UiAction
              flat
              round
              dense
              icon="content_copy"
              color="primary"
              class="ml-2"
              @click="copyToClipboard(shareUrl)"
            >
              <span class="sr-only">复制到剪贴板</span>
            </UiAction>
          </div>
          <div v-if="expiresAt" class="text-caption mt-2">
            过期时间：{{ formatExpiry(expiresAt) }}
          </div>
        </div>
      </section>

      <footer class="actions" align="right">
        <UiAction flat label="关闭" color="primary" data-dismiss />
        <UiAction
          v-if="!shareUrl"
          flat
          :label="editing?'保存更改':'创建链接'"
          color="blue"
          :loading="loading"
          @click="createShare"
        />
      </footer>
    </article>
  </UiModal>


  <UiModal v-model="manageSharesModal" @hide="resetManage">
    <article class="card" style="width:840px;">
      <section class="section row items-center">
        <UiIcon icon="link" color="blue" text-color="white" />
        <span class="ml-2 text-h6">管理分享链接</span>
        <span class="grow" />
        <UiAction icon="close" flat round dense data-dismiss />
      </section>

      <section class="section">
        <div>已加载 {{shares.length}} 个 · 共 {{shares.reduce((sum,s)=>sum+s.currentDownloads,0)}} 次下载</div>
        <div v-if="loadingShares" class="skeleton"/>
        <p v-else-if="!shares.length" class="p-4">暂无分享链接。</p>
        <article class="share-row" v-for="entry of shares" :key="entry.shareId">
          <div class="min-w-0"><strong>{{entry.key}}</strong><a :href="entry.shareUrl" target="_blank" rel="noreferrer" class="block truncate">{{entry.shareUrl}}</a><small>创建于 {{formatExpiry(entry.createdAt)}} {{entry.hasPassword?'· 有密码保护':''}}</small></div>
          <div>{{entry.isExpired?'已过期':'有效'}} · {{entry.currentDownloads}} <span v-if="entry.maxDownloads">/ {{entry.maxDownloads}}</span><span v-else>/ ∞</span></div>
          <div class="flex"><UiAction round icon="content_copy" aria-label="复制链接" @click="copyToClipboard(entry.shareUrl)"/><UiAction round icon="edit" aria-label="编辑分享" @click="editShare(entry)"/><UiAction round icon="delete" aria-label="撤销分享" @click="deleteShare(entry)"/></div>
        </article>
        <UiAction v-if="cursor" flat label="加载更多分享" :loading="loadingShares" @click="loadShares(cursor)"/>
      </section>
    </article>
  </UiModal>
</template>

<script>
import { apiHandler } from "src/appUtils";
import { feedback } from "src/lib/feedback";
import { defineComponent } from "vue";

export default defineComponent({
	name: "ShareFile",
	data: () => ({
		row: null,
		createShareModal: false,
		request: 0,
		manageSharesModal: false,
		loading: false,
		loadingShares: false,
		expiresInHours: 0,
		password: "",
		maxDownloads: 0,
		shareUrl: "",
		shareId: "",
		expiresAt: null,
		shares: [],
		editing: null,
		removePassword: false,
		cursor: null,
	}),
	methods: {
		openCreateShare: function (row) {
			this.createShareModal = true;
			this.row = row;
		},
		openManageShares: async function () {
			this.manageSharesModal = true;
			await this.loadShares();
		},
		editShare(row) {
			this.editing = row.shareId;
			this.maxDownloads = row.maxDownloads || 0;
			this.expiresInHours = null;
			this.openCreateShare({ ...row, name: row.key });
		},
		loadShares: async function (cursor) {
			this.loadingShares = true;
			try {
				const response = await apiHandler.listShares(
					this.selectedBucket,
					cursor,
				);
				this.cursor = response.data.cursor;
				this.shares = cursor
					? [...this.shares, ...response.data.shares]
					: response.data.shares;
			} catch (error) {
				this.q.notify({
					type: "negative",
					message: "加载分享链接失败",
					caption: error.message,
				});
			} finally {
				this.loadingShares = false;
			}
		},
		createShare: async function () {
			this.loading = true;
			const request = this.request;
			try {
				const options = {};
				if (this.editing) {
					options.shareId = this.editing;
					if (this.removePassword) options.password = "";
				}

				if (
					this.expiresInHours > 0 ||
					(this.editing && this.expiresInHours === 0)
				) {
					options.expiresIn = this.expiresInHours * 3600; // Convert hours to seconds
				}

				if (this.password) {
					options.password = this.password;
				}

				// Omitted keeps the current limit when editing, 0 removes it
				if (this.maxDownloads > 0 || this.editing) {
					options.maxDownloads = this.maxDownloads || 0;
				}

				const response = await apiHandler.createShareLink(
					this.selectedBucket,
					this.row.key,
					options,
				);

				// The popup was closed, it may be open for another file by now
				if (request !== this.request) return;

				if (this.editing) {
					this.createShareModal = false;
					await this.loadShares();
					return;
				}
				this.shareUrl = response.data.shareUrl;
				this.shareId = response.data.shareId;
				this.expiresAt = response.data.expiresAt;

				this.q.notify({
					type: "positive",
					message: "分享链接已创建！",
					icon: "share",
				});
			} catch (error) {
				this.q.notify({
					type: "negative",
					message: "创建分享链接失败",
					caption: error.response?.data?.message || error.message,
				});
			} finally {
				if (request === this.request) this.loading = false;
			}
		},
		deleteShare: async function (share) {
			this.q
				.dialog({
					title: "撤销分享链接",
					message: `确定要撤销 "${share.key}" 的分享链接吗？`,
					cancel: true,
					persistent: true,
				})
				.onOk(async () => {
					try {
						await apiHandler.deleteShareLink(
							this.selectedBucket,
							share.shareId,
						);
						this.q.notify({
							type: "positive",
							message: "分享链接已撤销",
						});
						await this.loadShares();
					} catch (error) {
						this.q.notify({
							type: "negative",
							message: "撤销分享链接失败",
							caption: error.message,
						});
					}
				});
		},
		copyToClipboard: function (text) {
			navigator.clipboard.writeText(text);
			this.q.notify({
				type: "positive",
				message: "已复制到剪贴板！",
				icon: "content_copy",
				timeout: 1000,
			});
		},
		formatExpiry: (timestamp) => new Date(timestamp).toLocaleString(),
		resetCreate: function () {
			this.request++;
			this.createShareModal = false;
			this.loading = false;
			this.expiresInHours = 0;
			this.password = "";
			this.maxDownloads = 0;
			this.shareUrl = "";
			this.shareId = "";
			this.expiresAt = null;
			this.editing = null;
			this.removePassword = false;
			this.row = null;
		},
		resetManage: function () {
			this.manageSharesModal = false;
			this.loadingShares = false;
			this.shares = [];
		},
	},
	watch: {
		// The open popup is about files that are no longer on screen
		selectedBucket: function () {
			this.createShareModal = false;
			this.manageSharesModal = false;
		},
	},
	computed: {
		selectedBucket: function () {
			return this.$route.params.bucket;
		},
	},
	setup() {
		return {
			q: feedback,
		};
	},
});
</script>
