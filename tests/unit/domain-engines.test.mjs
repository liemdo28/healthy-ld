import assert from "node:assert/strict";
import test from "node:test";
import {
  estimateBundleCost,
  estimateCost,
  estimateRecipeCost,
  gramsFor,
  normalizeUnit,
  priceReferenceAmount,
  roundCost,
} from "../../js/domain/cost-engine.js";
import { estimateBundleNutrition, estimateRecipeNutrition, scoreBundle } from "../../js/domain/nutrition-engine.js";

const chicken = {
  id: "uc-ga-test",
  name: "Ức gà test",
  priceRef: { amount: 90000, unit: "kg", currency: "VND", isEstimate: true },
  nutritionPer100gEstimate: { isEstimate: true, caloriesKcal: 120, proteinG: 23, carbohydratesG: 0, fatG: 2.6, saturatedFatG: 0.7, fiberG: 0, sodiumMg: 60 },
};
const egg = {
  id: "trung-ga-test",
  name: "Trứng gà test",
  priceRef: { amount: 4000, unit: "qua", currency: "VND", isEstimate: true },
  unitConversions: { egg: { grams: 55, aliases: ["quả", "qua"] } },
  nutritionPer100gEstimate: { isEstimate: true, caloriesKcal: 143, proteinG: 13, carbohydratesG: 1.1, fatG: 10, saturatedFatG: 3.1, fiberG: 0, sodiumMg: 142 },
};
const fishSauce = {
  id: "nuoc-mam-test",
  name: "Nước mắm test",
  priceRef: { amount: 50000, unit: "chai-500ml", currency: "VND", isEstimate: true },
  unitConversions: { bottle: { ml: 500, aliases: ["chai"] }, tablespoon: { ml: 15, grams: 15, aliases: ["muỗng canh"] } },
  nutritionPer100gEstimate: { isEstimate: true, caloriesKcal: 60, proteinG: 10, carbohydratesG: 5, fatG: 0, saturatedFatG: 0, fiberG: 0, sodiumMg: 7800 },
};
const greens = {
  id: "cai-test",
  name: "Cải test",
  priceRef: { amount: 12000, unit: "bo", currency: "VND", isEstimate: true },
  unitConversions: { bunch: { grams: 500, aliases: ["bó", "bo"] } },
  nutritionPer100gEstimate: { isEstimate: true, caloriesKcal: 13, proteinG: 1.5, carbohydratesG: 2.2, fatG: 0.2, saturatedFatG: 0, fiberG: 1, sodiumMg: 65 },
};
const ingredients = [chicken, egg, fishSauce, greens];

test("cost engine uses fixed commercial price fixtures", () => {
  assert.equal(normalizeUnit("quả", egg), "egg");
  assert.equal(gramsFor({ ingredientId: "trung-ga-test", quantity: 2, unit: "quả" }, egg), 110);
  assert.equal(priceReferenceAmount({ ingredientId: "uc-ga-test", quantity: 250, unit: "g" }, chicken) * chicken.priceRef.amount, 22500);
  assert.equal(estimateCost([{ ingredientId: "uc-ga-test", quantity: 1000, unit: "g" }], ingredients).amount, 90000);
  assert.equal(estimateCost([{ ingredientId: "uc-ga-test", quantity: 250, unit: "g" }], ingredients).amount, 22500);
  assert.equal(estimateCost([{ ingredientId: "trung-ga-test", quantity: 2, unit: "quả" }], ingredients).amount, 8000);
  assert.equal(estimateCost([{ ingredientId: "nuoc-mam-test", quantity: 15, unit: "ml" }], ingredients).amount, 1500);
  assert.equal(estimateCost([{ ingredientId: "cai-test", quantity: 250, unit: "g" }], ingredients).amount, 6000);
  assert.equal(roundCost(22499), 22500);
});

