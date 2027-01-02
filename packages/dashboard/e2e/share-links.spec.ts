import { test, expect } from "@playwright/test";
import { uploadFile, deleteObject, cleanupPrefix, BUCKET } from "./helpers";

test.describe("Share links", () => {
	test.beforeAll(async ({ request }) => {
		await uploadFile(request, "e2e-share-file.txt", "shareable content");
	});

	test.afterAll(async ({ request }) => {
		await deleteObject(request, "e2e-share-file.txt");
		await cleanupPrefix(request, ".r2-explorer/sharable-links/");
	});

	test("opens create share link dialog from context menu", async ({ page }) => {
		await page.goto(`/${BUCKET}/files`);
		await expect(page.locator("text=e2e-share-file.txt")).toBeVisible({
			timeout: 10_000,
		});

		await page.locator("text=e2e-share-file.txt").click({ button: "right" });
		await page.locator(".menu").getByText("创建分享链接").click();

		// Share link dialog should open
		await expect(page.locator("text=分享文件")).toBeVisible({
			timeout: 5_000,
		});
		await expect(page.locator("text=有效期")).toBeVisible();
	});

	test("creates a share link and shows the URL", async ({ page }) => {
		await page.goto(`/${BUCKET}/files`);
		await expect(page.locator("text=e2e-share-file.txt")).toBeVisible({
			timeout: 10_000,
		});

		await page.locator("text=e2e-share-file.txt").click({ button: "right" });
		await page.locator(".menu").getByText("创建分享链接").click();
		await expect(page.locator("text=分享文件")).toBeVisible({
			timeout: 5_000,
		});

		await page.getByRole("button", { name: "创建链接" }).click();

		await expect(
			page.locator(".dialog").locator("text=分享链接已创建！"),
		).toBeVisible({ timeout: 5_000 });
	});

	test("creates a share link with expiration and password", async ({
		page,
	}) => {
		await page.goto(`/${BUCKET}/files`);
		await expect(page.locator("text=e2e-share-file.txt")).toBeVisible({
			timeout: 10_000,
		});

		await page.locator("text=e2e-share-file.txt").click({ button: "right" });
		await page.locator(".menu").getByText("创建分享链接").click();
		await expect(page.locator("text=分享文件")).toBeVisible({
			timeout: 5_000,
		});

		// Set expiration to 24 hours
		const expirationInput = page
			.locator('.dialog input[type="number"]')
			.first();
		await expirationInput.fill("24");

		// Set password
		const passwordInput = page.locator('.dialog input[type="password"]');
		await passwordInput.fill("e2e-secret");

		// Set max downloads
		const maxDownloadsInput = page
			.locator('.dialog input[type="number"]')
			.last();
		await maxDownloadsInput.fill("5");

		await page.getByRole("button", { name: "创建链接" }).click();

		// Share link should be created with URL shown
		await expect(
			page.locator(".dialog").locator("text=分享链接已创建！"),
		).toBeVisible({ timeout: 5_000 });
	});

	test("opens manage shares dialog", async ({ page }) => {
		await page.goto(`/${BUCKET}/files`);
		await expect(page.locator(".file-table")).toBeVisible({ timeout: 10_000 });

		await page.getByRole("button", { name: "管理分享链接" }).click();

		await expect(
			page.locator(".dialog").locator("text=管理分享链接"),
		).toBeVisible({
			timeout: 5_000,
		});
	});

	test("shows created share links in manage dialog", async ({ page }) => {
		await page.goto(`/${BUCKET}/files`);
		await expect(page.locator("text=e2e-share-file.txt")).toBeVisible({
			timeout: 10_000,
		});

		// Create a share link first so there's something to show
		await page.locator("text=e2e-share-file.txt").click({ button: "right" });
		await page.locator(".menu").getByText("创建分享链接").click();
		await expect(page.locator("text=分享文件")).toBeVisible({
			timeout: 5_000,
		});
		await page.getByRole("button", { name: "创建链接" }).click();
		await expect(
			page.locator(".dialog").locator("text=分享链接已创建！"),
		).toBeVisible({ timeout: 5_000 });

		// Close the create dialog
		await page
			.locator(".dialog")
			.getByRole("button", { name: "关闭" })
			.click();
		await expect(page.locator(".dialog")).not.toBeVisible({
			timeout: 3_000,
		});

		// Open manage shares
		await page.getByRole("button", { name: "管理分享链接" }).click();
		await expect(
			page.locator(".dialog").locator("text=管理分享链接"),
		).toBeVisible({
			timeout: 5_000,
		});

		// The share link we just created should appear with file name
		await expect(
			page.locator(".dialog").locator("text=e2e-share-file.txt").first(),
		).toBeVisible({ timeout: 5_000 });

		// Should show Active status
		await expect(
			page.locator(".dialog").locator("text=有效").first(),
		).toBeVisible();
	});

	test("revokes a share link from manage dialog", async ({ page }) => {
		// First create a share link to revoke
		await page.goto(`/${BUCKET}/files`);
		await expect(page.locator("text=e2e-share-file.txt")).toBeVisible({
			timeout: 10_000,
		});

		await page.locator("text=e2e-share-file.txt").click({ button: "right" });
		await page.locator(".menu").getByText("创建分享链接").click();
		await expect(page.locator("text=分享文件")).toBeVisible({
			timeout: 5_000,
		});
		await page.getByRole("button", { name: "创建链接" }).click();
		await expect(
			page.locator(".dialog").locator("text=分享链接已创建！"),
		).toBeVisible({ timeout: 5_000 });

		// Close the create dialog
		await page
			.locator(".dialog")
			.getByRole("button", { name: "关闭" })
			.click();
		await expect(page.locator("text=分享文件")).not.toBeVisible({
			timeout: 3_000,
		});

		// Open manage shares
		await page.getByRole("button", { name: "管理分享链接" }).click();
		await expect(
			page.locator(".dialog").locator("text=管理分享链接"),
		).toBeVisible({
			timeout: 5_000,
		});

		const revoke = page.getByRole("button", { name: "撤销分享" });
		await expect(revoke.first()).toBeVisible();
		const count = await revoke.count();
		await revoke.first().click();
		await page.getByRole("button", { name: "确定" }).click();
		await expect(revoke).toHaveCount(count - 1);
	});
});
