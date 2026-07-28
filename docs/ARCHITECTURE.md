# Architecture

Healthy LD is a static local-first PWA.

- HTML pages provide semantic landmarks and page regions.
- `js/app.js` boots the shared shell, navigation, theme, status and service worker.
- `js/data-service.js` loads static JSON and contains pure search/filter/scale/shopping helpers.
- `js/domain/cost-engine.js` owns unit normalization, ingredient conversion, recipe cost and bundle cost.
- `js/domain/nutrition-engine.js` owns recipe nutrition, bundle nutrition, daily/weekly nutrition and health scoring.
- `js/domain/pantry-engine.js` owns inventory normalization, first-expiring-first deduction, shopping shortage math, transactions and sauce/broth batch usage.
- `js/domain/planner-engine.js` owns offline deterministic plan generation, hard constraints, soft scoring, presets and explanations.
- `js/storage.js` owns localStorage namespacing, export/import validation, version metadata and rollback.
- `js/planner-store.js` owns planner mutation and slot validation.
- `js/pages.js`, `js/recipes.js` and `js/dashboard.js` render page-specific UI.
- `sw.js` separates navigation, static assets and JSON cache strategies.

Build output is created by `scripts/prepare-deploy.mjs` into `dist-pages/`.

The planner domain now uses normalized meal bundles:

- `data/meal-bundles.json` defines complete Vietnamese meals.
- `data/meal-plans.json` references bundle IDs.
- `data/ingredients.json` is the canonical source for price references, unit conversions and per-100 g nutrition.
- `js/storage.js` migrates legacy recipe slots into incomplete meal warnings.
- `js/data-service.js` resolves bundles and aggregates shopping from every component, sauce and broth.
- `docs/PANTRY_ENGINE.md` documents pantry state, transaction records, shopping deduction and batch behavior.
- `docs/PLANNER_ENGINE.md` documents plan hierarchy, offline presets, scoring and generation safety.

Repair scripts and validators must import the shared domain engines instead of recreating cost, conversion, nutrition or scoring formulas.
