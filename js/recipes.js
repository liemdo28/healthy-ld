import {
  loadRecipes,
  loadHealthTags,
  searchRecipes,
  filterRecipes,
  sortRecipes,
  totalMinutes,
  CATEGORY_LABELS,
  METHOD_LABELS,
  COST_TIER_LABELS,
} from "./data-service.js";
import { icon, formatVnd, debounce, escapeHtml } from "./ui.js";
import { isFavorite, toggleFavorite } from "./favorites.js";
import { openAddToPlannerModal } from "./add-to-planner.js";

let allRecipes = [];
let healthTags = [];
const params = new URLSearchParams(location.search);
const state = {
  q: params.get("q") || "",
  category: params.get("category") || "",
  method: "",
  timeMax: "",
  costTier: "",
  healthTag: params.get("healthTag") || "",
  mealPrepTag: "",
  freezableOnly: false,
  hopComOnly: false,
  sort: "name",
};

function el(id) {
  return document.getElementById(id);
}

function renderToolbar() {
  const goalTags = healthTags.filter((t) => t.isGoal);
  el("recipe-toolbar").innerHTML = `
    <form data-search-form role="search">
      <div class="search-input">
        <span>${icon("search", "search-input__icon")}</span>
        <label class="visually-hidden" for="recipe-search-input">Tìm công thức</label>
        <input class="input" type="search" id="recipe-search-input" name="q" value="${state.q}" placeholder="Tìm theo tên món, có dấu hoặc không dấu…">
      </div>
    </form>
    <div class="recipe-filters u-mt-4">
      <div class="field">
        <label class="field__label" for="f-category">Nhóm protein</label>
        <select class="select" id="f-category" data-filter="category">
          <option value="">Tất cả</option>
          ${Object.entries(CATEGORY_LABELS)
            .map(([k, v]) => `<option value="${k}">${v}</option>`)
            .join("")}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-method">Phương pháp nấu</label>
        <select class="select" id="f-method" data-filter="method">
          <option value="">Tất cả</option>
          ${Object.entries(METHOD_LABELS)
            .map(([k, v]) => `<option value="${k}">${v}</option>`)
            .join("")}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-time">Thời gian tối đa</label>
        <select class="select" id="f-time" data-filter="timeMax">
          <option value="">Tất cả</option>
          <option value="15">Dưới 15 phút</option>
          <option value="30">Dưới 30 phút</option>
          <option value="45">Dưới 45 phút</option>
          <option value="60">Dưới 60 phút</option>
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-cost">Mức chi phí</label>
        <select class="select" id="f-cost" data-filter="costTier">
          <option value="">Tất cả</option>
          ${Object.entries(COST_TIER_LABELS)
            .map(([k, v]) => `<option value="${k}">${v}</option>`)
            .join("")}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-health">Health tag</label>
        <select class="select" id="f-health" data-filter="healthTag">
          <option value="">Tất cả</option>
          ${goalTags.map((t) => `<option value="${t.id}">${t.name}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-sort">Sắp xếp</label>
        <select class="select" id="f-sort" data-sort>
          <option value="name">Tên (A-Z)</option>
          <option value="time">Thời gian (ngắn nhất)</option>
          <option value="cost">Chi phí (thấp nhất)</option>
          <option value="mealPrepScore">Điểm meal prep</option>
          <option value="newest">Mới nhất</option>
        </select>
      </div>
    </div>
    <div class="recipe-toolbar__row u-mt-4">
      <label class="checkbox-row"><input type="checkbox" data-filter="freezableOnly"> Có thể đông lạnh</label>
      <label class="checkbox-row"><input type="checkbox" data-filter="hopComOnly"> Phù hợp hộp cơm</label>
      <button type="button" class="btn btn--outline btn--sm" data-reset>${icon("x", "icon")}Đặt lại bộ lọc</button>
    </div>
  `;

  el("recipe-search-input").value = state.q;
  if (state.category) el("f-category").value = state.category;
  if (state.healthTag) el("f-health").value = state.healthTag;

  el("recipe-toolbar").querySelector("[data-search-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    state.q = el("recipe-search-input").value;
    render();
  });
  el("recipe-search-input").addEventListener(
    "input",
    debounce(() => {
      state.q = el("recipe-search-input").value;
      render();
    }, 200)
  );
  el("recipe-toolbar")
    .querySelectorAll("[data-filter]")
    .forEach((input) => {
      input.addEventListener("change", () => {
        const key = input.dataset.filter;
        state[key] = input.type === "checkbox" ? input.checked : input.value;
        render();
      });
    });
  el("f-sort").addEventListener("change", (e) => {
    state.sort = e.target.value;
    render();
  });
  el("recipe-toolbar")
    .querySelector("[data-reset]")
    .addEventListener("click", () => {
      Object.assign(state, {
        q: "",
        category: "",
        method: "",
        timeMax: "",
        costTier: "",
        healthTag: "",
        mealPrepTag: "",
        freezableOnly: false,
        hopComOnly: false,
        sort: "name",
      });
      renderToolbar();
      render();
    });
}

function recipeCardHtml(r) {
  const fav = isFavorite(r.id);
  const image = r.image
    ? `<img class="recipe-card__image" src="${escapeHtml(r.image)}" alt="" loading="lazy" decoding="async" width="960" height="640">`
    : icon("book");
  return `
    <article class="recipe-card">
      <div class="recipe-card__media">
        <a href="recipe.html?id=${r.id}" class="recipe-card__media-link" aria-label="Xem công thức ${escapeHtml(r.name)}">
          ${image}
        </a>
        <button type="button" class="btn btn--icon btn--sm recipe-card__fav" data-fav="${r.id}" aria-pressed="${fav}" aria-label="${
    fav ? "Bỏ yêu thích" : "Yêu thích"
  }">${icon(fav ? "heart-filled" : "heart")}</button>
      </div>
      <div class="recipe-card__body">
        <a href="recipe.html?id=${r.id}" class="recipe-card__title">${r.name}</a>
        <div class="recipe-card__meta">
          <span class="recipe-card__meta-item">${icon("calendar", "icon")}${totalMinutes(r)} phút</span>
          <span class="recipe-card__meta-item">${r.baseServings} khẩu phần</span>
          <span class="recipe-card__meta-item">${formatVnd(r.estimatedCost.amount)} (ước tính)</span>
        </div>
        <div class="recipe-card__tags">
          ${(r.healthTags || [])
            .slice(0, 2)
            .map((t) => `<span class="badge badge--primary">${t}</span>`)
            .join("")}
          ${(r.mealPrepTags || [])
            .slice(0, 1)
            .map((t) => `<span class="badge badge--secondary">${t}</span>`)
            .join("")}
        </div>
        <div class="recipe-card__actions">
          <a class="btn btn--outline btn--sm flex-1" href="recipe.html?id=${r.id}">Xem chi tiết</a>
          <button type="button" class="btn btn--primary btn--sm" data-add-plan="${r.id}">${icon("plus")}Kế hoạch</button>
        </div>
      </div>
    </article>`;
}

function render() {
  let list = searchRecipes(allRecipes, state.q);
  list = filterRecipes(list, state);
  list = sortRecipes(list, state.sort);

  el("recipe-results-count").textContent = `${list.length} công thức`;

  if (!list.length) {
    el("recipe-grid").innerHTML = "";
    el("recipe-empty-state").hidden = false;
    return;
  }
  el("recipe-empty-state").hidden = true;
  el("recipe-grid").innerHTML = list.map(recipeCardHtml).join("");

  el("recipe-grid")
    .querySelectorAll("[data-fav]")
    .forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const id = btn.dataset.fav;
        const nowFav = toggleFavorite(id);
        btn.setAttribute("aria-pressed", String(nowFav));
        btn.innerHTML = icon(nowFav ? "heart-filled" : "heart");
      });
    });
  el("recipe-grid")
    .querySelectorAll("[data-add-plan]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const recipe = allRecipes.find((r) => r.id === btn.dataset.addPlan);
        if (recipe) openAddToPlannerModal(recipe);
      });
    });
}

async function init() {
  try {
    const [recipes, healthTagsData] = await Promise.all([loadRecipes(), loadHealthTags()]);
    allRecipes = recipes;
    healthTags = healthTagsData.tags;
    renderToolbar();
    render();
  } catch (err) {
    console.error(err);
    el("recipe-grid").innerHTML = `<div class="state-block"><span class="state-block__icon">${icon(
      "alert"
    )}</span><p class="state-block__title">Không tải được công thức</p><p>${err.message}</p></div>`;
  }
}

init();
