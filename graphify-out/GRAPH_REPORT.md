# Graph Report - healthy-ld  (2026-07-28)

## Corpus Check
- 52 files · ~96,268 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 347 nodes · 793 edges · 37 communities (20 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.65)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `bd6a8992`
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
- planner-store.js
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
- repair-kitchen-content.mjs

## God Nodes (most connected - your core abstractions)
1. `icon()` - 28 edges
2. `escapeHtml()` - 26 edges
3. `init()` - 20 edges
4. `scripts` - 19 edges
5. `Healthy LD Kitchen OS` - 19 edges
6. `renderRecipeDetail()` - 18 edges
7. `get()` - 18 edges
8. `renderPlanner()` - 17 edges
9. `renderShopping()` - 17 edges
10. `buildShoppingItemsFromPlanner()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `buildShoppingItemsFromPlanner()` --indirect_call--> `recipe()`  [INFERRED]
  js/data-service.js → scripts/repair-kitchen-content.mjs
- `render()` --indirect_call--> `recipe()`  [INFERRED]
  js/recipes.js → scripts/repair-kitchen-content.mjs
- `openAddToPlannerModal()` --calls--> `getSettings()`  [EXTRACTED]
  js/add-to-planner.js → js/ui.js
- `renderRecipeDetail()` --calls--> `openAddToPlannerModal()`  [EXTRACTED]
  js/pages.js → js/add-to-planner.js
- `render()` --calls--> `openAddToPlannerModal()`  [EXTRACTED]
  js/recipes.js → js/add-to-planner.js

## Import Cycles
- None detected.

## Communities (37 total, 17 thin omitted)

### Community 0 - "data-service.js"
Cohesion: 0.21
Nodes (14): CATEGORY_LABELS, COST_TIER_LABELS, costTier(), filterRecipes(), METHOD_LABELS, allRecipes, el(), healthTags (+6 more)

### Community 1 - "ui.js"
Cohesion: 0.19
Nodes (19): init(), initDataStatus(), initHeaderSearch(), initKeyboardShortcut(), initNetworkStatus(), registerServiceWorker(), linkHtml(), NAV_ITEMS (+11 more)

### Community 2 - "recipes.js"
Cohesion: 0.29
Nodes (6): Data Schema, Import Payload, Ingredient, Meal Bundle, Recipe, Sauce And Broth

### Community 3 - "scripts"
Cohesion: 0.05
Nodes (36): @axe-core/playwright, eslint, lighthouse, description, devDependencies, @axe-core/playwright, eslint, lighthouse (+28 more)

### Community 4 - "dashboard.js"
Cohesion: 0.10
Nodes (49): bundleComponentHtml(), el(), init(), plannedSlots(), renderCommand(), renderOpsQueue(), renderPantryAlerts(), renderPrepFlow() (+41 more)

### Community 5 - "pages.js"
Cohesion: 0.10
Nodes (19): Adding Content, Browser Support, Build And Preview, Content Disclaimer, Contributing, Data Model, Deployment, Features (+11 more)

### Community 6 - "storage.js"
Cohesion: 0.17
Nodes (32): renderSettings(), addDaysISO(), assertBoolean(), assertDate(), assertNumber(), assertString(), backupCorruptKey(), clearAll() (+24 more)

### Community 7 - "planner-store.js"
Cohesion: 0.33
Nodes (10): openAddToPlannerModal(), renderPlanner(), clearSlot(), copyDay(), createPlanner(), getPlanner(), loadSamplePlan(), savePlanner() (+2 more)

### Community 8 - "devDependencies"
Cohesion: 0.50
Nodes (3): entries, out, root

### Community 9 - "validate-json.mjs"
Cohesion: 0.17
Nodes (8): brothIds, data, ingredientIds, jsonFiles, mealBundleIds, recipeIds, recipeSlugs, sauceIds

### Community 11 - "lighthouse.mjs"
Cohesion: 0.40
Nodes (3): server, thresholds, urls

### Community 12 - "sw.js"
Cohesion: 0.29
Nodes (9): cacheFirstStatic(), DATA_ASSETS, isDataRequest(), isStaticRequest(), isSuccessful(), NAVIGATION_ASSETS, networkFirstNavigation(), staleWhileRevalidate() (+1 more)

### Community 28 - "data-service.js"
Cohesion: 0.14
Nodes (36): activeShoppingItems(), findRecipesByIngredient(), formatQuantity(), getIngredientById(), getRecipeById(), loadHealthTags(), loadIngredients(), loadKitchenReference() (+28 more)

### Community 35 - "validate-content.mjs"
Cohesion: 0.12
Nodes (14): brothsById, bundleItems(), estimateNutrition(), gramsFor(), ingredientsById, nutritionFields, plan14, recipesById (+6 more)

### Community 36 - "repair-kitchen-content.mjs"
Cohesion: 0.21
Nodes (14): bundleNutrition(), completeSimple(), DATA, estimateCost(), estimateNutrition(), extraIngredients, json(), main() (+6 more)

## Knowledge Gaps
- **115 isolated node(s):** `cache`, `VALID_PLANNER_SLOT_KEYS`, `DIFFICULTY_LABELS`, `SHOPPING_CATEGORY_BY_GROUP`, `FRACTION_SYMBOLS` (+110 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `buildShoppingItemsFromPlanner()` connect `dashboard.js` to `validate-content.mjs`, `data-service.js`, `repair-kitchen-content.mjs`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Why does `recipe()` connect `repair-kitchen-content.mjs` to `data-service.js`, `dashboard.js`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Why does `icon()` connect `dashboard.js` to `data-service.js`, `ui.js`, `storage.js`, `planner-store.js`, `data-service.js`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **What connects `cache`, `VALID_PLANNER_SLOT_KEYS`, `DIFFICULTY_LABELS` to the rest of the system?**
  _115 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05405405405405406 - nodes in this community are weakly interconnected._
- **Should `dashboard.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10256410256410256 - nodes in this community are weakly interconnected._
- **Should `pages.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._