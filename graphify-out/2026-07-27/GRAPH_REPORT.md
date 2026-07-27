# Graph Report - healthy-ld  (2026-07-27)

## Corpus Check
- 30 files · ~168,115 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 188 nodes · 509 edges · 18 communities (13 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 2 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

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

## God Nodes (most connected - your core abstractions)
1. `icon()` - 28 edges
2. `escapeHtml()` - 22 edges
3. `init()` - 17 edges
4. `renderRecipeDetail()` - 16 edges
5. `get()` - 15 edges
6. `renderPlanner()` - 14 edges
7. `renderShopping()` - 14 edges
8. `scripts` - 13 edges
9. `loadRecipes()` - 12 edges
10. `init()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `openAddToPlannerModal()` --calls--> `getSettings()`  [EXTRACTED]
  js/add-to-planner.js → js/ui.js
- `renderRecipeDetail()` --calls--> `openAddToPlannerModal()`  [EXTRACTED]
  js/pages.js → js/add-to-planner.js
- `render()` --calls--> `openAddToPlannerModal()`  [EXTRACTED]
  js/recipes.js → js/add-to-planner.js
- `activeShoppingItems()` --calls--> `buildShoppingItemsFromPlanner()`  [EXTRACTED]
  js/dashboard.js → js/data-service.js
- `activeShoppingItems()` --calls--> `getIngredientById()`  [EXTRACTED]
  js/dashboard.js → js/data-service.js

## Import Cycles
- None detected.

## Communities (18 total, 5 thin omitted)

### Community 0 - "data-service.js"
Cohesion: 0.13
Nodes (38): aggregateShoppingItems(), AVAILABILITY_LABELS, buildShoppingItemsFromPlanner(), cache, CATEGORY_LABELS, COST_TIER_LABELS, costTier(), DIFFICULTY_LABELS (+30 more)

### Community 1 - "ui.js"
Cohesion: 0.18
Nodes (19): init(), initDataStatus(), initHeaderSearch(), initKeyboardShortcut(), registerServiceWorker(), linkHtml(), NAV_ITEMS, renderShellNav() (+11 more)

### Community 2 - "recipes.js"
Cohesion: 0.24
Nodes (16): filterRecipes(), sortRecipes(), totalMinutes(), getFavorites(), isFavorite(), toggleFavorite(), allRecipes, el() (+8 more)

### Community 3 - "scripts"
Cohesion: 0.06
Nodes (30): @axe-core/playwright, eslint, lighthouse, description, devDependencies, @axe-core/playwright, eslint, lighthouse (+22 more)

### Community 4 - "dashboard.js"
Cohesion: 0.28
Nodes (21): activeShoppingItems(), el(), init(), plannedSlots(), renderCommand(), renderOpsQueue(), renderPantryAlerts(), renderPrepFlow() (+13 more)

### Community 5 - "pages.js"
Cohesion: 0.50
Nodes (3): Deploy, Healthy Vietnamese Meal Prep, Run locally

### Community 6 - "storage.js"
Cohesion: 0.35
Nodes (11): renderPantry(), renderSettings(), clearAll(), exportAll(), fullKey(), get(), importAll(), KNOWN_KEYS (+3 more)

### Community 7 - "planner-store.js"
Cohesion: 0.36
Nodes (9): openAddToPlannerModal(), renderPlanner(), clearSlot(), copyDay(), createPlanner(), getPlanner(), loadSamplePlan(), savePlanner() (+1 more)

### Community 8 - "devDependencies"
Cohesion: 0.50
Nodes (3): entries, out, root

### Community 9 - "validate-json.mjs"
Cohesion: 0.33
Nodes (4): data, ingredientIds, jsonFiles, recipeIds

## Knowledge Gaps
- **50 isolated node(s):** `cache`, `DIFFICULTY_LABELS`, `SHOPPING_CATEGORY_BY_GROUP`, `FRACTION_SYMBOLS`, `allRecipes` (+45 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `icon()` connect `dashboard.js` to `data-service.js`, `ui.js`, `recipes.js`, `storage.js`, `planner-store.js`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Why does `escapeHtml()` connect `data-service.js` to `ui.js`, `recipes.js`, `dashboard.js`, `storage.js`, `planner-store.js`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **What connects `cache`, `DIFFICULTY_LABELS`, `SHOPPING_CATEGORY_BY_GROUP` to the rest of the system?**
  _50 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `data-service.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1254355400696864 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._