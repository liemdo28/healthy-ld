// Single source of truth for reading/writing the user's meal plan.
import { get, set } from "./storage.js";
import { addDaysISO } from "./data-service.js";

export function getPlanner() {
  return get("planner", null);
}

export function savePlanner(planner) {
  set("planner", planner);
  return planner;
}

export function createPlanner(startDate, durationDays) {
  const days = [];
  for (let i = 0; i < durationDays; i++) {
    days.push({ date: addDaysISO(startDate, i), dinner: null, lunchNextDay: null });
  }
  return savePlanner({ startDate, durationDays, days });
}

export function loadSamplePlan(sample) {
  const planner = {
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
  const day = planner.days.find((d) => d.date === date);
  if (!day) return planner;
  day[slotKey] = value;
  return savePlanner(planner);
}

export function clearSlot(planner, date, slotKey) {
  return setSlot(planner, date, slotKey, null);
}

export function copyDay(planner, fromDate, toDate) {
  const from = planner.days.find((d) => d.date === fromDate);
  const to = planner.days.find((d) => d.date === toDate);
  if (!from || !to) return planner;
  to.dinner = from.dinner ? { ...from.dinner } : null;
  to.lunchNextDay = from.lunchNextDay ? { ...from.lunchNextDay } : null;
  return savePlanner(planner);
}

export function recipeUsageCounts(planner) {
  const counts = {};
  (planner?.days || []).forEach((d) => {
    [d.dinner, d.lunchNextDay].forEach((s) => {
      if (s && s.recipeId) counts[s.recipeId] = (counts[s.recipeId] || 0) + 1;
    });
  });
  return counts;
}
