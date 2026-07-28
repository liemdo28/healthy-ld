const CACHE_NAME = "hld-v9";
const DATA_CACHE = "hld-data-v9";
const STATIC_CACHE = "hld-static-v9";

const NAVIGATION_ASSETS = [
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
];

const STATIC_ASSETS = [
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
  "js/planner-store.js",
  "js/add-to-planner.js",
  "js/favorites.js",
  "js/dashboard.js",
  "js/pages.js",
  "js/recipes.js",
  "assets/illustrations/fish-cartoon.webp",
  "assets/illustrations/chicken-cartoon.webp",
  "assets/illustrations/pork-cartoon.webp",
  "assets/illustrations/beef-cartoon.webp",
  "assets/illustrations/tofu-egg-cartoon.webp",
  "assets/illustrations/vegetable-soup-cartoon.webp",
  "assets/illustrations/kitchen-os-cartoon.webp",
  "assets/favicon/favicon.svg",
  "assets/icons/icon.svg",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-512.png",
  "manifest.webmanifest",
];

const DATA_ASSETS = [
  "data/recipes.json",
  "data/ingredients.json",
  "data/pantry.json",
  "data/meal-plans.json",
  "data/meal-bundles.json",
  "data/sauces.json",
  "data/broths.json",
  "data/health-tags.json",
  "data/kitchen-reference.json",
  "data/project-progress.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) => cache.addAll(NAVIGATION_ASSETS)),
      caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS)),
      caches.open(DATA_CACHE).then((cache) => cache.addAll(DATA_ASSETS)),
    ])
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const current = new Set([CACHE_NAME, STATIC_CACHE, DATA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !current.has(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function isSuccessful(response) {
  return response && response.ok && response.type !== "opaque";
}

function isDataRequest(request) {
  return new URL(request.url).pathname.startsWith("/data/") && request.url.includes(".json");
}

function isStaticRequest(request) {
  const { pathname } = new URL(request.url);
  return /\.(?:css|js|png|svg|webp|json|webmanifest)$/i.test(pathname) && !isDataRequest(request);
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (isSuccessful(response)) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) || (await cache.match("index.html")) || (await cache.match("404.html"));
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreSearch: true });
  const fresh = fetch(request)
    .then((response) => {
      if (isSuccessful(response)) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  return cached || (await fresh) || new Response("Không có dữ liệu offline cho tài nguyên này.", { status: 503 });
}

async function cacheFirstStatic(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (isSuccessful(response)) cache.put(request, response.clone());
  return response;
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }
  if (isDataRequest(request)) {
    event.respondWith(staleWhileRevalidate(request, DATA_CACHE));
    return;
  }
  if (isStaticRequest(request)) {
    event.respondWith(cacheFirstStatic(request));
  }
});
