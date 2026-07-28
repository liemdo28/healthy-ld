import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);

async function json(path) {
  return JSON.parse(await readFile(new URL(path, root), "utf8"));
}

function componentLabel(component, recipesById) {
  if (!component) return "";
  if (component.kind === "recipe") return component.label || recipesById[component.recipeId]?.name || component.recipeId;
  return component.label || component.name || "";
}

function componentRecipeId(component) {
  return component?.kind === "recipe" ? component.recipeId : null;
}

function componentIngredientIds(component, recipesById) {
  if (!component) return new Set();
  if (component.kind === "recipe") {
    const recipe = recipesById[component.recipeId];
    return new Set([...(recipe?.ingredients || []), ...(recipe?.seasonings || [])].map((item) => item.ingredientId));
  }
  return new Set([...(component.items || []), ...(component.ingredients || []), ...(component.seasonings || [])].map((item) => item.ingredientId));
}

function expectedLabels(spec) {
  return new Set([spec.label, ...(spec.acceptableLabels || [])].filter(Boolean));
}

function statusForComponent(actual, spec, role, recipesById) {
  const label = componentLabel(actual, recipesById);
  if (role === "main" && spec.recipeIds?.length && !spec.recipeIds.includes(componentRecipeId(actual))) return "recipe mismatch";
  if (role !== "main" && spec.recipeIds?.length && componentRecipeId(actual) && !spec.recipeIds.includes(componentRecipeId(actual))) return "recipe mismatch";
  if (!expectedLabels(spec).has(label)) return "label mismatch";
  const ids = componentIngredientIds(actual, recipesById);
  const missing = (spec.ingredientIds || []).filter((id) => !ids.has(id));
  if (missing.length) return "component mismatch";
  return spec.acceptableLabels?.includes(label) || (role === "main" && spec.recipeIds?.length > 1) ? "acceptable concrete recipe specialization" : "exact match";
}

function lineFor(day, slot, expected, bundle, recipesById) {
  if (!bundle) {
    return {
      day,
      slot,
      expectedOwnerMenu: [expected.main.label, expected.vegetable.label, expected.soup.label, expected.carb.label].join(" - "),
      currentBundleId: expected.bundleId,
      currentBundleName: "",
      currentMainRecipeId: "",
      currentVegetable: "",
      currentSoup: "",
      currentCarb: "",
      status: "missing reference",
      requiredCorrection: "Restore canonical bundle reference.",
    };
  }
  const statuses = ["main", "vegetable", "soup", "carb"].map((role) => statusForComponent(bundle.components?.[role], expected[role], role, recipesById));
  const status = statuses.includes("recipe mismatch")
    ? "recipe mismatch"
    : statuses.includes("component mismatch")
      ? "component mismatch"
      : statuses.includes("label mismatch")
        ? "label mismatch"
        : statuses.includes("acceptable concrete recipe specialization")
          ? "acceptable concrete recipe specialization"
          : "exact match";
  return {
    day,
    slot,
    expectedOwnerMenu: [expected.main.label, expected.vegetable.label, expected.soup.label, expected.carb.label].join(" - "),
    currentBundleId: bundle.id,
    currentBundleName: bundle.name,
    currentMainRecipeId: bundle.components?.main?.recipeId || "",
    currentVegetable: componentLabel(bundle.components?.vegetable, recipesById),
    currentSoup: componentLabel(bundle.components?.soup, recipesById),
    currentCarb: componentLabel(bundle.components?.carb, recipesById),
    status,
    requiredCorrection: status === "exact match" || status === "acceptable concrete recipe specialization" ? "" : "Align bundle components with canonical owner menu.",
  };
}

const canonical = await json("data/canonical-owner-menu.json");
const plans = (await json("data/meal-plans.json")).plans;
const bundles = (await json("data/meal-bundles.json")).bundles;
const recipes = await json("data/recipes.json");
const plan = plans.find((item) => item.id === canonical.planId);
const bundlesById = Object.fromEntries(bundles.map((item) => [item.id, item]));
const recipesById = Object.fromEntries(recipes.map((item) => [item.id, item]));

assert.ok(plan, "Canonical plan mau-7-ngay must exist");
assert.equal(plan.planType, "canonical-owner", "mau-7-ngay must be typed as canonical-owner");
assert.equal(plan.isProtected, true, "mau-7-ngay must be protected");
assert.equal(plan.defaultServings, canonical.defaultServings, "Canonical default servings must stay four");
assert.equal(plan.days.length, 7, "Canonical plan must contain exactly seven days");

const seenBundleIds = new Set();
const report = [];
for (const [index, daySpec] of canonical.days.entries()) {
  const sourceDay = plan.days[index];
  assert.ok(sourceDay, `Missing day ${daySpec.day} in canonical plan`);
  assert.equal(sourceDay.dinner?.mealBundleId, daySpec.dinner.bundleId, `Day ${daySpec.day} dinner must not be swapped`);
  assert.equal(sourceDay.lunchNextDay?.mealBundleId, daySpec.lunchNextDay.bundleId, `Day ${daySpec.day} lunchNextDay must not be swapped`);
  for (const [slot, spec] of [
    ["dinner", daySpec.dinner],
    ["lunchNextDay", daySpec.lunchNextDay],
  ]) {
    const slotValue = sourceDay[slot];
    assert.equal(slotValue.servings, 4, `${spec.bundleId} must use 4 servings`);
    assert.ok(!seenBundleIds.has(slotValue.mealBundleId), `Canonical menu duplicates ${slotValue.mealBundleId}`);
    seenBundleIds.add(slotValue.mealBundleId);
    const bundle = bundlesById[slotValue.mealBundleId];
    const line = lineFor(daySpec.day, slot, spec, bundle, recipesById);
    report.push(line);
    assert.ok(bundle, `${spec.bundleId} must exist`);
    assert.equal(bundle.id, spec.bundleId, `${spec.bundleId} must keep stable ID`);
    assert.ok(["exact match", "acceptable concrete recipe specialization"].includes(line.status), `${spec.bundleId} drift: ${line.status}`);
  }
}

for (const expectedId of canonical.days.flatMap((day) => [day.dinner.bundleId, day.lunchNextDay.bundleId])) {
  assert.ok(bundlesById[expectedId], `Canonical bundle ${expectedId} must not be deleted`);
}

console.table(report);
console.log("Canonical owner menu validation passed for 14 meal slots.");
