import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  buildPlanningContext,
  filterEligibleBundles,
  generatePlan,
  scoreMealBundle,
  validateGeneratedPlan,
} from "../../js/domain/planner-engine.js";

const root = new URL("../../", import.meta.url);
async function json(path) {
  return JSON.parse(await readFile(new URL(path, root), "utf8"));
}

const recipes = await json("data/recipes.json");
const ingredients = await json("data/ingredients.json");
const mealBundles = (await json("data/meal-bundles.json")).bundles;
const sauces = (await json("data/sauces.json")).sauces;
const broths = (await json("data/broths.json")).broths;
const context = buildPlanningContext({
  recipes,
  ingredients,
  mealBundles,
  sauces,
  broths,
  pantry: [
    { id: "stock-chicken", ingredientId: "uc-ga", name: "Ức gà", quantity: 800, unit: "g", expiryDate: "2026-07-30" },
    { id: "stock-broccoli", ingredientId: "bong-cai-xanh", name: "Bông cải xanh", quantity: 500, unit: "g", expiryDate: "2026-07-29" },
  ],
});

test("hard constraints reject excluded ingredients", () => {
  const eligible = filterEligibleBundles(context, { excludedIngredients: ["tom-the"] });
  assert.ok(eligible.length > 0);
  assert.ok(!eligible.some((bundle) => bundle.components.main?.recipeId === "tom-hap-sa"));
});

test("soft pantry-first preference ranks pantry-using bundle with transparent score", () => {
  const chickenBundle = mealBundles.find((bundle) => bundle.components.main?.recipeId === "ga-ap-chao-sa");
  const score = scoreMealBundle(chickenBundle, context, { preset: "pantry-first", now: "2026-07-28", expiringBefore: "2026-08-04" });
  assert.ok(score.subScores.pantryUtilization > 0);
  assert.ok(score.subScores.expiryUtilization > 0);
  assert.ok(score.reasons.some((reason) => /pantry|use soon|ingredients/i.test(reason)));
});

test("budget-first preset produces a complete deterministic generated plan", () => {
  const one = generatePlan(context, { preset: "budget-first", durationDays: 3, startDate: "2026-07-28", targetCostPerMeal: 120000 });
  const two = generatePlan(context, { preset: "budget-first", durationDays: 3, startDate: "2026-07-28", targetCostPerMeal: 120000 });
  assert.equal(one.days.length, 3);
  assert.deepEqual(
    one.days.map((day) => [day.dinner.mealBundleId, day.lunchNextDay.mealBundleId]),
    two.days.map((day) => [day.dinner.mealBundleId, day.lunchNextDay.mealBundleId])
  );
  assert.ok(one.estimatedCost.amount > 0);
  assert.ok(one.nutritionSummary.isEstimate);
  assert.ok(one.explanations.every((item) => item.reasons.length));
});

test("locked days are preserved during generation", () => {
  const locked = { dinner: mealBundles.find((bundle) => bundle.id === "day-1-dinner"), lunchNextDay: mealBundles.find((bundle) => bundle.id === "day-1-lunch") };
  const plan = generatePlan(context, { preset: "balanced", durationDays: 2, startDate: "2026-07-28", lockedDays: { 0: locked } });
  assert.equal(plan.days[0].dinner.mealBundleId, "day-1-dinner");
  assert.equal(plan.days[0].lunchNextDay.mealBundleId, "day-1-lunch");
});

test("generated planner never validates a protected canonical mutation", () => {
  const plan = generatePlan(context, { preset: "higher-protein", durationDays: 3, startDate: "2026-07-28" });
  assert.equal(validateGeneratedPlan(plan, context), true);
  assert.throws(() => validateGeneratedPlan({ ...plan, planType: "canonical-owner", isProtected: true }, context), /protected/);
});
