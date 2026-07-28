import {
  loadRecipes,
  loadIngredients,
  loadPantrySeed,
  loadMealBundles,
  loadSauces,
  loadBroths,
  loadProjectProgress,
  sortRecipes,
  pantryStatus,
  todayISO,
  addDaysISO,
  formatDateVi,
  getRecipeById,
  getIngredientById,
  buildPantryAwareShoppingItems,
  resolveMealSlot,
  mealSlotStatus,
  shoppingCategoryForIngredient,
  SHOPPING_CATEGORY_LABELS,
} from "./data-service.js";
import { estimateWeeklyNutrition } from "./domain/nutrition-engine.js";
import { estimateBundleCost } from "./domain/cost-engine.js";
import { get } from "./storage.js";
import { icon, formatVnd, escapeHtml } from "./ui.js";

function el(id) {
  return document.getElementById(id);
}

function plannedSlots(planner) {
  return (planner?.days || []).flatMap((day) =>
    ["dinner", "lunchNextDay"]
      .map((slotKey) => ({ day, slotKey, slot: day[slotKey] }))
      .filter((entry) => entry.slot?.recipeId || entry.slot?.mainRecipeId || entry.slot?.mealBundleId)
  );
}

function activeShoppingItems(planner, shopping, recipes, ingredients, mealBundles, sauces, broths, pantry) {
  const generated = planner ? buildPantryAwareShoppingItems(planner, recipes, ingredients, mealBundles, sauces, broths, pantry, { pantryMode: shopping?.pantryMode || "auto" }) : [];
  const savedItems = shopping?.items || [];
  const checked = new Set(savedItems.filter((item) => item.checked).map((item) => `${item.ingredientId || item.name}__${item.unit}`));
  return generated.map((item) => {
    const key = `${item.ingredientId || item.name}__${item.unit}`;
    const ingredient = getIngredientById(ingredients, item.ingredientId);
    return { ...item, key, checked: checked.has(key), category: item.category || shoppingCategoryForIngredient(ingredient) };
  });
}

function renderCommand({ pantry, planner, shoppingItems, mealBundles }) {
  const filledSlots = plannedSlots(planner);
  const totalSlots = planner ? planner.durationDays * 2 : 0;
  const completeSlots = filledSlots.filter((entry) => mealSlotStatus(entry.slot, mealBundles).complete).length;
  const planPct = totalSlots ? Math.round((completeSlots / totalSlots) * 100) : 0;
  const unbought = shoppingItems.filter((item) => !item.checked && (item.finalPurchaseQuantity ?? item.quantity) > 0).length;
  const lowStock = pantry.filter((p) => pantryStatus(p) === "sap-het").length;
  const emptyStock = pantry.filter((p) => pantryStatus(p) === "het").length;

  const cards = [
    {
      title: "Loại kế hoạch",
      value: planner?.planType === "generated" ? "AI offline" : planner?.sourcePlanId === "mau-7-ngay" ? "Menu gốc" : planner?.planType || "Chưa có",
      meta: planner?.sourcePlanId === "mau-7-ngay" ? "bản dùng từ Menu gốc của Liem" : planner?.planningPreset ? `preset ${planner.planningPreset}` : "phân biệt menu gốc, curated và AI",
      href: "planner.html",
      action: "Mở planner",
      iconName: "sparkles",
    },
    {
      title: "Bữa hoàn chỉnh",
      value: planner ? `${planPct}%` : "Chưa có",
      meta: planner ? `${completeSlots}/${totalSlots} bữa đủ đạm + rau + canh + cơm` : "Tạo kế hoạch để mở khóa Kitchen OS",
      href: "planner.html",
      action: planner ? "Sửa kế hoạch" : "Tạo kế hoạch",
      iconName: "calendar",
    },
    {
      title: "Cần mua",
      value: unbought,
      meta: unbought ? "món còn cần mua" : "không có món đang chờ",
      href: "shopping.html",
      action: "Mở danh sách",
      iconName: "cart",
    },
    {
      title: "Pantry risk",
      value: lowStock + emptyStock,
      meta: `${lowStock} sắp hết · ${emptyStock} đã hết`,
      href: "pantry.html",
      action: "Cập nhật pantry",
      iconName: "box",
    },
    {
      title: "Bắt đầu nấu",
      value: planner ? "Tối nay" : "Sau khi có plan",
      meta: "timeline gom cơm, rau, canh và hộp trưa",
      href: "planner.html",
      action: "Mở timeline",
      iconName: "clock",
    },
  ];

  el("kitchen-command").innerHTML = cards
    .map(
      (card) => `
      <article class="card kitchen-command-card">
        <div class="kitchen-command-card__icon">${icon(card.iconName)}</div>
        <div>
          <p class="text-xs text-muted">${escapeHtml(card.title)}</p>
          <strong class="kitchen-command-card__value">${escapeHtml(String(card.value))}</strong>
          <p class="text-sm text-muted">${escapeHtml(card.meta)}</p>
        </div>
        <a class="btn btn--outline btn--sm" href="${card.href}">${escapeHtml(card.action)}</a>
      </article>`
    )
    .join("");
}

