import { test, expect } from "@playwright/test";

test.describe("Home Page", () => {
  test("should load home page successfully", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page).toHaveTitle(/(生物医药情报平台|BioIntelligence|BioMedical Finance Platform)/i);
  });

  test("should have navigation links", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('a[href="/knowledge"]')).toBeVisible();
    await expect(page.locator('a[href="/valuation"]')).toBeVisible();
  });

  test("should display main content", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page.locator("main")).toBeVisible();
  });
});
