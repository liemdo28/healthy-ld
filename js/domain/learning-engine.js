import { generatePlan, PLANNER_PRESETS } from "./planner-engine.js";

export const LEARNING_ENGINE_VERSION = "learning-v1";

export const LEARNING_SCORE_TARGETS = {
  repeatedNegativeBundleEvents: 2,
  likedMealWeightBoost: 4,
  wastePriorityWeightBoost: 6,
  skippedMealWeightBoost: 3,
  maxWeightDelta: 12,
  maxStoredEvents: 500,
  highWasteGrams: 150,
};

const FEEDBACK_TYPES = new Set(["cooked", "skipped", "liked", "disliked", "leftovers", "waste", "rejected", "changed"]);

function clampDelta(value) {
  return Math.max(-LEARNING_SCORE_TARGETS.maxWeightDelta, Math.min(LEARNING_SCORE_TARGETS.maxWeightDelta, value));
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function byId(items = []) {
  return Object.fromEntries(items.map((item) => [item.id, item]));
}

function componentRecipeId(bundle, role) {
  return bundle?.components?.[role]?.kind === "recipe" ? bundle.components[role].recipeId : null;
}

function bundleRequirementIngredientIds(bundle, context) {
  const ids = new Set();
  const recipesById = context?.recipesById || byId(context?.recipes || []);
  for (const component of Object.values(bundle?.components || {})) {
    for (const item of [...(component?.items || []), ...(component?.ingredients || []), ...(component?.seasonings || [])]) {
      if (item.ingredientId) ids.add(item.ingredientId);
    }
  }
  for (const role of ["main", "vegetable", "soup"]) {
    const recipe = recipesById[componentRecipeId(bundle, role)];
    for (const item of [...(recipe?.ingredients || []), ...(recipe?.seasonings || [])]) {
      if (item.ingredientId) ids.add(item.ingredientId);
    }
  }
  return [...ids].sort();
}

function bundleMainCategory(bundle, context) {
  const recipesById = context?.recipesById || byId(context?.recipes || []);
  return recipesById[componentRecipeId(bundle, "main")]?.category || null;
}

function addWeight(weights, key, delta) {
  weights[key] = clampDelta((weights[key] || 0) + delta);
}

function normalizedId(value, fallback) {
  return String(value || fallback || "").trim().slice(0, 80);
}

export function normalizeFeedbackEvent(event = {}, index = 0) {
  const type = FEEDBACK_TYPES.has(event.type) ? event.type : "cooked";
  const id = normalizedId(event.id, `${event.date || "undated"}-${type}-${event.mealBundleId || index}`);
  return {
    id,
    type,
    date: String(event.date || "").slice(0, 10),
    mealBundleId: event.mealBundleId ? normalizedId(event.mealBundleId) : null,
    recipeId: event.recipeId ? normalizedId(event.recipeId) : null,
    memberId: event.memberId ? normalizedId(event.memberId) : null,
    rating: Number.isFinite(event.rating) ? Math.max(1, Math.min(5, Math.round(event.rating))) : null,
    leftoverGrams: Number.isFinite(event.leftoverGrams) ? Math.max(0, Math.round(event.leftoverGrams)) : 0,
    wasteGrams: Number.isFinite(event.wasteGrams) ? Math.max(0, Math.round(event.wasteGrams)) : 0,
    reason: event.reason ? String(event.reason).slice(0, 240) : "",
    createdAt: event.createdAt ? String(event.createdAt).slice(0, 40) : "",
  };
}

export function buildLearningState({ feedbackEvents = [], householdProfiles = [], context = null } = {}) {
  const events = asArray(feedbackEvents)
    .slice(-LEARNING_SCORE_TARGETS.maxStoredEvents)
    .map(normalizeFeedbackEvent)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const profiles = asArray(householdProfiles);
  const bundlesById = byId(context?.mealBundles || []);
  const ingredientsById = context?.ingredientsById || byId(context?.ingredients || []);
  const bundleSignals = {};
  const ingredientSignals = {};
  const preferenceWeights = {};
  const explanations = [];
  const allergyIds = new Set();
  const repeatedNegative = new Map();

  for (const profile of profiles) {
    for (const allergy of asArray(profile.allergies)) allergyIds.add(normalizedId(allergy));
  }
  if (allergyIds.size) {
    explanations.push(`Household allergies exclude ${[...allergyIds].sort().join(", ")}.`);
  }

  for (const event of events) {
    if (event.mealBundleId) {
      const signal = (bundleSignals[event.mealBundleId] ||= { cooked: 0, skipped: 0, liked: 0, disliked: 0, wasteGrams: 0, leftoverGrams: 0, ratings: [] });
      if (event.type in signal) signal[event.type] += 1;
      if (event.rating) signal.ratings.push(event.rating);
      signal.wasteGrams += event.wasteGrams;
      signal.leftoverGrams += event.leftoverGrams;
      const negative = event.type === "skipped" || event.type === "disliked" || event.type === "rejected" || event.rating === 1 || event.rating === 2;
      if (negative) repeatedNegative.set(event.mealBundleId, (repeatedNegative.get(event.mealBundleId) || 0) + 1);
      const bundle = bundlesById[event.mealBundleId];
      if (bundle) {
        for (const ingredientId of bundleRequirementIngredientIds(bundle, context)) {
          const ingredientSignal = (ingredientSignals[ingredientId] ||= { liked: 0, disliked: 0, wasteGrams: 0 });
          if (event.type === "liked" || event.rating >= 4) ingredientSignal.liked += 1;
          if (negative) ingredientSignal.disliked += 1;
          ingredientSignal.wasteGrams += event.wasteGrams;
        }
        const category = bundleMainCategory(bundle, context);
        if ((event.type === "liked" || event.rating >= 4) && category) {
          addWeight(preferenceWeights, "familySuitability", LEARNING_SCORE_TARGETS.likedMealWeightBoost);
        }
      }
    }
    if (event.type === "waste" || event.wasteGrams >= LEARNING_SCORE_TARGETS.highWasteGrams) {
      addWeight(preferenceWeights, "expiryUtilization", LEARNING_SCORE_TARGETS.wastePriorityWeightBoost);
      addWeight(preferenceWeights, "reheatingSuitability", LEARNING_SCORE_TARGETS.wastePriorityWeightBoost);
    }
    if (event.type === "skipped") {
      addWeight(preferenceWeights, "kitchenWorkload", LEARNING_SCORE_TARGETS.skippedMealWeightBoost);
    }
  }

  const rejectedBundleIds = [...repeatedNegative.entries()]
    .filter(([, count]) => count >= LEARNING_SCORE_TARGETS.repeatedNegativeBundleEvents)
    .map(([id]) => id)
    .sort();
  if (rejectedBundleIds.length) {
    explanations.push(`Repeated negative feedback excludes ${rejectedBundleIds.join(", ")} from new recommendations.`);
  }
  if (preferenceWeights.familySuitability) explanations.push("Liked meals increase the family-suitability score weight.");
  if (preferenceWeights.expiryUtilization) explanations.push("Waste feedback increases expiry-first and reheating priority.");
  if (preferenceWeights.kitchenWorkload) explanations.push("Skipped meals increase kitchen-workload priority.");

  return {
    engineVersion: LEARNING_ENGINE_VERSION,
    eventCount: events.length,
    householdMemberCount: profiles.length,
    constraints: {
      allergies: [...allergyIds].filter(Boolean).sort(),
      excludedIngredients: [...allergyIds].filter((id) => ingredientsById[id]).sort(),
    },
    preferenceWeights,
    rejectedBundleIds,
    bundleSignals,
    ingredientSignals,
    explanations,
  };
}

export function applyLearningToPlannerInput(input = {}, learningState = {}) {
  const presetId = input.preset || "balanced";
  const mergedWeights = { ...(PLANNER_PRESETS[presetId]?.weights || PLANNER_PRESETS.balanced.weights), ...(input.preferenceWeights || {}) };
  for (const [key, delta] of Object.entries(learningState.preferenceWeights || {})) {
    mergedWeights[key] = Math.max(1, (mergedWeights[key] || 0) + delta);
  }
  return {
    ...input,
    constraints: { ...(input.constraints || {}), ...(learningState.constraints || {}) },
    preferenceWeights: mergedWeights,
    rejectedBundleIds: [...new Set([...(input.rejectedBundleIds || []), ...(learningState.rejectedBundleIds || [])])].sort(),
    learningExplanations: learningState.explanations || [],
  };
}

export function adaptRemainingPlan(context, existingPlan, input = {}, learningState = {}, change = {}) {
  const startDate = input.startDate || existingPlan?.startDate || existingPlan?.days?.[0]?.date;
  const durationDays = input.durationDays || existingPlan?.durationDays || existingPlan?.days?.length || 7;
  const lockedDays = {};
  const lockBeforeDate = change.lockBeforeDate || startDate;
  for (let index = 0; index < Math.min(durationDays, existingPlan?.days?.length || 0); index += 1) {
    const day = existingPlan.days[index];
    if (day.date < lockBeforeDate || asArray(change.lockedDates).includes(day.date) || asArray(change.lockedDayIndexes).includes(index)) {
      const locked = {
        dinner: context.mealBundles.find((bundle) => bundle.id === day.dinner?.mealBundleId),
        lunchNextDay: context.mealBundles.find((bundle) => bundle.id === day.lunchNextDay?.mealBundleId),
      };
      if (locked.dinner && locked.lunchNextDay) lockedDays[index] = locked;
    }
  }
  return generatePlan(context, applyLearningToPlannerInput({ ...input, startDate, durationDays, lockedDays }, learningState));
}
