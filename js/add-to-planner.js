// Shared "Add to planner" modal used by recipes.html cards and recipe.html detail actions.
import { getPlanner, createPlanner, setSlot } from "./planner-store.js";
import { toast, icon, getSettings } from "./ui.js";
import { formatDateVi, todayISO } from "./data-service.js";

export function openAddToPlannerModal(recipe) {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  let planner = getPlanner();
  const settings = getSettings();
  const servingsDefault = settings.defaultServings || recipe.baseServings;

  function daysOptionsHtml() {
    if (!planner) return "";
    return planner.days.map((d) => `<option value="${d.date}">${formatDateVi(d.date)}</option>`).join("");
  }

  function render() {
    overlay.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="atp-title">
        <div class="modal__header">
          <h2 class="modal__title" id="atp-title">Thêm vào kế hoạch</h2>
          <button type="button" class="btn btn--icon btn--ghost" data-atp-close aria-label="Đóng">${icon("x")}</button>
        </div>
        <p class="text-sm text-muted u-mb-4">${recipe.name}</p>
        ${
          planner
            ? `<form class="stack" data-atp-form>
          <div class="field">
            <label class="field__label" for="atp-date">Ngày</label>
            <select class="select" id="atp-date" name="date">${daysOptionsHtml()}</select>
          </div>
          <div class="field">
            <label class="field__label" for="atp-slot">Bữa</label>
            <select class="select" id="atp-slot" name="slot">
              <option value="dinner">Bữa tối hôm đó</option>
              <option value="lunchNextDay">Bữa trưa hôm sau</option>
            </select>
          </div>
          <div class="field">
            <label class="field__label" for="atp-servings">Khẩu phần</label>
            <input class="input" type="number" min="1" max="6" id="atp-servings" name="servings" value="${servingsDefault}">
          </div>
          <div class="modal__actions">
            <button type="button" class="btn btn--outline" data-atp-close>Hủy</button>
            <button type="submit" class="btn btn--primary">Thêm vào kế hoạch</button>
          </div>
        </form>`
            : `<p>Bạn chưa có kế hoạch bữa ăn nào.</p>
          <div class="modal__actions">
            <button type="button" class="btn btn--outline" data-atp-close>Để sau</button>
            <button type="button" class="btn btn--primary" data-atp-create>Tạo kế hoạch 7 ngày từ hôm nay</button>
          </div>`
        }
      </div>`;
    wire();
  }

  function close() {
    overlay.remove();
    document.removeEventListener("keydown", onKeydown);
  }

  function onKeydown(e) {
    if (e.key === "Escape") close();
  }

  function wire() {
    overlay.querySelectorAll("[data-atp-close]").forEach((b) => b.addEventListener("click", close));
    const createBtn = overlay.querySelector("[data-atp-create]");
    if (createBtn) {
      createBtn.addEventListener("click", () => {
        planner = createPlanner(todayISO(), 7);
        render();
      });
    }
    const form = overlay.querySelector("[data-atp-form]");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = new FormData(form);
        const date = data.get("date");
        const slot = data.get("slot");
        const servings = Math.max(1, Math.min(6, Number(data.get("servings")) || recipe.baseServings));
        setSlot(planner, date, slot, { recipeId: recipe.id, servings });
        toast(`Đã thêm "${recipe.name}" vào kế hoạch`, "success");
        close();
      });
      overlay.querySelector("#atp-date")?.focus();
    }
  }

  document.body.appendChild(overlay);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener("keydown", onKeydown);
  render();
}
