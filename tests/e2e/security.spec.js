import { expect, test } from "@playwright/test";

test("pantry values from local storage are rendered as text, not executable HTML", async ({ page }) => {
  let dialogOpened = false;
  page.on("dialog", async (dialog) => {
    dialogOpened = true;
    await dialog.dismiss();
  });
  await page.goto("/index.html");
  await page.evaluate(() => {
    localStorage.setItem(
      "hvmps.pantry",
      JSON.stringify([
        {
          id: "xss-item",
          name: "<img src=x onerror=alert(1)>",
          quantity: 1,
          unit: "g",
          minStock: 0,
          storage: "Ngăn mát",
        },
      ])
    );
  });
  await page.goto("/pantry.html");
  await expect(page.getByText("<img src=x onerror=alert(1)>")).toBeVisible();
  expect(dialogOpened).toBe(false);
});
