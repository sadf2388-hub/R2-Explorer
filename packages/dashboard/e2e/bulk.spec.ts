import { expect, test } from "@playwright/test";
import { BUCKET, uploadFile, deleteObject } from "./helpers";
test("range selection, copy, move and delete", async ({ page, request }) => {
	const files = ["bulk-a.txt", "bulk-b.txt", "bulk-c.txt"];
	for (const key of files) await uploadFile(request, key, key);
	try {
		await page.goto(`/${BUCKET}/files`);
		const table = page.locator(".file-table");
		const toolbar = page.getByRole("toolbar", { name: "已选项目" });
		for (const [label, folder] of [
		["复制", "Copy"],
		["移动", "Move"],
		["删除", null],
	] as const) {
			await table.getByText(files[0]).click({ modifiers: ["Control"] });
			await table.getByText(files[2]).click({ modifiers: ["Shift"] });
			await expect(toolbar).toContainText("已选 3 项");
			await toolbar.getByRole("button", { name: label, exact: true }).click();
			if (folder) await page.locator(".dialog input").fill(folder);
			await page.getByRole("button", { name: "确定" }).click();
			await expect(toolbar).toHaveCount(0);
			if (folder === "Move") await table.getByText("Move/").dblclick();
		}
		await expect(table.getByText(files[0])).toHaveCount(0);
		for (const key of files)
			expect(
				await (
					await request.get(`/api/buckets/${BUCKET}/${btoa(`Copy/${key}`)}`)
				).text(),
			).toBe(key);
	} finally {
		for (const prefix of ["", "Copy/", "Move/"])
			for (const key of files) await deleteObject(request, prefix + key);
	}
});

test("deleting a folder named / keeps the rest of the bucket", async ({
	page,
	request,
}) => {
	const keys = ["/e2e-slash.txt", "e2e-slash.txt"];
	for (const key of keys) await uploadFile(request, key, key);
	try {
		await page.goto(`/${BUCKET}/files`);
		await page.getByLabel("选择 /", { exact: true }).check();
		await page
			.getByRole("toolbar")
			.getByRole("button", { name: "删除" })
			.click();
		await page.getByRole("button", { name: "确定" }).click();
		await expect(page.getByLabel("选择 /", { exact: true })).toHaveCount(0);
		await expect(
			page.locator(".file-table").getByText("e2e-slash.txt"),
		).toBeVisible();
		const status = async (key: string) =>
			(
				await request.get(
					`/api/buckets/${BUCKET}/${encodeURIComponent(btoa(key))}/head`,
				)
			).status();
		expect(await status(keys[0])).toBe(404);
		expect(await status(keys[1])).toBe(200);
	} finally {
		for (const key of keys) await deleteObject(request, key);
	}
});

test("dragging into a folder keeps its exact key", async ({
	page,
	request,
}) => {
	const keys = ["/doc", "/docs/keep.txt", "/docs/doc", "docs/doc"];
	for (const key of keys.slice(0, 2)) await uploadFile(request, key, key);
	const status = async (key: string) =>
		(
			await request.get(
				`/api/buckets/${BUCKET}/${encodeURIComponent(btoa(key))}/head`,
			)
		).status();
	try {
		await page.goto(`/${BUCKET}/files/${encodeURIComponent(btoa("/"))}`);
		const table = page.locator(".file-table");
		await table
			.getByText("doc", { exact: true })
			.dragTo(table.getByText(/^docs\/?$/));
		const ok = page.getByRole("button", { name: "确定" });
		await ok.click({ timeout: 3000 }).catch(() => {});
		await expect.poll(() => status("/docs/doc")).toBe(200);
		expect(await status("/doc")).toBe(404);
		expect(await status("docs/doc")).toBe(404);
	} finally {
		for (const key of keys) await deleteObject(request, key);
	}
});

test("editing metadata from search keeps the existing values", async ({
	page,
	request,
}) => {
	const key = "e2e-meta-search.md";
	await uploadFile(request, key, "text");
	const url = `/api/buckets/${BUCKET}/${encodeURIComponent(btoa(key))}`;
	try {
		await request.post(url, {
			data: {
				httpMetadata: { contentType: "text/markdown" },
				customMetadata: { owner: "me" },
			},
		});
		await page.goto(`/${BUCKET}/files`);
		await page.getByLabel("搜索筛选").click();
		await page.getByPlaceholder("全盘搜索…").fill("meta-search");
		await page.getByText("应用筛选").click();
		await page.getByText(key).first().click({ button: "right" });
		await page.getByText("更新元数据").click();
		const save = page.getByRole("button", { name: "更新元数据" });
		await expect(save).toBeEnabled();
		await save.click();
		await expect(page.getByText("文件已更新！")).toBeVisible();
		const head = await (await request.get(`${url}/head`)).json();
		expect(head.httpMetadata.contentType).toBe("text/markdown");
		expect(head.customMetadata).toEqual({ owner: "me" });
	} finally {
		await deleteObject(request, key);
	}
});

test("editing the content from search keeps the metadata", async ({
	page,
	request,
}) => {
	const key = "e2e-content-search.txt";
	await uploadFile(request, key, "before");
	const url = `/api/buckets/${BUCKET}/${encodeURIComponent(btoa(key))}`;
	const httpMetadata = {
		contentType: "text/x-custom",
		cacheControl: "max-age=60",
	};
	try {
		await request.post(url, {
			data: { httpMetadata, customMetadata: { owner: "me" } },
		});
		await page.goto(`/${BUCKET}/files`);
		await page.getByLabel("搜索筛选").click();
		await page.getByPlaceholder("全盘搜索…").fill("content-search");
		await page.getByText("应用筛选").click();
		await page.locator(".file-table").getByText(key).dblclick();
		await page.getByRole("button", { name: "编辑", exact: true }).click();
		await page.locator("textarea").fill("after");
		await page.getByRole("button", { name: "保存", exact: true }).click();
		await expect(page.getByText("文件已更新！")).toBeVisible();
		expect(await (await request.get(url)).text()).toBe("after");
		const head = await (await request.get(`${url}/head`)).json();
		expect(head.httpMetadata).toMatchObject(httpMetadata);
		expect(head.customMetadata).toEqual({ owner: "me" });
	} finally {
		await deleteObject(request, key);
	}
});
