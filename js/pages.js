import {
  loadRecipes,
  loadIngredients,
  loadPantrySeed,
  loadMealPlans,
  loadMealBundles,
  loadSauces,
  loadBroths,
  loadHealthTags,
  loadKitchenReference,
  loadProjectProgress,
  getRecipeById,
  getIngredientById,
  findRecipesByIngredient,
  scaleRecipeIngredients,
  formatQuantity,
  totalMinutes,
  formatDateVi,
  todayISO,
  addDaysISO,
  buildPantryAwareShoppingItems,
  mealSlotStatus,
  resolveMealSlot,
  recipeIdsForBundle,
  totalMealMinutes,
  shoppingCategoryForIngredient,
  SHOPPING_CATEGORY_LABELS,
  INGREDIENT_GROUP_LABELS,
  AVAILABILITY_LABELS,
  PANTRY_STATUS_LABELS,
  pantryStatus,
} from "./data-service.js";
import { get, set, exportAll, importAll, clearAll, getFeedbackEventsSafe, getHouseholdProfilesSafe } from "./storage.js";
import { consumeBatch, createTransaction, findExpiringItems, findLowStockItems, mergeInventory, normalizeInventoryItem, prepareBatch, restoreInventory } from "./domain/pantry-engine.js";
import { estimateWeeklyNutrition } from "./domain/nutrition-engine.js";
import { buildPlanningContext, generatePlan, PLANNER_PRESETS, validateGeneratedPlan } from "./domain/planner-engine.js";
import { applyLearningToPlannerInput, buildLearningState } from "./domain/learning-engine.js";
import { summarizeHouseholdAnalytics } from "./domain/analytics-engine.js";
import { createPlanner, getPlanner, loadSamplePlan, savePlanner, setSlot, clearSlot } from "./planner-store.js";
import { isFavorite, toggleFavorite } from "./favorites.js";
import { icon, formatVnd, toast, confirmDialog, getSettings, saveSettings, escapeHtml } from "./ui.js";
import { openAddToPlannerModal } from "./add-to-planner.js";

function el(id) {
  return document.getElementById(id);
}

