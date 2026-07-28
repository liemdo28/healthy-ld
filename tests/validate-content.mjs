import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildShoppingItemsFromPlanner } from "../js/data-service.js";
import { estimateBundleCost, estimateCost, estimateRecipeCost } from "../js/domain/cost-engine.js";
import { estimateBundleNutrition, estimateRecipeNutrition, NUTRITION_FIELDS, scoreBundle } from "../js/domain/nutrition-engine.js";

const root = new URL("../", import.meta.url);
const costRules = {
  component: {
    vegetable: [6000, 80000],
    soup: [8000, 120000],
    carb: [5000, 60000],
    default: [10000, 120000],
  },
  recipe: {
    fish: [20000, 350000],
    poultry: [30000, 350000],
    pork: [30000, 350000],
    beef: [60000, 450000],
    tofu: [15000, 180000],
    egg: [10000, 120000],
    vegetable: [8000, 120000],
    default: [10000, 350000],
  },
  bundle: [60000, 450000],
};

async function json(path) {
  return JSON.parse(await readFile(new URL(path, root), "utf8"));
}

function assertCostEstimate(actual, expected, label, range) {
  assert.ok(actual?.isEstimate, `${label} cost must be marked estimated`);
  assert.equal(actual.currency, expected.currency, `${label} deterministic cost currency mismatch`);
  assert.equal(actual.amount, expected.amount, `${label} deterministic cost mismatch`);
  assert.ok(actual.amount > 0, `${label} cost must be positive`);
  assert.ok(actual.amount >= range[0], `${label} cost ${actual.amount} is below commercial plausibility floor ${range[0]}`);
  assert.ok(actual.amount <= range[1], `${label} cost ${actual.amount} exceeds commercial plausibility cap ${range[1]}`);
}

function assertCompleteSimple(bundle, role, component, ingredientsById) {
  const fields = ["name", "description", "ingredients", "seasonings", "steps", "prepMinutes", "cookMinutes", "storage", "reheating", "nutritionEstimate", "costEstimate", "healthTags", "mealPrepScore"];
  for (const field of fields) assert.ok(component[field] !== undefined, `${bundle.id}/${role} simple component missing ${field}`);
  if (role === "soup") assert.ok(component.waterAmount?.quantity > 0, `${bundle.id}/${role} needs water amount`);
  assert.ok(component.ingredients.length > 0, `${bundle.id}/${role} needs ingredients`);
  assert.ok(component.steps.length >= 3, `${bundle.id}/${role} needs at least 3 steps`);
  assert.ok(component.storage.instructions, `${bundle.id}/${role} needs storage instructions`);
  assert.ok(component.reheating.method && component.reheating.temperatureGuidance && Number.isFinite(component.reheating.maxReheats), `${bundle.id}/${role} needs complete reheating guidance`);
  const ingredientIds = new Set();
  for (const item of component.ingredients) {
    assert.ok(!ingredientIds.has(item.ingredientId), `${bundle.id}/${role} duplicates ingredient ${item.ingredientId}`);
    ingredientIds.add(item.ingredientId);
  }
  for (const item of [...component.ingredients, ...(component.seasonings || [])]) {
    assert.ok(ingredientsById[item.ingredientId], `${bundle.id}/${role} references missing ingredient ${item.ingredientId}`);
  }
  const range = costRules.component[role] || costRules.component.default;
  assertCostEstimate(component.costEstimate, estimateCost([...(component.ingredients || []), ...(component.seasonings || [])], ingredientsById), `${bundle.id}/${role}`, range);
}

const recipes = await json("data/recipes.json");
const ingredients = await json("data/ingredients.json");
const bundles = (await json("data/meal-bundles.json")).bundles;
const sauces = (await json("data/sauces.json")).sauces;
const broths = (await json("data/broths.json")).broths;
const plans = (await json("data/meal-plans.json")).plans;
const recipesById = Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe]));
const ingredientsById = Object.fromEntries(ingredients.map((ingredient) => [ingredient.id, ingredient]));
const saucesById = Object.fromEntries(sauces.map((sauce) => [sauce.id, sauce]));
const brothsById = Object.fromEntries(broths.map((broth) => [broth.id, broth]));

for (const recipe of recipes) {
  const expected = estimateRecipeNutrition(recipe, ingredientsById);
  assert.ok(recipe.nutritionEstimate?.isEstimate, `${recipe.id} nutrition must be marked estimated`);
  for (const field of NUTRITION_FIELDS) assert.equal(recipe.nutritionEstimate[field], expected[field], `${recipe.id} deterministic nutrition mismatch: ${field}`);
  assertCostEstimate(recipe.estimatedCost, estimateRecipeCost(recipe, ingredientsById), recipe.id, costRules.recipe[recipe.category] || costRules.recipe.default);
}

