// Shared shell bootstrap — runs on every page.
import { initTheme, initMobileNav, setActiveNav, debounce, toast } from "./ui.js";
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
  el.innerHTML = `<span class="data-status__dot ${ok ? "" : "data-status__dot--danger"}"></span>${
    ok ? "Dữ liệu lưu cục bộ" : "Không thể lưu cục bộ"
  }`;
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol === "file:") return;
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("sw.js")
      .then((registration) => {
        if (!registration?.addEventListener) return;
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              toast("Có phiên bản mới. Reload khi bạn đã lưu xong thay đổi.", "success", 7000);
            }
          });
        });
      })
      .catch((err) => {
        console.warn("[sw] registration failed", err);
      });
  });
}

function initNetworkStatus() {
  window.addEventListener("offline", () => toast("Bạn đang offline. App sẽ dùng dữ liệu đã lưu trên máy.", "default", 6000));
  window.addEventListener("online", () => toast("Đã online lại. Dữ liệu mới sẽ được đồng bộ khi mở trang.", "success"));
}

function init() {
  renderShellNav();
  initTheme();
  initMobileNav();
  setActiveNav();
  initHeaderSearch();
  initKeyboardShortcut();
  initDataStatus();
  initNetworkStatus();
  registerServiceWorker();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

export { debounce };