function stableLocalSignature(value) {
  const stringify = (item) => {
    if (Array.isArray(item)) return `[${item.map(stringify).join(",")}]`;
    if (item && typeof item === "object") {
      return `{${Object.keys(item)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${stringify(item[key])}`)
        .join(",")}}`;
    }
    return JSON.stringify(item);
  };
  const text = stringify(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function slotLabel(slot) {
  return slot === "dinner" ? "Bữa tối" : "Trưa hôm sau";
}

function mealBundleOptionHtml(bundles, selected = "") {
  return `<option value="">Chưa chọn bữa hoàn chỉnh</option>${bundles
    .map((bundle) => `<option value="${bundle.id}" ${bundle.id === selected ? "selected" : ""}>${escapeHtml(bundle.name)}</option>`)
    .join("")}`;
}

function componentLabel(component, recipes) {
  if (!component) return "Chưa có";
  if (component.kind === "recipe") return component.label || getRecipeById(recipes, component.recipeId)?.name || "Công thức đã bị xóa";
  return component.label || component.name || "Thành phần đơn giản";
}

function bundleImage(bundle, recipes) {
  const firstRecipe = recipeIdsForBundle(bundle)
    .map((id) => getRecipeById(recipes, id))
    .find(Boolean);
  return firstRecipe?.image || "assets/illustrations/kitchen-os-cartoon.webp";
}

function mealBundleSummaryHtml(bundle, recipes) {
  if (!bundle) return "";
  const rows = [
    ["Đạm", bundle.components?.main],
    ["Rau", bundle.components?.vegetable],
    ["Canh", bundle.components?.soup],
    ["Tinh bột", bundle.components?.carb],
  ];
  return `<div class="meal-components">
    ${rows
      .map(
        ([label, component]) => `<div class="meal-component">
          <span>${escapeHtml(label)}</span>
          <strong>${escapeHtml(componentLabel(component, recipes))}</strong>
        </div>`
      )
      .join("")}
  </div>`;
}

function timelineHtml(bundle) {
  if (!bundle) return "";
  const labels = {
    "wash-veg": "Rửa rau, để riêng rau ăn tối và rau hộp trưa",
    "start-rice": "Nấu cơm một lần cho cả tối nay và trưa mai",
    "marinate-chicken": "Ướp gà, giữ riêng thớt sống",
    "cook-soup": "Nấu canh cho bữa tối",
    "boil-veg": "Luộc rau ăn tối",
    "pan-sear-main": "Áp chảo món đạm chính",
    "serve-dinner": "Dọn bữa tối",
    "start-kho": "Bắt đầu món kho/hầm cho trưa mai",
    "boil-lunch-veg": "Luộc rau trưa mai, để ráo trước khi đóng hộp",
    "cook-lunch-soup": "Nấu canh trưa mai và chuẩn bị hộp chống rò",
    "cool-lunch": "Làm nguội thức ăn trưa mai dưới 2 giờ",
    "pack-lunch": "Đóng riêng cơm, đạm, rau và canh",
    "label-fridge": "Dán nhãn ngày và cho vào ngăn mát",
    "steam-main": "Hấp món đạm chính",
    "steam-veg": "Hấp rau",
    "prep-tofu": "Sơ chế đậu hũ và nấm",
    "stir-fry-veg": "Xào rau nhanh lửa lớn",
    "finish-main": "Hoàn thiện món chính",
    "cook-tomato-fish": "Nấu cá sốt cà chua cho hộp trưa",
    "season-chicken": "Ướp gà paprika",
    "dress-salad": "Trộn salad sát giờ ăn, để sốt riêng nếu cần",
    "cook-pork-sauce": "Nấu heo sốt gừng cho hộp trưa",
    "steam-shrimp": "Hấp tôm sả",
    "cook-tofu-mushroom": "Kho đậu hũ nấm",
    "steam-lunch-veg": "Hấp rau cho hộp trưa",
    "stir-fry-main": "Xào món chính nhanh, tránh quá lửa",
    "make-salad": "Chuẩn bị salad và để sốt riêng",
    "pan-sear-fish": "Áp chảo cá",
    "start-stew": "Bắt đầu món hầm lâu trước",
  };
  return `<details class="kitchen-timeline">
    <summary>Bắt đầu nấu tối nay</summary>
    <ol>
      ${(bundle.timelineTasks || [])
        .map((task, index) => `<li><label><input type="checkbox" data-task="${escapeHtml(bundle.id)}:${escapeHtml(task)}"> <span>${18 + Math.floor(index / 4)}:${String((index % 4) * 10).padStart(2, "0")} · ${escapeHtml(labels[task] || task)}</span></label></li>`)
        .join("")}
    </ol>
  </details>`;
}

async function renderRecipeDetail() {
  const params = new URLSearchParams(location.search);
  const [recipes, ingredients, healthTagsData] = await Promise.all([loadRecipes(), loadIngredients(), loadHealthTags()]);
  const requestedId = params.get("id");
  const recipe = getRecipeById(recipes, requestedId) || (!requestedId ? recipes[0] : null);
  if (!recipe) {
    el("recipe-detail-region").innerHTML = `
      <div class="state-block">
        <span class="state-block__icon">${icon("alert")}</span>
        <p class="state-block__title">Không tìm thấy công thức</p>
        <p>Mã công thức không tồn tại hoặc đã được đổi. Hãy quay lại kho công thức để chọn món khác.</p>
        <a class="btn btn--primary" href="recipes.html">Mở kho công thức</a>
      </div>`;
    return;
  }
  const tagMap = Object.fromEntries(healthTagsData.tags.map((tag) => [tag.id, tag.name]));
  let servings = getSettings().defaultServings || 4;

  function ingredientRows(items) {
    return items
      .map((item) => {
        const ingredient = getIngredientById(ingredients, item.ingredientId);
        return `<div class="ingredient-list__row">
          <span>${escapeHtml(item.name)}${ingredient ? ` <span class="text-muted">(${escapeHtml(INGREDIENT_GROUP_LABELS[ingredient.group] || ingredient.group)})</span>` : ""}</span>
          <strong>${formatQuantity(item.scaledQuantity)} ${escapeHtml(item.unit)}</strong>
        </div>`;
      })
      .join("");
  }

  function render() {
    const scaled = scaleRecipeIngredients(recipe, servings);
    const heroMedia = recipe.image
      ? `<img class="recipe-detail__image" src="${escapeHtml(recipe.image)}" alt="" decoding="async" fetchpriority="high" width="960" height="640">`
      : icon("book", "state-block__icon");
    el("recipe-detail-region").innerHTML = `
      <div class="page-header">
        <div>
          <p class="text-sm text-muted"><a href="recipes.html">Kho công thức</a></p>
          <h1 class="page-header__title">${escapeHtml(recipe.name)}</h1>
          <p class="page-header__subtitle">${escapeHtml(recipe.description)}</p>
        </div>
      </div>
      <div class="recipe-detail">
        <div class="stack">
          <section class="card">
            <div class="recipe-detail__meta-grid">
              <div><div class="text-xs text-muted">Thời gian</div><strong>${totalMinutes(recipe)} phút</strong></div>
              <div><div class="text-xs text-muted">Chi phí</div><strong>${formatVnd(recipe.estimatedCost.amount)}</strong></div>
              <div><div class="text-xs text-muted">Meal prep</div><strong>${recipe.mealPrepScore}/100</strong></div>
              <div><div class="text-xs text-muted">Lưu ngăn mát</div><strong>${recipe.storage.durationDays} ngày</strong></div>
            </div>
            <div class="recipe-detail__actions u-mt-4">
              <button class="btn btn--primary" type="button" data-add-plan>${icon("plus")}Kế hoạch</button>
              <button class="btn btn--outline" type="button" data-favorite aria-pressed="${isFavorite(recipe.id)}">${icon(isFavorite(recipe.id) ? "heart-filled" : "heart")}Yêu thích</button>
              <button class="btn btn--outline" type="button" data-print>${icon("print")}In</button>
            </div>
          </section>

          <section class="card">
            <div class="recipe-detail__servings">
              <strong>Khẩu phần</strong>
              <div class="stepper">
                <button class="btn btn--icon btn--sm" type="button" data-step="-1" aria-label="Giảm khẩu phần">-</button>
                <span class="stepper__value">${servings}</span>
                <button class="btn btn--icon btn--sm" type="button" data-step="1" aria-label="Tăng khẩu phần">${icon("plus")}</button>
              </div>
              <span class="text-sm text-muted">Công thức gốc: ${recipe.baseServings} khẩu phần</span>
            </div>
            <div class="recipe-detail__section u-mt-4">
              <h2>Nguyên liệu chính</h2>
              <div class="ingredient-list u-mt-3">${ingredientRows(scaled.ingredients)}</div>
            </div>
            <div class="recipe-detail__section">
              <h2>Gia vị</h2>
              <div class="ingredient-list u-mt-3">${ingredientRows(scaled.seasonings)}</div>
            </div>
          </section>

          <section class="card">
            <h2>Cách nấu</h2>
            <ol class="step-list u-mt-4">
              ${recipe.steps.map((step) => `<li class="step-list__item"><span class="step-list__index"></span><span>${escapeHtml(step)}</span></li>`).join("")}
            </ol>
          </section>
        </div>

        <aside class="stack">
          <div class="recipe-detail__hero-media">${heroMedia}</div>
          <section class="card">
            <h2>Bảo quản</h2>
            <p class="text-sm u-mt-3">${escapeHtml(recipe.storage.method)}</p>
            <p class="text-sm text-muted u-mt-2">${escapeHtml(recipe.reheating.method)}</p>
            <p class="text-sm text-muted u-mt-2">${recipe.freezing.freezable ? escapeHtml(recipe.freezing.instructions) : "Không khuyến nghị cấp đông."}</p>
          </section>
          <section class="card">
            <h2>Tags</h2>
            <div class="recipe-card__tags u-mt-3">
              ${[...(recipe.healthTags || []), ...(recipe.mealPrepTags || [])]
                .map((tag) => `<span class="badge badge--primary">${escapeHtml(tagMap[tag] || tag)}</span>`)
                .join("")}
            </div>
          </section>
        </aside>
      </div>`;

    el("recipe-detail-region").querySelectorAll("[data-step]").forEach((button) => {
      button.addEventListener("click", () => {
        servings = Math.max(1, Math.min(12, servings + Number(button.dataset.step)));
        render();
      });
    });
    el("recipe-detail-region").querySelector("[data-add-plan]").addEventListener("click", () => openAddToPlannerModal(recipe));
    el("recipe-detail-region").querySelector("[data-favorite]").addEventListener("click", () => {
      toggleFavorite(recipe.id);
      render();
    });
    el("recipe-detail-region").querySelector("[data-print]").addEventListener("click", () => window.print());
  }

  document.title = `${recipe.name} | Healthy LD`;
  render();
}

async function renderPlanner() {
  const [recipes, ingredients, pantrySeed, plans, mealBundleData, sauceData, brothData] = await Promise.all([
    loadRecipes(),
    loadIngredients(),
    loadPantrySeed(),
    loadMealPlans(),
    loadMealBundles(),
    loadSauces(),
    loadBroths(),
  ]);
  const mealBundles = mealBundleData.bundles || [];
  const sauces = sauceData.sauces || [];
  const broths = brothData.broths || [];
  const pantry = get("pantry", null) || pantrySeed.items;
  const feedbackEvents = getFeedbackEventsSafe([]);
  const householdProfiles = getHouseholdProfilesSafe([]);
  let planner = getPlanner();

  function renderSlot(day, slotKey) {
    const slot = day[slotKey];
    const status = mealSlotStatus(slot, mealBundles);
    const bundle = resolveMealSlot(slot, mealBundles);
    const image = bundle ? bundleImage(bundle, recipes) : "assets/illustrations/kitchen-os-cartoon.webp";
    const minutes = bundle ? totalMealMinutes(bundle, recipes) : null;
    return `<div class="planner-slot planner-slot--meal ${status.complete ? "planner-slot--filled" : "planner-slot--warning"}">
      <div>
        <div class="planner-slot__label">${slotLabel(slotKey)}</div>
        <div class="meal-bundle-card__head">
          <img class="meal-bundle-card__thumb" src="${escapeHtml(image)}" alt="" loading="lazy" decoding="async" width="96" height="64">
          <div>
            <strong>${bundle ? escapeHtml(bundle.name) : "Chưa chọn bữa hoàn chỉnh"}</strong>
            <div class="text-xs text-muted">${slot ? `${slot.servings} khẩu phần · ${minutes?.elapsedMinutes || 0} phút tổng` : "Mặc định cho gia đình 4 người"}</div>
            <span class="badge badge--${status.complete ? "success" : "warning"}">${status.complete ? "Đủ đạm + rau + canh + cơm" : "Bữa chưa hoàn chỉnh"}</span>
          </div>
        </div>
        ${bundle ? mealBundleSummaryHtml(bundle, recipes) : ""}
        ${status.issues.length ? `<p class="planner-slot__warning">${escapeHtml(status.issues.join(" "))}</p>` : ""}
        ${timelineHtml(bundle)}
      </div>
      <div class="planner-slot__actions">
        <select class="select" data-date="${day.date}" data-slot="${slotKey}" aria-label="Chọn ${slotLabel(slotKey)}">${mealBundleOptionHtml(mealBundles.filter((bundle) => slotKey === "dinner" ? bundle.mealType === "dinner" : bundle.mealType === "tomorrowLunch"), slot?.mealBundleId)}</select>
        <input class="input input--servings" type="number" min="1" max="12" value="${slot?.servings || 4}" data-servings="${day.date}:${slotKey}" aria-label="Khẩu phần">
        <button class="btn btn--icon btn--sm btn--ghost" type="button" data-clear="${day.date}:${slotKey}" aria-label="Xóa món">${icon("trash")}</button>
      </div>
    </div>`;
  }

  function render() {
    el("planner-region").innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-header__title">Kế hoạch bữa ăn</h1>
          <p class="page-header__subtitle">Mỗi tối có bữa tối hoàn chỉnh và nấu đồng thời toàn bộ trưa mai cho gia đình 4 người.</p>
        </div>
      </div>
      <div class="card planner-toolbar">
        <button class="btn btn--primary" type="button" data-create="7">${icon("plus")}7 ngày</button>
        <button class="btn btn--outline" type="button" data-create="14">14 ngày</button>
        <button class="btn btn--outline" type="button" data-create="30">30 ngày</button>
        <select class="select select--sample-plan" data-sample aria-label="Nạp kế hoạch mẫu">
          <option value="">Nạp kế hoạch mẫu</option>
          ${plans.plans.map((plan) => `<option value="${plan.id}">${escapeHtml(plan.name)}</option>`).join("")}
        </select>
        <a class="btn btn--secondary" href="shopping.html">${icon("cart")}Danh sách mua sắm</a>
      </div>
      <section class="card planner-ai-panel">
        <div>
          <h2>Planner thông minh offline</h2>
          <p class="text-sm text-muted">Tạo kế hoạch mới từ pantry, hạn dùng, chi phí, workload và mục tiêu sức khỏe. Không ghi đè menu gốc.</p>
        </div>
        <div class="shopping-toolbar">
          <select class="select" data-ai-preset aria-label="Preset planner">${Object.values(PLANNER_PRESETS)
            .map((preset) => `<option value="${preset.id}">${escapeHtml(preset.label)}</option>`)
            .join("")}</select>
          <select class="select" data-ai-duration aria-label="Số ngày planner"><option value="3">3 ngày</option><option value="7" selected>7 ngày</option><option value="14">14 ngày</option><option value="30">30 ngày</option></select>
          <button class="btn btn--primary" type="button" data-ai-generate>${icon("sparkles")}Tạo plan</button>
        </div>
        <div class="text-sm text-muted" data-ai-result>${planner?.planType === "generated" ? `Đang xem plan AI: ${escapeHtml(planner.name || planner.id)}` : "Chọn preset để tạo bản nháp có giải thích."}</div>
        ${
          planner?.learningExplanations?.length
            ? `<ul class="text-sm u-mt-3">${planner.learningExplanations.map((reason) => `<li>${escapeHtml(reason)}</li>`).join("")}</ul>`
            : feedbackEvents.length || householdProfiles.length
              ? `<p class="text-sm text-muted u-mt-3">Learning đã có ${feedbackEvents.length} feedback và ${householdProfiles.length} hồ sơ gia đình.</p>`
              : ""
        }
      </section>
      ${
        planner
          ? `<div class="planner-days">${planner.days
              .map((day) => `<article class="card planner-day">
                <div class="planner-day__header">
                  <span class="planner-day__date">${formatDateVi(day.date)}</span>
                </div>
                ${renderSlot(day, "dinner")}
                ${renderSlot(day, "lunchNextDay")}
              </article>`)
              .join("")}</div>`
          : `<div class="state-block"><span class="state-block__icon">${icon("calendar")}</span><p class="state-block__title">Chưa có kế hoạch</p><p>Chọn 7, 14 hoặc 30 ngày để bắt đầu.</p></div>`
      }`;

    el("planner-region").querySelectorAll("[data-create]").forEach((button) => {
      button.addEventListener("click", () => {
        planner = createPlanner(todayISO(), Number(button.dataset.create));
        render();
      });
    });
    el("planner-region").querySelector("[data-sample]").addEventListener("change", (event) => {
      const sample = plans.plans.find((plan) => plan.id === event.target.value);
      if (sample) {
        planner = loadSamplePlan(sample);
        render();
      }
    });
    el("planner-region").querySelector("[data-ai-generate]")?.addEventListener("click", () => {
      try {
        const preset = el("planner-region").querySelector("[data-ai-preset]").value;
        const durationDays = Number(el("planner-region").querySelector("[data-ai-duration]").value) || 7;
        const context = buildPlanningContext({ recipes, ingredients, mealBundles, sauces, broths, pantry });
        const learningState = buildLearningState({ feedbackEvents, householdProfiles, context });
        const input = applyLearningToPlannerInput({ preset, durationDays, startDate: todayISO(), servings: 4, expiringBefore: addDaysISO(todayISO(), 7), inputSignature: `pantry-${stableLocalSignature(pantry)}` }, learningState);
        const generated = { ...generatePlan(context, input), learningExplanations: learningState.explanations };
        validateGeneratedPlan(generated, context);
        set("learningState", learningState);
        const generatedPlans = get("generatedPlans", []) || [];
        set("generatedPlans", [generated, ...generatedPlans.filter((plan) => plan.id !== generated.id)].slice(0, 30));
        planner = savePlanner(generated);
        toast("Đã tạo plan AI offline", "success");
        render();
      } catch (err) {
        toast(err.message || "Không tạo được plan", "danger");
      }
    });
    el("planner-region").querySelectorAll("[data-slot]").forEach((select) => {
      select.addEventListener("change", () => {
        const servingInput = el("planner-region").querySelector(`[data-servings="${select.dataset.date}:${select.dataset.slot}"]`);
        const servings = Math.max(1, Math.min(12, Number(servingInput.value) || 4));
        planner = setSlot(planner, select.dataset.date, select.dataset.slot, select.value ? { type: "mealBundle", mealBundleId: select.value, servings } : null);
        render();
      });
    });
    el("planner-region").querySelectorAll("[data-servings]").forEach((input) => {
      input.addEventListener("change", () => {
        const [date, slotKey] = input.dataset.servings.split(":");
        const day = planner.days.find((candidate) => candidate.date === date);
        const slot = day?.[slotKey];
        if (!slot) return;
        planner = setSlot(planner, date, slotKey, { ...slot, servings: Math.max(1, Math.min(12, Number(input.value) || 4)) });
        render();
      });
    });
    el("planner-region").querySelectorAll("[data-clear]").forEach((button) => {
      button.addEventListener("click", () => {
        const [date, slot] = button.dataset.clear.split(":");
        planner = clearSlot(planner, date, slot);
        render();
      });
    });
  }

  render();
}

