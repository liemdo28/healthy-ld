import { readFile, writeFile } from "node:fs/promises";
import { estimateBundleCost, estimateCost } from "../js/domain/cost-engine.js";
import { estimateBundleNutrition, estimateRecipeNutrition, scoreBundle } from "../js/domain/nutrition-engine.js";

const DATA = new URL("../data/", import.meta.url);

async function json(name) {
  return JSON.parse(await readFile(new URL(name, DATA), "utf8"));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function simple(label, items, role, ingredients) {
  const seasonings =
    role === "soup"
      ? [
          { ingredientId: "hanh-la", name: "Hành lá", quantity: 20, unit: "g" },
          { ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 12, unit: "ml" },
        ]
      : [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 8, unit: "ml" }];
  const method = role === "soup" ? "canh" : /salad|trộn/i.test(label) ? "salad" : /hấp/i.test(label) ? "hap" : /xào/i.test(label) ? "xao" : "luoc";
  return {
    kind: "simple",
    label,
    name: label,
    description: `${label} cho mâm cơm 4 người.`,
    items,
    ingredients: items,
    seasonings,
    waterAmount: role === "soup" ? { quantity: 750, unit: "ml" } : null,
    steps:
      role === "soup"
        ? ["Rửa và cắt nguyên liệu.", "Đun sôi nước dùng hoặc nước lọc.", "Nấu đến vừa mềm.", "Nêm nhẹ và tắt bếp."]
        : method === "salad"
          ? ["Rửa sạch rau củ.", "Để thật ráo.", "Giữ sốt riêng đến sát giờ ăn.", "Trộn nhanh trước khi dùng."]
          : method === "xao"
            ? ["Rửa sạch nguyên liệu.", "Phi thơm tỏi với ít dầu.", "Xào nhanh lửa vừa cao đến vừa chín.", "Tách riêng phần hộp trưa."]
            : ["Rửa sạch nguyên liệu.", method === "hap" ? "Hấp đến vừa chín." : "Luộc đến vừa chín.", "Để ráo trước khi đóng hộp.", "Để riêng khỏi cơm và món mặn."],
    prepMinutes: 8,
    cookMinutes: role === "soup" ? 14 : method === "salad" ? 0 : 8,
    storage: {
      durationHours: role === "soup" ? 20 : method === "salad" ? 8 : 20,
      instructions: role === "soup" ? "Để nguội, đựng hộp chống rò." : "Để nguội, đựng riêng để tránh hấp hơi.",
    },
    reheating: {
      method: method === "salad" ? "Không hâm." : role === "soup" ? "Hâm đến sôi nhẹ." : "Hâm nhẹ hoặc dùng nguội.",
      temperatureGuidance: method === "salad" ? "Giữ lạnh đến khi dùng." : "Nóng đều, dùng ngay.",
      maxReheats: method === "salad" ? 0 : 1,
      containerRecommendation: "Hộp riêng, kín nắp.",
    },
    nutritionEstimate: estimateRecipeNutrition({ ingredients: items, seasonings, baseServings: 4 }, ingredients),
    costEstimate: estimateCost([...items, ...seasonings], ingredients),
    healthTags: ["giau-chat-xo"],
    mealPrepScore: role === "soup" ? 78 : method === "salad" ? 58 : 72,
  };
}

function setRecipe(componentRecipeId, recipesById) {
  const recipe = recipesById[componentRecipeId];
  return { kind: "recipe", recipeId: componentRecipeId, label: recipe.name };
}

function refreshBundle(bundle, recipesById, saucesById, brothsById, ingredients) {
  bundle.nutritionSummary = estimateBundleNutrition(bundle, recipesById, saucesById, brothsById, ingredients);
  bundle.scores = scoreBundle(bundle, bundle.nutritionSummary, recipesById);
  bundle.mealPrepScore = bundle.scores.mealPrepScore;
  bundle.estimatedCost = estimateBundleCost(bundle, recipesById, saucesById, brothsById, ingredients);
  const main = recipesById[bundle.components.main.recipeId];
  if (main?.cookingMethods?.includes("hap")) bundle.timelineTasks = ["wash-veg", "start-rice", "steam-main", "cook-soup", "pack-lunch"];
  else if (main?.cookingMethods?.some((method) => ["kho", "ham"].includes(method))) bundle.timelineTasks = ["wash-veg", "start-rice", "start-kho", "cook-soup", "pack-lunch"];
  else bundle.timelineTasks = ["wash-veg", "start-rice", "pan-sear-main", "cook-soup", "pack-lunch"];
}