for (const bundle of bundles) {
  for (const role of ["main", "vegetable", "soup", "carb"]) assert.ok(bundle.components?.[role], `${bundle.id} missing required ${role}`);
  const recipeIds = new Set();
  for (const [role, component] of Object.entries(bundle.components)) {
    if (!component) continue;
    if (component.kind === "recipe") {
      const recipe = recipesById[component.recipeId];
      assert.ok(recipe, `${bundle.id}/${role} references unknown recipe ${component.recipeId}`);
      assert.ok(!recipeIds.has(component.recipeId), `${bundle.id} duplicates recipe ${component.recipeId}`);
      recipeIds.add(component.recipeId);
      if (!component.overrideLabel) {
        assert.equal(component.label, recipe.name, `${bundle.id}/${role} label must equal recipe title`);
      } else {
        assert.ok(component.overrideReason, `${bundle.id}/${role} overrideLabel needs documented reason`);
      }
    } else {
      assertCompleteSimple(bundle, role, component, ingredientsById);
    }
  }
  for (const req of bundle.sauceRequirements || []) {
    assert.ok(saucesById[req.sauceId], `${bundle.id} unknown sauce ${req.sauceId}`);
    assert.ok(req.whenToAdd, `${bundle.id}/${req.sauceId} needs sauce timing`);
  }
  for (const req of bundle.brothRequirements || []) {
    assert.ok(brothsById[req.brothId], `${bundle.id} unknown broth ${req.brothId}`);
    assert.ok(req.substitute || req.optional === false, `${bundle.id}/${req.brothId} needs broth fallback or non-optional flag`);
  }
  const expectedNutrition = estimateBundleNutrition(bundle, recipesById, saucesById, brothsById, ingredientsById);
  assert.ok(bundle.nutritionSummary?.isEstimate, `${bundle.id} nutrition must be marked estimated`);
  for (const field of NUTRITION_FIELDS) assert.equal(bundle.nutritionSummary[field], expectedNutrition[field], `${bundle.id} deterministic nutrition mismatch: ${field}`);
  assertCostEstimate(bundle.estimatedCost, estimateBundleCost(bundle, recipesById, saucesById, brothsById, ingredientsById), bundle.id, costRules.bundle);
  assert.deepEqual(bundle.scores, scoreBundle(bundle, expectedNutrition, recipesById), `${bundle.id} deterministic score mismatch`);
  assert.equal(bundle.mealPrepScore, bundle.scores.mealPrepScore, `${bundle.id} mealPrepScore must mirror generated score`);
  assert.ok(bundle.storage?.instructions, `${bundle.id} needs storage instructions`);
  assert.ok(bundle.reheating?.method && bundle.reheating.temperatureGuidance && Number.isFinite(bundle.reheating.maxReheats) && bundle.reheating.containerRecommendation, `${bundle.id} needs complete reheating guidance`);
  const timeline = (bundle.timelineTasks || []).join(" ");
  const main = recipesById[bundle.components.main.recipeId];
  assert.ok(timeline, `${bundle.id} needs timeline tasks`);
  assert.ok(!/marinate-chicken/.test(timeline) || main.category === "poultry", `${bundle.id} chicken timeline on non-chicken meal`);
  assert.ok(!/start-braise|start-stew/.test(timeline) || main.cookingMethods.some((method) => ["kho", "ham"].includes(method)), `${bundle.id} braise/stew timeline contradicts main method`);
  assert.ok(!/steam-main|steam-shrimp/.test(timeline) || main.cookingMethods.includes("hap"), `${bundle.id} steam timeline contradicts main method`);
}

const plan14 = plans.find((plan) => plan.id === "mau-14-ngay");
assert.equal(plan14.days.length, 14, "14-day plan must contain 14 days");
const usedBundleIds = new Set();
for (const day of plan14.days) {
  for (const slot of [day.dinner, day.lunchNextDay]) {
    assert.ok(slot?.mealBundleId, `${plan14.id}/${day.date} needs meal bundle slots`);
    assert.ok(!usedBundleIds.has(slot.mealBundleId), `${plan14.id} repeats ${slot.mealBundleId}`);
    usedBundleIds.add(slot.mealBundleId);
  }
}

const plan30 = plans.find((plan) => plan.id === "mau-30-ngay");
assert.ok(plan30, "30-day plan must exist");
assert.equal(plan30.days.length, 30, "30-day plan must contain 30 days");
const plan30BundleIds = plan30.days.flatMap((day) => [day.dinner?.mealBundleId, day.lunchNextDay?.mealBundleId].filter(Boolean));
assert.ok(new Set(plan30BundleIds).size >= 50, "30-day plan needs at least 50 distinct meal bundles");
let previousMainRecipe = null;
const categoryCounts = {};
const methodCounts = {};
for (const [index, bundleId] of plan30BundleIds.entries()) {
  const bundle = bundles.find((item) => item.id === bundleId);
  const main = recipesById[bundle.components.main.recipeId];
  assert.notEqual(main.id, previousMainRecipe, `30-day plan repeats main recipe in adjacent slot ${index}`);
  previousMainRecipe = main.id;
  categoryCounts[main.category] = (categoryCounts[main.category] || 0) + 1;
  for (const method of main.cookingMethods) methodCounts[method] = (methodCounts[method] || 0) + 1;
}
assert.ok(Object.keys(categoryCounts).length >= 6, "30-day plan should cover fish, poultry, pork, beef, tofu and egg");
assert.ok(Object.keys(methodCounts).length >= 4, "30-day plan should cover at least four cooking methods");

const shoppingItems = buildShoppingItemsFromPlanner(plan14, recipes, bundles, sauces, broths);
assert.ok(shoppingItems.some((item) => item.ingredientId === "nuoc-mam"), "shopping list must include sauce ingredients");
assert.ok(shoppingItems.some((item) => item.ingredientId === "ca-rot" && item.category === "broth"), "shopping list must include broth ingredients");
assert.ok(!shoppingItems.some((item) => saucesById[item.ingredientId] || brothsById[item.ingredientId]), "shopping list must expand sauces and broths into actual ingredients");

console.log(`Content validation passed for ${recipes.length} recipes, ${bundles.length} bundles and ${shoppingItems.length} shopping lines.`);
