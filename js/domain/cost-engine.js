const FALLBACK_UNIT_CONVERSIONS = {
  g: { grams: 1 },
  kg: { grams: 1000 },
  ml: { ml: 1, grams: 1 },
  l: { ml: 1000, grams: 1000 },
  tablespoon: { ml: 15, grams: 15 },
  teaspoon: { ml: 5, grams: 5 },
  clove: { grams: 5 },
  piece: { grams: 120 },
  box: { grams: 250 },
  fruit: { grams: 60 },
  egg: { grams: 55 },
  bunch: { grams: 500 },
  package: { grams: 250 },
};

const UNIT_ALIASES = {
  g: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilogram: "kg",
  ml: "ml",
  milliliter: "ml",
  l: "l",
  liter: "l",
  "muỗng canh": "tablespoon",
  "muong canh": "tablespoon",
  tablespoon: "tablespoon",
  tbsp: "tablespoon",
  "muỗng cà phê": "teaspoon",
  "muong ca phe": "teaspoon",
  teaspoon: "teaspoon",
  tsp: "teaspoon",
  "tép": "clove",
  tep: "clove",
  clove: "clove",
  "miếng": "piece",
  mieng: "piece",
  piece: "piece",
  "hộp": "box",
  hop: "box",
  box: "box",
  "quả": "fruit",
  qua: "fruit",
  "trái": "fruit",
  trai: "fruit",
  fruit: "fruit",
  egg: "egg",
  "bó": "bunch",
  bo: "bunch",
  bunch: "bunch",
  "cây": "piece",
  cay: "piece",
  "nhánh": "piece",
  nhanh: "piece",
  "gói": "package",
  goi: "package",
  package: "package",
  bottle: "bottle",
  chai: "bottle",
};

