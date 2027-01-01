import { test, expect } from "@playwright/test";
import { BUCKET, uploadFile, deleteObject, cleanupPrefix } from "./helpers";
test("shares a virtual folder, edits its limit and counts downloads", async ({
	page,
	request,
}) => {
	const key = "ab?/nested/a&b.txt";
	await uploadFile(request, key, "shared");
	try {
		await page.goto(`/${BUCKET}/files`);
		await page
			.locator(".file-table")
			.getByText("ab?/")
			.click({ button: "right" });
		await page.locator(".menu").getByText("创建分享链接").click();
		await page.getByRole("button", { name: "创建链接" }).click();
		await expect(
			page.locator(".dialog").getByText("分享链接已创建！", { exact: true }),
		).toBeVisible();
		const url = await page.locator(".dialog input[readonly]").inputValue();
		await page
			.locator(".dialog")
			.getByRole("button", { name: "关闭" })
			.click();
		await page.getByRole("button", { name: "管理分享链接" }).click();
		await page.getByRole("button", { name: "编辑分享" }).first().click();
		await page.locator(".dialog input[type=number]").last().fill("1");
		await page.getByRole("button", { name: "保存更改" }).click();
		await expect(page.getByText("/ 1", { exact: true })).toBeVisible();
		await page.goto(url);
		const link = page.getByRole("link", { name: "nested/a&b.txt" });
		await expect(link).toBeVisible();
		const download = page.waitForEvent("download");
		await link.click();
		expect((await download).suggestedFilename()).toBe("a&b.txt");
		expect((await request.get(url)).status()).toBe(403);
	} finally {
		await deleteObject(request, key);
		await cleanupPrefix(request, ".r2-explorer/sharable-links/");
	}
});
