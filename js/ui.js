// Shared UI helpers: icons, theme, mobile nav, toast, confirm dialog.
import { get, set } from "./storage.js";

// ---------------------------------------------------------------------------
// Minimal inline icon set (no external icon font / CDN dependency)
// ---------------------------------------------------------------------------
const ICONS = {
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
  laptop: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M2 20h20"/>',
  heart: '<path d="M12 21s-7-4.6-9.5-8.8C.7 8.6 2.4 5 6 5c2 0 3.3 1 4 2 0 0 1-2 4-2 3.6 0 5.3 3.6 3.5 7.2C19 16.4 12 21 12 21Z"/>',
  "heart-filled": '<path fill="currentColor" d="M12 21s-7-4.6-9.5-8.8C.7 8.6 2.4 5 6 5c2 0 3.3 1 4 2 0 0 1-2 4-2 3.6 0 5.3 3.6 3.5 7.2C19 16.4 12 21 12 21Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5.5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  home: '<path d="M3 11.5 12 4l9 7.5M5 10v10h14V10"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22.5v-18Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  cart: '<circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.6a2 2 0 0 0 2-1.6L23 6H6"/>',
  box: '<path d="m21 8-9-5-9 5 9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  pot: '<path d="M6 10h12v8a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-8Z"/><path d="M4 10h16M9 6c0-2 6-2 6 0M8 3v2M16 3v2"/>',
  chart: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8" width="3" height="9"/><rect x="17" y="5" width="3" height="12"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 4 13c0-5 6-11 15-13-2 9-8 15-13 15h-.5"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6 6-2Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9c.1.7.6 1.3 1.5 1.4h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.1"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.1-1.1"/>',
  download: '<path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  upload: '<path d="M12 21V9m0 0-4 4m4-4 4 4"/><path d="M4 17v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
};

export function icon(name, cls = "icon") {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------
const DEFAULT_SETTINGS = {
  theme: "system",
  defaultServings: 4,
  defaultPlannerDuration: 7,
  currency: "VND",
};

export function getSettings() {
  return { ...DEFAULT_SETTINGS, ...get("settings", {}) };
}

export function saveSettings(partial) {
  const next = { ...getSettings(), ...partial };
  set("settings", next);
  return next;
}

export function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

export function initTheme() {
  const { theme } = getSettings();
  applyTheme(theme);
  document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.themeBtn === theme));
    btn.addEventListener("click", () => {
      const next = btn.dataset.themeBtn;
      saveSettings({ theme: next });
      applyTheme(next);
      document.querySelectorAll("[data-theme-btn]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.themeBtn === next));
      });
    });
  });
}

// ---------------------------------------------------------------------------
// Mobile drawer navigation
// ---------------------------------------------------------------------------
export function initMobileNav() {
  const menuBtn = document.querySelector("[data-menu-toggle]");
  const drawer = document.querySelector("[data-drawer]");
  const overlay = document.querySelector("[data-drawer-overlay]");
  const closeBtn = document.querySelector("[data-drawer-close]");
  if (!menuBtn || !drawer || !overlay) return;

  let lastFocused = null;

  function open() {
    lastFocused = document.activeElement;
    drawer.classList.add("is-open");
    overlay.classList.add("is-open");
    drawer.removeAttribute("inert");
    menuBtn.setAttribute("aria-expanded", "true");
    const firstLink = drawer.querySelector("a, button");
    if (firstLink) firstLink.focus();
    document.addEventListener("keydown", onKeydown);
  }

  function close() {
    drawer.classList.remove("is-open");
    overlay.classList.remove("is-open");
    drawer.setAttribute("inert", "");
    menuBtn.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", onKeydown);
    if (lastFocused) lastFocused.focus();
  }

  function onKeydown(e) {
    if (e.key === "Escape") close();
  }

  menuBtn.addEventListener("click", open);
  overlay.addEventListener("click", close);
  if (closeBtn) closeBtn.addEventListener("click", close);
  drawer.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
}

// ---------------------------------------------------------------------------
// Active nav highlighting
// ---------------------------------------------------------------------------
export function setActiveNav() {
  const current = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll("[data-nav-link]").forEach((link) => {
    const href = link.getAttribute("href");
    if (href === current) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
function toastRegion() {
  let region = document.querySelector(".toast-region");
  if (!region) {
    region = document.createElement("div");
    region.className = "toast-region";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    document.body.appendChild(region);
  }
  return region;
}

export function toast(message, type = "default", duration = 3200) {
  const region = toastRegion();
  const el = document.createElement("div");
  el.className = `toast${type !== "default" ? ` toast--${type}` : ""}`;
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => el.remove(), duration);
}

// ---------------------------------------------------------------------------
// Confirm dialog (accessible modal, returns Promise<boolean>)
// ---------------------------------------------------------------------------
export function confirmDialog({ title = "Xác nhận", message, confirmLabel = "Xác nhận", cancelLabel = "Hủy", danger = false } = {}) {
  return new Promise((resolve) => {
    const trigger = document.activeElement;
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `
      <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-desc">
        <div class="modal__header">
          <h2 class="modal__title" id="confirm-title">${escapeHtml(title)}</h2>
        </div>
        <p id="confirm-desc">${escapeHtml(message)}</p>
        <div class="modal__actions">
          <button type="button" class="btn btn--outline" data-cancel>${escapeHtml(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? "btn--danger" : "btn--primary"}" data-confirm>${escapeHtml(confirmLabel)}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    function cleanup(result) {
      overlay.remove();
      document.removeEventListener("keydown", onKeydown);
      if (trigger && trigger.focus) trigger.focus();
      resolve(result);
    }

    function onKeydown(e) {
      if (e.key === "Escape") cleanup(false);
    }

    overlay.querySelector("[data-confirm]").addEventListener("click", () => cleanup(true));
    overlay.querySelector("[data-cancel]").addEventListener("click", () => cleanup(false));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) cleanup(false);
    });
    document.addEventListener("keydown", onKeydown);
    overlay.querySelector("[data-confirm]").focus();
  });
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------
export function formatVnd(amount) {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + "₫";
}

export function debounce(fn, wait = 250) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

export function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}
