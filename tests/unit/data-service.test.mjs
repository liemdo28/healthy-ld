import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateShoppingItems,
  buildShoppingItemsFromPlanner,
  filterRecipes,
  formatQuantity,
  isCompleteMealBundle,
  mealCompletenessIssues,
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

test("meal bundle completeness requires protein, vegetable, soup and carb", () => {
  assert.equal(
    isCompleteMealBundle({
      servings: 4,
      components: { main: {}, vegetable: {}, soup: {}, carb: {} },
    }),
    true
  );
  assert.deepEqual(mealCompletenessIssues({ servings: 4, components: { main: {}, vegetable: {}, carb: {} } }), ["Thiếu món canh."]);
});

test("planner shopping builder includes all bundle components, sauces and broths at 4 servings", () => {
  const recipes = [
    {
      id: "ga-main",
      baseServings: 2,
      ingredients: [{ ingredientId: "ga", name: "Gà", quantity: 250, unit: "g", scalable: true }],
      seasonings: [],
    },
  ];
  const bundles = [
    {
      id: "bundle-1",
      servings: 4,
      components: {
        main: { kind: "recipe", recipeId: "ga-main" },
        vegetable: { kind: "simple", items: [{ ingredientId: "rau", name: "Rau", quantity: 500, unit: "g" }] },
        soup: { kind: "simple", items: [{ ingredientId: "bi", name: "Bí", quantity: 400, unit: "g" }] },
        carb: { kind: "carb", items: [{ ingredientId: "gao", name: "Gạo", quantity: 320, unit: "g" }] },
      },
      sauceRequirements: [{ sauceId: "kho-sauce", quantity: 90, unit: "ml" }],
      brothRequirements: [{ brothId: "vegetable-broth", quantity: 600, unit: "ml" }],
    },
  ];
  const items = buildShoppingItemsFromPlanner(
    { days: [{ dinner: { type: "mealBundle", mealBundleId: "bundle-1", servings: 4 } }] },
    recipes,
    bundles,
    [{ id: "kho-sauce", name: "Kho Sauce", batchYield: { quantity: 180, unit: "ml" }, ingredients: [{ ingredientId: "toi", name: "Tỏi", quantity: 20, unit: "g" }] }],
    [{ id: "vegetable-broth", name: "Vegetable Broth", totalYield: { quantity: 1200, unit: "ml" }, batchRecipe: [{ ingredientId: "ca-rot", name: "Cà rốt", quantity: 240, unit: "g" }] }]
  );
  const byName = Object.fromEntries(items.map((item) => [item.name, item]));
  assert.equal(byName["Gà"].quantity, 500);
  assert.equal(byName["Rau"].quantity, 500);
  assert.equal(byName["Bí"].quantity, 400);
  assert.equal(byName["Gạo"].quantity, 320);
  assert.equal(byName["Tỏi"].quantity, 10);
  assert.equal(byName["Cà rốt"].quantity, 120);
});

test("quantity formatter produces readable fractions", () => {
  assert.equal(formatQuantity(1.5), "1½");
  assert.equal(formatQuantity(0.25), "¼");
});