function bundleComponentHtml(bundle, recipes) {
  if (!bundle) return "";
  const labels = [
    ["Đạm", bundle.components?.main],
    ["Rau", bundle.components?.vegetable],
    ["Canh", bundle.components?.soup],
    ["Cơm", bundle.components?.carb],
  ];
  return `<div class="today-plan__components">${labels
    .map(([label, component]) => {
      const name = component?.kind === "recipe" ? component.label || getRecipeById(recipes, component.recipeId)?.name : component?.label;
      return `<span><strong>${escapeHtml(label)}</strong> ${escapeHtml(name || "Thiếu")}</span>`;
    })
    .join("")}</div>`;
}

function slotHtml(label, slot, recipes, mealBundles) {
  if (!slot) {
    return `
      <div class="today-plan__slot">
        <div class="today-plan__slot-icon">${icon("calendar")}</div>
        <div>
          <div class="text-xs text-muted">${label}</div>
          <div class="text-muted">Chưa có kế hoạch</div>
        </div>
      </div>`;
  }
  const bundle = resolveMealSlot(slot, mealBundles);
  const firstRecipe = bundle
    ? Object.values(bundle.components || {})
        .filter((component) => component?.kind === "recipe")
        .map((component) => getRecipeById(recipes, component.recipeId))
        .find(Boolean)
    : null;
  const status = mealSlotStatus(slot, mealBundles);
  const thumb = firstRecipe?.image
    ? `<img class="today-plan__thumb" src="${escapeHtml(firstRecipe.image)}" alt="" loading="lazy" decoding="async" width="96" height="64">`
    : `<div class="today-plan__slot-icon">${icon("calendar")}</div>`;
  return `
    <div class="today-plan__slot">
      ${thumb}
      <div>
        <div class="text-xs text-muted">${label}</div>
        <a href="planner.html"><strong>${bundle ? escapeHtml(bundle.name) : "Bữa ăn cũ chưa hoàn thiện"}</strong></a>
        <div class="text-xs text-muted">${slot.servings || 4} khẩu phần · ${status.complete ? "Đủ bữa" : status.issues.join(" ")}</div>
        ${bundleComponentHtml(bundle, recipes)}
      </div>
    </div>`;
}

function renderTodayPlan({ planner, recipes, mealBundles }) {
  const container = el("today-plan");
  if (!planner || !planner.days.length) {
    container.innerHTML = `
      <div class="state-block">
        <span class="state-block__icon">${icon("calendar")}</span>
        <p class="state-block__title">Chưa có kế hoạch bữa ăn</p>
        <p>Bắt đầu lên kế hoạch 7/14/30 ngày để tự động sinh danh sách mua sắm.</p>
        <a class="btn btn--primary" href="planner.html">${icon("plus")}Lên kế hoạch ngay</a>
      </div>`;
    return;
  }
  const today = todayISO();
  const todayEntry = planner.days.find((d) => d.date === today);
  const tomorrowEntry = planner.days.find((d) => d.date === addDaysISO(today, 1));
  container.innerHTML = `
    <p class="text-sm text-muted u-mb-4">${formatDateVi(today)}</p>
    ${slotHtml("TỐI NAY ĂN", todayEntry?.dinner, recipes, mealBundles)}
    ${slotHtml("ĐỒNG THỜI NẤU CHO TRƯA MAI", todayEntry?.lunchNextDay, recipes, mealBundles)}
    ${slotHtml("Chuẩn bị trước cho tối mai", tomorrowEntry?.dinner, recipes, mealBundles)}
  `;
}

