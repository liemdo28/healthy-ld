import assert from "node:assert/strict";
import test from "node:test";
import { buildPlanningContext, generatePlan } from "../../js/domain/planner-engine.js";
import { LEARNING_SCORE_TARGETS, adaptRemainingPlan, applyLearningToPlannerInput, buildLearningState } from "../../js/domain/learning-engine.js";

const ingredients = [
  { id: "chicken", name: "Chicken", priceRef: { amount: 90000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 31, fiberG: 0, sodiumMg: 70, saturatedFatG: 1 } },
  { id: "fish", name: "Fish", priceRef: { amount: 130000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 26, fiberG: 0, sodiumMg: 80, saturatedFatG: 0.8 } },
  { id: "peanut", name: "Peanut", priceRef: { amount: 50000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 25, fiberG: 8, sodiumMg: 18, saturatedFatG: 7 } },
  { id: "broccoli", name: "Broccoli", priceRef: { amount: 50000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 3, fiberG: 3, sodiumMg: 33, saturatedFatG: 0 } },
  { id: "rice", name: "Rice", priceRef: { amount: 25000, unit: "kg", currency: "VND" }, nutritionPer100gEstimate: { proteinG: 3, fiberG: 0, sodiumMg: 1, saturatedFatG: 0 } },
];

const recipes = [
  { id: "chicken-main", name: "Chicken", category: "poultry", cookingMethods: ["ap-chao"], baseServings: 4, prepMinutes: 10, cookMinutes: 20, ingredients: [{ ingredientId: "chicken", name: "Chicken", quantity: 500, unit: "g" }], seasonings: [] },
  { id: "fish-main", name: "Fish", category: "fish", cookingMethods: ["hap"], baseServings: 4, prepMinutes: 10, cookMinutes: 20, ingredients: [{ ingredientId: "fish", name: "Fish", quantity: 500, unit: "g" }], seasonings: [] },
  { id: "peanut-main", name: "Peanut chicken", category: "poultry", cookingMethods: ["xao"], baseServings: 4, prepMinutes: 10, cookMinutes: 20, ingredients: [{ ingredientId: "chicken", name: "Chicken", quantity: 300, unit: "g" }, { ingredientId: "peanut", name: "Peanut", quantity: 100, unit: "g" }], seasonings: [] },
];

function bundle(id, mainRecipeId, mealType = "dinner") {
  return {
    id,
    mealType,
    slot: mealType === "dinner" ? "dinner" : "lunch",
    components: {
      main: { kind: "recipe", recipeId: mainRecipeId, label: mainRecipeId },
      vegetable: { kind: "vegetable", label: "Broccoli", items: [{ ingredientId: "broccoli", name: "Broccoli", quantity: 250, unit: "g" }] },
      soup: { kind: "soup", label: "Clear soup", items: [{ ingredientId: "broccoli", name: "Broccoli", quantity: 100, unit: "g" }] },
      carb: { kind: "carb", label: "Rice", items: [{ ingredientId: "rice", name: "Rice", quantity: 400, unit: "g" }] },
    },
    estimatedTime: { elapsedMinutes: 40 },
    reheating: { maxReheats: 1 },
    scores: { familyFriendlyScore: 80 },
  };
}

const context = buildPlanningContext({
  recipes,
  ingredients,
  mealBundles: [
    bundle("dinner-chicken", "chicken-main", "dinner"),
    bundle("dinner-fish", "fish-main", "dinner"),
    bundle("dinner-peanut", "peanut-main", "dinner"),
    bundle("lunch-chicken", "chicken-main", "tomorrowLunch"),
    bundle("lunch-fish", "fish-main", "tomorrowLunch"),
  ],
  pantry: [{ id: "pantry-chicken", ingredientId: "chicken", name: "Chicken", quantity: 500, unit: "g", expiryDate: "2026-07-29" }],
});

test("same behavior data produces the same learning state and planner input", () => {
  const events = [{ id: "e1", type: "liked", date: "2026-07-28", mealBundleId: "dinner-chicken", rating: 5 }];
  const profiles = [{ id: "family", name: "Family", allergies: [] }];
  const first = buildLearningState({ feedbackEvents: events, householdProfiles: profiles, context });
  const second = buildLearningState({ feedbackEvents: events, householdProfiles: profiles, context });
  assert.deepEqual(first, second);
  assert.deepEqual(applyLearningToPlannerInput({ preset: "balanced" }, first), applyLearningToPlannerInput({ preset: "balanced" }, second));
});

test("household allergy becomes a hard planner constraint", () => {
  const learning = buildLearningState({ householdProfiles: [{ id: "family", name: "Family", allergies: ["peanut"] }], context });
  const plan = generatePlan(context, applyLearningToPlannerInput({ preset: "balanced", durationDays: 1, startDate: "2026-07-28" }, learning));
  assert.notEqual(plan.days[0].dinner.mealBundleId, "dinner-peanut");
  assert.match(learning.explanations.join(" "), /allergies exclude peanut/);
});

test("repeated negative feedback excludes rejected bundles and explains the change", () => {
  const learning = buildLearningState({
    feedbackEvents: [
      { id: "skip-1", type: "skipped", date: "2026-07-28", mealBundleId: "dinner-fish" },
      { id: "skip-2", type: "disliked", date: "2026-07-29", mealBundleId: "dinner-fish", rating: 2 },
    ],
    context,
  });
  assert.deepEqual(learning.rejectedBundleIds, ["dinner-fish"]);
  assert.match(learning.explanations.join(" "), /Repeated negative feedback excludes dinner-fish/);
});

