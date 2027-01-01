import { test, expect } from "@playwright/test";
import { BUCKET, uploadFile, deleteObject } from "./helpers";
test("search nested files by fragment, extension, size and date", async ({
	page,
	request,
}) => {
	const keys = [
		"sub/abFragment.txt",
		"sub/abFragment.csv",
		"sub/smallfragment.txt",
	];
	for (const key of keys)
		await uploadFile(request, key, key.includes("small") ? "a" : "abcdef");
	try {
		await page.goto(`/${BUCKET}/files`);
		await page.getByLabel("搜索筛选").click();
		await page.getByPlaceholder("全盘搜索…").fill("frag");
		await page.getByLabel("扩展名").fill("txt");
		await page.getByLabel("最小字节数").fill("4");
		await page.getByLabel("开始日期", { exact: true }).fill("2020-01-01");
		await page.getByText("应用筛选").click();
		await expect(page.getByText(keys[0])).toBeVisible();
		await expect(page.locator(".file-table tbody tr")).toHaveCount(1);
	} finally {
		for (const key of keys) await deleteObject(request, key);
	}
});