function renderPrepFlow({ planner, mealBundles }) {
  const container = el("prep-flow");
  if (!planner) {
    container.innerHTML = `<div class="state-block"><span class="state-block__icon">${icon("calendar")}</span><p class="state-block__title">Chưa có prep flow</p><p>Tạo planner để xem 72 giờ tiếp theo.</p></div>`;
    return;
  }
  const today = todayISO();
  const days = [0, 1, 2].map((offset) => planner.days.find((day) => day.date === addDaysISO(today, offset))).filter(Boolean);
  container.innerHTML = days
    .map((day) => {
      const meals = [day.dinner, day.lunchNextDay]
        .map((slot) => resolveMealSlot(slot, mealBundles))
        .filter(Boolean);
      return `<article class="prep-flow__day">
        <div>
          <strong>${formatDateVi(day.date)}</strong>
          <p class="text-sm text-muted">${meals.length ? `${meals.length} bữa đã có món` : "Còn trống, nên chốt món sớm"}</p>
        </div>
        <div class="prep-flow__meals">
          ${
            meals.length
              ? meals.map((bundle) => `<a class="badge badge--primary" href="planner.html">${escapeHtml(bundle.name)}</a>`).join("")
              : `<a class="btn btn--outline btn--sm" href="planner.html">Thêm món</a>`
          }
        </div>
      </article>`;
    })
    .join("");
}

function renderOpsQueue({ planner, pantry, shoppingItems, mealBundles }) {
  const queue = [];
  if (!planner) {
    queue.push({ label: "Tạo kế hoạch tuần này", href: "planner.html", tone: "danger" });
  } else {
    const incompleteSlots = planner.days.flatMap((day) => [day.dinner, day.lunchNextDay]).filter((slot) => !mealSlotStatus(slot, mealBundles).complete).length;
    if (incompleteSlots) queue.push({ label: `Hoàn thiện ${incompleteSlots} bữa còn thiếu rau/canh/cơm`, href: "planner.html", tone: "warning" });
  }
  const unbought = shoppingItems.filter((item) => !item.checked).length;
  if (unbought) queue.push({ label: `Mua ${unbought} nguyên liệu còn thiếu`, href: "shopping.html", tone: "primary" });
  const alerts = pantry.filter((item) => pantryStatus(item) !== "du").length;
  if (alerts) queue.push({ label: `Xử lý ${alerts} pantry alert`, href: "pantry.html", tone: "warning" });
  if (!queue.length) queue.push({ label: "Bếp đang ổn, chọn món mới để prep trước", href: "recipes.html", tone: "success" });

  el("ops-queue").innerHTML = queue
    .map(
      (item) => `<a class="ops-queue__item" href="${item.href}">
        <span class="badge badge--${item.tone}">${icon(item.tone === "success" ? "check" : "alert")}</span>
        <span>${escapeHtml(item.label)}</span>
      </a>`
    )
    .join("");
}

function renderShoppingFocus({ shoppingItems }) {
  const pending = shoppingItems.filter((item) => !item.checked && (item.finalPurchaseQuantity ?? item.quantity) > 0).slice(0, 8);
  const categoryCounts = shoppingItems
    .filter((item) => !item.checked)
    .reduce((acc, item) => {
      const category = item.category || "other";
      acc[category] = (acc[category] || 0) + 1;
      return acc;
    }, {});
  el("shopping-focus").innerHTML = pending.length
    ? `<div class="shopping-focus__groups">${Object.entries(categoryCounts)
        .map(([category, count]) => `<span class="badge badge--secondary">${escapeHtml(SHOPPING_CATEGORY_LABELS[category] || category)}: ${count}</span>`)
        .join("")}</div>
      <ul class="shopping-focus__list">
        ${pending.map((item) => `<li><span>${escapeHtml(item.name)}</span><strong>${escapeHtml(String(item.finalPurchaseQuantity ?? item.quantity))} ${escapeHtml(item.normalizedUnit || item.unit)}</strong></li>`).join("")}
      </ul>
      <a class="btn btn--primary btn--sm" href="shopping.html">Mở danh sách mua sắm</a>`
    : `<div class="state-block"><span class="state-block__icon">${icon("cart")}</span><p class="state-block__title">Không có món cần mua</p><p>Danh sách sẽ tự sinh khi planner có món.</p></div>`;
}

function recipesById(recipes) {
  return Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe]));
}

