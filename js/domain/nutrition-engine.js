import { collectBundleCostItems, gramsFor } from "./cost-engine.js";

export const NUTRITION_FIELDS = ["caloriesKcal", "proteinG", "carbohydratesG", "fatG", "saturatedFatG", "fiberG", "sodiumMg"];

export function roundNutrition(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round((value || 0) * factor) / factor;
}

function ingredientsById(ingredients) {
  return ingredients instanceof Map ? ingredients : new Map(Object.entries(Array.isArray(ingredients) ? Object.fromEntries(ingredients.map((item) => [item.id, item])) : ingredients || {}));
}

export function estimateNutrition(items = [], ingredients, servings = 4) {
  const byId = ingredientsById(ingredients);
  const totals = Object.fromEntries(NUTRITION_FIELDS.map((field) => [field, 0]));
  for (const item of items) {
    const ingredient = byId.get(item.ingredientId);
    const ref = ingredient?.nutritionPer100gEstimate;
    if (!ref) continue;
    const factor = gramsFor(item, ingredient) / 100;
    for (const field of NUTRITION_FIELDS) totals[field] += (ref[field] || 0) * factor;
  }
  return Object.fromEntries(
    Object.entries(totals).map(([field, value]) => [field, roundNutrition(value / servings, field === "sodiumMg" || field === "caloriesKcal" ? 0 : 1)])
  );
}

export function estimateRecipeNutrition(recipe, ingredients) {
  return {
    isEstimate: true,
    ...estimateNutrition([...(recipe.ingredients || []), ...(recipe.seasonings || [])], ingredients, recipe.baseServings || 4),
  };
}

export function estimateBundleNutrition(bundle, recipesById, saucesById, brothsById, ingredients) {
  return {
    isEstimate: true,
    ...estimateNutrition(collectBundleCostItems(bundle, recipesById, saucesById, brothsById), ingredients, bundle.servings || 4),
  };
}

export function estimateDailyNutrition(day, bundlesById, recipesById, saucesById, brothsById, ingredients) {
  const totals = Object.fromEntries(NUTRITION_FIELDS.map((field) => [field, 0]));
  const slots = [day?.breakfast, day?.lunch, day?.dinner, day?.snack, day?.lunchNextDay].filter(Boolean);
  for (const slot of slots) {
    if (!slot.mealBundleId) continue;
    const bundle = bundlesById[slot.mealBundleId];
    if (!bundle) continue;
    const nutrition = estimateBundleNutrition(bundle, recipesById, saucesById, brothsById, ingredients);
    for (const field of NUTRITION_FIELDS) totals[field] += nutrition[field] || 0;
  }
  return { isEstimate: true, ...Object.fromEntries(Object.entries(totals).map(([field, value]) => [field, roundNutrition(value, field === "sodiumMg" || field === "caloriesKcal" ? 0 : 1)])) };
}

export function estimateWeeklyNutrition(days = [], bundlesById, recipesById, saucesById, brothsById, ingredients) {
  const totals = Object.fromEntries(NUTRITION_FIELDS.map((field) => [field, 0]));
  for (const day of days) {
    const nutrition = estimateDailyNutrition(day, bundlesById, recipesById, saucesById, brothsById, ingredients);
    for (const field of NUTRITION_FIELDS) totals[field] += nutrition[field] || 0;
  }
  return { isEstimate: true, ...Object.fromEntries(Object.entries(totals).map(([field, value]) => [field, roundNutrition(value, field === "sodiumMg" || field === "caloriesKcal" ? 0 : 1)])) };
}

export function scoreBundle(bundle, nutritionValue, recipesById) {
  const recipes = recipesById instanceof Map ? Object.fromEntries(recipesById) : recipesById;
  const recipeIds = Object.values(bundle.components || {}).filter((component) => component?.kind === "recipe").map((component) => component.recipeId);
  const methods = recipeIds.flatMap((id) => recipes[id]?.cookingMethods || []);
  const hasSalad = Object.values(bundle.components || {}).some((component) => /salad|trộn/i.test(component?.label || ""));
  const isLunch = bundle.mealType === "tomorrowLunch";
  const heart = Math.max(55, Math.min(95, 92 - nutritionValue.saturatedFatG * 3 - Math.max(0, nutritionValue.sodiumMg - 700) / 70 + nutritionValue.fiberG * 1.2));
  const fatty = Math.max(55, Math.min(95, 88 + nutritionValue.proteinG * 0.2 + nutritionValue.fiberG - nutritionValue.fatG * 0.8 - Math.max(0, nutritionValue.caloriesKcal - 620) / 20));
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