function stripVietnamese(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function isEggIngredient(ingredient = {}) {
  return ingredient.id?.startsWith("trung-") || /trứng/i.test(ingredient.name || "");
}

export function normalizeUnit(unit, ingredient = null) {
  if (!unit) return "";
  const raw = stripVietnamese(unit).replace(/-/g, " ");
  if (/^chai\s*\d+\s*(ml|l)$/.test(raw)) return "bottle";
  const canonical = UNIT_ALIASES[raw] || UNIT_ALIASES[unit] || raw;
  if (canonical === "fruit" && isEggIngredient(ingredient)) return "egg";
  return canonical;
}

function priceBottleMl(price = {}, ingredient = {}) {
  if (Number.isFinite(price.sizeMl)) return price.sizeMl;
  const match = /^chai-(\d+)(ml|l)$/.exec(String(price.unit || ""));
  if (match) return Number(match[1]) * (match[2] === "l" ? 1000 : 1);
  return ingredient.unitConversions?.bottle?.ml || FALLBACK_UNIT_CONVERSIONS.bottle?.ml || 500;
}

function conversionForUnit(unit, ingredient = {}) {
  const canonical = normalizeUnit(unit, ingredient);
  const conversions = ingredient.unitConversions || {};
  if (conversions[canonical]) return conversions[canonical];
  const aliasMatch = Object.values(conversions).find((conversion) =>
    (conversion.aliases || []).some((alias) => normalizeUnit(alias, ingredient) === canonical)
  );
  return aliasMatch || FALLBACK_UNIT_CONVERSIONS[canonical] || { grams: 1 };
}

export function gramsFor(item, ingredient = {}) {
  const conversion = conversionForUnit(item.unit, ingredient);
  if (Number.isFinite(conversion.grams)) return (item.quantity || 0) * conversion.grams;
  if (Number.isFinite(conversion.ml)) return (item.quantity || 0) * conversion.ml;
  return item.quantity || 0;
}

function millilitersFor(item, ingredient = {}) {
  const conversion = conversionForUnit(item.unit, ingredient);
  if (Number.isFinite(conversion.ml)) return (item.quantity || 0) * conversion.ml;
  if (Number.isFinite(conversion.grams)) return (item.quantity || 0) * conversion.grams;
  return item.quantity || 0;
}

export function priceReferenceAmount(item, ingredient = {}) {
  const price = ingredient.priceRef || {};
  const itemUnit = normalizeUnit(item.unit, ingredient);
  const priceUnit = normalizeUnit(price.unit, ingredient);
  if (itemUnit && itemUnit === priceUnit && !["kg", "g", "ml", "l"].includes(priceUnit)) return item.quantity || 0;
  if (priceUnit === "kg") return gramsFor(item, ingredient) / 1000;
  if (priceUnit === "g") return gramsFor(item, ingredient);
  if (priceUnit === "l") return millilitersFor(item, ingredient) / 1000;
  if (priceUnit === "ml") return millilitersFor(item, ingredient);
  if (priceUnit === "bottle") return millilitersFor(item, ingredient) / priceBottleMl(price, ingredient);
  const reference = conversionForUnit(priceUnit, ingredient);
  if (Number.isFinite(reference.grams)) return gramsFor(item, ingredient) / reference.grams;
  if (Number.isFinite(reference.ml)) return millilitersFor(item, ingredient) / reference.ml;
  return item.quantity || 0;
}

export function roundCost(amount, increment = 500) {
  return Math.round((amount || 0) / increment) * increment;
}

function ingredientsById(ingredients) {
  return ingredients instanceof Map ? ingredients : new Map(Object.entries(Array.isArray(ingredients) ? Object.fromEntries(ingredients.map((item) => [item.id, item])) : ingredients || {}));
}

export function estimateCost(items = [], ingredients, options = {}) {
  const byId = ingredientsById(ingredients);
  const amount = items.reduce((sum, item) => {
    const ingredient = byId.get(item.ingredientId);
    const price = ingredient?.priceRef;
    if (!price) return sum;
    return sum + priceReferenceAmount(item, ingredient) * price.amount;
  }, 0);
  return {
    amount: roundCost(amount, options.increment || 500),
    currency: options.currency || "VND",
    isEstimate: true,
  };
}

export function estimateRecipeCost(recipe, ingredients, options = {}) {
  return estimateCost([...(recipe.ingredients || []), ...(recipe.seasonings || [])], ingredients, options);
}

function scaleItems(items = [], fromServings = 4, toServings = 4) {
  return items.map((item) => ({ ...item, quantity: Math.round(((item.quantity || 0) * toServings / fromServings) * 100) / 100 }));
}

export function collectBundleCostItems(bundle, recipesById = {}, saucesById = {}, brothsById = {}) {
  const recipes = recipesById instanceof Map ? Object.fromEntries(recipesById) : recipesById;
  const sauces = saucesById instanceof Map ? Object.fromEntries(saucesById) : saucesById;
  const broths = brothsById instanceof Map ? Object.fromEntries(brothsById) : brothsById;
  const items = [];
  for (const component of Object.values(bundle.components || {})) {
    if (!component) continue;
    if (component.kind === "recipe") {
      const recipe = recipes[component.recipeId];
      if (recipe) items.push(...scaleItems([...(recipe.ingredients || []), ...(recipe.seasonings || [])], recipe.baseServings || 4, bundle.servings || 4));
    } else {
      items.push(...(component.ingredients || component.items || []), ...(component.seasonings || []));
    }
  }
  for (const req of bundle.sauceRequirements || []) {
    const sauce = sauces[req.sauceId];
    if (sauce?.batchYield?.quantity) items.push(...scaleItems(sauce.ingredients || [], sauce.batchYield.quantity, req.quantity || 0));
  }
  for (const req of bundle.brothRequirements || []) {
    const broth = broths[req.brothId];
    if (broth?.totalYield?.quantity) items.push(...scaleItems(broth.batchRecipe || [], broth.totalYield.quantity, req.quantity || 0));
  }
  return items;
}

export function estimateBundleCost(bundle, recipesById, saucesById, brothsById, ingredients, options = {}) {
  return estimateCost(collectBundleCostItems(bundle, recipesById, saucesById, brothsById), ingredients, options);
}
