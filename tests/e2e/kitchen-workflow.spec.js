import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.clear());
});

test("planner to shopping to pantry persists and survives export/import", async ({ page }) => {
  await page.goto("/planner.html");
  await page.getByRole("button", { name: /7 ngày/ }).click();

  const dinnerSelect = page.locator('[data-slot="dinner"]').first();
  await dinnerSelect.selectOption("day-1-dinner");
  await expect(page.locator(".planner-slot strong", { hasText: "Gà áp chảo sả, cải ngọt, canh bí đao và cơm" }).first()).toBeVisible();
  await expect(page.getByText("Đủ đạm + rau + canh + cơm").first()).toBeVisible();

  const lunchSelect = page.locator('[data-slot="lunchNextDay"]').first();
  await lunchSelect.selectOption("day-1-lunch");
  await expect(page.locator(".planner-slot strong", { hasText: "Cá basa kho tiêu, rau muống luộc, canh rong biển đậu hũ và cơm" }).first()).toBeVisible();

  await page.reload();
  await expect(page.locator(".planner-slot strong", { hasText: "Gà áp chảo sả, cải ngọt, canh bí đao và cơm" }).first()).toBeVisible();
  await expect(page.locator(".planner-slot strong", { hasText: "Cá basa kho tiêu, rau muống luộc, canh rong biển đậu hũ và cơm" }).first()).toBeVisible();

  await page.goto("/shopping.html");
  await expect(page.getByText("Gạo lứt/gạo trắng").first()).toBeVisible();
  await expect(page.getByText("Kho Sauce")).toBeVisible();
  await expect(page.getByText("Vegetable Broth")).toBeVisible();
  await expect(page.getByText("Cá basa phi lê")).toBeVisible();
  await page.getByLabel(/Cá basa phi lê/).check();
  await expect(page.getByText("Còn cần mua")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel(/Cá basa phi lê/)).toBeChecked();

  await page.goto("/pantry.html");
  const fishSauceInput = page.getByLabel("Số lượng Nước mắm");
  await fishSauceInput.fill("50");
  await fishSauceInput.dispatchEvent("change");
  await expect(page.getByText("Sắp hết").first()).toBeVisible();

  await page.goto("/settings.html");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Xuất JSON/ }).click();
  const download = await downloadPromise;
  const exportedPath = await download.path();
  expect(exportedPath).toBeTruthy();

  await page.getByRole("button", { name: /^Xóa$/ }).click();
  await page.getByRole("button", { name: "Xác nhận" }).click();
  await expect(page.getByText("Đã xóa dữ liệu cục bộ")).toBeVisible();

  await page.setInputFiles('[data-import]', exportedPath);
  await expect(page.getByText("Đã nhập dữ liệu")).toBeVisible();

  await page.goto("/planner.html");
  await expect(page.locator(".planner-slot strong", { hasText: "Cá basa kho tiêu, rau muống luộc, canh rong biển đậu hũ và cơm" }).first()).toBeVisible();
  await page.goto("/shopping.html");
  await expect(page.getByLabel(/Cá basa phi lê/)).toBeChecked();
  await page.goto("/pantry.html");
  await expect(page.getByLabel("Số lượng Nước mắm")).toHaveValue("50");
});

test("recipe detail add-to-planner modal creates a plan from scratch", async ({ page }) => {
  await page.goto("/recipe.html?id=ca-basa-kho-tieu");
  await page.getByRole("button", { name: /Kế hoạch/ }).click();
  await page.getByRole("button", { name: /Tạo kế hoạch 7 ngày/ }).click();
  await page.getByRole("button", { name: /Thêm vào kế hoạch/ }).click();
  await expect(page.getByText('Đã thêm "Cá basa kho tiêu" vào kế hoạch')).toBeVisible();

  await page.goto("/planner.html");
  await expect(page.getByText("Bữa ăn cũ chưa đủ rau, canh hoặc tinh bột")).toBeVisible();
  await expect(page.locator(".meal-component strong", { hasText: "Cá basa kho tiêu" }).first()).toBeVisible();
});

test("invalid import is rejected without replacing current planner", async ({ page }) => {
  await page.goto("/planner.html");
  await page.getByRole("button", { name: /7 ngày/ }).click();
  await page.locator('[data-slot="dinner"]').first().selectOption("day-1-dinner");
  await expect(page.locator(".planner-slot strong", { hasText: "Gà áp chảo sả, cải ngọt, canh bí đao và cơm" }).first()).toBeVisible();

  const badPayload = Buffer.from(JSON.stringify({ planner: { days: [{ date: "not-a-date" }] } }));
  await page.goto("/settings.html");
  await page.setInputFiles('[data-import]', {
    name: "bad-import.json",
    mimeType: "application/json",
    buffer: badPayload,
  });
  await expect(page.getByText(/không đúng định dạng|không phải ngày|phải là object|phải là số hợp lệ/)).toBeVisible();

  await page.goto("/planner.html");
  await expect(page.locator(".planner-slot strong", { hasText: "Gà áp chảo sả, cải ngọt, canh bí đao và cơm" }).first()).toBeVisible();
});
