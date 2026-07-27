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
  buildShoppingItemsFromPlanner,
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
import { get, set, exportAll, importAll, clearAll } from "./storage.js";
import { createPlanner, getPlanner, loadSamplePlan, setSlot, clearSlot } from "./planner-store.js";
import { isFavorite, toggleFavorite } from "./favorites.js";
import { icon, formatVnd, toast, confirmDialog, getSettings, saveSettings, escapeHtml } from "./ui.js";
import { openAddToPlannerModal } from "./add-to-planner.js";

function el(id) {
  return document.getElementById(id);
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
  const [recipes, plans, mealBundleData] = await Promise.all([loadRecipes(), loadMealPlans(), loadMealBundles()]);
  const mealBundles = mealBundleData.bundles || [];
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
  const [recipes, ingredients, mealBundleData, sauceData, brothData] = await Promise.all([
    loadRecipes(),
    loadIngredients(),
    loadMealBundles(),
    loadSauces(),
    loadBroths(),
  ]);
  const planner = getPlanner();
  const saved = get("shopping", null);
  const items = planner ? buildShoppingItemsFromPlanner(planner, recipes, mealBundleData.bundles || [], sauceData.sauces || [], brothData.broths || []) : [];
  const checked = new Set((saved?.items || []).filter((item) => item.checked).map((item) => `${item.ingredientId || item.name}__${item.unit}`));
  const enriched = items.map((item) => {
    const ingredient = getIngredientById(ingredients, item.ingredientId);
    const key = `${item.ingredientId || item.name}__${item.unit}`;
    return { ...item, key, checked: checked.has(key), category: item.category || shoppingCategoryForIngredient(ingredient) };
  });

  function save() {
    set("shopping", { updatedAt: new Date().toISOString(), items: enriched.map(({ key: _key, ...item }) => item) });
  }

  function render() {
    const groups = Object.keys(SHOPPING_CATEGORY_LABELS)
      .map((category) => [category, enriched.filter((item) => item.category === category)])
      .filter(([, group]) => group.length);
    el("shopping-region").innerHTML = `
      <div class="page-header"><div><h1 class="page-header__title">Danh sách mua sắm</h1><p class="page-header__subtitle">${enriched.length} món từ kế hoạch hiện tại.</p></div></div>
      <div class="card shopping-toolbar">
        <button class="btn btn--outline" type="button" data-copy>${icon("copy")}Copy</button>
        <button class="btn btn--outline" type="button" data-print>${icon("print")}In</button>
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
                        <span class="shopping-item__name">${escapeHtml(item.name)}</span>
                        <span class="shopping-item__qty">${formatQuantity(item.quantity)} ${escapeHtml(item.unit)}</span>
                      </label>`
                    )
                    .join("")}
                </section>`
              )
              .join("")}
              <div class="shopping-summary"><span>Còn cần mua</span><span>${enriched.filter((item) => !item.checked).length}</span></div>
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
    el("shopping-region").querySelector("[data-copy]")?.addEventListener("click", async () => {
      const text = enriched.map((item) => `- ${item.name}: ${formatQuantity(item.quantity)} ${item.unit}`).join("\n");
      await navigator.clipboard.writeText(text);
      toast("Đã copy danh sách mua sắm", "success");
    });
    el("shopping-region").querySelector("[data-print]")?.addEventListener("click", () => window.print());
  }

  save();
  render();
}

async function renderPantry() {
  const seed = await loadPantrySeed();
  let pantry = get("pantry", null) || seed.items;

  function saveAndRender() {
    set("pantry", pantry);
    render();
  }

  function render() {
    el("pantry-region").innerHTML = `
      <div class="page-header"><div><h1 class="page-header__title">Pantry</h1><p class="page-header__subtitle">Theo dõi tồn kho gia vị và nguyên liệu nền.</p></div></div>
      <div class="card shopping-toolbar">
        <button class="btn btn--outline" type="button" data-reset>${icon("x")}Khôi phục mặc định</button>
      </div>
      <div class="card pantry-table-wrap">
        <table class="pantry-table">
          <thead><tr><th>Tên</th><th>Số lượng</th><th>Tối thiểu</th><th>Trạng thái</th><th>Bảo quản</th></tr></thead>
          <tbody>
            ${pantry
              .map((item) => {
                const status = pantryStatus(item);
                return `<tr>
                  <td><strong>${escapeHtml(item.name)}</strong></td>
                  <td><input class="input input--quantity" type="number" min="0" value="${item.quantity}" data-qty="${item.id}" aria-label="Số lượng ${escapeHtml(item.name)}"> ${escapeHtml(item.unit)}</td>
                  <td>${item.minStock} ${escapeHtml(item.unit)}</td>
                  <td><span class="pantry-status-dot badge badge--${status === "du" ? "success" : status === "sap-het" ? "warning" : "danger"}">${escapeHtml(PANTRY_STATUS_LABELS[status])}</span></td>
                  <td>${escapeHtml(item.storage)}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
    el("pantry-region").querySelectorAll("[data-qty]").forEach((input) => {
      input.addEventListener("change", () => {
        const item = pantry.find((candidate) => candidate.id === input.dataset.qty);
        item.quantity = Math.max(0, Number(input.value) || 0);
        item.lastUpdated = todayISO();
        saveAndRender();
      });
    });
    el("pantry-region").querySelector("[data-reset]").addEventListener("click", async () => {
      if (await confirmDialog({ title: "Khôi phục pantry?", message: "Thao tác này đưa pantry về dữ liệu mẫu.", danger: true })) {
        pantry = seed.items;
        saveAndRender();
      }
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
  const [health, recipes] = await Promise.all([loadHealthTags(), loadRecipes()]);
  el("health-region").innerHTML = `
    <div class="page-header"><div><h1 class="page-header__title">Mục tiêu sức khỏe</h1><p class="page-header__subtitle">Tra cứu công thức theo tag dinh dưỡng và meal prep.</p></div></div>
    <div class="disclaimer-box u-mb-4">${escapeHtml(health.disclaimer)}</div>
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
  el("progress-region").innerHTML = `
    <div class="page-header"><div><h1 class="page-header__title">Tiến độ dự án</h1><p class="page-header__subtitle">Theo dõi các volume xây dựng Healthy LD.</p></div></div>
    <div class="stack">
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
}

function renderSettings() {
  const settings = getSettings();
  el("settings-region").innerHTML = `
    <div class="page-header"><div><h1 class="page-header__title">Cài đặt</h1><p class="page-header__subtitle">Tùy chỉnh mặc định và quản lý dữ liệu cục bộ.</p></div></div>
    <section class="card settings-section">
      <div class="settings-row"><div><strong>Khẩu phần mặc định</strong><p class="text-sm text-muted">Dùng khi thêm món vào kế hoạch; mặc định Healthy LD là gia đình 4 người.</p></div><input class="input input--settings-number" type="number" min="1" max="12" value="${settings.defaultServings}" data-setting="defaultServings" aria-label="Khẩu phần mặc định"></div>
      <div class="settings-row"><div><strong>Số ngày mặc định</strong><p class="text-sm text-muted">Dùng cho planner mới.</p></div><select class="select select--settings-duration" data-setting="defaultPlannerDuration" aria-label="Số ngày mặc định"><option value="7">7</option><option value="14">14</option><option value="30">30</option></select></div>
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
