# Graph Report - healthy-ld  (2026-07-28)

## Corpus Check
- 66 files · ~144,489 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 500 nodes · 1255 edges · 40 communities (23 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.73)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3254de46`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- data-service.js
- ui.js
- recipes.js
- scripts
- dashboard.js
- pages.js
- storage.js
- recipes.js
- devDependencies
- validate-json.mjs
- validate-links.mjs
- lighthouse.mjs
- sw.js
- accessibility.spec.js
- STORAGE_KEYS
- Deployment
- CONTRIBUTING.md
- ARCHITECTURE.md
- CONTENT_GUIDE.md
- RELEASE_CHECKLIST.md
- PRIVACY.md
- SECURITY.md
- DATA_VERSION
- data-service.js
- BROTH_SYSTEM.md
- KITCHEN_TIMELINE.md
- MEAL_BUNDLE_MODEL.md
- NUTRITION_SCORING.md
- PLANNER_MIGRATION_V3.md
- SAUCE_SYSTEM.md
- validate-content.mjs
- Pantry Engine
- validate-canonical-menu.mjs
- Planner Engine
- content-scripts.test.mjs

## God Nodes (most connected - your core abstractions)
1. `icon()` - 30 edges
2. `renderPlanner()` - 29 edges
3. `escapeHtml()` - 27 edges
4. `get()` - 24 edges
5. `renderShopping()` - 23 edges
6. `init()` - 21 edges
7. `renderPantry()` - 21 edges
8. `scripts` - 21 edges
9. `estimateCost()` - 20 edges
10. `Healthy LD Kitchen OS` - 19 edges

## Surprising Connections (you probably didn't know these)
- `renderCostNutritionSummary()` --indirect_call--> `bundle()`  [INFERRED]
  js/dashboard.js → scripts/expand-daily-use-content.mjs
- `buildShoppingItemsFromPlanner()` --indirect_call--> `bundle()`  [INFERRED]
  js/data-service.js → scripts/expand-daily-use-content.mjs
- `filterEligibleBundles()` --indirect_call--> `bundle()`  [INFERRED]
  js/domain/planner-engine.js → scripts/expand-daily-use-content.mjs
- `calculatePlanRequirements()` --indirect_call--> `bundle()`  [INFERRED]
  js/domain/planner-engine.js → scripts/expand-daily-use-content.mjs
- `calculatePlanCost()` --indirect_call--> `bundle()`  [INFERRED]
  js/domain/planner-engine.js → scripts/expand-daily-use-content.mjs

## Import Cycles
- None detected.

## Communities (40 total, 17 thin omitted)

### Community 0 - "data-service.js"
Cohesion: 0.14
Nodes (21): CATEGORY_LABELS, COST_TIER_LABELS, costTier(), filterRecipes(), isCompleteMealBundle(), METHOD_LABELS, normalizeText(), searchRecipes() (+13 more)

### Community 1 - "ui.js"
Cohesion: 0.19
Nodes (19): init(), initDataStatus(), initHeaderSearch(), initKeyboardShortcut(), initNetworkStatus(), registerServiceWorker(), linkHtml(), NAV_ITEMS (+11 more)

### Community 2 - "recipes.js"
Cohesion: 0.29
Nodes (6): Data Schema, Import Payload, Ingredient, Meal Bundle, Recipe, Sauce And Broth

### Community 3 - "scripts"
Cohesion: 0.05
Nodes (38): @axe-core/playwright, eslint, lighthouse, description, devDependencies, @axe-core/playwright, eslint, lighthouse (+30 more)

### Community 4 - "dashboard.js"
Cohesion: 0.08
Nodes (90): openAddToPlannerModal(), activeShoppingItems(), bundleComponentHtml(), el(), init(), plannedSlots(), recipesById(), renderCommand() (+82 more)

### Community 5 - "pages.js"
Cohesion: 0.10
Nodes (19): Adding Content, Browser Support, Build And Preview, Content Disclaimer, Contributing, Data Model, Deployment, Features (+11 more)

### Community 6 - "storage.js"
Cohesion: 0.16
Nodes (42): renderSettings(), addDaysISO(), assertBoolean(), assertDate(), assertNumber(), assertString(), backupCorruptKey(), clearAll() (+34 more)

### Community 7 - "recipes.js"
Cohesion: 0.22
Nodes (24): addDays(), applyPantryDeductionToShopping(), byId(), calculateAvailableQuantity(), calculateRequiredQuantity(), calculateShortage(), consumeBatch(), createTransaction() (+16 more)

### Community 8 - "devDependencies"
Cohesion: 0.50
Nodes (3): entries, out, root

### Community 9 - "validate-json.mjs"
Cohesion: 0.12
Nodes (13): assertNoDuplicateIngredients(), brothIds, data, ingredientIds, jsonFiles, mealBundleIds, nutritionFields, plan30 (+5 more)

### Community 11 - "lighthouse.mjs"
Cohesion: 0.40
Nodes (3): server, thresholds, urls

### Community 12 - "sw.js"
Cohesion: 0.29
Nodes (9): cacheFirstStatic(), DATA_ASSETS, isDataRequest(), isStaticRequest(), isSuccessful(), NAVIGATION_ASSETS, networkFirstNavigation(), staleWhileRevalidate() (+1 more)

### Community 28 - "data-service.js"
Cohesion: 0.18
Nodes (23): addDays(), buildPlanningContext(), bundleItems(), bundleRequirementRows(), byId(), calculatePlanCost(), calculatePlanNutrition(), calculatePlanRequirements() (+15 more)

### Community 35 - "validate-content.mjs"
Cohesion: 0.05
Nodes (75): collectBundleCostItems(), conversionForUnit(), estimateBundleCost(), estimateCost(), estimateRecipeCost(), FALLBACK_UNIT_CONVERSIONS, gramsFor(), ingredientsById() (+67 more)

### Community 36 - "Pantry Engine"
Cohesion: 0.29
Nodes (6): Inventory Model, Pantry Engine, Safety Notes, Sauce And Broth Batches, Shopping Deduction, Source of Truth

### Community 37 - "validate-canonical-menu.mjs"
Cohesion: 0.21
Nodes (12): bundlesById, componentIngredientIds(), componentLabel(), componentRecipeId(), expectedLabels(), lineFor(), plan, recipesById (+4 more)

### Community 38 - "Planner Engine"
Cohesion: 0.33
Nodes (5): Engine Inputs, Plan Types, Planner Engine, Presets, Scoring

### Community 39 - "content-scripts.test.mjs"
Cohesion: 0.40
Nodes (3): cwd, root, tracked

## Knowledge Gaps
- **157 isolated node(s):** `cache`, `VALID_PLANNER_SLOT_KEYS`, `DIFFICULTY_LABELS`, `SHOPPING_CATEGORY_BY_GROUP`, `FRACTION_SYMBOLS` (+152 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `estimateBundleCost()` connect `validate-content.mjs` to `dashboard.js`, `data-service.js`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Why does `icon()` connect `dashboard.js` to `data-service.js`, `ui.js`, `storage.js`, `recipes.js`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Why does `get()` connect `storage.js` to `data-service.js`, `ui.js`, `dashboard.js`, `recipes.js`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._
- **What connects `cache`, `VALID_PLANNER_SLOT_KEYS`, `DIFFICULTY_LABELS` to the rest of the system?**
  _157 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `data-service.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14130434782608695 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Should `dashboard.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07882302405498282 - nodes in this community are weakly interconnected._