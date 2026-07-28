import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildShoppingItemsFromPlanner } from "../js/data-service.js";

const root = new URL("../", import.meta.url);

async function json(path) {
  return JSON.parse(await readFile(new URL(path, root), "utf8"));
}

const recipes = await json("data/recipes.json");
const bundles = (await json("data/meal-bundles.json")).bundles;
const plans = (await json("data/meal-plans.json")).plans;
const sauces = (await json("data/sauces.json")).sauces;
const broths = (await json("data/broths.json")).broths;
const recipesById = Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe]));
const bundlesById = Object.fromEntries(bundles.map((bundle) => [bundle.id, bundle]));

function bundleForSlot(slot) {
  return bundlesById[slot?.mealBundleId];
}

function mainForBundle(bundle) {
  return recipesById[bundle?.components?.main?.recipeId];
}

function componentLabel(bundle, role) {
  const component = bundle?.components?.[role];
  return component?.label || component?.name || component?.recipeId || "";
}

function plannedBundles(plan) {
  return plan.days.flatMap((day) => [bundleForSlot(day.dinner), bundleForSlot(day.lunchNextDay)]).filter(Boolean);
}

function assertPlanQuality(planId, expectations) {
  const plan = plans.find((item) => item.id === planId);
  assert.ok(plan, `${planId} must exist`);
  const selected = plannedBundles(plan);
  assert.equal(selected.length, expectations.slots, `${planId} must have ${expectations.slots} planned meal slots`);

  const mainIds = selected.map((bundle) => mainForBundle(bundle)?.id);
  const proteinCategories = new Set(selected.map((bundle) => mainForBundle(bundle)?.category).filter(Boolean));
  const vegetableLabels = new Set(selected.map((bundle) => componentLabel(bundle, "vegetable")).filter(Boolean));
  const soupLabels = new Set(selected.map((bundle) => componentLabel(bundle, "soup")).filter(Boolean));
  const cookingMethods = new Set(selected.flatMap((bundle) => mainForBundle(bundle)?.cookingMethods || []));
  const reheatableLunches = plan.days.map((day) => bundleForSlot(day.lunchNextDay)).filter((bundle) => (bundle?.reheating?.maxReheats ?? 0) >= 1);
  const timelineFailures = [];

  for (let index = 1; index < mainIds.length; index += 1) {
    assert.notEqual(mainIds[index], mainIds[index - 1], `${planId} repeats main recipe in adjacent slot ${index}`);
  }

  for (const bundle of selected) {
    const main = mainForBundle(bundle);
    const timeline = (bundle.timelineTasks || []).join(" ");
    const isLunch = bundle.slot === "lunch" || bundle.mealType === "tomorrowLunch" || /-lunch$/.test(bundle.id);
    if (!timeline) timelineFailures.push(`${bundle.id}: missing timeline`);
    if (isLunch && !/cook-rice|rice|pack-rice|start-rice/.test(timeline)) timelineFailures.push(`${bundle.id}: missing rice timeline task`);
    if (isLunch && !/cool|pack|storage|store|refrigerat|lunch|label-fridge/.test(timeline)) timelineFailures.push(`${bundle.id}: missing cooling/storage task`);
    if (/steam-main|steam-shrimp/.test(timeline) && !main?.cookingMethods?.includes("hap")) timelineFailures.push(`${bundle.id}: steam task contradicts method`);
    if (/start-braise|start-stew/.test(timeline) && !main?.cookingMethods?.some((method) => ["kho", "ham"].includes(method))) timelineFailures.push(`${bundle.id}: braise/stew task contradicts method`);
  }

  const shopping = buildShoppingItemsFromPlanner(plan, recipes, bundles, sauces, broths);
  const reusedShoppingLines = shopping.filter((item) => (item.sourceMealIds || []).length >= 2);
  const sauceLines = shopping.filter((item) => item.category === "sauce");
  const brothLines = shopping.filter((item) => item.category === "broth");

  assert.ok(proteinCategories.size >= expectations.proteinCategories, `${planId} protein rotation too narrow`);
  assert.ok(vegetableLabels.size >= expectations.vegetables, `${planId} vegetable diversity too narrow`);
  assert.ok(soupLabels.size >= expectations.soups, `${planId} soup diversity too narrow`);
  assert.ok(cookingMethods.size >= expectations.methods, `${planId} cooking method diversity too narrow`);
  assert.equal(reheatableLunches.length, plan.days.length, `${planId} every next-day lunch should be reheatable`);
  assert.ok(reusedShoppingLines.length >= expectations.reusedShoppingLines, `${planId} shopping efficiency should reuse ingredients across meals`);
  assert.ok(sauceLines.length >= expectations.sauceLines, `${planId} should expand sauce ingredients into shopping`);
  assert.ok(brothLines.length >= expectations.brothLines, `${planId} should expand broth ingredients into shopping`);
  assert.deepEqual(timelineFailures, [], `${planId} timeline consistency failures`);

  return {
    planId,
    slots: selected.length,
    proteinCategories: proteinCategories.size,
    vegetables: vegetableLabels.size,
    soups: soupLabels.size,
    methods: cookingMethods.size,
    reusedShoppingLines: reusedShoppingLines.length,
    sauceLines: sauceLines.length,
    brothLines: brothLines.length,
  };
}

const report = [
  assertPlanQuality("mau-14-ngay", { slots: 28, proteinCategories: 5, vegetables: 8, soups: 7, methods: 5, reusedShoppingLines: 20, sauceLines: 3, brothLines: 1 }),
  assertPlanQuality("mau-30-ngay", { slots: 60, proteinCategories: 6, vegetables: 10, soups: 8, methods: 5, reusedShoppingLines: 30, sauceLines: 3, brothLines: 1 }),
];

console.table(report);
console.log("Plan quality validation passed for 14-day and 30-day plans.");
