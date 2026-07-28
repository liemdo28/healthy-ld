import { calculatePlanCost, calculatePlanNutrition } from "./planner-engine.js";

export const ANALYTICS_ENGINE_VERSION = "analytics-v1";

export const ANALYTICS_TARGETS = {
  forecastWeeks: 4,
  highWasteRatePct: 8,
  healthyMealSuccessPct: 70,
};

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function round(value, digits = 0) {
  const factor = 10 ** digits;
  return Math.round((Number(value) || 0) * factor) / factor;
}

function isoWeekKey(dateString = "") {
  return String(dateString).slice(0, 10);
}

function slotIds(plan) {
  return asArray(plan?.days).flatMap((day) => [day.dinner?.mealBundleId, day.lunchNextDay?.mealBundleId].filter(Boolean));
}

function summarizeFeedback(feedbackEvents = []) {
  const totals = { cooked: 0, skipped: 0, liked: 0, disliked: 0, waste: 0, wasteGrams: 0, leftoverGrams: 0 };
  const byWeek = {};
  const attemptsByMeal = new Map();
  for (const event of asArray(feedbackEvents)) {
    const type = event.type || "cooked";
    if (type in totals) totals[type] += 1;
    totals.wasteGrams += Number(event.wasteGrams) || 0;
    totals.leftoverGrams += Number(event.leftoverGrams) || 0;
    const mealKey = [event.date || event.createdAt || "undated", event.mealBundleId || event.recipeId || event.id || type].join(":");
    const attempt = attemptsByMeal.get(mealKey) || { positive: false, negative: false };
    const rating = Number(event.rating);
    if (type === "cooked" || type === "liked" || (Number.isFinite(rating) && rating >= 4)) attempt.positive = true;
    if (type === "skipped" || type === "disliked" || type === "waste" || (Number.isFinite(rating) && rating <= 2)) attempt.negative = true;
    attemptsByMeal.set(mealKey, attempt);
    const key = isoWeekKey(event.date || event.createdAt);
    if (key) {
      byWeek[key] ||= { cooked: 0, skipped: 0, liked: 0, disliked: 0, waste: 0, wasteGrams: 0 };
      if (type in byWeek[key]) byWeek[key][type] += 1;
      byWeek[key].wasteGrams += Number(event.wasteGrams) || 0;
    }
  }
  const attempts = [...attemptsByMeal.values()].filter((attempt) => attempt.positive || attempt.negative).length;
  const positive = [...attemptsByMeal.values()].filter((attempt) => attempt.positive && !attempt.negative).length;
  return {
    totals,
    byWeek,
    attemptCount: attempts,
    mealSuccessPct: attempts ? round((positive / attempts) * 100) : null,
  };
}

function summarizeWaste({ feedbackEvents = [], inventoryTransactions = [] } = {}) {
  const hasWasteObservations = asArray(feedbackEvents).some((event) => "wasteGrams" in event || event.type === "waste") || asArray(inventoryTransactions).some((tx) => tx.type === "waste" || tx.type === "expired" || tx.reason === "waste" || tx.type === "meal-consumption" || tx.type === "batch-consumption" || tx.type === "consume");
  const feedbackWaste = asArray(feedbackEvents).reduce((sum, event) => sum + (Number(event.wasteGrams) || 0), 0);
  const inventoryWaste = asArray(inventoryTransactions)
    .filter((tx) => tx.type === "waste" || tx.type === "expired" || tx.reason === "waste")
    .reduce((sum, tx) => sum + (Number(tx.normalizedQuantity ?? tx.quantity) || 0), 0);
  const consumed = asArray(inventoryTransactions)
    .filter((tx) => tx.type === "meal-consumption" || tx.type === "batch-consumption" || tx.type === "consume")
    .reduce((sum, tx) => sum + (Number(tx.normalizedQuantity ?? tx.quantity) || 0), 0);
  const totalWasteGrams = round(feedbackWaste + inventoryWaste);
  const wasteRatePct = consumed + totalWasteGrams ? round((totalWasteGrams / (consumed + totalWasteGrams)) * 100, 1) : null;
  return {
    totalWasteGrams: hasWasteObservations ? totalWasteGrams : null,
    consumedGrams: hasWasteObservations ? round(consumed) : null,
    wasteRatePct,
    status: wasteRatePct == null ? "insufficient-data" : wasteRatePct > ANALYTICS_TARGETS.highWasteRatePct ? "watch" : "healthy",
  };
}