async function renderShopping() {
  const [recipes, ingredients, pantrySeed, mealBundleData, sauceData, brothData] = await Promise.all([
    loadRecipes(),
    loadIngredients(),
    loadPantrySeed(),
    loadMealBundles(),
    loadSauces(),
    loadBroths(),
  ]);
  const planner = getPlanner();
  const saved = get("shopping", null);
  let pantry = get("pantry", null) || pantrySeed.items;
  let pantryMode = saved?.pantryMode || "auto";
  let enriched = [];

  function rebuildItems() {
    const items = planner
      ? buildPantryAwareShoppingItems(
          planner,
          recipes,
          ingredients,
          mealBundleData.bundles || [],
          sauceData.sauces || [],
          brothData.broths || [],
          pantry,
          { pantryMode }
        )
      : [];
    const savedByKey = new Map((saved?.items || []).map((item) => [`${item.ingredientId || item.name}__${item.unit}`, item]));
    enriched = items.map((item) => {
      const previous = savedByKey.get(`${item.ingredientId || item.name}__${item.unit}`) || {};
      const ingredient = getIngredientById(ingredients, item.ingredientId);
      const key = `${item.ingredientId || item.name}__${item.unit}`;
      const manuallyOwned = Boolean(previous.manuallyOwned);
      const excluded = Boolean(previous.excluded);
      const finalPurchaseQuantity = manuallyOwned || excluded ? 0 : item.finalPurchaseQuantity;
      return {
        ...item,
        key,
        checked: Boolean(previous.checked),
        manuallyOwned,
        excluded,
        finalPurchaseQuantity,
        actualQuantity: previous.actualQuantity,
        actualUnit: previous.actualUnit,
        actualCost: previous.actualCost,
        category: item.category || shoppingCategoryForIngredient(ingredient),
      };
    });
  }

  function itemForStorage({ key: _key, ...item }) {
    return item;
  }

  function purchaseAdditions() {
    return enriched
      .filter((item) => item.checked && !item.excluded && (item.actualQuantity ?? item.finalPurchaseQuantity ?? item.quantity) > 0)
      .map((item) => {
        const ingredient = getIngredientById(ingredients, item.ingredientId);
        const quantity = item.actualQuantity ?? item.finalPurchaseQuantity ?? item.quantity;
        const unit = item.actualUnit || item.normalizedUnit || item.unit;
        return {
          id: `${item.ingredientId}-${todayISO()}-${unit}`,
          ingredientId: item.ingredientId,
          displayName: item.name,
          name: item.name,
          quantity,
          unit,
          storageLocation: ingredient?.group === "vegetable" || ingredient?.group === "fish" || ingredient?.group === "poultry" || ingredient?.group === "pork" || ingredient?.group === "beef" ? "refrigerator" : "pantry",
          purchaseDate: todayISO(),
          minimumStock: 0,
          preferredStock: quantity,
          notes: "Nhập từ danh sách mua sắm",
        };
      });
  }

  function purchaseTransactions(additions) {
    return additions.map((item) =>
      createTransaction({
        type: "purchase",
        ingredientId: item.ingredientId,
        pantryItemId: item.id,
        quantity: item.quantity,
        unit: item.unit,
        normalizedQuantity: item.quantity,
        sourceType: "shopping",
        sourceId: "current-planner",
        notes: "Hoàn tất mua và nhập pantry",
      })
    );
  }

  rebuildItems();

  function save() {
    set("shopping", { updatedAt: new Date().toISOString(), pantryMode, items: enriched.map(itemForStorage) });
  }

  function render() {
    const groups = Object.keys(SHOPPING_CATEGORY_LABELS)
      .map((category) => [category, enriched.filter((item) => item.category === category)])
      .filter(([, group]) => group.length);
    el("shopping-region").innerHTML = `
      <div class="page-header"><div><h1 class="page-header__title">Danh sách mua sắm</h1><p class="page-header__subtitle">${enriched.length} món từ kế hoạch hiện tại, đã đối chiếu pantry.</p></div></div>
      <div class="card shopping-toolbar">
        <label class="field field--inline"><span>Pantry</span><select class="select" data-pantry-mode aria-label="Chế độ pantry"><option value="auto">Tự trừ tồn kho</option><option value="review">Xem lại trước khi mua</option><option value="ignore">Bỏ qua pantry</option></select></label>
        <button class="btn btn--outline" type="button" data-copy>${icon("copy")}Copy</button>
        <button class="btn btn--outline" type="button" data-print>${icon("print")}In</button>
        <button class="btn btn--primary" type="button" data-stock-in>${icon("box")}Nhập hàng vào pantry</button>
        <a class="btn btn--primary" href="planner.html">${icon("calendar")}Sửa kế hoạch</a>
      </div>
      ${
        groups.length
          ? `<div class="card">${groups
              .map(
                ([category, group]) => `<section class="shopping-group">
                  <h2 class="shopping-group__title">${escapeHtml(SHOPPING_CATEGORY_LABELS[category])}</h2>
                  ${group
                    .map(
                      (item) => `<label class="shopping-item ${item.checked ? "is-checked" : ""}">
                        <input type="checkbox" ${item.checked ? "checked" : ""} data-check="${item.key}">
                        <span class="shopping-item__name">${escapeHtml(item.name)}<small>${escapeHtml(item.pantryDeductionNote || "")}</small></span>
                        <span class="shopping-item__qty">
                          cần ${formatQuantity(item.requiredQuantity ?? item.quantity)} ${escapeHtml(item.normalizedUnit || item.unit)}
                          · mua ${formatQuantity(item.finalPurchaseQuantity ?? item.quantity)} ${escapeHtml(item.normalizedUnit || item.unit)}
                          ${item.estimatedCost?.amount ? `· ${formatVnd(item.estimatedCost.amount)}` : ""}
                        </span>
                        <button class="btn btn--outline btn--sm" type="button" data-owned="${item.key}">${item.manuallyOwned ? "Đã có sẵn" : "Tôi có rồi"}</button>
                      </label>`
                    )
                    .join("")}
                </section>`
              )
              .join("")}
              <div class="shopping-summary"><span>Còn cần mua</span><span>${enriched.filter((item) => !item.checked && !item.excluded && (item.finalPurchaseQuantity ?? item.quantity) > 0).length} · ${formatVnd(enriched.reduce((sum, item) => sum + (item.checked || item.excluded ? 0 : item.estimatedCost?.amount || 0), 0))}</span></div>
            </div>`
          : `<div class="state-block"><span class="state-block__icon">${icon("cart")}</span><p class="state-block__title">Chưa có danh sách</p><p>Tạo kế hoạch bữa ăn trước để sinh danh sách mua sắm.</p></div>`
      }`;
    el("shopping-region").querySelectorAll("[data-check]").forEach((input) => {
      input.addEventListener("change", () => {
        const item = enriched.find((candidate) => candidate.key === input.dataset.check);
        item.checked = input.checked;
        save();
        render();
      });
    });
    const mode = el("shopping-region").querySelector("[data-pantry-mode]");
    if (mode) {
      mode.value = pantryMode;
      mode.addEventListener("change", () => {
        pantryMode = mode.value;
        rebuildItems();
        save();
        render();
      });
    }
    el("shopping-region").querySelectorAll("[data-owned]").forEach((button) => {
      button.addEventListener("click", () => {
        const item = enriched.find((candidate) => candidate.key === button.dataset.owned);
        item.manuallyOwned = !item.manuallyOwned;
        item.finalPurchaseQuantity = item.manuallyOwned ? 0 : item.quantity;
        save();
        render();
      });
    });
    el("shopping-region").querySelector("[data-copy]")?.addEventListener("click", async () => {
      const text = enriched
        .filter((item) => !item.excluded && (item.finalPurchaseQuantity ?? item.quantity) > 0)
        .map((item) => `- ${item.name}: ${formatQuantity(item.finalPurchaseQuantity ?? item.quantity)} ${item.normalizedUnit || item.unit}`)
        .join("\n");
      await navigator.clipboard.writeText(text);
      toast("Đã copy danh sách mua sắm", "success");
    });
    el("shopping-region").querySelector("[data-stock-in]")?.addEventListener("click", async () => {
      const additions = purchaseAdditions();
      if (!additions.length) {
        toast("Chưa có món đã tick để nhập pantry.", "warning");
        return;
      }
      if (await confirmDialog({ title: "Nhập hàng vào pantry?", message: `Sẽ cộng ${additions.length} món đã tick vào tồn kho gia đình.` })) {
        pantry = mergeInventory(pantry, additions, ingredients);
        set("pantry", pantry);
        set("inventoryTransactions", [...(get("inventoryTransactions", []) || []), ...purchaseTransactions(additions)]);
        toast("Đã cập nhật pantry từ danh sách mua sắm", "success");
        rebuildItems();
        save();
        render();
      }
    });
    el("shopping-region").querySelector("[data-print]")?.addEventListener("click", () => window.print());
  }

  save();
  render();
}