function renderCostNutritionSummary({ planner, recipes, ingredients, mealBundles, sauces, broths, shoppingItems }) {
  const pendingCost = shoppingItems.reduce((sum, item) => sum + (item.checked ? 0 : item.estimatedCost?.amount || 0), 0);
  const recipeMap = recipesById(recipes);
  const bundleMap = Object.fromEntries(mealBundles.map((bundle) => [bundle.id, bundle]));
  const sauceMap = Object.fromEntries(sauces.map((sauce) => [sauce.id, sauce]));
  const brothMap = Object.fromEntries(broths.map((broth) => [broth.id, broth]));
  const plannedBundles = (planner?.days || [])
    .flatMap((day) => [day.dinner, day.lunchNextDay])
    .map((slot) => resolveMealSlot(slot, mealBundles))
    .filter(Boolean);
  const weeklyCost = plannedBundles.reduce((sum, bundle) => sum + estimateBundleCost(bundle, recipeMap, sauceMap, brothMap, ingredients).amount, 0);
  const weeklyNutrition = estimateWeeklyNutrition(planner?.days || [], bundleMap, recipeMap, sauceMap, brothMap, ingredients);
  const costPerServing = plannedBundles.length ? weeklyCost / (plannedBundles.length * 4) : 0;
  const monthlyEstimate = weeklyCost ? Math.round((weeklyCost / Math.max(planner?.durationDays || 7, 1)) * 30 / 500) * 500 : 0;
  const pantrySavings = shoppingItems.reduce((sum, item) => sum + ((item.deductedQuantity || 0) > 0 ? item.estimatedCost?.amount || 0 : 0), 0);
  const proteinTypes = new Set(plannedBundles.map((bundle) => recipeMap[bundle.components?.main?.recipeId]?.category).filter(Boolean));
  const vegetableTypes = new Set(plannedBundles.map((bundle) => bundle.components?.vegetable?.label).filter(Boolean));
  const fishCount = plannedBundles.filter((bundle) => recipeMap[bundle.components?.main?.recipeId]?.category === "fish").length;
  const plantCount = plannedBundles.filter((bundle) => ["tofu", "egg", "tofu-egg"].includes(recipeMap[bundle.components?.main?.recipeId]?.category)).length;
  const redMeatCount = plannedBundles.filter((bundle) => ["beef", "pork"].includes(recipeMap[bundle.components?.main?.recipeId]?.category)).length;
  const firstCard = document.querySelector("#kitchen-command .kitchen-command-card:last-child");
  if (!firstCard) return;
  firstCard.insertAdjacentHTML(
    "afterend",
    `<article class="card kitchen-command-card">
      <div class="kitchen-command-card__icon">${icon("chart")}</div>
      <div>
        <p class="text-xs text-muted">Chi phí tuần</p>
        <strong class="kitchen-command-card__value">${escapeHtml(formatVnd(weeklyCost || pendingCost))}</strong>
        <p class="text-sm text-muted">Tháng ${escapeHtml(formatVnd(monthlyEstimate))} · ${escapeHtml(formatVnd(costPerServing))}/khẩu phần · tiết kiệm pantry ${escapeHtml(formatVnd(pantrySavings))}</p>
      </div>
      <a class="btn btn--outline btn--sm" href="shopping.html">Xem mua sắm</a>
    </article>
    <article class="card kitchen-command-card">
      <div class="kitchen-command-card__icon">${icon("heart")}</div>
      <div>
        <p class="text-xs text-muted">Dinh dưỡng tuần</p>
        <strong class="kitchen-command-card__value">${Math.round(weeklyNutrition.proteinG || 0)}g đạm</strong>
        <p class="text-sm text-muted">${Math.round(weeklyNutrition.fiberG || 0)}g xơ · ${Math.round(weeklyNutrition.sodiumMg || 0)}mg natri · ${Math.round(weeklyNutrition.saturatedFatG || 0)}g béo bão hòa</p>
      </div>
      <a class="btn btn--outline btn--sm" href="health.html">Xem sức khỏe</a>
    </article>
    <article class="card kitchen-command-card">
      <div class="kitchen-command-card__icon">${icon("activity")}</div>
      <div>
        <p class="text-xs text-muted">Đa dạng tuần</p>
        <strong class="kitchen-command-card__value">${proteinTypes.size} nhóm đạm</strong>
        <p class="text-sm text-muted">${vegetableTypes.size} kiểu rau · cá ${fishCount} · đạm thực vật ${plantCount} · thịt đỏ ${redMeatCount}</p>
      </div>
      <a class="btn btn--outline btn--sm" href="planner.html">Xem plan</a>
    </article>`
  );
}

