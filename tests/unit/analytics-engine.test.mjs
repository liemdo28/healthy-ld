import assert from "node:assert/strict";
import test from "node:test";
import { buildPlanningContext, generatePlan } from "../../js/domain/planner-engine.js";
import { summarizeHouseholdAnalytics } from "../../js/domain/analytics-engine.js";

const ingredients = [
  { id: "chicken", name: "Chicken", priceRef: { amount: 80000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 31, fiberG: 0, sodiumMg: 70, saturatedFatG: 1 } },
  { id: "fish", name: "Fish", priceRef: { amount: 120000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 26, fiberG: 0, sodiumMg: 80, saturatedFatG: 0.8 } },
  { id: "broccoli", name: "Broccoli", priceRef: { amount: 40000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 3, fiberG: 3, sodiumMg: 33, saturatedFatG: 0 } },
  { id: "rice", name: "Rice", priceRef: { amount: 20000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 3, fiberG: 0, sodiumMg: 1, saturatedFatG: 0 } },
];

const recipes = [
  { id: "chicken-main", name: "Chicken", category: "poultry", cookingMethods: ["kho"], baseServings: 4, prepMinutes: 10, cookMinutes: 20, ingredients: [{ ingredientId: "chicken", name: "Chicken", quantity: 500, unit: "g" }], seasonings: [] },
  { id: "fish-main", name: "Fish", category: "fish", cookingMethods: ["hap"], baseServings: 4, prepMinutes: 10, cookMinutes: 20, ingredients: [{ ingredientId: "fish", name: "Fish", quantity: 500, unit: "g" }], seasonings: [] },
];

function bundle(id, mainRecipeId, mealType) {
  return {
    id,
    mealType,
    slot: mealType === "dinner" ? "dinner" : "lunch",
    components: {
      main: { kind: "recipe", recipeId: mainRecipeId, label: mainRecipeId },
      vegetable: { kind: "vegetable", label: "Broccoli", items: [{ ingredientId: "broccoli", name: "Broccoli", quantity: 300, unit: "g" }] },
      soup: { kind: "soup", label: "Clear soup", items: [{ ingredientId: "broccoli", name: "Broccoli", quantity: 100, unit: "g" }] },
      carb: { kind: "carb", label: "Rice", items: [{ ingredientId: "rice", name: "Rice", quantity: 400, unit: "g" }] },
    },
    estimatedTime: { elapsedMinutes: 35 },
    reheating: { maxReheats: 1 },
    scores: { familyFriendlyScore: 80 },
  };
}

const context = buildPlanningContext({
  recipes,
  ingredients,
  mealBundles: [
    bundle("dinner-chicken", "chicken-main", "dinner"),
    bundle("dinner-fish", "fish-main", "dinner"),
    bundle("lunch-chicken", "chicken-main", "tomorrowLunch"),
    bundle("lunch-fish", "fish-main", "tomorrowLunch"),
  ],
});

test("household analytics calculates meal success and waste from hand fixtures", () => {
  const result = summarizeHouseholdAnalytics({
    feedbackEvents: [
      { id: "cooked-1", type: "cooked", date: "2026-07-28", mealBundleId: "dinner-chicken" },
      { id: "liked-1", type: "liked", date: "2026-07-28", mealBundleId: "dinner-chicken" },
      { id: "skipped-1", type: "skipped", date: "2026-07-29", mealBundleId: "dinner-fish" },
      { id: "waste-1", type: "waste", date: "2026-07-30", mealBundleId: "lunch-chicken", wasteGrams: 100 },
    ],
    inventoryTransactions: [
      { id: "consume-1", type: "meal-consumption", quantity: 900, normalizedQuantity: 900 },
      { id: "waste-2", type: "expired", quantity: 50, normalizedQuantity: 50 },
    ],
  });
  assert.equal(result.feedback.attemptCount, 3);
  assert.equal(result.feedback.mealSuccessPct, 33);
  assert.equal(result.waste.totalWasteGrams, 150);
  assert.equal(result.waste.wasteRatePct, 14.3);
  assert.equal(result.waste.status, "watch");
});

test("cost forecast prefers shopping actuals and diversity uses planner bundles", () => {
  const plan = generatePlan(context, { preset: "balanced", durationDays: 2, startDate: "2026-07-28" });
  const result = summarizeHouseholdAnalytics({
    shoppingHistory: [{ items: [{ actualCost: 100000 }, { actualCost: 50000 }] }],
    plans: [plan],
    context,
  });
  assert.equal(result.cost.actualTotal, 150000);
  assert.equal(result.cost.forecastNext4Weeks, 600000);
  assert.equal(result.cost.source, "shopping-actuals");
  assert.ok(result.diversity.uniqueBundleCount >= 2);
  assert.ok(result.diversity.proteinCategoryCount >= 1);
});

test("analytics distinguishes no data from observed zero values", () => {
  const empty = summarizeHouseholdAnalytics({});
  assert.equal(empty.feedback.mealSuccessPct, null);
  assert.equal(empty.waste.totalWasteGrams, null);
  assert.equal(empty.waste.consumedGrams, null);
  assert.equal(empty.cost.actualTotal, null);
  assert.equal(empty.cost.forecastNext4Weeks, null);
  assert.equal(empty.cost.source, "insufficient-data");

  const observedZero = summarizeHouseholdAnalytics({
    feedbackEvents: [{ id: "cooked-1", type: "cooked", date: "2026-07-28", mealBundleId: "dinner-chicken", wasteGrams: 0 }],
    inventoryTransactions: [{ id: "consume-1", type: "meal-consumption", quantity: 1000, normalizedQuantity: 1000 }],
  });
  assert.equal(observedZero.waste.totalWasteGrams, 0);
  assert.equal(observedZero.waste.wasteRatePct, 0);
  assert.equal(observedZero.waste.status, "healthy");
});

test("skipped and waste feedback for the same meal are not double-counted as attempts", () => {
  const result = summarizeHouseholdAnalytics({
    feedbackEvents: [
      { id: "skip-1", type: "skipped", date: "2026-07-28", mealBundleId: "dinner-fish" },
      { id: "waste-1", type: "waste", date: "2026-07-28", mealBundleId: "dinner-fish", wasteGrams: 80 },
    ],
  });
  assert.equal(result.feedback.attemptCount, 1);
  assert.equal(result.feedback.mealSuccessPct, 0);
  assert.equal(result.feedback.totals.skipped, 1);
  assert.equal(result.feedback.totals.waste, 1);
});