async function renderPantry() {
  const [seed, ingredients, sauceData, brothData] = await Promise.all([loadPantrySeed(), loadIngredients(), loadSauces(), loadBroths()]);
  let pantry = get("pantry", null) || seed.items;
  let sauceBatches = get("sauceBatches", []);
  let brothBatches = get("brothBatches", []);
  let transactions = get("inventoryTransactions", []) || [];

  function saveAndRender() {
    set("pantry", pantry);
    set("sauceBatches", sauceBatches);
    set("brothBatches", brothBatches);
    set("inventoryTransactions", transactions);
    render();
  }

  function record(type, item, quantity, unit, notes) {
    transactions = [
      createTransaction({
        type,
        ingredientId: item.ingredientId || item.id,
        pantryItemId: item.id,
        quantity,
        unit,
        normalizedQuantity: quantity,
        sourceType: "pantry-edit",
        notes,
      }),
      ...transactions,
    ].slice(0, 200);
  }

  function mutateQuantity(id, action) {
    const item = pantry.find((candidate) => candidate.id === id);
    if (!item) return;
    const step = Math.max(1, Math.round((Number(item.quantity) || 0) * 0.1)) || 1;
    if (action === "increase") {
      item.quantity = Math.round((Number(item.quantity || 0) + step) * 100) / 100;
      record("manual-addition", item, step, item.unit, "Tăng tồn kho thủ công");
    }
    if (action === "decrease" || action === "consume" || action === "waste") {
      const used = Math.min(Number(item.quantity || 0), step);
      item.quantity = Math.round((Number(item.quantity || 0) - used) * 100) / 100;
      record(action === "waste" ? "waste" : "meal-consumption", item, used, item.unit, action === "waste" ? "Ghi nhận hao hụt/bỏ đi" : "Ghi nhận đã dùng");
    }
    if (action === "expired") {
      const used = Number(item.quantity || 0);
      item.quantity = 0;
      item.expiryDate = todayISO();
      record("expired", item, used, item.unit, "Đánh dấu hết hạn");
    }
    item.lastUpdated = todayISO();
    item.lastUpdatedAt = new Date().toISOString();
    saveAndRender();
  }

  function render() {
    const normalized = pantry.map((item) => normalizeInventoryItem(item, ingredients, todayISO()));
    const expiring = findExpiringItems(pantry, ingredients, todayISO(), 5).slice(0, 6);
    const lowStock = findLowStockItems(pantry, ingredients).slice(0, 6);
    el("pantry-region").innerHTML = `
      <div class="page-header"><div><h1 class="page-header__title">Pantry</h1><p class="page-header__subtitle">Theo dõi tồn kho gia đình, lô sốt, nước dùng và hạn dùng.</p></div></div>
      <div class="card shopping-toolbar">
        <button class="btn btn--outline" type="button" data-reset>${icon("x")}Khôi phục mặc định</button>
        <button class="btn btn--outline" type="button" data-undo>${icon("chevron")}Hoàn tác dùng gần nhất</button>
      </div>
      <div class="kitchen-command-grid u-mb-4">
        <article class="card kitchen-command-card"><div class="kitchen-command-card__icon">${icon("box")}</div><div><p class="text-xs text-muted">Tồn kho</p><strong class="kitchen-command-card__value">${normalized.length}</strong><p class="text-sm text-muted">món đang theo dõi</p></div></article>
        <article class="card kitchen-command-card"><div class="kitchen-command-card__icon">${icon("alert")}</div><div><p class="text-xs text-muted">Sắp hết</p><strong class="kitchen-command-card__value">${lowStock.length}</strong><p class="text-sm text-muted">cần bổ sung</p></div></article>
        <article class="card kitchen-command-card"><div class="kitchen-command-card__icon">${icon("clock")}</div><div><p class="text-xs text-muted">Sắp hết hạn</p><strong class="kitchen-command-card__value">${expiring.length}</strong><p class="text-sm text-muted">trong 5 ngày</p></div></article>
        <article class="card kitchen-command-card"><div class="kitchen-command-card__icon">${icon("pot")}</div><div><p class="text-xs text-muted">Batch</p><strong class="kitchen-command-card__value">${sauceBatches.length + brothBatches.length}</strong><p class="text-sm text-muted">sốt / nước dùng</p></div></article>
      </div>
      <div class="card pantry-table-wrap">
        <table class="pantry-table">
          <thead><tr><th>Tên</th><th>Số lượng</th><th>Tối thiểu</th><th>Hạn dùng</th><th>Trạng thái</th><th>Bảo quản</th><th>Thao tác</th></tr></thead>
          <tbody>
            ${normalized
              .map((item) => {
                const status = pantryStatus(item);
                return `<tr>
                  <td><strong>${escapeHtml(item.displayName || item.name)}</strong><small>${escapeHtml(item.normalizedQuantity)} ${escapeHtml(item.normalizedUnit)}</small></td>
                  <td><input class="input input--quantity" type="number" min="0" value="${item.quantity}" data-qty="${item.id}" aria-label="Số lượng ${escapeHtml(item.displayName || item.name)}"> ${escapeHtml(item.unit)}</td>
                  <td>${item.minimumStock} ${escapeHtml(item.normalizedUnit)}</td>
                  <td><input class="input" type="date" value="${item.expiryDate || ""}" data-expiry="${item.id}" aria-label="Hạn dùng ${escapeHtml(item.displayName || item.name)}"></td>
                  <td><span class="pantry-status-dot badge badge--${status === "du" ? "success" : status === "sap-het" ? "warning" : "danger"}">${escapeHtml(PANTRY_STATUS_LABELS[status])}</span></td>
                  <td><select class="select" data-storage="${item.id}" aria-label="Bảo quản ${escapeHtml(item.displayName || item.name)}">${["pantry", "refrigerator", "freezer", "countertop", "spice-cabinet", "other"].map((location) => `<option value="${location}" ${item.storageLocation === location ? "selected" : ""}>${location}</option>`).join("")}</select></td>
                  <td><div class="shopping-toolbar">
                    <button class="btn btn--outline btn--sm" type="button" data-pantry-action="${item.id}:increase">+</button>
                    <button class="btn btn--outline btn--sm" type="button" data-pantry-action="${item.id}:consume">Dùng</button>
                    <button class="btn btn--outline btn--sm" type="button" data-pantry-action="${item.id}:waste">Bỏ</button>
                    <button class="btn btn--outline btn--sm" type="button" data-pantry-action="${item.id}:expired">Hết hạn</button>
                  </div></td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
      <div class="grid grid--cards u-mt-4">
        <section class="card">
          <h2>Sắp hết hạn</h2>
          ${expiring.length ? `<ul>${expiring.map((item) => `<li>${escapeHtml(item.displayName)} · ${escapeHtml(item.expiryDate)}</li>`).join("")}</ul>` : `<p class="text-sm text-muted">Không có món nào cần xử lý gấp.</p>`}
        </section>
        <section class="card">
          <h2>Lô sốt / nước dùng</h2>
          <div class="shopping-toolbar">
            <button class="btn btn--outline btn--sm" type="button" data-make-sauce>${icon("plus")}Batch sốt</button>
            <button class="btn btn--outline btn--sm" type="button" data-make-broth>${icon("plus")}Batch nước dùng</button>
          </div>
          <ul class="u-mt-3">
            ${[...sauceBatches.map((batch) => ({ ...batch, label: sauceData.sauces.find((s) => s.id === batch.sauceId)?.name || batch.sauceId })), ...brothBatches.map((batch) => ({ ...batch, label: brothData.broths.find((b) => b.id === batch.brothId)?.name || batch.brothId }))]
              .slice(0, 8)
              .map((batch) => `<li>${escapeHtml(batch.label)} · còn ${escapeHtml(String(batch.remainingQuantity))} ${escapeHtml(batch.unit)} · hết hạn ${escapeHtml(batch.expiryDate)}
                <button class="btn btn--outline btn--sm" type="button" data-batch-use="${batch.sauceId ? "sauce" : "broth"}:${batch.batchId}:50">50 ml</button>
                <button class="btn btn--outline btn--sm" type="button" data-batch-use="${batch.sauceId ? "sauce" : "broth"}:${batch.batchId}:100">100 ml</button>
                <button class="btn btn--outline btn--sm" type="button" data-batch-use="${batch.sauceId ? "sauce" : "broth"}:${batch.batchId}:${batch.remainingQuantity}">Bỏ còn lại</button>
              </li>`)
              .join("") || `<li class="text-sm text-muted">Chưa có batch nào.</li>`}
          </ul>
        </section>
        <section class="card">
          <h2>Lịch sử gần đây</h2>
          <ul>${transactions
            .slice(0, 8)
            .map((tx) => `<li>${escapeHtml(tx.type)} · ${escapeHtml(tx.ingredientId)} · ${escapeHtml(String(tx.quantity))} ${escapeHtml(tx.unit)} <span class="text-xs text-muted">${escapeHtml(tx.notes || "")}</span></li>`)
            .join("") || `<li class="text-sm text-muted">Chưa có giao dịch.</li>`}</ul>
        </section>
      </div>`;
    el("pantry-region").querySelectorAll("[data-qty]").forEach((input) => {
      input.addEventListener("change", () => {
        const item = pantry.find((candidate) => candidate.id === input.dataset.qty);
        item.quantity = Math.max(0, Number(input.value) || 0);
        item.lastUpdated = todayISO();
        item.lastUpdatedAt = new Date().toISOString();
        record("adjustment", item, Number(input.value) || 0, item.unit, "Cập nhật số lượng thủ công");
        saveAndRender();
      });
    });
    el("pantry-region").querySelectorAll("[data-storage]").forEach((select) => {
      select.addEventListener("change", () => {
        const item = pantry.find((candidate) => candidate.id === select.dataset.storage);
        item.storageLocation = select.value;
        item.storage = select.value;
        record("adjustment", item, item.quantity || 0, item.unit, "Đổi vị trí bảo quản");
        saveAndRender();
      });
    });
    el("pantry-region").querySelectorAll("[data-expiry]").forEach((input) => {
      input.addEventListener("change", () => {
        const item = pantry.find((candidate) => candidate.id === input.dataset.expiry);
        item.expiryDate = input.value || undefined;
        record("adjustment", item, item.quantity || 0, item.unit, "Cập nhật hạn dùng");
        saveAndRender();
      });
    });
    el("pantry-region").querySelectorAll("[data-pantry-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const [id, action] = button.dataset.pantryAction.split(":");
        mutateQuantity(id, action);
      });
    });
    el("pantry-region").querySelector("[data-undo]")?.addEventListener("click", () => {
      const undoable = transactions.find((tx) => ["meal-consumption", "waste", "expired"].includes(tx.type));
      if (!undoable) {
        toast("Chưa có giao dịch dùng/bỏ để hoàn tác.", "warning");
        return;
      }
      const restored = restoreInventory(pantry, [undoable], ingredients);
      pantry = restored.inventory;
      transactions = [...restored.transactions, ...transactions.filter((tx) => tx.id !== undoable.id)];
      saveAndRender();
      toast("Đã hoàn tác giao dịch gần nhất", "success");
    });
    el("pantry-region").querySelector("[data-reset]").addEventListener("click", async () => {
      if (await confirmDialog({ title: "Khôi phục pantry?", message: "Thao tác này đưa pantry về dữ liệu mẫu.", danger: true })) {
        pantry = seed.items;
        saveAndRender();
      }
    });
    el("pantry-region").querySelector("[data-make-sauce]")?.addEventListener("click", () => {
      const sauce = sauceData.sauces[0];
      if (!sauce) return;
      sauceBatches = [prepareBatch("sauce", sauce, { preparedAt: todayISO() }), ...sauceBatches];
      saveAndRender();
      toast("Đã tạo batch sốt mẫu", "success");
    });
    el("pantry-region").querySelector("[data-make-broth]")?.addEventListener("click", () => {
      const broth = brothData.broths[0];
      if (!broth) return;
      brothBatches = [prepareBatch("broth", broth, { preparedAt: todayISO(), storageLocation: "freezer" }), ...brothBatches];
      saveAndRender();
      toast("Đã tạo batch nước dùng mẫu", "success");
    });
    el("pantry-region").querySelectorAll("[data-batch-use]").forEach((button) => {
      button.addEventListener("click", () => {
        const [kind, batchId, quantityRaw] = button.dataset.batchUse.split(":");
        const batches = kind === "sauce" ? sauceBatches : brothBatches;
        const batch = batches.find((item) => item.batchId === batchId);
        if (!batch) return;
        const request = { [`${kind}Id`]: batch[`${kind}Id`], quantity: Math.min(Number(quantityRaw) || 0, batch.remainingQuantity || 0), sourceId: "pantry-batch-control" };
        const result = consumeBatch(batches, request, kind);
        if (kind === "sauce") sauceBatches = result.batches;
        else brothBatches = result.batches;
        transactions = [...result.transactions, ...transactions].slice(0, 200);
        saveAndRender();
      });
    });
  }

  render();
}

async function renderIngredients() {
  const [ingredients, recipes] = await Promise.all([loadIngredients(), loadRecipes()]);
  const groups = Object.entries(INGREDIENT_GROUP_LABELS).map(([group, label]) => [label, ingredients.filter((item) => item.group === group)]);
  el("ingredients-region").innerHTML = `
    <div class="page-header"><div><h1 class="page-header__title">Nguyên liệu</h1><p class="page-header__subtitle">${ingredients.length} nguyên liệu đã chuẩn hóa.</p></div></div>
    <div class="grid grid--cards">
      ${groups
        .filter(([, items]) => items.length)
        .map(
          ([label, items]) => `<section class="card"><h2>${escapeHtml(label)}</h2><div class="ingredient-detail-grid u-mt-3">
            ${items
              .map((item) => `<div>
                <strong>${escapeHtml(item.name)}</strong>
                <p class="text-sm text-muted">${formatVnd(item.priceRef.amount)}/${escapeHtml(item.priceRef.unit)} · ${escapeHtml(AVAILABILITY_LABELS[item.availability] || item.availability)}</p>
                <p class="text-xs text-muted">${findRecipesByIngredient(recipes, item.id).length} công thức dùng nguyên liệu này</p>
              </div>`)
              .join("")}
          </div></section>`
        )
        .join("")}
    </div>`;
}

async function renderHealth() {
  const [health, recipes, mealBundleData, sauceData, brothData, ingredients] = await Promise.all([loadHealthTags(), loadRecipes(), loadMealBundles(), loadSauces(), loadBroths(), loadIngredients()]);
  const planner = getPlanner();
  const recipeMap = Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe]));
  const bundleMap = Object.fromEntries((mealBundleData.bundles || []).map((bundle) => [bundle.id, bundle]));
  const sauceMap = Object.fromEntries((sauceData.sauces || []).map((sauce) => [sauce.id, sauce]));
  const brothMap = Object.fromEntries((brothData.broths || []).map((broth) => [broth.id, broth]));
  const plannedBundles = (planner?.days || []).flatMap((day) => [day.dinner, day.lunchNextDay]).map((slot) => bundleMap[slot?.mealBundleId]).filter(Boolean);
  const nutrition = estimateWeeklyNutrition(planner?.days || [], bundleMap, recipeMap, sauceMap, brothMap, ingredients);
  const proteinTypes = new Set(plannedBundles.map((bundle) => recipeMap[bundle.components?.main?.recipeId]?.category).filter(Boolean));
  const vegetableTypes = new Set(plannedBundles.map((bundle) => bundle.components?.vegetable?.label).filter(Boolean));
  const fishCount = plannedBundles.filter((bundle) => recipeMap[bundle.components?.main?.recipeId]?.category === "fish").length;
  const plantCount = plannedBundles.filter((bundle) => ["tofu", "egg", "tofu-egg"].includes(recipeMap[bundle.components?.main?.recipeId]?.category)).length;
  const redMeatCount = plannedBundles.filter((bundle) => ["beef", "pork"].includes(recipeMap[bundle.components?.main?.recipeId]?.category)).length;
  el("health-region").innerHTML = `
    <div class="page-header"><div><h1 class="page-header__title">Mục tiêu sức khỏe</h1><p class="page-header__subtitle">Tra cứu công thức theo tag dinh dưỡng và meal prep.</p></div></div>
    <div class="disclaimer-box u-mb-4">${escapeHtml(health.disclaimer)}</div>
    <div class="kitchen-command-grid u-mb-4">
      <article class="card kitchen-command-card"><div class="kitchen-command-card__icon">${icon("activity")}</div><div><p class="text-xs text-muted">Đạm kế hoạch</p><strong class="kitchen-command-card__value">${Math.round(nutrition.proteinG || 0)}g</strong><p class="text-sm text-muted">ước tính theo planner hiện tại</p></div></article>
      <article class="card kitchen-command-card"><div class="kitchen-command-card__icon">${icon("leaf")}</div><div><p class="text-xs text-muted">Đa dạng rau</p><strong class="kitchen-command-card__value">${vegetableTypes.size}</strong><p class="text-sm text-muted">${Math.round(nutrition.fiberG || 0)}g xơ ước tính</p></div></article>
      <article class="card kitchen-command-card"><div class="kitchen-command-card__icon">${icon("heart")}</div><div><p class="text-xs text-muted">Xu hướng advisory</p><strong class="kitchen-command-card__value">${proteinTypes.size} nhóm đạm</strong><p class="text-sm text-muted">cá ${fishCount} · đạm thực vật ${plantCount} · thịt đỏ ${redMeatCount} · natri ${Math.round(nutrition.sodiumMg || 0)}mg · béo bão hòa ${Math.round(nutrition.saturatedFatG || 0)}g</p></div></article>
    </div>
    <div class="health-goal-grid">
      ${health.tags
        .map((tag) => `<a class="health-goal-card" href="recipes.html?healthTag=${tag.id}">
          <strong>${escapeHtml(tag.name)}</strong>
          <span class="text-sm text-muted">${escapeHtml(tag.description)}</span>
          <span class="badge badge--primary">${recipes.filter((recipe) => (recipe.healthTags || []).includes(tag.id) || (recipe.mealPrepTags || []).includes(tag.id)).length} công thức</span>
        </a>`)
        .join("")}
    </div>`;
}

async function renderReference() {
  const ref = await loadKitchenReference();
  el("reference-region").innerHTML = `
    <div class="page-header"><div><h1 class="page-header__title">Tra cứu bếp</h1><p class="page-header__subtitle">Quy đổi, bảo quản, rã đông, hâm nóng và checklist bếp.</p></div></div>
    <div class="disclaimer-box u-mb-4">${escapeHtml(ref.foodSafetyDisclaimer)}</div>
    ${ref.sections
      .map((section) => `<section class="card reference-section" id="${section.id}">
        <h2>${escapeHtml(section.title)}</h2>
        ${
          section.type === "table"
            ? `<table class="reference-table u-mt-3"><thead><tr>${section.columns.map((col) => `<th>${escapeHtml(col)}</th>`).join("")}</tr></thead><tbody>${section.rows
                .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`)
                .join("")}</tbody></table>`
            : section.type === "list"
              ? `<ul class="u-mt-3">${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
              : `<p class="u-mt-3">${escapeHtml(section.content)}</p>`
        }
      </section>`)
      .join("")}`;
}

async function renderProgressPage() {
  const progress = get("progress", null) || (await loadProjectProgress());
  const mealBundleData = await loadMealBundles();
  const bundlesById = Object.fromEntries((mealBundleData.bundles || []).map((bundle) => [bundle.id, bundle]));
  const planner = getPlanner();
  const feedbackEvents = getFeedbackEventsSafe([]);
  const behaviorAnalytics = summarizeHouseholdAnalytics({ feedbackEvents, inventoryTransactions: get("inventoryTransactions", []) || [] });
  const feedbackSlots = (planner?.days || [])
    .flatMap((day) => [
      { date: day.date, slot: "dinner", mealBundleId: day.dinner?.mealBundleId },
      { date: day.date, slot: "lunchNextDay", mealBundleId: day.lunchNextDay?.mealBundleId },
    ])
    .filter((item) => item.mealBundleId);
  el("progress-region").innerHTML = `
    <div class="page-header"><div><h1 class="page-header__title">Tiến độ dự án</h1><p class="page-header__subtitle">Theo dõi các volume xây dựng Healthy LD.</p></div></div>
    <div class="stack">
      <section class="card settings-section">
        <div class="settings-row">
          <div><strong>Learning feedback</strong><p class="text-sm text-muted">Ghi nhận hành vi dùng bữa để planner điều chỉnh những ngày sau.</p></div>
          <div class="shopping-toolbar">
            <select class="select" data-feedback-slot aria-label="Bữa cần ghi nhận">
              ${feedbackSlots.length ? feedbackSlots.map((item) => `<option value="${item.date}:${item.slot}:${item.mealBundleId}">${escapeHtml(formatDateVi(item.date))} · ${slotLabel(item.slot)} · ${escapeHtml(bundlesById[item.mealBundleId]?.name || item.mealBundleId)}</option>`).join("") : `<option value="">Chưa có bữa trong planner</option>`}
            </select>
            <select class="select" data-feedback-type aria-label="Loại feedback">
              <option value="cooked">Đã nấu</option>
              <option value="liked">Thích</option>
              <option value="skipped">Bỏ qua</option>
              <option value="waste">Có lãng phí</option>
            </select>
            <input class="input input--settings-number" type="number" min="0" max="5000" value="0" data-feedback-waste aria-label="Gram lãng phí">
            <button class="btn btn--primary" type="button" data-feedback-save>${icon("check-circle")}Lưu</button>
          </div>
        </div>
        <p class="text-sm text-muted">Đã ghi nhận ${feedbackEvents.length} sự kiện · Success ${behaviorAnalytics.feedback.mealSuccessPct ?? "chưa đủ dữ liệu"}% · Waste ${behaviorAnalytics.waste.wasteRatePct ?? "chưa đủ dữ liệu"}%. Khi không có feedback mới, cùng input sẽ tạo cùng plan.</p>
      </section>
      ${progress.volumes
        .map((volume) => {
          const done = volume.milestones.filter((milestone) => milestone.status === "done").length;
          const pct = Math.round((done / volume.milestones.length) * 100);
          return `<section class="card">
            <div class="progress-summary__row-header"><h2>${escapeHtml(volume.name)}</h2><strong>${pct}%</strong></div>
            <p class="text-sm text-muted">${escapeHtml(volume.description)}</p>
            <div class="progress-bar u-mt-3"><div class="progress-bar__fill" data-progress="${pct}"></div></div>
            <div class="milestone-list u-mt-4">
              ${volume.milestones
                .map((milestone) => `<div class="milestone-item">
                  <span class="milestone-item__status">${milestone.status === "done" ? icon("check-circle") : icon("info")}</span>
                  <span>${escapeHtml(milestone.title)}</span>
                </div>`)
                .join("")}
            </div>
          </section>`;
        })
        .join("")}
    </div>`;
  el("progress-region")
    .querySelectorAll("[data-progress]")
    .forEach((bar) => {
      bar.style.width = `${Math.max(0, Math.min(100, Number(bar.dataset.progress) || 0))}%`;
    });
  el("progress-region").querySelector("[data-feedback-save]")?.addEventListener("click", () => {
    const slotValue = el("progress-region").querySelector("[data-feedback-slot]").value;
    if (!slotValue) return toast("Chưa có bữa để ghi nhận", "warning");
    const [date, slot, mealBundleId] = slotValue.split(":");
    const type = el("progress-region").querySelector("[data-feedback-type]").value;
    const wasteGrams = Number(el("progress-region").querySelector("[data-feedback-waste]").value) || 0;
    const nextEvents = [
      ...feedbackEvents,
      {
        id: `${date}-${slot}-${type}-${feedbackEvents.length + 1}`,
        type,
        date,
        mealBundleId,
        wasteGrams: type === "waste" ? wasteGrams : 0,
        createdAt: `${todayISO()}T00:00:00.000Z`,
      },
    ];
    set("feedbackEvents", nextEvents.slice(-500));
    toast("Đã lưu feedback cho planner", "success");
    renderProgressPage();
  });
}

function renderSettings() {
  const settings = getSettings();
  const householdProfiles = getHouseholdProfilesSafe([]);
  const primaryProfile = householdProfiles[0] || { id: "family", name: "Gia đình", servingsShare: settings.defaultServings, allergies: [], healthGoals: [] };
  el("settings-region").innerHTML = `
    <div class="page-header"><div><h1 class="page-header__title">Cài đặt</h1><p class="page-header__subtitle">Tùy chỉnh mặc định và quản lý dữ liệu cục bộ.</p></div></div>
    <section class="card settings-section">
      <div class="settings-row"><div><strong>Khẩu phần mặc định</strong><p class="text-sm text-muted">Dùng khi thêm món vào kế hoạch; mặc định Healthy LD là gia đình 4 người.</p></div><input class="input input--settings-number" type="number" min="1" max="12" value="${settings.defaultServings}" data-setting="defaultServings" aria-label="Khẩu phần mặc định"></div>
      <div class="settings-row"><div><strong>Số ngày mặc định</strong><p class="text-sm text-muted">Dùng cho planner mới.</p></div><select class="select select--settings-duration" data-setting="defaultPlannerDuration" aria-label="Số ngày mặc định"><option value="7">7</option><option value="14">14</option><option value="30">30</option></select></div>
    </section>
    <section class="card settings-section">
      <div class="settings-row"><div><strong>Hồ sơ gia đình</strong><p class="text-sm text-muted">Planner dùng dị ứng như ràng buộc cứng và mục tiêu sức khỏe như tín hiệu cá nhân hóa.</p></div></div>
      <div class="settings-row"><div><strong>Tên hồ sơ</strong></div><input class="input" type="text" value="${escapeHtml(primaryProfile.name)}" data-profile-name aria-label="Tên hồ sơ"></div>
      <div class="settings-row"><div><strong>Khẩu phần hồ sơ</strong></div><input class="input input--settings-number" type="number" min="1" max="12" value="${primaryProfile.servingsShare || settings.defaultServings}" data-profile-servings aria-label="Khẩu phần hồ sơ"></div>
      <div class="settings-row"><div><strong>Nguyên liệu dị ứng</strong></div><input class="input" type="text" value="${escapeHtml((primaryProfile.allergies || []).join(", "))}" data-profile-allergies aria-label="Nguyên liệu dị ứng"></div>
      <div class="settings-row"><div><strong>Mục tiêu sức khỏe</strong></div><input class="input" type="text" value="${escapeHtml((primaryProfile.healthGoals || []).join(", "))}" data-profile-goals aria-label="Mục tiêu sức khỏe"></div>
      <div class="settings-row"><div><strong>Learning profile</strong><p class="text-sm text-muted">${householdProfiles.length} hồ sơ đang lưu.</p></div><button class="btn btn--primary" type="button" data-profile-save>${icon("check-circle")}Lưu hồ sơ</button></div>
    </section>
    <section class="card settings-section">
      <div class="settings-row"><div><strong>Xuất dữ liệu</strong><p class="text-sm text-muted">Tải toàn bộ dữ liệu localStorage thành JSON.</p></div><button class="btn btn--outline" type="button" data-export>${icon("download")}Xuất JSON</button></div>
      <div class="settings-row"><div><strong>Nhập dữ liệu</strong><p class="text-sm text-muted">Khôi phục từ file JSON Healthy LD.</p></div><input class="input input--file" type="file" accept="application/json" data-import aria-label="Nhập dữ liệu JSON"></div>
      <div class="settings-row"><div><strong>Xóa dữ liệu cục bộ</strong><p class="text-sm text-muted">Chỉ xóa dữ liệu trên trình duyệt này.</p></div><button class="btn btn--danger" type="button" data-clear>${icon("trash")}Xóa</button></div>
    </section>`;
  el("settings-region").querySelector('[data-setting="defaultPlannerDuration"]').value = String(settings.defaultPlannerDuration);
  el("settings-region").querySelectorAll("[data-setting]").forEach((input) => {
    input.addEventListener("change", () => {
      saveSettings({ [input.dataset.setting]: Number(input.value) });
      toast("Đã lưu cài đặt", "success");
    });
  });
  el("settings-region").querySelector("[data-profile-save]").addEventListener("click", () => {
    const parseList = (value) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    const profile = {
      ...primaryProfile,
      id: primaryProfile.id || "family",
      name: el("settings-region").querySelector("[data-profile-name]").value.trim() || "Gia đình",
      servingsShare: Math.max(1, Math.min(12, Number(el("settings-region").querySelector("[data-profile-servings]").value) || settings.defaultServings)),
      allergies: parseList(el("settings-region").querySelector("[data-profile-allergies]").value),
      healthGoals: parseList(el("settings-region").querySelector("[data-profile-goals]").value),
      updatedAt: `${todayISO()}T00:00:00.000Z`,
    };
    set("householdProfiles", [profile, ...householdProfiles.filter((item) => item.id !== profile.id)].slice(0, 20));
    toast("Đã lưu hồ sơ gia đình", "success");
    renderSettings();
  });
  el("settings-region").querySelector("[data-export]").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportAll(), null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Healthy LD-data.json";
    link.click();
    URL.revokeObjectURL(url);
  });
  el("settings-region").querySelector("[data-import]").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      importAll(JSON.parse(await file.text()));
      toast("Đã nhập dữ liệu", "success");
    } catch (err) {
      toast(err instanceof SyntaxError ? "File JSON không đọc được. Vui lòng chọn file xuất từ Healthy LD." : err.message, "danger", 5600);
    } finally {
      event.target.value = "";
    }
  });
  el("settings-region").querySelector("[data-clear]").addEventListener("click", async () => {
    if (await confirmDialog({ title: "Xóa dữ liệu?", message: "Thao tác này xóa planner, pantry, shopping và favorites trên trình duyệt này.", danger: true })) {
      clearAll();
      toast("Đã xóa dữ liệu cục bộ", "success");
    }
  });
}

async function init() {
  const page = document.body.dataset.page;
  try {
    if (page === "recipe") await renderRecipeDetail();
    if (page === "planner") await renderPlanner();
    if (page === "shopping") await renderShopping();
    if (page === "pantry") await renderPantry();
    if (page === "ingredients") await renderIngredients();
    if (page === "health") await renderHealth();
    if (page === "reference") await renderReference();
    if (page === "progress") await renderProgressPage();
    if (page === "settings") renderSettings();
  } catch (err) {
    console.error(err);
    document.querySelector("[data-page-region]").innerHTML = `<div class="state-block"><span class="state-block__icon">${icon("alert")}</span><p class="state-block__title">Không tải được trang</p><p>${escapeHtml(err.message)}</p></div>`;
  }
}

init();