function renderPantryAlerts(pantry) {
  const alerts = pantry.filter((item) => pantryStatus(item) !== "du").slice(0, 6);
  el("pantry-alerts").innerHTML = alerts.length
    ? `<ul class="pantry-alerts__list">
        ${alerts
          .map((item) => `<li>
            <span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.storage)}</small></span>
            <span class="badge badge--${pantryStatus(item) === "het" ? "danger" : "warning"}">${escapeHtml(String(item.quantity))} ${escapeHtml(item.unit)}</span>
          </li>`)
          .join("")}
      </ul>
      <a class="btn btn--outline btn--sm" href="pantry.html">Cập nhật tồn kho</a>`
    : `<div class="state-block"><span class="state-block__icon">${icon("check-circle")}</span><p class="state-block__title">Pantry đủ dùng</p><p>Không có nguyên liệu nền sắp hết.</p></div>`;
}

function renderProgress(progress) {
  const container = el("progress-summary");
  container.innerHTML = progress.volumes
    .map((vol) => {
      const total = vol.milestones.length;
      const done = vol.milestones.filter((m) => m.status === "done").length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      return `
        <div class="progress-summary__row">
          <div class="progress-summary__row-header">
            <span>${vol.name}</span>
            <span class="text-muted">${pct}%</span>
          </div>
          <div class="progress-bar"><div class="progress-bar__fill" data-progress="${pct}"></div></div>
        </div>`;
    })
    .join("");
  container.querySelectorAll("[data-progress]").forEach((bar) => {
    bar.style.width = `${Math.max(0, Math.min(100, Number(bar.dataset.progress) || 0))}%`;
  });
}

function renderRecommended(recipes, planner) {
  const used = new Set(plannedSlots(planner).map((entry) => entry.slot.recipeId));
  const top = sortRecipes(
    recipes.filter((recipe) => !used.has(recipe.id)),
    "mealPrepScore"
  ).slice(0, 4);
  el("recommended-recipes").innerHTML = top
    .map(
      (r) => `
      <a class="next-cook-item" href="recipe.html?id=${r.id}">
        ${
          r.image
            ? `<img class="next-cook-item__thumb" src="${escapeHtml(r.image)}" alt="" loading="lazy" decoding="async" width="96" height="64">`
            : `<span class="next-cook-item__thumb next-cook-item__thumb--fallback">${icon("book")}</span>`
        }
        <span>
          <strong>${escapeHtml(r.name)}</strong>
          <small>${r.prepMinutes + r.cookMinutes} phút · ${formatVnd(r.estimatedCost.amount)} ước tính</small>
        </span>
        <span class="badge badge--primary">${r.mealPrepScore}/100</span>
      </a>`
    )
    .join("");
}

async function init() {
  const region = el("dashboard-region");
  try {
    const [recipes, ingredients, pantrySeed, progressSeed, mealBundleData, sauceData, brothData] = await Promise.all([
      loadRecipes(),
      loadIngredients(),
      loadPantrySeed(),
      loadProjectProgress(),
      loadMealBundles(),
      loadSauces(),
      loadBroths(),
    ]);
    const mealBundles = mealBundleData.bundles || [];
    const sauces = sauceData.sauces || [];
    const broths = brothData.broths || [];
    const pantry = get("pantry", null) || pantrySeed.items;
    const planner = get("planner", null);
    const shopping = get("shopping", null);
    const progress = get("progress", null) || progressSeed;

    const shoppingItems = activeShoppingItems(planner, shopping, recipes, ingredients, mealBundles, sauces, broths, pantry);

    renderCommand({ pantry, planner, shoppingItems, mealBundles });
    renderCostNutritionSummary({ planner, recipes, ingredients, mealBundles, sauces, broths, shoppingItems });
    renderTodayPlan({ planner, recipes, mealBundles });
    renderPrepFlow({ planner, recipes, mealBundles });
    renderOpsQueue({ planner, pantry, shoppingItems, mealBundles });
    renderShoppingFocus({ shoppingItems });
    renderPantryAlerts(pantry);
    renderProgress(progress);
    renderRecommended(recipes, planner);
    region.classList.remove("is-loading");
  } catch (err) {
    console.error(err);
    region.innerHTML = `<div class="state-block"><span class="state-block__icon">${icon(
      "alert"
    )}</span><p class="state-block__title">Không tải được dữ liệu</p><p>${err.message}</p></div>`;
  }
}

init();
