# Graph Report - healthy-ld  (2026-07-28)

## Corpus Check
- 59 files · ~137,822 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 435 nodes · 1078 edges · 37 communities (20 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.7)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a1eea2d5`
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

## God Nodes (most connected - your core abstractions)
1. `icon()` - 30 edges
2. `escapeHtml()` - 27 edges
3. `renderShopping()` - 23 edges
4. `init()` - 21 edges
5. `get()` - 21 edges
6. `scripts` - 19 edges
7. `Healthy LD Kitchen OS` - 19 edges
8. `estimateCost()` - 18 edges
9. `renderRecipeDetail()` - 18 edges
10. `renderPantry()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `plansForNutrition()` --indirect_call--> `bundle()`  [INFERRED]
  js/dashboard.js → scripts/expand-daily-use-content.mjs
- `renderCostNutritionSummary()` --indirect_call--> `bundle()`  [INFERRED]
  js/dashboard.js → scripts/expand-daily-use-content.mjs
- `buildShoppingItemsFromPlanner()` --indirect_call--> `bundle()`  [INFERRED]
  js/data-service.js → scripts/expand-daily-use-content.mjs
- `renderHealth()` --indirect_call--> `bundle()`  [INFERRED]
  js/pages.js → scripts/expand-daily-use-content.mjs
- `carb()` --calls--> `estimateCost()`  [EXTRACTED]
  scripts/expand-daily-use-content.mjs → js/domain/cost-engine.js

## Import Cycles
- None detected.

## Communities (37 total, 17 thin omitted)

### Community 0 - "data-service.js"
Cohesion: 0.09
Nodes (46): openAddToPlannerModal(), aggregateShoppingItems(), buildShoppingItemsFromPlanner(), cache, CATEGORY_LABELS, COST_TIER_LABELS, costTier(), DIFFICULTY_LABELS (+38 more)

### Community 1 - "ui.js"
Cohesion: 0.18
Nodes (21): init(), initDataStatus(), initHeaderSearch(), initKeyboardShortcut(), initNetworkStatus(), registerServiceWorker(), renderSettings(), linkHtml() (+13 more)

### Community 2 - "recipes.js"
Cohesion: 0.29
Nodes (6): Data Schema, Import Payload, Ingredient, Meal Bundle, Recipe, Sauce And Broth

### Community 3 - "scripts"
Cohesion: 0.05
Nodes (36): @axe-core/playwright, eslint, lighthouse, description, devDependencies, @axe-core/playwright, eslint, lighthouse (+28 more)

### Community 4 - "dashboard.js"
Cohesion: 0.12
Nodes (57): activeShoppingItems(), bundleComponentHtml(), el(), init(), plannedSlots(), plansForNutrition(), recipesById(), renderCommand() (+49 more)

### Community 5 - "pages.js"
Cohesion: 0.10
Nodes (19): Adding Content, Browser Support, Build And Preview, Content Disclaimer, Contributing, Data Model, Deployment, Features (+11 more)

### Community 6 - "storage.js"
Cohesion: 0.16
Nodes (37): addDaysISO(), assertBoolean(), assertDate(), assertNumber(), assertString(), backupCorruptKey(), clearAll(), exportAll() (+29 more)

### Community 7 - "recipes.js"
Cohesion: 0.21
Nodes (23): addDays(), applyPantryDeductionToShopping(), byId(), calculateAvailableQuantity(), calculateRequiredQuantity(), calculateShortage(), consumeBatch(), createTransaction() (+15 more)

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
Cohesion: 0.35
Nodes (8): clearSlot(), copyDay(), createPlanner(), getPlanner(), loadSamplePlan(), savePlanner(), setSlot(), VALID_SLOT_KEYS

### Community 35 - "validate-content.mjs"
Cohesion: 0.06
Nodes (68): collectBundleCostItems(), conversionForUnit(), estimateBundleCost(), estimateCost(), estimateRecipeCost(), FALLBACK_UNIT_CONVERSIONS, gramsFor(), ingredientsById() (+60 more)

### Community 36 - "Pantry Engine"
Cohesion: 0.29
Nodes (6): Inventory Model, Pantry Engine, Safety Notes, Sauce And Broth Batches, Shopping Deduction, Source of Truth

## Knowledge Gaps
- **139 isolated node(s):** `cache`, `VALID_PLANNER_SLOT_KEYS`, `DIFFICULTY_LABELS`, `SHOPPING_CATEGORY_BY_GROUP`, `FRACTION_SYMBOLS` (+134 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `icon()` connect `dashboard.js` to `data-service.js`, `ui.js`, `data-service.js`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Why does `estimateBundleCost()` connect `validate-content.mjs` to `dashboard.js`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Why does `estimateCost()` connect `validate-content.mjs` to `recipes.js`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **What connects `cache`, `VALID_PLANNER_SLOT_KEYS`, `DIFFICULTY_LABELS` to the rest of the system?**
  _139 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `data-service.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09142857142857143 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05405405405405406 - nodes in this community are weakly interconnected._
- **Should `dashboard.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11751412429378531 - nodes in this community are weakly interconnected._