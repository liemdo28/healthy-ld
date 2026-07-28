import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildPlanningContext, generatePlan, PLANNER_PRESETS, scoreMealBundle } from "../../js/domain/planner-engine.js";

const root = new URL("../../", import.meta.url);

async function json(path) {
  return JSON.parse(await readFile(new URL(path, root), "utf8"));
}

const fixtureIngredients = [
  {
    id: "chicken",
    name: "Chicken",
    priceRef: { amount: 90000, unit: "kg", currency: "VND", isEstimate: true },
    nutritionPer100gEstimate: { caloriesKcal: 165, proteinG: 31, carbohydratesG: 0, fatG: 3.6, saturatedFatG: 1, fiberG: 0, sodiumMg: 70 },
  },
  {
    id: "fish",
    name: "Fish",
    priceRef: { amount: 130000, unit: "kg", currency: "VND", isEstimate: true },
    nutritionPer100gEstimate: { caloriesKcal: 140, proteinG: 26, carbohydratesG: 0, fatG: 3, saturatedFatG: 0.8, fiberG: 0, sodiumMg: 80 },
  },
  {
    id: "broccoli",
    name: "Broccoli",
    priceRef: { amount: 50000, unit: "kg", currency: "VND", isEstimate: true },
    nutritionPer100gEstimate: { caloriesKcal: 34, proteinG: 2.8, carbohydratesG: 7, fatG: 0.4, saturatedFatG: 0.1, fiberG: 2.6, sodiumMg: 33 },
  },
  {
    id: "rice",
    name: "Rice",
    priceRef: { amount: 25000, unit: "kg", currency: "VND", isEstimate: true },
    nutritionPer100gEstimate: { caloriesKcal: 130, proteinG: 2.7, carbohydratesG: 28, fatG: 0.3, saturatedFatG: 0.1, fiberG: 0.4, sodiumMg: 1 },
  },
  {
    id: "salt",
    name: "Salt",
    priceRef: { amount: 10000, unit: "kg", currency: "VND", isEstimate: true },
    nutritionPer100gEstimate: { caloriesKcal: 0, proteinG: 0, carbohydratesG: 0, fatG: 0, saturatedFatG: 0, fiberG: 0, sodiumMg: 38758 },
  },
];

const fixtureRecipes = [
  { id: "chicken-main", name: "Chicken main", category: "poultry", cookingMethods: ["ap-chao"], baseServings: 4, prepMinutes: 10, cookMinutes: 15, ingredients: [{ ingredientId: "chicken", name: "Chicken", quantity: 500, unit: "g" }], seasonings: [{ ingredientId: "salt", name: "Salt", quantity: 1, unit: "g" }] },
  { id: "fish-main", name: "Fish main", category: "fish", cookingMethods: ["hap"], baseServings: 4, prepMinutes: 10, cookMinutes: 15, ingredients: [{ ingredientId: "fish", name: "Fish", quantity: 500, unit: "g" }], seasonings: [{ ingredientId: "salt", name: "Salt", quantity: 1, unit: "g" }] },
  { id: "salty-main", name: "Salty chicken", category: "poultry", cookingMethods: ["ap-chao"], baseServings: 4, prepMinutes: 10, cookMinutes: 15, ingredients: [{ ingredientId: "chicken", name: "Chicken", quantity: 500, unit: "g" }], seasonings: [{ ingredientId: "salt", name: "Salt", quantity: 10, unit: "g" }] },
];

function simple(kind, label, items) {
  return { kind, label, items };
}

function bundle(id, mainRecipeId, mealType = "dinner") {
  return {
    id,
    mealType,
    slot: mealType === "dinner" ? "dinner" : "lunch",
    servings: 4,
    components: {
      main: { kind: "recipe", recipeId: mainRecipeId, label: mainRecipeId },
      vegetable: simple("vegetable", "Broccoli", [{ ingredientId: "broccoli", name: "Broccoli", quantity: 300, unit: "g" }]),
      soup: simple("soup", "Clear soup", [{ ingredientId: "broccoli", name: "Broccoli", quantity: 100, unit: "g" }]),
      carb: simple("carb", "Rice", [{ ingredientId: "rice", name: "Rice", quantity: 400, unit: "g" }]),
    },
    estimatedTime: { elapsedMinutes: 35 },
    reheating: { maxReheats: 1 },
    scores: { familyFriendlyScore: 80 },
  };
}

