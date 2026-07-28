import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

const jsonFiles = [
  "data/recipes.json",
  "data/ingredients.json",
  "data/pantry.json",
  "data/meal-plans.json",
  "data/meal-bundles.json",
  "data/canonical-owner-menu.json",
  "data/sauces.json",
  "data/broths.json",
  "data/health-tags.json",
  "data/kitchen-reference.json",
  "data/project-progress.json",
  "manifest.webmanifest",
];

async function readJson(path) {
  return JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));
}

const data = Object.fromEntries(await Promise.all(jsonFiles.map(async (path) => [path, await readJson(path)])));
const recipes = data["data/recipes.json"];
const ingredients = data["data/ingredients.json"];
const ingredientIds = new Set(ingredients.map((item) => item.id));
const recipeIds = new Set(recipes.map((recipe) => recipe.id));
const recipeSlugs = new Set(recipes.map((recipe) => recipe.slug));
const mealBundles = data["data/meal-bundles.json"].bundles;
const mealBundleIds = new Set(mealBundles.map((bundle) => bundle.id));
const sauces = data["data/sauces.json"].sauces;
const sauceIds = new Set(sauces.map((sauce) => sauce.id));
const broths = data["data/broths.json"].broths;
const brothIds = new Set(broths.map((broth) => broth.id));
const nutritionFields = ["caloriesKcal", "proteinG", "carbohydratesG", "fatG", "saturatedFatG", "fiberG", "sodiumMg"];

function assertUniqueIds(items, label) {
  const ids = new Set(items.map((item) => item.id));
  assert.equal(ids.size, items.length, `${label} ids must be unique`);
}

function assertFiniteNonNegative(value, label) {
  assert.ok(Number.isFinite(value) && value >= 0, `${label} must be finite and non-negative`);
}

function assertNoDuplicateIngredients(items, label) {
  const ids = new Set();
  for (const item of items || []) {
    assert.ok(!ids.has(item.ingredientId), `${label} duplicates ingredient ${item.ingredientId}`);
    ids.add(item.ingredientId);
  }
}

assert.ok(ingredients.length >= 55, "Expected at least 55 ingredients");
assertUniqueIds(ingredients, "Ingredient");
assert.ok(recipes.length >= 60, "Expected at least 60 recipes");
assertUniqueIds(recipes, "Recipe");
assert.equal(recipeSlugs.size, recipes.length, "Recipe slugs must be unique");
assertUniqueIds(sauces, "Sauce");
assertUniqueIds(broths, "Broth");

for (const ingredient of ingredients) {
  assert.ok(ingredient.id && ingredient.name && ingredient.group, `Ingredient ${ingredient.id} needs id/name/group`);
  assert.ok(Array.isArray(ingredient.aliases), `${ingredient.id} needs aliases array`);
  assert.ok(ingredient.priceRef?.unit, `${ingredient.id} needs default price unit`);
  assertFiniteNonNegative(ingredient.priceRef.amount, `${ingredient.id} price amount`);
  assert.ok(ingredient.priceRef.isEstimate, `${ingredient.id} price must be marked estimated`);
  assert.ok(ingredient.unitConversions && Object.keys(ingredient.unitConversions).length > 0, `${ingredient.id} needs unitConversions`);
  for (const [unit, conversion] of Object.entries(ingredient.unitConversions)) {
    assert.ok(conversion.grams || conversion.ml, `${ingredient.id}/${unit} conversion needs grams or ml`);
    if (conversion.grams !== undefined) assertFiniteNonNegative(conversion.grams, `${ingredient.id}/${unit} grams`);
    if (conversion.ml !== undefined) assertFiniteNonNegative(conversion.ml, `${ingredient.id}/${unit} ml`);
  }
  assert.ok(ingredient.nutritionPer100gEstimate?.isEstimate, `${ingredient.id} needs nutritionPer100gEstimate`);
  for (const field of nutritionFields) assertFiniteNonNegative(ingredient.nutritionPer100gEstimate[field], `${ingredient.id} nutrition ${field}`);
}

for (const recipe of recipes) {
  assert.ok(recipe.id && recipe.name && recipe.description, `Recipe ${recipe.id} needs id/name/description`);
  assert.ok(recipe.slug, `${recipe.id} needs slug`);
  assert.ok(recipe.baseServings >= 1 && recipe.baseServings <= 6, `${recipe.id} has invalid baseServings`);
  assert.ok(recipe.prepMinutes >= 0 && recipe.cookMinutes >= 0 && recipe.prepMinutes + recipe.cookMinutes > 0, `${recipe.id} needs prep/cook time`);
  assert.ok(recipe.estimatedCost?.amount > 0, `${recipe.id} needs cost estimate`);
  assert.ok(recipe.image?.startsWith("assets/illustrations/"), `${recipe.id} needs a local illustration`);
  await access(new URL(`../${recipe.image}`, import.meta.url));
  assert.ok(Array.isArray(recipe.steps) && recipe.steps.length >= 3, `${recipe.id} needs at least 3 steps`);
  assert.ok(Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0, `${recipe.id} needs ingredients`);
  assertNoDuplicateIngredients(recipe.ingredients, `${recipe.id}/ingredients`);
  for (const item of [...recipe.ingredients, ...(recipe.seasonings || [])]) {
    assert.ok(ingredientIds.has(item.ingredientId), `${recipe.id} references missing ingredient ${item.ingredientId}`);
    assert.ok(Number.isFinite(item.quantity) && item.quantity > 0, `${recipe.id}/${item.name} needs positive numeric quantity`);
  }
}

function addDaysISO(dateStr, offset) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + offset);
  const tzOffsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffsetMs).toISOString().slice(0, 10);
}

