// Shared shell bootstrap — runs on every page.
import { initTheme, initMobileNav, setActiveNav, debounce } from "./ui.js";
import { renderShellNav } from "./shell.js";

function initHeaderSearch() {
  const form = document.querySelector("[data-header-search]");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = new FormData(form).get("q");
    const url = new URL("recipes.html", location.href);
    if (q) url.searchParams.set("q", String(q));
    location.href = url.toString();
  });
}

function initKeyboardShortcut() {
  document.addEventListener("keydown", (e) => {
    const isShortcut = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
    if (!isShortcut) return;
    const input = document.querySelector("[data-header-search] input");
    if (input) {
      e.preventDefault();
      input.focus();
    }
  });
}

function initDataStatus() {
  const el = document.querySelector("[data-status-pill]");
  if (!el) return;
  let ok = true;
  try {
    const testKey = "hvmps.__test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
  } catch {
    ok = false;
  }
  el.innerHTML = `<span class="data-status__dot" style="${ok ? "" : "background: var(--color-danger);"}"></span>${
    ok ? "Dữ liệu lưu cục bộ" : "Không thể lưu cục bộ"
  }`;
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol === "file:") return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((err) => {
      console.warn("[sw] registration failed", err);
    });
  });
}

function init() {
  renderShellNav();
  initTheme();
  initMobileNav();
  setActiveNav();
  initHeaderSearch();
  initKeyboardShortcut();
  initDataStatus();
  registerServiceWorker();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

export { debounce };
