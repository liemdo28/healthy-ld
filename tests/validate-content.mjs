import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildShoppingItemsFromPlanner } from "../js/data-service.js";

const root = new URL("../", import.meta.url);
const unitGrams = {
  g: 1,
  ml: 1,
  "muỗng canh": 15,
  "muỗng cà phê": 5,
  "tép": 5,
  "củ": 30,
  "cây": 25,
  "trái": 15,
  "quả": 60,
  "nhánh": 10,
  "miếng": 120,
  "hộp": 250,
};
const nutritionFields = ["caloriesKcal", "proteinG", "carbohydratesG", "fatG", "saturatedFatG", "fiberG", "sodiumMg"];

async function json(path) {
  return JSON.parse(await readFile(new URL(path, root), "utf8"));
}

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function gramsFor(item) {
  return (item.quantity || 0) * (unitGrams[item.unit] || 1);
}

function estimateNutrition(items, ingredientsById, servings = 4) {
  const totals = Object.fromEntries(nutritionFields.map((field) => [field, 0]));
  for (const item of items) {
    const ref = ingredientsById[item.ingredientId]?.nutritionPer100gEstimate;
    assert.ok(ref?.isEstimate, `${item.ingredientId} needs nutritionPer100gEstimate`);
    const factor = gramsFor(item) / 100;
    for (const field of nutritionFields) totals[field] += (ref[field] || 0) * factor;
  }
  return Object.fromEntries(
    Object.entries(totals).map(([key, value]) => [key, round(value / servings, key === "sodiumMg" || key === "caloriesKcal" ? 0 : 1)])
  );
}

function scaleItems(items, fromServings, toServings) {
  return items.map((item) => ({ ...item, quantity: round(item.quantity * toServings / fromServings, 2) }));
}

function bundleItems(bundle, recipesById, saucesById, brothsById) {
  const items = [];
  for (const component of Object.values(bundle.components || {})) {
    if (!component) continue;
    if (component.kind === "recipe") {
      const recipe = recipesById[component.recipeId];
      items.push(...scaleItems([...(recipe.ingredients || []), ...(recipe.seasonings || [])], recipe.baseServings || 4, bundle.servings || 4));
    } else {
      items.push(...(component.ingredients || component.items || []), ...(component.seasonings || []));
    }
  }
  for (const req of bundle.sauceRequirements || []) {
    const sauce = saucesById[req.sauceId];
    items.push(...scaleItems(sauce.ingredients || [], sauce.batchYield.quantity, req.quantity || 0));
  }
  for (const req of bundle.brothRequirements || []) {
    const broth = brothsById[req.brothId];
    items.push(...scaleItems(broth.batchRecipe || [], broth.totalYield.quantity, req.quantity || 0));
  }
  return items;
}

function expectedScores(bundle, nutrition, recipesById) {
  const recipeIds = Object.values(bundle.components).filter((component) => component?.kind === "recipe").map((component) => component.recipeId);
  const methods = recipeIds.flatMap((id) => recipesById[id]?.cookingMethods || []);
  const hasSalad = Object.values(bundle.components).some((component) => /salad|trộn/i.test(component?.label || ""));
  const isLunch = bundle.mealType === "tomorrowLunch";
  const heart = Math.max(55, Math.min(95, 92 - nutrition.saturatedFatG * 3 - Math.max(0, nutrition.sodiumMg - 700) / 70 + nutrition.fiberG * 1.2));
  const fatty = Math.max(55, Math.min(95, 88 + nutrition.proteinG * 0.2 + nutrition.fiberG - nutrition.fatG * 0.8 - Math.max(0, nutrition.caloriesKcal - 620) / 20));
  const prep = Math.max(40, Math.min(95, 70 + (isLunch ? 14 : 0) + (methods.includes("kho") || methods.includes("ham") ? 8 : 0) - (hasSalad ? 12 : 0)));
  const lunch = Math.max(35, Math.min(95, prep + (isLunch ? 4 : -6) - (hasSalad ? 8 : 0)));
  const family = Math.max(60, Math.min(95, 88 - (methods.includes("salad") ? 3 : 0) - (methods.includes("xao") ? 1 : 0)));
  return {
    heartHealthyScore: Math.round(heart),
    fattyLiverFriendlyScore: Math.round(fatty),
    mealPrepScore: Math.round(prep),
    lunchFriendlyScore: Math.round(lunch),
    familyFriendlyScore: Math.round(family),
  };
}

function assertCompleteSimple(bundle, role, component, ingredientsById) {
  const fields = ["name", "description", "ingredients", "seasonings", "steps", "prepMinutes", "cookMinutes", "storage", "reheating", "nutritionEstimate", "costEstimate", "healthTags", "mealPrepScore"];
  for (const field of fields) assert.ok(component[field] !== undefined, `${bundle.id}/${role} simple component missing ${field}`);
  if (role === "soup") assert.ok(component.waterAmount?.quantity > 0, `${bundle.id}/${role} needs water amount`);
  assert.ok(component.ingredients.length > 0, `${bundle.id}/${role} needs ingredients`);
  assert.ok(component.steps.length >= 3, `${bundle.id}/${role} needs at least 3 steps`);
  assert.ok(component.storage.instructions, `${bundle.id}/${role} needs storage instructions`);
  assert.ok(component.reheating.method && component.reheating.temperatureGuidance && Number.isFinite(component.reheating.maxReheats), `${bundle.id}/${role} needs complete reheating guidance`);
  for (const item of [...component.ingredients, ...(component.seasonings || [])]) {
    assert.ok(ingredientsById[item.ingredientId], `${bundle.id}/${role} references missing ingredient ${item.ingredientId}`);
  }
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
  const expected = estimateNutrition([...(recipe.ingredients || []), ...(recipe.seasonings || [])], ingredientsById, recipe.baseServings || 4);
  assert.ok(recipe.nutritionEstimate?.isEstimate, `${recipe.id} nutrition must be marked estimated`);
  for (const field of nutritionFields) assert.equal(recipe.nutritionEstimate[field], expected[field], `${recipe.id} deterministic nutrition mismatch: ${field}`);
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
  const expectedNutrition = estimateNutrition(bundleItems(bundle, recipesById, saucesById, brothsById), ingredientsById, bundle.servings || 4);
  assert.ok(bundle.nutritionSummary?.isEstimate, `${bundle.id} nutrition must be marked estimated`);
  for (const field of nutritionFields) assert.equal(bundle.nutritionSummary[field], expectedNutrition[field], `${bundle.id} deterministic nutrition mismatch: ${field}`);
  assert.deepEqual(bundle.scores, expectedScores(bundle, expectedNutrition, recipesById), `${bundle.id} deterministic score mismatch`);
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

const shoppingItems = buildShoppingItemsFromPlanner(plan14, recipes, bundles, sauces, broths);
assert.ok(shoppingItems.some((item) => item.ingredientId === "nuoc-mam"), "shopping list must include sauce ingredients");
assert.ok(shoppingItems.some((item) => item.ingredientId === "ca-rot" && item.category === "broth"), "shopping list must include broth ingredients");
assert.ok(!shoppingItems.some((item) => saucesById[item.ingredientId] || brothsById[item.ingredientId]), "shopping list must expand sauces and broths into actual ingredients");

console.log(`Content validation passed for ${recipes.length} recipes, ${bundles.length} bundles and ${shoppingItems.length} shopping lines.`);
