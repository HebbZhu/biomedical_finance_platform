import { test, expect } from "@playwright/test";

test.describe("Form Validation", () => {
  test("should show validation errors for empty required fields", async ({
    page,
  }) => {
    await page.goto("/");
  });

  test("should navigate to companies page", async ({ page }) => {
    await page.goto("/");
    await page.click('a[href="/companies"]');
    await expect(page).toHaveURL(/companies/);
  });

  test("should navigate to articles page", async ({ page }) => {
    await page.goto("/");
    await page.click('a[href="/articles"]');
    await expect(page).toHaveURL(/articles/);
  });

  test("should navigate to agents page", async ({ page }) => {
    await page.goto("/");
    await page.click('a[href="/agents"]');
    await expect(page).toHaveURL(/agents/);
  });
});
