import { test, expect } from "@playwright/test";

test.describe("Navigation", () => {
  test("should redirect root to chat page", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/chat$/);
  });

  test("should navigate to intelligence page", async ({ page }) => {
    await page.goto("/");
    await page.click('a[href="/intelligence"]');
    await expect(page).toHaveURL(/\/intelligence$/);
  });

  test("should navigate to knowledge page", async ({ page }) => {
    await page.goto("/");
    await page.click('a[href="/knowledge"]');
    await expect(page).toHaveURL(/\/knowledge$/);
  });

  test("should navigate to valuation page", async ({ page }) => {
    await page.goto("/");
    await page.click('a[href="/valuation"]');
    await expect(page).toHaveURL(/\/valuation$/);
  });
});
