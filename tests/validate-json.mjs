import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

const jsonFiles = [
  "data/recipes.json",
  "data/ingredients.json",
  "data/pantry.json",
  "data/meal-plans.json",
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

assert.ok(ingredients.length >= 45, "Expected at least 45 ingredients");
assert.equal(ingredientIds.size, ingredients.length, "Ingredient ids must be unique");
assert.ok(recipes.length >= 24, "Expected at least 24 recipes");
assert.equal(recipeIds.size, recipes.length, "Recipe ids must be unique");
assert.equal(recipeSlugs.size, recipes.length, "Recipe slugs must be unique");

for (const ingredient of ingredients) {
  assert.ok(ingredient.id && ingredient.name && ingredient.group, `Ingredient ${ingredient.id} needs id/name/group`);
  assert.ok(Array.isArray(ingredient.aliases), `${ingredient.id} needs aliases array`);
  assert.ok(ingredient.priceRef?.unit, `${ingredient.id} needs default price unit`);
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
  for (const item of [...recipe.ingredients, ...(recipe.seasonings || [])]) {
    assert.ok(ingredientIds.has(item.ingredientId), `${recipe.id} references missing ingredient ${item.ingredientId}`);
    assert.ok(Number.isFinite(item.quantity), `${recipe.id}/${item.name} needs numeric quantity`);
  }
}

for (const plan of data["data/meal-plans.json"].plans) {
  assert.equal(plan.days.length, plan.durationDays, `${plan.id} day count must match duration`);
  for (const day of plan.days) {
    for (const slot of [day.dinner, day.lunchNextDay]) {
      if (slot) assert.ok(recipeIds.has(slot.recipeId), `${plan.id} references missing recipe ${slot.recipeId}`);
    }
  }
}

console.log(`Validated ${jsonFiles.length} JSON files, ${ingredients.length} ingredients and ${recipes.length} recipes.`);
