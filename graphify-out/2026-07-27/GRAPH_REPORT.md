# Graph Report - healthy-ld  (2026-07-27)

## Corpus Check
- 41 files · ~59,691 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 265 nodes · 630 edges · 28 communities (17 shown, 11 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 2 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0fbcfcbf`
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

## God Nodes (most connected - your core abstractions)
1. `icon()` - 28 edges
2. `escapeHtml()` - 23 edges
3. `Healthy LD Kitchen OS` - 19 edges
4. `scripts` - 18 edges
5. `init()` - 17 edges
6. `renderRecipeDetail()` - 17 edges
7. `get()` - 16 edges
8. `renderPlanner()` - 14 edges
9. `renderShopping()` - 14 edges
10. `loadRecipes()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `openAddToPlannerModal()` --calls--> `getSettings()`  [EXTRACTED]
  js/add-to-planner.js → js/ui.js
- `render()` --calls--> `openAddToPlannerModal()`  [EXTRACTED]
  js/recipes.js → js/add-to-planner.js
- `activeShoppingItems()` --calls--> `buildShoppingItemsFromPlanner()`  [EXTRACTED]
  js/dashboard.js → js/data-service.js
- `activeShoppingItems()` --calls--> `getIngredientById()`  [EXTRACTED]
  js/dashboard.js → js/data-service.js
- `renderRecommended()` --calls--> `sortRecipes()`  [EXTRACTED]
  js/dashboard.js → js/data-service.js

## Import Cycles
- None detected.

## Communities (28 total, 11 thin omitted)

### Community 0 - "data-service.js"
Cohesion: 0.10
Nodes (35): aggregateShoppingItems(), AVAILABILITY_LABELS, buildShoppingItemsFromPlanner(), cache, CATEGORY_LABELS, COST_TIER_LABELS, costTier(), DIFFICULTY_LABELS (+27 more)

### Community 1 - "ui.js"
Cohesion: 0.18
Nodes (21): init(), initDataStatus(), initHeaderSearch(), initKeyboardShortcut(), initNetworkStatus(), registerServiceWorker(), renderSettings(), linkHtml() (+13 more)

### Community 2 - "recipes.js"
Cohesion: 0.40
Nodes (4): Data Schema, Import Payload, Ingredient, Recipe

### Community 3 - "scripts"
Cohesion: 0.06
Nodes (35): @axe-core/playwright, eslint, lighthouse, description, devDependencies, @axe-core/playwright, eslint, lighthouse (+27 more)

### Community 4 - "dashboard.js"
Cohesion: 0.24
Nodes (26): activeShoppingItems(), el(), init(), plannedSlots(), renderCommand(), renderOpsQueue(), renderPantryAlerts(), renderPrepFlow() (+18 more)

### Community 5 - "pages.js"
Cohesion: 0.10
Nodes (19): Adding Content, Browser Support, Build And Preview, Content Disclaimer, Contributing, Data Model, Deployment, Features (+11 more)

### Community 6 - "storage.js"
Cohesion: 0.21
Nodes (24): assertBoolean(), assertDate(), assertNumber(), assertString(), backupCorruptKey(), clearAll(), exportAll(), fullKey() (+16 more)

### Community 7 - "planner-store.js"
Cohesion: 0.17
Nodes (28): openAddToPlannerModal(), findRecipesByIngredient(), formatQuantity(), getIngredientById(), loadHealthTags(), loadIngredients(), loadJSON(), loadKitchenReference() (+20 more)

### Community 8 - "devDependencies"
Cohesion: 0.50
Nodes (3): entries, out, root

### Community 9 - "validate-json.mjs"
Cohesion: 0.29
Nodes (5): data, ingredientIds, jsonFiles, recipeIds, recipeSlugs

### Community 11 - "lighthouse.mjs"
Cohesion: 0.40
Nodes (3): server, thresholds, urls

### Community 12 - "sw.js"
Cohesion: 0.29
Nodes (9): cacheFirstStatic(), DATA_ASSETS, isDataRequest(), isStaticRequest(), isSuccessful(), NAVIGATION_ASSETS, networkFirstNavigation(), staleWhileRevalidate() (+1 more)

## Knowledge Gaps
- **87 isolated node(s):** `cache`, `VALID_PLANNER_SLOT_KEYS`, `DIFFICULTY_LABELS`, `SHOPPING_CATEGORY_BY_GROUP`, `FRACTION_SYMBOLS` (+82 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `icon()` connect `dashboard.js` to `data-service.js`, `ui.js`, `planner-store.js`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Why does `toast()` connect `ui.js` to `planner-store.js`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **What connects `cache`, `VALID_PLANNER_SLOT_KEYS`, `DIFFICULTY_LABELS` to the rest of the system?**
  _87 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `data-service.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10256410256410256 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05555555555555555 - nodes in this community are weakly interconnected._
- **Should `pages.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._