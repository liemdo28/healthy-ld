import { estimateBundleCost } from "./cost-engine.js";
import { estimateBundleNutrition, estimateWeeklyNutrition } from "./nutrition-engine.js";
import { applyPantryDeductionToShopping, calculateRequiredQuantity, deductInventory } from "./pantry-engine.js";

export const PLANNER_ENGINE_VERSION = "planner-v1";

export const PLANNER_SCORE_TARGETS = {
  defaultTargetCostPerMeal: 160000,
  defaultTargetCostPerServing: 40000,
  defaultMaxTotalMinutes: 60,
  lunchMaxMinutesBuffer: 15,
  sameBundlePenalty: 40,
  sameMainRecipePenalty: 24,
  sameMainCategoryPenalty: 10,
  sameVegetablePenalty: 8,
  sameSoupPenalty: 6,
  sameCookingMethodPenalty: 6,
  sodiumBaselineMg: 1800,
  lowerSodiumBaselineMg: 650,
  saturatedFatPenalty: 4,
  lowerSaturatedFatPenalty: 7,
  completeProteinBaseScore: 70,
  completeVegetableBaseScore: 80,
  completeSoupBaseScore: 80,
  defaultCookingMethodScore: 75,
  missingCookingMethodScore: 40,
  noReheatScore: 55,
  reheatableScore: 85,
  defaultFamilyScore: 75,
};

export const PLANNER_PRESETS = {
  balanced: {
    id: "balanced",
    label: "Balanced family",
    weights: { nutritionFit: 18, proteinRotation: 14, vegetableDiversity: 12, soupDiversity: 8, reheatingSuitability: 10, kitchenWorkload: 10, familySuitability: 10, budgetFit: 8, pantryUtilization: 5, expiryUtilization: 5 },
    constraints: {},
  },
  "weight-management": {
    id: "weight-management",
    label: "Weight-management support",
    weights: { nutritionFit: 24, vegetableDiversity: 14, budgetFit: 8, kitchenWorkload: 8, proteinRotation: 12, reheatingSuitability: 8, familySuitability: 8, pantryUtilization: 8, expiryUtilization: 10 },
    constraints: { preferLowerSaturatedFat: true },
  },
  "higher-protein": {
    id: "higher-protein",
    label: "Higher protein",
    weights: { nutritionFit: 28, proteinRotation: 16, familySuitability: 10, reheatingSuitability: 10, vegetableDiversity: 10, budgetFit: 8, kitchenWorkload: 8, pantryUtilization: 5, expiryUtilization: 5 },
    constraints: {},
  },
  "higher-fiber": {
    id: "higher-fiber",
    label: "Higher fiber",
    weights: { nutritionFit: 28, vegetableDiversity: 18, soupDiversity: 10, pantryUtilization: 8, expiryUtilization: 8, budgetFit: 8, kitchenWorkload: 8, proteinRotation: 6, familySuitability: 6 },
    constraints: {},
  },
  "lower-sodium": {
    id: "lower-sodium",
    label: "Lower sodium",
    weights: { nutritionFit: 32, vegetableDiversity: 12, proteinRotation: 10, reheatingSuitability: 10, budgetFit: 8, kitchenWorkload: 8, pantryUtilization: 6, expiryUtilization: 6, familySuitability: 8 },
    constraints: { preferLowerSodium: true },
  },
  "heart-friendly": {
    id: "heart-friendly",
    label: "Heart-friendly planning",
    weights: { nutritionFit: 30, proteinRotation: 14, vegetableDiversity: 14, budgetFit: 8, reheatingSuitability: 8, kitchenWorkload: 8, pantryUtilization: 6, expiryUtilization: 6, familySuitability: 6 },
    constraints: { preferLowerSaturatedFat: true, preferFish: true },
  },
  "fatty-liver-friendly": {
    id: "fatty-liver-friendly",
    label: "Fatty-liver-friendly planning",
    weights: { nutritionFit: 30, vegetableDiversity: 16, proteinRotation: 12, budgetFit: 8, kitchenWorkload: 8, reheatingSuitability: 8, pantryUtilization: 6, expiryUtilization: 6, familySuitability: 6 },
    constraints: { preferLowerSaturatedFat: true, preferHigherFiber: true },
  },
  "pantry-first": {
    id: "pantry-first",
    label: "Pantry-first",
    weights: { pantryUtilization: 32, expiryUtilization: 18, budgetFit: 14, nutritionFit: 10, kitchenWorkload: 8, reheatingSuitability: 6, proteinRotation: 6, vegetableDiversity: 4, familySuitability: 2 },
    constraints: { pantryMode: "prioritize" },
  },
  "expiry-first": {
    id: "expiry-first",
    label: "Expiry-first",
    weights: { expiryUtilization: 34, pantryUtilization: 22, budgetFit: 10, nutritionFit: 10, kitchenWorkload: 8, reheatingSuitability: 6, proteinRotation: 4, vegetableDiversity: 4, familySuitability: 2 },
    constraints: { pantryMode: "prioritize-expiring" },
  },
  "budget-first": {
    id: "budget-first",
    label: "Budget-first",
    weights: { budgetFit: 32, pantryUtilization: 18, expiryUtilization: 12, kitchenWorkload: 10, nutritionFit: 10, proteinRotation: 8, vegetableDiversity: 4, soupDiversity: 3, familySuitability: 3 },
    constraints: { budgetMode: "flexible" },
  },
};

