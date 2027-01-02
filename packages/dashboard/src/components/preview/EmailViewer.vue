<template>
  <div v-if="failed" role="alert">无法读取此邮件。</div>
  <div v-else-if="!emailData" class="skeleton"/>
  <div v-else class="space-y-4 break-words">
    <h2>{{ emailData.subject }}</h2>
    <div class="muted">
      <div>发件人：{{ emailData.from?.name }} &lt;{{ emailData.from?.address }}&gt;</div>
      <div>收件人：{{ (emailData.to || []).map((to) => `${to.name} <${to.address}>`.trim()).join(", ") }}</div>
      <div v-if="emailData.date">{{ new Date(emailData.date).toLocaleString() }}</div>
    </div>
    <hr/>
    <p v-if="!emailData.html && !emailData.text">此邮件没有 HTML 或纯文本内容</p>
    <div v-if="emailData.html" class="whitespace-pre-wrap" v-text="emailData.htmlAsText"></div>
    <details v-if="emailData.text" :open="!emailData.html">
      <summary>纯文本</summary>
      <div class="mt-3 whitespace-pre-wrap" v-text="emailData.text"></div>
    </details>
    <template v-if="emailData.attachments?.length">
      <h3>此邮件有 {{ emailData.attachments.length }} 个附件：</h3>
      <div v-for="attachment of emailData.attachments" :key="attachment.filename" class="muted">{{ attachment.filename }}</div>
    </template>
  </div>
</template>

<script>
import { convert } from "html-to-text";
import PostalMime from "postal-mime";

export default {
	props: ["filedata"],
	data: () => ({
		emailData: null,
		failed: false,
	}),
	methods: {
		async parseEmail() {
			try {
				const parser = new PostalMime();
				const parsedEmail = await parser.parse(this.filedata);

				if (parsedEmail.html)
					parsedEmail.htmlAsText = convert(parsedEmail.html, {});
				this.emailData = parsedEmail;
			} catch (error) {
				console.error("Error parsing email data:", error);
				this.failed = true;
			}
		},
	},
	async mounted() {
		await this.parseEmail();
	},
};
</script>
