// Single source of truth for reading/writing the user's meal plan.
import { getPlannerSafe, set, VALID_SLOT_KEYS, validatePlanner } from "./storage.js";
import { addDaysISO } from "./data-service.js";

export function getPlanner() {
  return getPlannerSafe(null);
}

export function savePlanner(planner) {
  const clean = validatePlanner(planner);
  set("planner", clean);
  return clean;
}

export function createPlanner(startDate, durationDays) {
  const days = [];
  for (let i = 0; i < durationDays; i++) {
    days.push({ date: addDaysISO(startDate, i), breakfast: null, lunch: null, dinner: null, snack: null, lunchNextDay: null });
  }
  return savePlanner({ id: `custom-${Date.now()}`, name: "Kế hoạch tự tạo", planType: "customized", isProtected: false, startDate, durationDays, days });
}

export function loadSamplePlan(sample) {
  const isProtected = Boolean(sample.isProtected || sample.planType === "canonical-owner");
  const planner = {
    id: isProtected ? `copy-${sample.id}-${Date.now()}` : sample.id,
    name: sample.name,
    planType: isProtected ? "customized" : sample.planType || "curated",
    isProtected: false,
    sourcePlanId: sample.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    generatedAt: sample.generatedAt || null,
    generatorVersion: sample.generatorVersion || null,
    startDate: sample.startDate,
    durationDays: sample.durationDays,
    days: sample.days.map((d) => ({
      date: d.date,
      dinner: d.dinner ? { ...d.dinner } : null,
      lunchNextDay: d.lunchNextDay ? { ...d.lunchNextDay } : null,
    })),
  };
  return savePlanner(planner);
}

export function setSlot(planner, date, slotKey, value) {
  if (!VALID_SLOT_KEYS.includes(slotKey)) return planner;
  const day = planner.days.find((d) => d.date === date);
  if (!day) return planner;
  const next = {
    ...planner,
    days: planner.days.map((d) => (d.date === date ? { ...d, [slotKey]: value } : { ...d })),
  };
  return savePlanner(next);
}

export function clearSlot(planner, date, slotKey) {
  return setSlot(planner, date, slotKey, null);
}

export function copyDay(planner, fromDate, toDate) {
  const from = planner.days.find((d) => d.date === fromDate);
  const to = planner.days.find((d) => d.date === toDate);
  if (!from || !to) return planner;
  const next = {
    ...planner,
    days: planner.days.map((day) => {
      if (day.date !== toDate) return { ...day };
      return Object.fromEntries([
        ["date", day.date],
        ...VALID_SLOT_KEYS.map((slotKey) => [slotKey, from[slotKey] ? { ...from[slotKey] } : null]),
      ]);
    }),
  };
  return savePlanner(next);
}

export function recipeUsageCounts(planner) {
  const counts = {};
  (planner?.days || []).forEach((d) => {
    VALID_SLOT_KEYS.map((slotKey) => d[slotKey]).forEach((s) => {
      const id = s?.recipeId || s?.mainRecipeId || s?.mealBundleId;
      if (id) counts[id] = (counts[id] || 0) + 1;
    });
  });
  return counts;
}