PLANNER_PRESETS["high-protein"] = { ...PLANNER_PRESETS["higher-protein"], id: "high-protein", label: "High protein" };

function byId(items = []) {
  return Object.fromEntries(items.map((item) => [item.id, item]));
}

function componentRecipeId(bundle, role) {
  return bundle.components?.[role]?.kind === "recipe" ? bundle.components[role].recipeId : null;
}

function componentLabel(bundle, role) {
  const component = bundle.components?.[role];
  return component?.label || component?.name || component?.recipeId || "";
}

function bundleItems(bundle) {
  return Object.values(bundle.components || {}).flatMap((component) => {
    if (!component || component.kind === "recipe") return [];
    return [...(component.items || []), ...(component.ingredients || []), ...(component.seasonings || [])];
  });
}

function bundleRequirementRows(bundle, recipesById, saucesById, brothsById) {
  const rows = [...bundleItems(bundle)];
  for (const role of ["main", "vegetable", "soup"]) {
    const recipe = recipesById[componentRecipeId(bundle, role)];
    if (recipe) rows.push(...(recipe.ingredients || []), ...(recipe.seasonings || []));
  }
  for (const req of bundle.sauceRequirements || []) {
    const sauce = saucesById[req.sauceId];
    if (sauce?.ingredients) rows.push(...sauce.ingredients);
  }
  for (const req of bundle.brothRequirements || []) {
    const broth = brothsById[req.brothId];
    if (broth?.batchRecipe) rows.push(...broth.batchRecipe);
  }
  return rows;
}

