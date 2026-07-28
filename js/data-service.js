import { applyPantryDeductionToShopping } from "./domain/pantry-engine.js";

// Data loading, search, filter, sort and scaling logic — pure functions
// wherever possible so they can be unit tested without a DOM/fetch.

const cache = new Map();
const DATA_VERSION = "v9";
export const VALID_PLANNER_SLOT_KEYS = ["breakfast", "lunch", "dinner", "snack", "lunchNextDay"];

async function loadJSON(path) {
  if (cache.has(path)) return cache.get(path);
  const res = await fetch(`${path}?${DATA_VERSION}`);
  if (!res.ok) throw new Error(`Không tải được dữ liệu: ${path} (${res.status})`);
  const data = await res.json();
  cache.set(path, data);
  return data;
}

export function loadRecipes() {
  return loadJSON("data/recipes.json");
}
export function loadIngredients() {
  return loadJSON("data/ingredients.json");
}
export function loadPantrySeed() {
  return loadJSON("data/pantry.json");
}
export function loadMealPlans() {
  return loadJSON("data/meal-plans.json");
}
export function loadMealBundles() {
  return loadJSON("data/meal-bundles.json");
}
export function loadSauces() {
  return loadJSON("data/sauces.json");
}
export function loadBroths() {
  return loadJSON("data/broths.json");
}
export function loadHealthTags() {
  return loadJSON("data/health-tags.json");
}
export function loadKitchenReference() {
  return loadJSON("data/kitchen-reference.json");
}
export function loadProjectProgress() {
  return loadJSON("data/project-progress.json");
}

// ---------------------------------------------------------------------------
// Label maps
// ---------------------------------------------------------------------------
export const CATEGORY_LABELS = {
  fish: "Cá / Hải sản",
  poultry: "Gà",
  pork: "Heo",
  beef: "Bò",
  tofu: "Đậu hũ",
  egg: "Trứng",
  vegetable: "Rau / Canh / Salad",
};

export const METHOD_LABELS = {
  kho: "Kho",
  hap: "Hấp",
  luoc: "Luộc",
  "ap-chao": "Áp chảo",
  xao: "Xào",
  ham: "Hầm",
  canh: "Canh",
  salad: "Salad",
};

export const INGREDIENT_GROUP_LABELS = {
  fish: "Cá / Hải sản",
  poultry: "Gia cầm",
  pork: "Heo",
  beef: "Bò",
  "tofu-egg": "Đậu hũ / Trứng",
  vegetable: "Rau củ / Nấm",
  "herb-spice": "Gia vị tươi",
  "pantry-sauce": "Gia vị / Nước chấm",
  "grain-starch": "Tinh bột",
};

export const DIFFICULTY_LABELS = {
  easy: "Dễ",
  medium: "Trung bình",
  hard: "Khó",
};

export const AVAILABILITY_LABELS = {
  "pho-bien": "Dễ mua — chợ/siêu thị nào cũng có",
  "sieu-thi": "Cần siêu thị lớn hoặc cửa hàng chuyên",
  "theo-mua": "Theo mùa",
};

const SHOPPING_CATEGORY_BY_GROUP = {
  fish: "protein",
  poultry: "protein",
  pork: "protein",
  beef: "protein",
  "tofu-egg": "protein",
  vegetable: "vegetable",
  "herb-spice": "seasoning",
  "pantry-sauce": "pantry",
  "grain-starch": "pantry",
};

export const SHOPPING_CATEGORY_LABELS = {
  protein: "Thịt / Cá / Trứng / Đậu",
  vegetable: "Rau củ",
  fruit: "Trái cây",
  carb: "Gạo / Tinh bột",
  sauce: "Sốt dùng sẵn",
  broth: "Nước dùng",
  seasoning: "Gia vị",
  pantry: "Pantry",
  other: "Khác",
};

export function shoppingCategoryForIngredient(ingredient) {
  if (!ingredient) return "other";
  return SHOPPING_CATEGORY_BY_GROUP[ingredient.group] || "other";
}