function summarizeCost({ plans = [], shoppingHistory = [], context } = {}) {
  const actualCosts = asArray(shoppingHistory)
    .flatMap((entry) => asArray(entry.items))
    .map((item) => Number(item.actualCost))
    .filter(Number.isFinite);
  const actualTotal = actualCosts.reduce((sum, value) => sum + value, 0);
  const estimatedWeeklyCosts = asArray(plans).map((plan) => calculatePlanCost(plan, context)).filter((value) => value > 0);
  const weeklyBaseline = actualCosts.length ? actualTotal : estimatedWeeklyCosts[0] || 0;
  return {
    actualTotal: actualCosts.length ? round(actualTotal) : null,
    estimatedWeeklyAverage: estimatedWeeklyCosts.length ? round(estimatedWeeklyCosts.reduce((sum, value) => sum + value, 0) / estimatedWeeklyCosts.length) : null,
    forecastNext4Weeks: actualCosts.length || estimatedWeeklyCosts.length ? round((actualCosts.length ? actualTotal : weeklyBaseline) * ANALYTICS_TARGETS.forecastWeeks) : null,
    source: actualCosts.length ? "shopping-actuals" : estimatedWeeklyCosts.length ? "planner-estimate" : "insufficient-data",
  };
}

function summarizeNutritionDiversity(plans = [], context) {
  const bundleIds = new Set();
  const proteinCategories = new Set();
  const vegetableLabels = new Set();
  const soupLabels = new Set();
  const methodLabels = new Set();
  const bundlesById = Object.fromEntries(asArray(context?.mealBundles).map((bundle) => [bundle.id, bundle]));
  const recipesById = context?.recipesById || Object.fromEntries(asArray(context?.recipes).map((recipe) => [recipe.id, recipe]));

  for (const plan of asArray(plans)) {
    for (const id of slotIds(plan)) {
      const bundle = bundlesById[id];
      if (!bundle) continue;
      bundleIds.add(id);
      const main = bundle.components?.main?.kind === "recipe" ? recipesById[bundle.components.main.recipeId] : null;
      if (main?.category) proteinCategories.add(main.category);
      if (bundle.components?.vegetable?.label) vegetableLabels.add(bundle.components.vegetable.label);
      if (bundle.components?.soup?.label) soupLabels.add(bundle.components.soup.label);
      for (const method of main?.cookingMethods || []) methodLabels.add(method);
    }
  }
  const nutrition = asArray(plans).length ? calculatePlanNutrition(plans[0], context) : null;
  return {
    uniqueBundleCount: bundleIds.size,
    proteinCategoryCount: proteinCategories.size,
    vegetableCount: vegetableLabels.size,
    soupCount: soupLabels.size,
    cookingMethodCount: methodLabels.size,
    firstPlanNutrition: nutrition,
  };
}

export function summarizeHouseholdAnalytics({ feedbackEvents = [], inventoryTransactions = [], shoppingHistory = [], plans = [], context } = {}) {
  const feedback = summarizeFeedback(feedbackEvents);
  const waste = summarizeWaste({ feedbackEvents, inventoryTransactions });
  const cost = summarizeCost({ plans, shoppingHistory, context });
  const diversity = summarizeNutritionDiversity(plans, context);
  const insights = [];
  if (feedback.mealSuccessPct != null) insights.push(`Meal success is ${feedback.mealSuccessPct}%.`);
  if (waste.wasteRatePct != null) insights.push(`Waste rate is ${waste.wasteRatePct}%.`);
  if (cost.source !== "insufficient-data") insights.push(`Cost forecast uses ${cost.source}.`);
  if (diversity.proteinCategoryCount) insights.push(`Protein rotation covers ${diversity.proteinCategoryCount} categories.`);
  return {
    engineVersion: ANALYTICS_ENGINE_VERSION,
    generatedFrom: {
      feedbackEvents: asArray(feedbackEvents).length,
      inventoryTransactions: asArray(inventoryTransactions).length,
      shoppingEntries: asArray(shoppingHistory).length,
      plans: asArray(plans).length,
    },
    feedback,
    waste,
    cost,
    diversity,
    insights,
  };
}
