# Architecture

Healthy LD is a static local-first PWA.

- HTML pages provide semantic landmarks and page regions.
- `js/app.js` boots the shared shell, navigation, theme, status and service worker.
- `js/data-service.js` loads static JSON and contains pure search/filter/scale/shopping helpers.
- `js/storage.js` owns localStorage namespacing, export/import validation, version metadata and rollback.
- `js/planner-store.js` owns planner mutation and slot validation.
- `js/pages.js`, `js/recipes.js` and `js/dashboard.js` render page-specific UI.
- `sw.js` separates navigation, static assets and JSON cache strategies.

Build output is created by `scripts/prepare-deploy.mjs` into `dist-pages/`.
