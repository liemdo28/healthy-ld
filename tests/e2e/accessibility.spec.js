import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  "/index.html",
  "/recipes.html",
  "/recipe.html?id=ca-basa-kho-tieu",
  "/planner.html",
  "/shopping.html",
  "/pantry.html",
  "/ingredients.html",
  "/health.html",
  "/reference.html",
  "/progress.html",
  "/settings.html",
];

test.describe("accessibility", () => {
  test.describe.configure({ mode: "serial" });

  for (const path of pages) {
    test(`${path} has no axe violations`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }
});