function clamp(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function mainRecipe(bundle, context) {
  return context.recipesById[componentRecipeId(bundle, "main")];
}

function methodOverlap(candidateMain = {}, previousMain = {}) {
  const previousMethods = new Set(previousMain.cookingMethods || []);
  return (candidateMain.cookingMethods || []).some((method) => previousMethods.has(method));
}

function diversityPenalty(candidate, previous, context = null) {
  if (!previous) return { total: 0, reasons: [] };
  const penalties = [];
  if (candidate.id === previous.id) penalties.push(["same bundle", PLANNER_SCORE_TARGETS.sameBundlePenalty]);
  if (componentRecipeId(candidate, "main") === componentRecipeId(previous, "main")) penalties.push(["same main recipe", PLANNER_SCORE_TARGETS.sameMainRecipePenalty]);
  const candidateMain = context ? mainRecipe(candidate, context) : null;
  const previousMain = context ? mainRecipe(previous, context) : null;
  if (candidateMain?.category && candidateMain.category === previousMain?.category) penalties.push(["same protein category", PLANNER_SCORE_TARGETS.sameMainCategoryPenalty]);
  if (componentLabel(candidate, "vegetable") && componentLabel(candidate, "vegetable") === componentLabel(previous, "vegetable")) penalties.push(["same vegetable", PLANNER_SCORE_TARGETS.sameVegetablePenalty]);
  if (componentLabel(candidate, "soup") && componentLabel(candidate, "soup") === componentLabel(previous, "soup")) penalties.push(["same soup", PLANNER_SCORE_TARGETS.sameSoupPenalty]);
  if (methodOverlap(candidateMain, previousMain)) penalties.push(["same cooking method", PLANNER_SCORE_TARGETS.sameCookingMethodPenalty]);
  return {
    total: penalties.reduce((sum, [, value]) => sum + value, 0),
    reasons: penalties.map(([label, value]) => `${value} point diversity penalty: ${label}`),
  };
}

function costAmount(bundle, context) {
  return estimateBundleCost(bundle, context.recipesById, context.saucesById, context.brothsById, context.ingredients).amount;
}

export function buildPlanningContext({ recipes = [], ingredients = [], mealBundles = [], sauces = [], broths = [], pantry = [], options = {} } = {}) {
  return {
    recipes,
    ingredients,
    mealBundles,
    sauces,
    broths,
    pantry,
    recipesById: byId(recipes),
    ingredientsById: byId(ingredients),
    saucesById: byId(sauces),
    brothsById: byId(broths),
    options,
  };
}

function pantryCoverage(requirementRows, context, options = {}) {
  const required = requirementRows.reduce((sum, item) => sum + calculateRequiredQuantity(item, context.ingredients).quantity, 0);
  const deducted = deductInventory(context.pantry, requirementRows, context.ingredients, { now: options.now, sourceType: "planner-score", type: "meal-consumption" });
  const covered = deducted.deductions.reduce((sum, item) => sum + (item.normalizedQuantity || 0), 0);
  const expiringBefore = options.expiringBefore || "9999-12-31";
  const expiringCovered = deducted.deductions
    .filter((item) => {
      const pantryItem = context.pantry.find((candidate) => (candidate.id || `${candidate.ingredientId}-${candidate.purchaseDate || ""}`) === item.pantryItemId);
      return pantryItem?.expiryDate && pantryItem.expiryDate <= expiringBefore;
    })
    .reduce((sum, item) => sum + (item.normalizedQuantity || 0), 0);
  return { required, covered, expiringCovered, deductions: deducted.deductions, shortages: deducted.shortages };
}

function scoreNutritionFit(nutrition, main, preset, options = {}) {
  const constraints = { ...(preset.constraints || {}), ...(options.constraints || {}) };
  const proteinMultiplier = options.preset === "higher-protein" || options.preset === "high-protein" ? 3 : 2;
  const fiberMultiplier = constraints.preferHigherFiber || options.preset === "higher-fiber" ? 7 : 5;
  const sodiumBaseline = constraints.preferLowerSodium ? PLANNER_SCORE_TARGETS.lowerSodiumBaselineMg : PLANNER_SCORE_TARGETS.sodiumBaselineMg;
  const saturatedPenalty = constraints.preferLowerSaturatedFat ? PLANNER_SCORE_TARGETS.lowerSaturatedFatPenalty : PLANNER_SCORE_TARGETS.saturatedFatPenalty;
  const fishBonus = constraints.preferFish && main?.category === "fish" ? 10 : 0;
  return clamp(
    (nutrition.proteinG || 0) * proteinMultiplier
      + (nutrition.fiberG || 0) * fiberMultiplier
      - (nutrition.saturatedFatG || 0) * saturatedPenalty
      - Math.max(0, (nutrition.sodiumMg || 0) - sodiumBaseline) / 20
      + fishBonus
  );
}

export function filterEligibleBundles(context, constraints = {}) {
  return context.mealBundles.filter((bundle) => {
    if (!bundle.components?.main || !bundle.components?.vegetable || !bundle.components?.soup || !bundle.components?.carb) return false;
    const main = context.recipesById[componentRecipeId(bundle, "main")];
    if (!main) return false;
    const allItems = bundleRequirementRows(bundle, context.recipesById, context.saucesById, context.brothsById);
    if ((constraints.excludedIngredients || []).some((id) => allItems.some((item) => item.ingredientId === id))) return false;
    if ((constraints.allergies || []).some((id) => allItems.some((item) => item.ingredientId === id || context.ingredientsById[item.ingredientId]?.allergens?.includes(id)))) return false;
    if (constraints.preferredProteins?.length && !constraints.preferredProteins.includes(main.category)) return false;
    if (constraints.excludedMethods?.some((method) => main.cookingMethods?.includes(method))) return false;
    if (constraints.easyOnly && main.difficulty && main.difficulty !== "easy") return false;
    if (constraints.maxTotalMinutes && (bundle.estimatedTime?.elapsedMinutes || main.prepMinutes + main.cookMinutes) > constraints.maxTotalMinutes) return false;
    if (constraints.strictBudgetPerMeal && costAmount(bundle, context) > constraints.strictBudgetPerMeal) return false;
    return true;
  });
}

export function scoreMealBundle(bundle, context, options = {}) {
  const preset = PLANNER_PRESETS[options.preset || "balanced"] || PLANNER_PRESETS.balanced;
  const weights = { ...preset.weights, ...(options.preferenceWeights || {}) };
  const main = context.recipesById[componentRecipeId(bundle, "main")];
  const nutrition = estimateBundleNutrition(bundle, context.recipesById, context.saucesById, context.brothsById, context.ingredients);
  const cost = costAmount(bundle, context);
  const requirementRows = bundleRequirementRows(bundle, context.recipesById, context.saucesById, context.brothsById);
  const pantryRows = applyPantryDeductionToShopping(requirementRows, context.pantry, context.ingredients, { now: options.now });
  const coverage = pantryCoverage(requirementRows, context, options);
  const targetCost = options.targetCostPerMeal || (options.targetCostPerServing || PLANNER_SCORE_TARGETS.defaultTargetCostPerServing) * 4 || PLANNER_SCORE_TARGETS.defaultTargetCostPerMeal;
  const totalMinutes = bundle.estimatedTime?.elapsedMinutes || (main?.prepMinutes || 0) + (main?.cookMinutes || 0) + 20;
  const subScores = {
    pantryUtilization: coverage.required ? clamp((coverage.covered / coverage.required) * 100) : 0,
    expiryUtilization: coverage.required ? clamp((coverage.expiringCovered / coverage.required) * 100) : 0,
    budgetFit: clamp(100 - Math.max(0, ((cost - targetCost) / targetCost) * 100)),
    proteinRotation: main ? PLANNER_SCORE_TARGETS.completeProteinBaseScore : 0,
    vegetableDiversity: componentLabel(bundle, "vegetable") ? PLANNER_SCORE_TARGETS.completeVegetableBaseScore : 0,
    soupDiversity: componentLabel(bundle, "soup") ? PLANNER_SCORE_TARGETS.completeSoupBaseScore : 0,
    cookingMethodDiversity: main?.cookingMethods?.length ? PLANNER_SCORE_TARGETS.defaultCookingMethodScore : PLANNER_SCORE_TARGETS.missingCookingMethodScore,
    nutritionFit: scoreNutritionFit(nutrition, main, preset, options),
    reheatingSuitability: bundle.reheating?.maxReheats === 0 ? PLANNER_SCORE_TARGETS.noReheatScore : PLANNER_SCORE_TARGETS.reheatableScore,
    kitchenWorkload: clamp(100 - Math.max(0, totalMinutes - (options.maxTotalMinutes || PLANNER_SCORE_TARGETS.defaultMaxTotalMinutes))),
    familySuitability: bundle.scores?.familyFriendlyScore ?? PLANNER_SCORE_TARGETS.defaultFamilyScore,
  };
  const score = clamp(Object.entries(weights).reduce((sum, [key, weight]) => sum + (subScores[key] || 0) * weight, 0) / Object.values(weights).reduce((sum, weight) => sum + weight, 0));
  const reasons = explainRecommendation(bundle, { subScores, pantryRows, cost, nutrition, main, targetCost, coverage });
  return { bundleId: bundle.id, score, subScores, reasons, cost, nutrition, pantryRows, coverage };
}

export function scorePlanCandidate(pair, context, options = {}) {
  const dinner = scoreMealBundle(pair.dinner, context, options);
  const lunch = scoreMealBundle(pair.lunchNextDay, context, { ...options, maxTotalMinutes: (options.maxTotalMinutes || 90) + PLANNER_SCORE_TARGETS.lunchMaxMinutesBuffer });
  const dinnerPenalty = diversityPenalty(pair.dinner, options.previousDinner, context);
  const lunchPenalty = diversityPenalty(pair.lunchNextDay, options.previousLunch, context);
  const penalty = dinnerPenalty.total + lunchPenalty.total;
  return {
    dinner,
    lunchNextDay: lunch,
    score: clamp((dinner.score + lunch.score) / 2 - penalty),
    reasons: [...dinner.reasons.slice(0, 2), ...lunch.reasons.slice(0, 2), ...dinnerPenalty.reasons, ...lunchPenalty.reasons],
  };
}

export function generatePlan(context, input = {}) {
  const durationDays = Math.max(1, Math.min(30, input.durationDays || 7));
  const presetId = input.preset || "balanced";
  const constraints = { ...(PLANNER_PRESETS[presetId]?.constraints || {}), ...(input.constraints || {}) };
  const eligible = filterEligibleBundles(context, constraints).filter((bundle) => !input.rejectedBundleIds?.includes(bundle.id));
  const dinners = eligible.filter((bundle) => bundle.slot === "dinner" || bundle.mealType === "dinner");
  const lunches = eligible.filter((bundle) => bundle.slot === "lunch" || bundle.mealType === "tomorrowLunch");
  if (!dinners.length || !lunches.length) throw new Error("Không đủ bundle hợp lệ để tạo kế hoạch.");
  const baseOptions = { ...input, preset: presetId };
  const dinnerScores = new Map(dinners.map((bundle) => [bundle.id, scoreMealBundle(bundle, context, baseOptions)]));
  const lunchScores = new Map(lunches.map((bundle) => [bundle.id, scoreMealBundle(bundle, context, { ...baseOptions, maxTotalMinutes: (baseOptions.maxTotalMinutes || 90) + PLANNER_SCORE_TARGETS.lunchMaxMinutesBuffer })]));
  const days = [];
  const explanations = [];
  let previousDinner = null;
  let previousLunch = null;
  for (let i = 0; i < durationDays; i += 1) {
    const pairs = dinners.flatMap((dinner) => lunches.map((lunchNextDay) => ({ dinner, lunchNextDay })));
    const ranked = pairs
      .filter((pair) => !input.lockedDays?.[i] && pair.dinner.id !== previousDinner?.id && pair.lunchNextDay.id !== previousLunch?.id)
      .map((pair) => {
        const dinner = dinnerScores.get(pair.dinner.id);
        const lunchNextDay = lunchScores.get(pair.lunchNextDay.id);
        const dinnerPenalty = diversityPenalty(pair.dinner, previousDinner, context);
        const lunchPenalty = diversityPenalty(pair.lunchNextDay, previousLunch, context);
        return {
          pair,
          result: {
            dinner,
            lunchNextDay,
            score: clamp((dinner.score + lunchNextDay.score) / 2 - dinnerPenalty.total - lunchPenalty.total),
            reasons: [...dinner.reasons.slice(0, 2), ...lunchNextDay.reasons.slice(0, 2), ...dinnerPenalty.reasons, ...lunchPenalty.reasons],
          },
        };
      })
      .sort((a, b) => b.result.score - a.result.score || a.pair.dinner.id.localeCompare(b.pair.dinner.id) || a.pair.lunchNextDay.id.localeCompare(b.pair.lunchNextDay.id));
    const selected = input.lockedDays?.[i] || ranked[0]?.pair;
    if (!selected) throw new Error(`Không tạo được ngày ${i + 1}.`);
    const date = addDays(input.startDate || "2026-07-27", i);
    days.push({
      date,
      dinner: { type: "mealBundle", mealBundleId: selected.dinner.id, servings: input.servings || 4 },
      lunchNextDay: { type: "mealBundle", mealBundleId: selected.lunchNextDay.id, servings: input.servings || 4 },
    });
    const result = input.lockedDays?.[i] ? scorePlanCandidate(selected, context, { ...baseOptions, previousDinner, previousLunch }) : ranked[0].result;
    explanations.push({ day: i + 1, dinner: selected.dinner.id, lunchNextDay: selected.lunchNextDay.id, score: result.score, reasons: result.reasons });
    previousDinner = selected.dinner;
    previousLunch = selected.lunchNextDay;
  }
  const generatedAt = input.generatedAt || `${input.startDate || "2026-07-27"}T00:00:00.000Z`;
  const plan = {
    id: input.id || `generated-${input.startDate || "2026-07-27"}-${durationDays}-${presetId}${input.inputSignature ? `-${input.inputSignature}` : ""}`,
    name: `Kế hoạch ${durationDays} ngày - ${PLANNER_PRESETS[presetId]?.label || "Balanced"}`,
    planType: "generated",
    isProtected: false,
    sourcePlanId: null,
    createdAt: input.createdAt || generatedAt,
    updatedAt: input.updatedAt || generatedAt,
    generatedAt,
    generatorVersion: PLANNER_ENGINE_VERSION,
    planningPreset: presetId,
    constraints,
    preferenceWeights: input.preferenceWeights || PLANNER_PRESETS[presetId]?.weights,
    startDate: input.startDate || "2026-07-27",
    durationDays,
    days,
    explanations,
  };
  return { ...plan, ...summarizePlan(plan, context) };
}

export function validateGeneratedPlan(plan, context) {
  if (plan.planType === "canonical-owner" || plan.isProtected) throw new Error("Generated planner must not mutate protected plans.");
  const bundleIds = new Set(context.mealBundles.map((bundle) => bundle.id));
  for (const day of plan.days || []) {
    for (const slot of [day.dinner, day.lunchNextDay]) {
      if (!bundleIds.has(slot?.mealBundleId)) throw new Error(`Generated plan references missing bundle ${slot?.mealBundleId}`);
    }
  }
  return true;
}

export function explainRecommendation(bundle, details = {}) {
  const reasons = [];
  const sub = details.subScores || {};
  const coverage = details.coverage || {};
  if (sub.pantryUtilization > 0) reasons.push(`uses ${Math.round(coverage.covered || 0)}g/ml from pantry (${sub.pantryUtilization}/100 pantry score)`);
  if (sub.expiryUtilization > 0) reasons.push(`uses ${Math.round(coverage.expiringCovered || 0)}g/ml expiring soon (${sub.expiryUtilization}/100 expiry score)`);
  if (sub.budgetFit >= 80) reasons.push(`estimated ${details.cost?.amount || 0} VND stays near the ${details.targetCost || 0} VND budget target`);
  if (sub.nutritionFit >= 70) reasons.push(`nutrition score ${sub.nutritionFit}/100: ${details.nutrition?.proteinG || 0}g protein, ${details.nutrition?.fiberG || 0}g fiber, ${details.nutrition?.sodiumMg || 0}mg sodium`);
  if (sub.reheatingSuitability >= 80) reasons.push("tomorrow's lunch should reheat cleanly");
  if (!reasons.length) reasons.push(`keeps a complete meal with ${componentLabel(bundle, "main")}, vegetable, soup and rice`);
  return reasons;
}

export function calculatePlanRequirements(plan, context) {
  return (plan.days || []).flatMap((day) => [day.dinner, day.lunchNextDay]).flatMap((slot) => {
    const bundle = context.mealBundles.find((item) => item.id === slot?.mealBundleId);
    return bundle ? bundleRequirementRows(bundle, context.recipesById, context.saucesById, context.brothsById) : [];
  });
}

export function calculatePlanCost(plan, context) {
  return (plan.days || [])
    .flatMap((day) => [day.dinner, day.lunchNextDay])
    .reduce((sum, slot) => {
      const bundle = context.mealBundles.find((item) => item.id === slot?.mealBundleId);
      return sum + (bundle ? costAmount(bundle, context) : 0);
    }, 0);
}

export function calculatePlanNutrition(plan, context) {
  const bundlesById = byId(context.mealBundles);
  return estimateWeeklyNutrition(plan.days || [], bundlesById, context.recipesById, context.saucesById, context.brothsById, context.ingredients);
}

function summarizePlan(plan, context) {
  const requirements = calculatePlanRequirements(plan, context);
  const pantryRows = applyPantryDeductionToShopping(requirements, context.pantry, context.ingredients, {});
  const required = pantryRows.reduce((sum, row) => sum + (row.requiredQuantity || row.quantity || 0), 0);
  const covered = pantryRows.reduce((sum, row) => sum + (row.deductedQuantity || 0), 0);
  return {
    estimatedCost: { amount: calculatePlanCost(plan, context), currency: "VND", isEstimate: true },
    nutritionSummary: calculatePlanNutrition(plan, context),
    pantryCoverage: { requiredQuantity: Math.round(required * 100) / 100, coveredQuantity: Math.round(covered * 100) / 100, coveragePct: required ? Math.round((covered / required) * 100) : 0 },
  };
}

function addDays(dateStr, offset) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