// ---------------------------------------------------------------------------
// Text search (Vietnamese diacritic-insensitive, case-insensitive)
// ---------------------------------------------------------------------------
export function normalizeText(str) {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function searchRecipes(recipes, query) {
  const q = normalizeText(query);
  if (!q) return recipes;
  return recipes.filter((r) => {
    const haystack = normalizeText(
      [r.name, r.description, ...(r.healthTags || []), ...(r.mealPrepTags || [])].join(" ")
    );
    return haystack.includes(q);
  });
}

// ---------------------------------------------------------------------------
// Filtering / sorting
// ---------------------------------------------------------------------------
export function totalMinutes(recipe) {
  return (recipe.prepMinutes || 0) + (recipe.cookMinutes || 0);
}

export function costTier(amountVnd) {
  if (amountVnd < 50000) return "budget";
  if (amountVnd <= 100000) return "moderate";
  return "premium";
}

export const COST_TIER_LABELS = {
  budget: "Tiết kiệm (< 50.000₫)",
  moderate: "Vừa (50.000₫ – 100.000₫)",
  premium: "Cao (> 100.000₫)",
};

export function filterRecipes(recipes, filters = {}) {
  return recipes.filter((r) => {
    if (filters.category && r.category !== filters.category) return false;
    if (filters.method && !r.cookingMethods.includes(filters.method)) return false;
    if (filters.timeMax && totalMinutes(r) > Number(filters.timeMax)) return false;
    if (filters.costTier && costTier(r.estimatedCost.amount) !== filters.costTier) return false;
    if (filters.healthTag && !(r.healthTags || []).includes(filters.healthTag)) return false;
    if (filters.mealPrepTag && !(r.mealPrepTags || []).includes(filters.mealPrepTag)) return false;
    if (filters.freezableOnly && !r.freezing?.freezable) return false;
    if (filters.hopComOnly && !(r.mealPrepTags || []).includes("hop-com")) return false;
    return true;
  });
}

export function sortRecipes(recipes, sortKey = "name") {
  const list = recipes.map((r, index) => ({ r, index }));
  const cmp = {
    name: (a, b) => a.r.name.localeCompare(b.r.name, "vi"),
    time: (a, b) => totalMinutes(a.r) - totalMinutes(b.r),
    cost: (a, b) => a.r.estimatedCost.amount - b.r.estimatedCost.amount,
    mealPrepScore: (a, b) => (b.r.mealPrepScore || 0) - (a.r.mealPrepScore || 0),
    newest: (a, b) => b.index - a.index,
  }[sortKey] || ((a, b) => a.index - b.index);
  return list.sort(cmp).map((x) => x.r);
}

// ---------------------------------------------------------------------------
// Serving scaler
// ---------------------------------------------------------------------------
const FRACTION_SYMBOLS = [
  [0.125, "⅛"],
  [0.25, "¼"],
  [0.333, "⅓"],
  [0.5, "½"],
  [0.667, "⅔"],
  [0.75, "¾"],
];

export function formatQuantity(value) {
  if (!isFinite(value)) return "0";
  if (value <= 0) return "0";
  const whole = Math.floor(value + 1e-9);
  const frac = value - whole;
  for (const [val, symbol] of FRACTION_SYMBOLS) {
    if (Math.abs(frac - val) < 0.06) {
      return whole > 0 ? `${whole}${symbol}` : symbol;
    }
  }
  const rounded = Math.round(value * 100) / 100;
  return String(rounded).replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1");
}

export function scaleQuantity(quantity, baseServings, targetServings) {
  if (!baseServings) return quantity;
  return (quantity * targetServings) / baseServings;
}

export function scaleRecipeIngredients(recipe, targetServings) {
  const scaleList = (list) =>
    list.map((item) => {
      if (item.scalable === false) return { ...item, scaledQuantity: item.quantity };
      const scaled = scaleQuantity(item.quantity, recipe.baseServings, targetServings);
      return { ...item, scaledQuantity: scaled };
    });
  return {
    ingredients: scaleList(recipe.ingredients || []),
    seasonings: scaleList(recipe.seasonings || []),
  };
}

// ---------------------------------------------------------------------------
// Meal bundle helpers
// ---------------------------------------------------------------------------
export const REQUIRED_MEAL_COMPONENTS = ["main", "vegetable", "soup", "carb"];

export function isCompleteMealBundle(bundle) {
  return Boolean(
    bundle &&
      bundle.servings >= 1 &&
      bundle.components?.main &&
      bundle.components?.vegetable &&
      bundle.components?.soup &&
      bundle.components?.carb
  );
}

export function mealCompletenessIssues(bundle) {
  if (!bundle) return ["Không tìm thấy meal bundle."];
  const labels = { main: "món đạm", vegetable: "món rau", soup: "món canh", carb: "cơm hoặc tinh bột" };
  return REQUIRED_MEAL_COMPONENTS.filter((key) => !bundle.components?.[key]).map((key) => `Thiếu ${labels[key]}.`);
}

export function mealSlotStatus(slot, mealBundles = []) {
  if (!slot) return { complete: false, legacy: false, issues: ["Chưa chọn bữa ăn."] };
  if (slot.type === "legacyRecipe" || slot.recipeId || slot.mainRecipeId) {
    return {
      complete: false,
      legacy: true,
      issues: ["Bữa ăn cũ chưa đủ rau, canh hoặc tinh bột. Hãy hoàn thiện bữa ăn."],
    };
  }
  const bundle = mealBundles.find((item) => item.id === slot.mealBundleId);
  const issues = mealCompletenessIssues(bundle);
  return { complete: issues.length === 0, legacy: false, issues, bundle };
}

export function resolveMealSlot(slot, mealBundles = []) {
  if (!slot) return null;
  if (slot.mealBundleId) return mealBundles.find((bundle) => bundle.id === slot.mealBundleId) || null;
  if (slot.recipeId || slot.mainRecipeId) {
    const recipeId = slot.recipeId || slot.mainRecipeId;
    return {
      id: `legacy-${recipeId}`,
      name: "Bữa ăn cũ chưa hoàn thiện",
      servings: slot.servings || 4,
      components: {
        main: { kind: "recipe", recipeId },
        vegetable: null,
        soup: null,
        carb: null,
      },
      storage: {},
      reheating: {},
      tags: ["legacy-incomplete"],
      isIncomplete: true,
    };
  }
  return null;
}

export function recipeIdsForBundle(bundle) {
  if (!bundle?.components) return [];
  return Object.values(bundle.components)
    .flat()
    .filter((component) => component?.kind === "recipe" && component.recipeId)
    .map((component) => component.recipeId);
}

export function totalMealMinutes(bundle, recipes = []) {
  const recipeMinutes = recipeIdsForBundle(bundle).map((id) => totalMinutes(getRecipeById(recipes, id) || {}));
  return {
    prepMinutes: bundle?.prepMinutes ?? Math.max(0, ...recipeMinutes.map((value) => Math.round(value * 0.35)), 0),
    activeCookMinutes: bundle?.cookMinutes ?? Math.max(0, ...recipeMinutes, 0),
    elapsedMinutes: bundle?.elapsedMinutes ?? Math.max(0, ...recipeMinutes, 0) + 20,
  };
}

export function scaleComponentItems(items = [], sourceServings = 4, targetServings = 4) {
  return items.map((item) => ({
    ...item,
    scaledQuantity: item.scalable === false ? item.quantity : scaleQuantity(item.quantity, sourceServings, targetServings),
  }));
}

// ---------------------------------------------------------------------------
// Shopping list aggregation
// ---------------------------------------------------------------------------
// Items: { ingredientId, name, quantity, unit, sourceRecipeIds: [] }
export function aggregateShoppingItems(items) {
  const map = new Map();
  items.forEach((item) => {
    const key = `${item.ingredientId || item.name}__${item.unit}`;
    if (!map.has(key)) {
      map.set(key, { ...item, quantity: 0, sourceRecipeIds: new Set(), sourceMealIds: new Set() });
    }
    const entry = map.get(key);
    entry.quantity += item.quantity;
    (item.sourceRecipeIds || []).forEach((id) => entry.sourceRecipeIds.add(id));
    (item.sourceMealIds || []).forEach((id) => entry.sourceMealIds.add(id));
    if (item.category) entry.category = item.category;
  });
  return Array.from(map.values()).map((entry) => ({
    ...entry,
    sourceRecipeIds: Array.from(entry.sourceRecipeIds),
    sourceMealIds: Array.from(entry.sourceMealIds),
  }));
}

function pushRecipeItems(raw, recipe, servings, sourceId) {
  const { ingredients, seasonings } = scaleRecipeIngredients(recipe, servings);
  [...ingredients, ...seasonings].forEach((item) => {
    raw.push({
      ingredientId: item.ingredientId,
      name: item.name,
      quantity: Math.round(item.scaledQuantity * 100) / 100,
      unit: item.unit,
      sourceRecipeIds: [recipe.id],
      sourceMealIds: sourceId ? [sourceId] : [],
    });
  });
}

function pushSimpleComponentItems(raw, component, sourceServings, targetServings, sourceId) {
  const items = component?.items || component?.ingredients || [];
  scaleComponentItems(items, sourceServings, targetServings).forEach((item) => {
    raw.push({
      ingredientId: item.ingredientId,
      name: item.name,
      quantity: Math.round(item.scaledQuantity * 100) / 100,
      unit: item.unit,
      sourceRecipeIds: [],
      sourceMealIds: sourceId ? [sourceId] : [],
      category: component.kind === "carb" ? "carb" : component.kind === "broth" ? "broth" : undefined,
    });
  });
}

function pushSauceAndBrothItems(raw, bundle, targetServings, sauces = [], broths = []) {
  const scale = targetServings / (bundle.servings || 4);
  (bundle.sauceRequirements || []).forEach((req) => {
    const sauce = sauces.find((item) => item.id === req.sauceId);
    const requirementQuantity = (req.quantity || 0) * scale;
    const yieldQuantity = sauce?.batchYield?.quantity || 0;
    if (sauce?.ingredients?.length && yieldQuantity > 0) {
      sauce.ingredients.forEach((item) => {
        raw.push({
          ingredientId: item.ingredientId,
          name: item.name,
          quantity: Math.round(((item.quantity || 0) * requirementQuantity / yieldQuantity) * 100) / 100,
          unit: item.unit,
          sourceRecipeIds: [],
          sourceMealIds: [bundle.id],
          category: "sauce",
        });
      });
      return;
    }
    raw.push({
      ingredientId: req.sauceId,
      name: sauce?.name || req.name || req.sauceId,
      quantity: Math.round(requirementQuantity * 100) / 100,
      unit: req.unit || "ml",
      sourceRecipeIds: [],
      sourceMealIds: [bundle.id],
      category: "sauce",
    });
  });
  (bundle.brothRequirements || []).forEach((req) => {
    const broth = broths.find((item) => item.id === req.brothId);
    const requirementQuantity = (req.quantity || 0) * scale;
    const yieldQuantity = broth?.totalYield?.quantity || 0;
    if (broth?.batchRecipe?.length && yieldQuantity > 0) {
      broth.batchRecipe.forEach((item) => {
        raw.push({
          ingredientId: item.ingredientId,
          name: item.name,
          quantity: Math.round(((item.quantity || 0) * requirementQuantity / yieldQuantity) * 100) / 100,
          unit: item.unit,
          sourceRecipeIds: [],
          sourceMealIds: [bundle.id],
          category: "broth",
        });
      });
      return;
    }
    raw.push({
      ingredientId: req.brothId,
      name: broth?.name || req.name || req.brothId,
      quantity: Math.round(requirementQuantity * 100) / 100,
      unit: req.unit || "ml",
      sourceRecipeIds: [],
      sourceMealIds: [bundle.id],
      category: "broth",
    });
  });
}

export function buildShoppingItemsFromPlanner(planner, recipes, mealBundles = [], sauces = [], broths = []) {
  const raw = [];
  (planner?.days || []).forEach((day) => {
    VALID_PLANNER_SLOT_KEYS.map((slotKey) => day[slotKey]).forEach((slot) => {
      if (!slot) return;
      if (slot.recipeId || slot.mainRecipeId) {
        const recipe = recipes.find((r) => r.id === (slot.recipeId || slot.mainRecipeId));
        if (recipe) pushRecipeItems(raw, recipe, slot.servings || recipe.baseServings, `legacy-${recipe.id}`);
        return;
      }
      const bundle = resolveMealSlot(slot, mealBundles);
      if (!bundle) return;
      const servings = slot.servings || bundle.servings || 4;
      Object.values(bundle.components || {}).forEach((component) => {
        if (!component) return;
        if (component.kind === "recipe") {
          const recipe = recipes.find((r) => r.id === component.recipeId);
          if (recipe) pushRecipeItems(raw, recipe, servings, bundle.id);
        } else {
          pushSimpleComponentItems(raw, component, bundle.servings || 4, servings, bundle.id);
        }
      });
      pushSauceAndBrothItems(raw, bundle, servings, sauces, broths);
    });
  });
  return aggregateShoppingItems(raw);
}

export function buildPantryAwareShoppingItems(planner, recipes, ingredients, mealBundles = [], sauces = [], broths = [], pantry = [], options = {}) {
  const generated = buildShoppingItemsFromPlanner(planner, recipes, mealBundles, sauces, broths);
  const pantryMode = options.pantryMode || "auto";
  const base = generated.map((item) => {
    const ingredient = getIngredientById(ingredients, item.ingredientId);
    return { ...item, category: item.category || shoppingCategoryForIngredient(ingredient) };
  });
  if (pantryMode === "ignore") {
    return base.map((item) => ({
      ...item,
      requiredQuantity: item.quantity,
      availablePantryQuantity: 0,
      deductedQuantity: 0,
      finalPurchaseQuantity: item.quantity,
      normalizedUnit: item.unit,
      pantryDeductionNote: "Đang bỏ qua pantry cho lần mua này.",
    }));
  }
  return applyPantryDeductionToShopping(base, pantry, ingredients, { now: options.now || todayISO() }).map((item) => ({
    ...item,
    finalPurchaseQuantity: item.manuallyOwned || item.excluded ? 0 : item.finalPurchaseQuantity,
  }));
}

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------
export function getRecipeById(recipes, id) {
  return recipes.find((r) => r.id === id) || null;
}

export function getIngredientById(ingredients, id) {
  return ingredients.find((i) => i.id === id) || null;
}

export function findRecipesByIngredient(recipes, ingredientId) {
  return recipes.filter((r) =>
    [...(r.ingredients || []), ...(r.seasonings || [])].some((i) => i.ingredientId === ingredientId)
  );
}

// ---------------------------------------------------------------------------
// Date helpers (local time, no timezone drift)
// ---------------------------------------------------------------------------
export function todayISO() {
  const d = new Date();
  const tzOffsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffsetMs).toISOString().slice(0, 10);
}

export function addDaysISO(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + n);
  const tzOffsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffsetMs).toISOString().slice(0, 10);
}

export function formatDateVi(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  const days = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  return `${days[d.getDay()]}, ${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1)
    .toString()
    .padStart(2, "0")}/${d.getFullYear()}`;
}

export function pantryStatus(item) {
  if (item.quantity <= 0) return "het";
  if (item.quantity <= (item.minStock ?? item.minimumStock ?? 0)) return "sap-het";
  return "du";
}

export const PANTRY_STATUS_LABELS = {
  du: "Còn đủ",
  "sap-het": "Sắp hết",
  het: "Đã hết",
};