const fixtureContext = buildPlanningContext({
  recipes: fixtureRecipes,
  ingredients: fixtureIngredients,
  mealBundles: [
    bundle("dinner-chicken", "chicken-main", "dinner"),
    bundle("dinner-fish", "fish-main", "dinner"),
    bundle("dinner-salty", "salty-main", "dinner"),
    bundle("lunch-chicken", "chicken-main", "tomorrowLunch"),
    bundle("lunch-fish", "fish-main", "tomorrowLunch"),
  ],
  pantry: [
    { id: "pantry-chicken", ingredientId: "chicken", name: "Chicken", quantity: 500, unit: "g", expiryDate: "2026-07-29" },
    { id: "pantry-broccoli", ingredientId: "broccoli", name: "Broccoli", quantity: 500, unit: "g", expiryDate: "2026-07-29" },
    { id: "pantry-rice", ingredientId: "rice", name: "Rice", quantity: 1000, unit: "g", expiryDate: "2026-09-01" },
  ],
});

test("planner presets expose explicit auditable weights", () => {
  for (const preset of Object.values(PLANNER_PRESETS)) {
    assert.ok(preset.id);
    assert.ok(preset.label);
    assert.ok(Object.keys(preset.weights).length >= 8, `${preset.id} needs a broad quality profile`);
    assert.ok(Object.values(preset.weights).every((value) => Number.isFinite(value) && value > 0), `${preset.id} weights must be positive numbers`);
  }
});

test("same pantry and inputs produce the same generated plan object", () => {
  const input = { preset: "pantry-first", durationDays: 2, startDate: "2026-07-28", now: "2026-07-28", expiringBefore: "2026-07-30" };
  assert.deepEqual(generatePlan(fixtureContext, input), generatePlan(fixtureContext, input));
});

test("pantry-first ranks pantry coverage and explains exact quantities", () => {
  const chicken = scoreMealBundle(fixtureContext.mealBundles[0], fixtureContext, { preset: "pantry-first", now: "2026-07-28", expiringBefore: "2026-07-30" });
  const fish = scoreMealBundle(fixtureContext.mealBundles[1], fixtureContext, { preset: "pantry-first", now: "2026-07-28", expiringBefore: "2026-07-30" });
  assert.ok(chicken.score > fish.score);
  assert.ok(chicken.subScores.pantryUtilization > fish.subScores.pantryUtilization);
  assert.match(chicken.reasons.join(" "), /uses \d+g\/ml from pantry/);
  assert.match(chicken.reasons.join(" "), /expiring soon/);
});

test("lower-sodium preset ranks a lower sodium meal above a salty alternative", () => {
  const normal = scoreMealBundle(fixtureContext.mealBundles[0], fixtureContext, { preset: "lower-sodium" });
  const salty = scoreMealBundle(fixtureContext.mealBundles[2], fixtureContext, { preset: "lower-sodium" });
  assert.ok(normal.score > salty.score);
  assert.ok(normal.subScores.nutritionFit > salty.subScores.nutritionFit);
});

test("30-day production planner generation stays within an auditable performance budget", async () => {
  const [recipes, ingredients, mealBundleData, sauceData, brothData, pantryData] = await Promise.all([
    json("data/recipes.json"),
    json("data/ingredients.json"),
    json("data/meal-bundles.json"),
    json("data/sauces.json"),
    json("data/broths.json"),
    json("data/pantry.json"),
  ]);
  const context = buildPlanningContext({ recipes, ingredients, mealBundles: mealBundleData.bundles, sauces: sauceData.sauces, broths: brothData.broths, pantry: pantryData.items });
  const start = performance.now();
  const plan = generatePlan(context, { preset: "balanced", durationDays: 30, startDate: "2026-07-28", now: "2026-07-28" });
  const elapsedMs = performance.now() - start;
  assert.equal(plan.days.length, 30);
  assert.ok(elapsedMs < 2000, `30-day generation took ${Math.round(elapsedMs)}ms`);
});
