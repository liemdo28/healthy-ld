const CACHE_NAME = "hvmps-v3";
const ASSETS = [
  "./",
  "index.html",
  "recipes.html",
  "recipe.html",
  "planner.html",
  "shopping.html",
  "pantry.html",
  "ingredients.html",
  "health.html",
  "reference.html",
  "progress.html",
  "settings.html",
  "404.html",
  "css/variables.css",
  "css/reset.css",
  "css/layout.css",
  "css/components.css",
  "css/pages.css",
  "css/responsive.css",
  "js/app.js",
  "js/ui.js",
  "js/shell.js",
  "js/storage.js",
  "js/data-service.js",
  "data/recipes.json",
  "data/ingredients.json",
  "data/pantry.json",
  "data/meal-plans.json",
  "data/health-tags.json",
  "data/kitchen-reference.json",
  "data/project-progress.json",
  "assets/illustrations/fish-cartoon.webp",
  "assets/illustrations/chicken-cartoon.webp",
  "assets/illustrations/pork-cartoon.webp",
  "assets/illustrations/beef-cartoon.webp",
  "assets/illustrations/tofu-egg-cartoon.webp",
  "assets/illustrations/vegetable-soup-cartoon.webp",
  "assets/illustrations/kitchen-os-cartoon.webp",
  "assets/favicon/favicon.svg",
  "assets/icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).catch(() => caches.match("index.html")))
  );
});
