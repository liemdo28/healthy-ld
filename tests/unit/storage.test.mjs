import assert from "node:assert/strict";
import test from "node:test";
import { importAll, validateImportPayload } from "../../js/storage.js";

function installLocalStorage(seed = {}) {
  const store = new Map(Object.entries(seed));
  globalThis.window = {
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
    },
  };
  return store;
}

test("import schema rejects broken root payloads", () => {
  assert.throws(() => validateImportPayload({ planner: "broken", pantry: 123 }), /Planner phải là object/);
  assert.throws(() => validateImportPayload({ dataVersion: 999, planner: {} }), /phiên bản mới hơn/);
  assert.throws(
    () =>
      validateImportPayload({
        planner: { startDate: "2026-07-27", durationDays: 1, days: [{ date: "not-a-date" }] },
      }),
    /không đúng định dạng|không phải ngày/
  );
});

test("planner validation rejects non-continuous dates", () => {
  assert.throws(
    () =>
      validateImportPayload({
        dataVersion: 3,
        planner: {
          startDate: "2026-07-27",
          durationDays: 2,
          days: [
            { date: "2026-07-27", dinner: null, lunchNextDay: null },
            { date: "2026-07-29", dinner: null, lunchNextDay: null },
          ],
        },
      }),
    /liên tục/
  );
});

test("v2 planner slot migrates into legacy incomplete meal without data loss", () => {
  const result = validateImportPayload({
    dataVersion: 2,
    planner: {
      startDate: "2026-07-27",
      durationDays: 1,
      days: [{ date: "2026-07-27", dinner: { recipeId: "ca-basa-kho-tieu", servings: 2 }, lunchNextDay: null }],
    },
  });
  assert.equal(result.data.planner.days[0].dinner.type, "legacyRecipe");
  assert.equal(result.data.planner.days[0].dinner.mainRecipeId, "ca-basa-kho-tieu");
  assert.equal(result.data.planner.days[0].dinner.isIncomplete, true);
  assert.equal(result.data.planner.days[0].dinner.servings, 2);
});

test("validated import keeps existing data when payload fails", () => {
  const store = installLocalStorage({ "hvmps.settings": JSON.stringify({ theme: "dark" }) });
  assert.throws(() => importAll({ planner: "broken" }), /Planner phải là object/);
  assert.equal(store.get("hvmps.settings"), JSON.stringify({ theme: "dark" }));
});

test("validated import accepts escaped user-facing text without executing it", () => {
  const store = installLocalStorage();
  const imported = importAll({
    dataVersion: 3,
    pantry: [
      {
        id: "safe-item",
        name: "<img src=x onerror=alert(1)>",
        quantity: 1,
        unit: "g",
        minStock: 0,
        storage: "Ngăn mát",
      },
    ],
  });
  assert.equal(imported, 1);
  assert.match(store.get("hvmps.pantry"), /<img src=x onerror=alert\(1\)>/);
});

test("import schema preserves generated plans and editable goal profile", () => {
  const result = validateImportPayload({
    dataVersion: 5,
    goalProfile: {
      profileVersion: 1,
      servings: 4,
      adults: 2,
      children: 2,
      targetWeightRangeKg: { min: 68, max: 70, enabled: true },
      lowerSaturatedFat: true,
      lowerSodium: true,
      higherFiber: true,
      fishRotation: true,
      plantProteinRotation: true,
      fattyLiverFriendlyIndicator: true,
      ldlConsciousIndicator: true,
    },
    generatedPlans: [
      {
        id: "generated-fixture",
        name: "Generated fixture",
        planType: "generated",
        isProtected: false,
        startDate: "2026-07-27",
        durationDays: 1,
        days: [
          {
            date: "2026-07-27",
            dinner: { type: "mealBundle", mealBundleId: "day-1-dinner", servings: 4 },
            lunchNextDay: { type: "mealBundle", mealBundleId: "day-1-lunch", servings: 4 },
          },
        ],
      },
    ],
  });
  assert.equal(result.data.goalProfile.servings, 4);
  assert.equal(result.data.generatedPlans[0].planType, "generated");
  assert.equal(result.data.generatedPlans[0].isProtected, false);
});