test("adaptive planner keeps locked days and regenerates remaining days deterministically", () => {
  const existing = generatePlan(context, { preset: "balanced", durationDays: 3, startDate: "2026-07-28" });
  const learning = buildLearningState({ feedbackEvents: [{ id: "skip-1", type: "skipped", date: "2026-07-29", mealBundleId: existing.days[1].dinner.mealBundleId }] });
  const adapted = adaptRemainingPlan(context, existing, { preset: "balanced", durationDays: 3 }, learning, { lockBeforeDate: "2026-07-29" });
  const repeated = adaptRemainingPlan(context, existing, { preset: "balanced", durationDays: 3 }, learning, { lockBeforeDate: "2026-07-29" });
  assert.deepEqual(adapted, repeated);
  assert.equal(adapted.days[0].dinner.mealBundleId, existing.days[0].dinner.mealBundleId);
  assert.equal(adapted.days[0].lunchNextDay.mealBundleId, existing.days[0].lunchNextDay.mealBundleId);
});

test("single feedback cannot push a weight beyond the named per-event boost", () => {
  const learning = buildLearningState({ feedbackEvents: [{ id: "waste-1", type: "waste", date: "2026-07-28", mealBundleId: "dinner-chicken", wasteGrams: 200 }], context });
  assert.equal(learning.preferenceWeights.expiryUtilization, LEARNING_SCORE_TARGETS.wastePriorityWeightBoost);
  assert.equal(learning.preferenceWeights.reheatingSuitability, LEARNING_SCORE_TARGETS.wastePriorityWeightBoost);
  assert.ok(learning.preferenceWeights.expiryUtilization <= LEARNING_SCORE_TARGETS.maxWeightDelta);
});

test("older feedback decays before it changes planner weights or rejection thresholds", () => {
  const recent = buildLearningState({
    feedbackEvents: [
      { id: "old-skip", type: "skipped", date: "2026-03-01", mealBundleId: "dinner-fish" },
      { id: "recent-skip", type: "skipped", date: "2026-07-28", mealBundleId: "dinner-fish" },
    ],
    context,
  });
  assert.equal(recent.bundleSignals["dinner-fish"].weightedNegative, 1.25);
  assert.deepEqual(recent.rejectedBundleIds, []);
  assert.equal(recent.preferenceWeights.kitchenWorkload, 3.75);
});

test("allergy beats pantry, budget and liked feedback", () => {
  const allergyContext = buildPlanningContext({
    recipes,
    ingredients,
    mealBundles: context.mealBundles,
    pantry: [{ id: "pantry-peanut", ingredientId: "peanut", name: "Peanut", quantity: 1000, unit: "g", expiryDate: "2026-07-29" }],
  });
  const learning = buildLearningState({
    feedbackEvents: [{ id: "liked-peanut", type: "liked", date: "2026-07-28", mealBundleId: "dinner-peanut", rating: 5 }],
    householdProfiles: [{ id: "family", name: "Family", allergies: ["peanut"], preferredIngredients: ["peanut"] }],
    context: allergyContext,
  });
  const plan = generatePlan(allergyContext, applyLearningToPlannerInput({ preset: "pantry-first", durationDays: 1, startDate: "2026-07-28" }, learning));
  assert.notEqual(plan.days[0].dinner.mealBundleId, "dinner-peanut");
  assert.ok(plan.constraints.excludedIngredients.includes("peanut"));
});

test("opposed member preferences are transparent soft signals, not hidden exclusions", () => {
  const learning = buildLearningState({
    householdProfiles: [
      { id: "adult", name: "Adult", preferredIngredients: ["fish"] },
      { id: "child", name: "Child", dislikedIngredients: ["fish"] },
    ],
    context,
  });
  assert.deepEqual(learning.householdPreferenceConflicts, ["fish"]);
  assert.match(learning.explanations.join(" "), /Conflicting household preferences for fish/);
  assert.equal(learning.constraints.excludedIngredients.includes("fish"), false);
});

test("clearing learning history returns the baseline generated plan and id", () => {
  const baseline = generatePlan(context, { preset: "balanced", durationDays: 2, startDate: "2026-07-28" });
  const learning = buildLearningState({ feedbackEvents: [{ id: "skip-1", type: "skipped", date: "2026-07-28", mealBundleId: "dinner-fish" }], context });
  const learned = generatePlan(context, applyLearningToPlannerInput({ preset: "balanced", durationDays: 2, startDate: "2026-07-28" }, learning));
  const cleared = generatePlan(context, applyLearningToPlannerInput({ preset: "balanced", durationDays: 2, startDate: "2026-07-28" }, buildLearningState({ context })));
  assert.notEqual(learned.id, baseline.id);
  assert.deepEqual(cleared, baseline);
});

test("learning signature changes when feedback or profile input changes", () => {
  const first = buildLearningState({ feedbackEvents: [{ id: "liked-1", type: "liked", date: "2026-07-28", mealBundleId: "dinner-chicken" }], context });
  const second = buildLearningState({ feedbackEvents: [{ id: "liked-1", type: "liked", date: "2026-07-28", mealBundleId: "dinner-fish" }], context });
  const third = buildLearningState({ householdProfiles: [{ id: "family", name: "Family", allergies: ["peanut"] }], context });
  assert.notEqual(first.stateSignature, second.stateSignature);
  assert.notEqual(first.stateSignature, third.stateSignature);
});

test("caller input signature is preserved and composed with learning signature", () => {
  const learning = buildLearningState({ feedbackEvents: [{ id: "liked-1", type: "liked", date: "2026-07-28", mealBundleId: "dinner-chicken" }], context });
  const input = applyLearningToPlannerInput({ preset: "balanced", inputSignature: "pantry-a" }, learning);
  assert.match(input.inputSignature, /^pantry-a-/);
  assert.ok(input.inputSignature.endsWith(learning.stateSignature));
});