function validateComponent(bundle, key) {
  const component = bundle.components?.[key];
  assert.ok(component, `${bundle.id} missing ${key}`);
  if (component.kind === "recipe") {
    assert.ok(recipeIds.has(component.recipeId), `${bundle.id}/${key} references missing recipe ${component.recipeId}`);
  } else {
    const items = component.items || component.ingredients || [];
    assert.ok(items.length > 0, `${bundle.id}/${key} needs shopping items`);
    assertNoDuplicateIngredients(items, `${bundle.id}/${key}`);
    for (const item of items) {
      assert.ok(ingredientIds.has(item.ingredientId), `${bundle.id}/${key} references missing ingredient ${item.ingredientId}`);
      assert.ok(Number.isFinite(item.quantity) && item.quantity > 0, `${bundle.id}/${key}/${item.name} needs positive quantity`);
    }
  }
}

assert.ok(mealBundles.length >= 50, "Expected at least 50 meal bundles for daily-use workflows");
assert.equal(mealBundleIds.size, mealBundles.length, "Meal bundle ids must be unique");
for (const bundle of mealBundles) {
  assert.ok(bundle.id && bundle.name, "Meal bundle needs id/name");
  assert.equal(bundle.servings, 4, `${bundle.id} must default to 4 servings`);
  for (const key of ["main", "vegetable", "soup", "carb"]) validateComponent(bundle, key);
  assert.ok(bundle.nutritionSummary?.isEstimate, `${bundle.id} nutrition must be labeled estimate`);
  for (const field of nutritionFields) {
    assert.ok(Number.isFinite(bundle.nutritionSummary[field]) && bundle.nutritionSummary[field] >= 0, `${bundle.id} invalid nutrition ${field}`);
  }
  for (const score of ["heartHealthyScore", "fattyLiverFriendlyScore", "mealPrepScore", "lunchFriendlyScore", "familyFriendlyScore"]) {
    assert.ok(Number.isFinite(bundle.scores?.[score]) && bundle.scores[score] >= 0 && bundle.scores[score] <= 100, `${bundle.id} invalid ${score}`);
  }
  for (const req of bundle.sauceRequirements || []) assert.ok(sauceIds.has(req.sauceId), `${bundle.id} references missing sauce ${req.sauceId}`);
  for (const req of bundle.brothRequirements || []) assert.ok(brothIds.has(req.brothId), `${bundle.id} references missing broth ${req.brothId}`);
}

for (const sauce of sauces) {
  assert.ok(sauce.id && sauce.name && sauce.batchYield, `${sauce.id} sauce needs core fields`);
  assertFiniteNonNegative(sauce.batchYield.quantity, `${sauce.id} batch yield`);
  assertNoDuplicateIngredients(sauce.ingredients, `${sauce.id}/ingredients`);
  for (const item of sauce.ingredients || []) assert.ok(ingredientIds.has(item.ingredientId), `${sauce.id} references missing ingredient ${item.ingredientId}`);
}

for (const broth of broths) {
  assert.ok(broth.id && broth.name && broth.totalYield && broth.cubeSize, `${broth.id} broth needs core fields`);
  assertFiniteNonNegative(broth.totalYield.quantity, `${broth.id} total yield`);
  assertNoDuplicateIngredients(broth.batchRecipe, `${broth.id}/batchRecipe`);
  for (const item of broth.batchRecipe || []) assert.ok(ingredientIds.has(item.ingredientId), `${broth.id} references missing ingredient ${item.ingredientId}`);
}

for (const item of data["data/pantry.json"].items || []) {
  assert.ok(ingredientIds.has(item.ingredientId || item.id), `Pantry references missing ingredient ${item.ingredientId || item.id}`);
}

for (const plan of data["data/meal-plans.json"].plans) {
  assert.ok(["canonical-owner", "curated", "generated", "customized"].includes(plan.planType), `${plan.id} needs supported planType`);
  assert.equal(typeof plan.isProtected, "boolean", `${plan.id} needs isProtected boolean`);
  if (plan.id === "mau-7-ngay") {
    assert.equal(plan.planType, "canonical-owner", "mau-7-ngay must be owner canonical");
    assert.equal(plan.isProtected, true, "mau-7-ngay must be protected");
  }
  assert.equal(plan.days.length, plan.durationDays, `${plan.id} day count must match duration`);
  assert.equal(plan.days[0].date, plan.startDate, `${plan.id} first day must equal startDate`);
  const seenDates = new Set();
  for (const [index, day] of plan.days.entries()) {
    assert.equal(day.date, addDaysISO(plan.startDate, index), `${plan.id} dates must be continuous`);
    assert.ok(!seenDates.has(day.date), `${plan.id} must not duplicate dates`);
    seenDates.add(day.date);
    for (const slot of [day.dinner, day.lunchNextDay]) {
      if (slot) {
        assert.equal(slot.servings, 4, `${plan.id}/${day.date} must use 4 servings`);
        assert.ok(mealBundleIds.has(slot.mealBundleId), `${plan.id} references missing meal bundle ${slot.mealBundleId}`);
      }
    }
  }
}

const plan30 = data["data/meal-plans.json"].plans.find((plan) => plan.id === "mau-30-ngay");
assert.ok(plan30, "Expected a 30-day sample menu");
assert.equal(plan30.days.length, 30, "30-day plan must contain 30 days");
const plan30Bundles = new Set(plan30.days.flatMap((day) => [day.dinner?.mealBundleId, day.lunchNextDay?.mealBundleId].filter(Boolean)));
assert.ok(plan30Bundles.size >= 50, "30-day plan should use at least 50 distinct meal bundles");

console.log(
  `Validated ${jsonFiles.length} JSON files, ${ingredients.length} ingredients, ${recipes.length} recipes and ${mealBundles.length} meal bundles.`
);
