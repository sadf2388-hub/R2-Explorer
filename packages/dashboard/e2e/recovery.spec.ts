import { expect, test } from "@playwright/test";
import { BUCKET, uploadFile, deleteObject } from "./helpers";
test("protects conflicting names and restores deleted files", async ({
	page,
	request,
}) => {
	const key = "recover.txt",
		other = "target.txt";
	await uploadFile(request, key, "original");
	await uploadFile(request, other, "destination");
	try {
		await page.setExtraHTTPHeaders({ "x-test-bin": "on" });
		await page.goto(`/${BUCKET}/files`);
		const row = page.locator(".file-table").getByText(key);
		await row.click({ button: "right" });
		await page.getByText("重命名").click();
		await page.locator(".dialog input").fill(other);
		await page.getByRole("button", { name: "重命名" }).click();
		await expect(page.getByText("名称冲突")).toBeVisible({
			timeout: 3000,
		});
		await page.getByRole("button", { name: "确定" }).click();
		await row.click({ button: "right" });
		await page.getByText("删除", { exact: true }).click();
		await page.getByRole("button", { name: "删除" }).click();
		await expect(row).toHaveCount(0);
		await page.getByRole("button", { name: "回收站" }).click();
		await page
			.locator(".list-item")
			.filter({ hasText: key })
			.getByRole("button", { name: "恢复" })
			.first()
			.click();
		await expect(row).toBeVisible();
		for (const [name, value] of [
			[key, "original"],
			[other, "destination"],
		])
			expect(
				await (
					await request.get(`/api/buckets/${BUCKET}/${btoa(name)}`)
				).text(),
			).toBe(value);
	} finally {
		await deleteObject(request, key);
		await deleteObject(request, other);
	}
});