test("recipe and bundle costs include recipe, simple, sauce and broth components", () => {
  const recipe = {
    id: "ga-test",
    baseServings: 2,
    ingredients: [{ ingredientId: "uc-ga-test", quantity: 500, unit: "g" }],
    seasonings: [{ ingredientId: "nuoc-mam-test", quantity: 15, unit: "ml" }],
  };
  const bundle = {
    id: "bundle-test",
    servings: 4,
    components: {
      main: { kind: "recipe", recipeId: "ga-test" },
      vegetable: { kind: "simple", ingredients: [{ ingredientId: "cai-test", quantity: 500, unit: "g" }] },
      soup: { kind: "simple", ingredients: [{ ingredientId: "trung-ga-test", quantity: 2, unit: "quả" }] },
      carb: { kind: "carb", ingredients: [{ ingredientId: "cai-test", quantity: 250, unit: "g" }] },
    },
    sauceRequirements: [{ sauceId: "sauce-test", quantity: 15, unit: "ml" }],
    brothRequirements: [{ brothId: "broth-test", quantity: 100, unit: "ml" }],
  };
  const saucesById = { "sauce-test": { id: "sauce-test", batchYield: { quantity: 30, unit: "ml" }, ingredients: [{ ingredientId: "nuoc-mam-test", quantity: 30, unit: "ml" }] } };
  const brothsById = { "broth-test": { id: "broth-test", totalYield: { quantity: 200, unit: "ml" }, batchRecipe: [{ ingredientId: "cai-test", quantity: 500, unit: "g" }] } };
  assert.equal(estimateRecipeCost(recipe, ingredients).amount, 46500);
  assert.equal(estimateBundleCost(bundle, { "ga-test": recipe }, saucesById, brothsById, ingredients).amount, 126500);
});

test("nutrition engine uses ingredient nutrition source and fixed fixtures", () => {
  const recipe = {
    id: "ga-test",
    baseServings: 2,
    ingredients: [{ ingredientId: "uc-ga-test", quantity: 200, unit: "g" }],
    seasonings: [{ ingredientId: "nuoc-mam-test", quantity: 15, unit: "ml" }],
  };
  assert.deepEqual(estimateRecipeNutrition(recipe, ingredients), {
    isEstimate: true,
    caloriesKcal: 125,
    proteinG: 23.8,
    carbohydratesG: 0.4,
    fatG: 2.6,
    saturatedFatG: 0.7,
    fiberG: 0,
    sodiumMg: 645,
  });
});

test("bundle nutrition and scoring remain deterministic with fixed fixtures", () => {
  const recipe = {
    id: "ga-test",
    category: "poultry",
    cookingMethods: ["kho"],
    baseServings: 4,
    ingredients: [{ ingredientId: "uc-ga-test", quantity: 400, unit: "g" }],
    seasonings: [],
  };
  const bundle = {
    id: "bundle-test",
    mealType: "tomorrowLunch",
    servings: 4,
    components: {
      main: { kind: "recipe", recipeId: "ga-test", label: "Gà test" },
      vegetable: { kind: "simple", label: "Cải luộc", ingredients: [{ ingredientId: "cai-test", quantity: 400, unit: "g" }], seasonings: [] },
      soup: { kind: "simple", label: "Canh trứng", ingredients: [{ ingredientId: "trung-ga-test", quantity: 2, unit: "quả" }], seasonings: [] },
      carb: { kind: "carb", label: "Cơm", ingredients: [] },
    },
  };
  const nutrition = estimateBundleNutrition(bundle, { "ga-test": recipe }, {}, {}, ingredients);
  assert.equal(nutrition.caloriesKcal, 172);
  assert.equal(nutrition.proteinG, 28.1);
  assert.deepEqual(scoreBundle(bundle, nutrition, { "ga-test": recipe }), {
    heartHealthyScore: 88,
    fattyLiverFriendlyScore: 90,
    mealPrepScore: 92,
    lunchFriendlyScore: 95,
    familyFriendlyScore: 88,
  });
});
