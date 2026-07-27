import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateShoppingItems,
  buildShoppingItemsFromPlanner,
  filterRecipes,
  formatQuantity,
  normalizeText,
  scaleRecipeIngredients,
  searchRecipes,
} from "../../js/data-service.js";

test("Vietnamese search normalization handles diacritics and d", () => {
  assert.equal(normalizeText("Đậu hũ sốt nấm"), "dau hu sot nam");
  assert.equal(searchRecipes([{ name: "Cá diêu hồng hấp gừng", description: "", healthTags: [], mealPrepTags: [] }], "ca dieu").length, 1);
});

test("filters and serving scaler keep core planner math stable", () => {
  const recipe = {
    category: "fish",
    cookingMethods: ["kho"],
    prepMinutes: 10,
    cookMinutes: 20,
    estimatedCost: { amount: 65000 },
    healthTags: ["giau-protein"],
    mealPrepTags: ["hop-com"],
    freezing: { freezable: true },
    baseServings: 2,
    ingredients: [{ ingredientId: "ca", name: "Cá", quantity: 300, unit: "g", scalable: true }],
    seasonings: [{ ingredientId: "tieu", name: "Tiêu", quantity: 1, unit: "muỗng cà phê", scalable: false }],
  };
  assert.equal(filterRecipes([recipe], { category: "fish", hopComOnly: true, freezableOnly: true }).length, 1);
  const scaled = scaleRecipeIngredients(recipe, 4);
  assert.equal(scaled.ingredients[0].scaledQuantity, 600);
  assert.equal(scaled.seasonings[0].scaledQuantity, 1);
});

test("shopping aggregation merges same ingredient and unit", () => {
  const items = aggregateShoppingItems([
    { ingredientId: "toi", name: "Tỏi", quantity: 2, unit: "tép", sourceRecipeIds: ["a"] },
    { ingredientId: "toi", name: "Tỏi", quantity: 3, unit: "tép", sourceRecipeIds: ["b"] },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].quantity, 5);
  assert.deepEqual(items[0].sourceRecipeIds, ["a", "b"]);
});

test("planner shopping item builder reads dinner and next-day lunch slots", () => {
  const recipe = {
    id: "r1",
    baseServings: 2,
    ingredients: [{ ingredientId: "ga", name: "Gà", quantity: 200, unit: "g", scalable: true }],
    seasonings: [],
  };
  const items = buildShoppingItemsFromPlanner({ days: [{ dinner: { recipeId: "r1", servings: 3 }, lunchNextDay: null }] }, [recipe]);
  assert.equal(items[0].quantity, 300);
});

test("planner shopping item builder reads all supported meal slots", () => {
  const recipe = {
    id: "r1",
    baseServings: 2,
    ingredients: [{ ingredientId: "ga", name: "Gà", quantity: 200, unit: "g", scalable: true }],
    seasonings: [],
  };
  const items = buildShoppingItemsFromPlanner({ days: [{ breakfast: { recipeId: "r1", servings: 1 }, snack: { recipeId: "r1", servings: 1 } }] }, [recipe]);
  assert.equal(items[0].quantity, 200);
});

test("quantity formatter produces readable fractions", () => {
  assert.equal(formatQuantity(1.5), "1½");
  assert.equal(formatQuantity(0.25), "¼");
});
