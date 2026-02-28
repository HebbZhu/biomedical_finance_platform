import { test, expect } from "@playwright/test";

test.describe("Home Page", () => {
  test("should load home page successfully", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/BioMedical Finance Platform/i);
  });

  test("should have navigation links", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /project monitor/i }),
    ).toBeVisible();
  });

  test("should display main content", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("main")).toBeVisible();
  });
});