async function main() {
  const ingredients = await json("ingredients.json");
  const recipes = await json("recipes.json");
  const mealBundlesData = await json("meal-bundles.json");
  const sauces = await json("sauces.json");
  const broths = await json("broths.json");
  const recipesById = Object.fromEntries(recipes.map((item) => [item.id, item]));
  const saucesById = Object.fromEntries(sauces.sauces.map((item) => [item.id, item]));
  const brothsById = Object.fromEntries(broths.broths.map((item) => [item.id, item]));
  const bundlesById = Object.fromEntries(mealBundlesData.bundles.map((item) => [item.id, item]));

  const day1DinnerVeg = clone(bundlesById["day-1-dinner"].components.vegetable);
  const day1LunchVeg = clone(bundlesById["day-1-lunch"].components.vegetable);
  const day4LunchSoup = clone(bundlesById["day-4-lunch"].components.soup);

  bundlesById["day-1-lunch"].components.soup = simple(
    "Canh rong biển đậu hũ",
    [
      { ingredientId: "rong-bien-kho", name: "Rong biển khô", quantity: 12, unit: "g" },
      { ingredientId: "dau-hu-non", name: "Đậu hũ non", quantity: 250, unit: "g" },
    ],
    "soup",
    ingredients
  );

  Object.assign(bundlesById["day-2-lunch"].components, { vegetable: day1DinnerVeg });
  bundlesById["day-2-lunch"].name = "Heo kho tiêu kiểu nạc, cải ngọt luộc, canh bí đao và cơm";

  bundlesById["day-4-dinner"].components.vegetable.label = "Salad rau trộn";
  bundlesById["day-4-dinner"].components.vegetable.name = "Salad rau trộn";
  bundlesById["day-4-dinner"].name = "Gà áp chảo paprika, salad rau trộn, canh bí đỏ và cơm";

  bundlesById["day-4-lunch"].components.vegetable = simple(
    "Cải thìa luộc",
    [{ ingredientId: "cai-thia", name: "Cải thìa", quantity: 500, unit: "g" }],
    "vegetable",
    ingredients
  );
  bundlesById["day-4-lunch"].name = "Heo sốt gừng, cải thìa luộc, canh rau ngót và cơm";

  Object.assign(bundlesById["day-3-lunch"].components, {
    main: setRecipe("ca-dieu-hong-hap-gung-hanh", recipesById),
    soup: simple(
      "Canh rong biển",
      [
        { ingredientId: "rong-bien-kho", name: "Rong biển khô", quantity: 14, unit: "g" },
        { ingredientId: "dau-hu-non", name: "Đậu hũ non", quantity: 250, unit: "g" },
      ],
      "soup",
      ingredients
    ),
  });
  bundlesById["day-3-lunch"].name = "Cá diêu hồng hấp gừng hành, bông cải luộc, canh rong biển và cơm";

  bundlesById["day-5-dinner"].components.vegetable = setRecipe("rau-muong-xao-toi", recipesById);
  bundlesById["day-5-dinner"].name = "Tôm hấp sả, rau muống xào tỏi, canh cải xanh và cơm";

  Object.assign(bundlesById["day-7-lunch"].components, {
    main: setRecipe("thit-bam-sot-ca-dau-hu-non", recipesById),
    vegetable: day1LunchVeg,
    soup: day4LunchSoup,
  });
  bundlesById["day-7-lunch"].name = "Thịt bằm sốt cà với đậu hũ non, rau muống luộc, canh rau ngót và cơm";

  bundlesById["day-7-dinner"].components.vegetable.label = "Salad rau trộn";
  bundlesById["day-7-dinner"].components.vegetable.name = "Salad rau trộn";
  bundlesById["day-7-dinner"].name = "Cá áp chảo chanh tiêu, salad rau trộn, canh bí đỏ và cơm";

  for (const id of ["day-1-lunch", "day-2-lunch", "day-3-lunch", "day-4-dinner", "day-4-lunch", "day-5-dinner", "day-7-dinner", "day-7-lunch"]) {
    refreshBundle(bundlesById[id], recipesById, saucesById, brothsById, ingredients);
  }

  await writeFile(new URL("meal-bundles.json", DATA), `${JSON.stringify(mealBundlesData, null, 2)}\n`);
}

main();
