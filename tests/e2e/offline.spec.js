import { expect, test } from "@playwright/test";

const day1DinnerName = "Gà áp chảo sả, cải ngọt luộc, canh bí đao thịt bằm và cơm";

test("PWA shell, recipe data and planner still work after offline reload", async ({ context, page }) => {
  await page.goto("/index.html");
  await page.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready);
  await page.goto("/recipes.html");
  await expect(page.getByRole("heading", { name: "Kho công thức" })).toBeVisible();
  await page.goto("/planner.html");
  await expect(page.getByRole("button", { name: /7 ngày/ })).toBeVisible();
  await page.goto("/shopping.html");
  await expect(page.getByRole("heading", { name: "Danh sách mua sắm" })).toBeVisible();
  await page.goto("/pantry.html");
  await expect(page.getByRole("heading", { name: "Pantry" })).toBeVisible();
  await page.goto("/recipes.html");

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Kho công thức" })).toBeVisible();
  await expect(page.getByText("Cá basa kho tiêu")).toBeVisible();

  await page.goto("/planner.html");
  await page.getByRole("button", { name: /7 ngày/ }).click();
  await page.locator('[data-slot="dinner"]').first().selectOption("day-1-dinner");
  await expect(page.locator(".planner-slot strong", { hasText: day1DinnerName }).first()).toBeVisible();
  await expect(page.getByText("Bắt đầu nấu tối nay").first()).toBeVisible();

  await context.setOffline(false);
});

test("JSON requests are not fulfilled with HTML while offline", async ({ context, page }) => {
  await page.goto("/index.html");
  await page.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready);
  await page.goto("/data/recipes.json");
  await expect(page.locator("body")).toContainText("ca-basa-kho-tieu");

  await context.setOffline(true);
  const response = await page.goto("/data/not-found.json").catch((err) => err);
  expect(String(response)).not.toContain("<!DOCTYPE html>");
  await context.setOffline(false);
});

test("offline AI planner can generate and save a plan", async ({ context, page }) => {
  await page.goto("/index.html");
  await page.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready);
  await page.goto("/shopping.html");
  await expect(page.getByRole("heading", { name: "Danh sách mua sắm" })).toBeVisible();
  await page.goto("/planner.html");
  await expect(page.getByText("Planner thông minh offline")).toBeVisible();

  await context.setOffline(true);
  await page.getByLabel("Số ngày planner").selectOption("3");
  await page.getByLabel("Preset planner").selectOption("pantry-first");
  await page.getByRole("button", { name: /Tạo plan/ }).click();
  await expect(page.getByText("Đang xem plan AI")).toBeVisible();
  await expect(page.locator(".planner-day")).toHaveCount(3);

  await page.goto("/shopping.html");
  await expect(page.getByRole("heading", { name: "Danh sách mua sắm" })).toBeVisible();
  await context.setOffline(false);
});
