import { test, expect } from "@playwright/test";
import { uploadFile, deleteObject } from "./helpers";
test("public reader signs in and can write only inside the granted folder", async ({
	page,
	request,
}) => {
	await uploadFile(request, "shared/hello.txt", "visible");
	await uploadFile(request, "secret.txt", "private");
	try {
		await page.setExtraHTTPHeaders({ "x-test-roles": "on" });
		await page.goto("/");
		await expect(page.getByText("shared/")).toBeVisible();
		await expect(page.getByText("secret.txt")).toHaveCount(0);
		await expect(page.getByText("管理分享链接")).toHaveCount(0);
		await page.getByRole("link", { name: "登录" }).click();
		await page.getByLabel("用户名").fill("writer");
		await page.getByLabel("密码").fill("test-only");
		await page.getByRole("button", { name: "登录" }).click();
		await expect(page.getByText("只读")).toBeVisible();
		await page.getByText("shared/").dblclick();
		await expect(page.getByRole("button", { name: "新建" })).toBeVisible();
		await page.getByText("hello.txt").click({ button: "right" });
		await expect(page.getByText("重命名")).toBeVisible();
		await expect(page.getByText("创建分享链接")).toHaveCount(0);
	} finally {
		await deleteObject(request, "shared/hello.txt");
		await deleteObject(request, "secret.txt");
	}
});
