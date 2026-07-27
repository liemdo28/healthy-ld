// Single source of truth for site navigation — rendered into every page's
// sidebar / mobile drawer / bottom nav placeholders so icons and labels are
// never duplicated across the 12 HTML pages.
import { icon } from "./ui.js";

export const NAV_ITEMS = [
  { href: "index.html", label: "Dashboard", icon: "home", bottomNav: true },
  { href: "recipes.html", label: "Công thức", icon: "book", bottomNav: true },
  { href: "planner.html", label: "Kế hoạch", icon: "calendar", bottomNav: true },
  { href: "shopping.html", label: "Mua sắm", icon: "cart", bottomNav: true },
  { href: "pantry.html", label: "Pantry", icon: "box", bottomNav: true },
  { href: "ingredients.html", label: "Nguyên liệu", icon: "leaf", bottomNav: false },
  { href: "health.html", label: "Sức khỏe", icon: "activity", bottomNav: false },
  { href: "reference.html", label: "Tra cứu", icon: "compass", bottomNav: false },
  { href: "progress.html", label: "Tiến độ", icon: "target", bottomNav: false },
  { href: "settings.html", label: "Cài đặt", icon: "settings", bottomNav: false },
];

function linkHtml(item, iconClass) {
  return `<a class="app-nav__link" data-nav-link href="${item.href}">${icon(item.icon, iconClass)}<span>${item.label}</span></a>`;
}

export function renderShellNav() {
  const sidebarList = document.querySelector("[data-sidebar-nav]");
  const drawerList = document.querySelector("[data-drawer-nav]");
  const bottomNav = document.querySelector("[data-bottom-nav]");
  const brandMarks = document.querySelectorAll("[data-brand-icon]");
  const menuIcon = document.querySelector("[data-menu-icon]");
  const closeIcon = document.querySelector("[data-close-icon]");
  const searchIcon = document.querySelector("[data-search-icon]");
  const themeIcons = document.querySelectorAll("[data-theme-icon]");

  if (sidebarList) {
    sidebarList.innerHTML = NAV_ITEMS.map((i) => `<li>${linkHtml(i, "app-nav__icon")}</li>`).join("");
  }
  if (drawerList) {
    drawerList.innerHTML = NAV_ITEMS.map((i) => `<li>${linkHtml(i, "app-nav__icon")}</li>`).join("");
  }
  if (bottomNav) {
    bottomNav.innerHTML = NAV_ITEMS.filter((i) => i.bottomNav)
      .map(
        (i) =>
          `<a class="bottom-nav__link" data-nav-link href="${i.href}">${icon(i.icon, "bottom-nav__icon")}<span>${i.label}</span></a>`
      )
      .join("");
  }
  brandMarks.forEach((el) => (el.innerHTML = icon("leaf")));
  if (menuIcon) menuIcon.innerHTML = icon("menu");
  if (closeIcon) closeIcon.innerHTML = icon("close");
  if (searchIcon) searchIcon.innerHTML = icon("search", "search-input__icon");
  themeIcons.forEach((el) => {
    el.innerHTML = icon(el.dataset.themeIcon);
  });
}
