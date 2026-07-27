# Graph Report - .  (2026-07-27)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 178 nodes · 322 edges · 18 communities (13 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 2 edges (avg confidence: 0.5)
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
1. `render()` - 11 edges
2. `init()` - 11 edges
3. `scripts` - 11 edges
4. `icon()` - 10 edges
5. `el()` - 10 edges
6. `init()` - 10 edges
7. `init()` - 9 edges
8. `get()` - 9 edges
9. `loadJSON()` - 8 edges
10. `init()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `openAddToPlannerModal()` --calls--> `getSettings()`  [EXTRACTED]
  js/add-to-planner.js → js/ui.js
- `render()` --calls--> `openAddToPlannerModal()`  [EXTRACTED]
  js/recipes.js → js/add-to-planner.js
- `init()` --calls--> `loadRecipes()`  [EXTRACTED]
  js/recipes.js → js/data-service.js
- `init()` --calls--> `loadHealthTags()`  [EXTRACTED]
  js/recipes.js → js/data-service.js
- `render()` --calls--> `searchRecipes()`  [EXTRACTED]
  js/recipes.js → js/data-service.js

## Import Cycles
- None detected.

## Communities (18 total, 5 thin omitted)

### Community 0 - "data-service.js"
Cohesion: 0.10
Nodes (25): aggregateShoppingItems(), AVAILABILITY_LABELS, buildShoppingItemsFromPlanner(), cache, DIFFICULTY_LABELS, formatDateVi(), formatQuantity(), FRACTION_SYMBOLS (+17 more)

### Community 1 - "ui.js"
Cohesion: 0.16
Nodes (20): init(), initDataStatus(), initHeaderSearch(), initKeyboardShortcut(), registerServiceWorker(), linkHtml(), NAV_ITEMS, renderShellNav() (+12 more)

### Community 2 - "recipes.js"
Cohesion: 0.20
Nodes (17): CATEGORY_LABELS, COST_TIER_LABELS, costTier(), filterRecipes(), METHOD_LABELS, sortRecipes(), totalMinutes(), allRecipes (+9 more)

### Community 3 - "scripts"
Cohesion: 0.11
Nodes (17): description, license, name, private, scripts, audit:a11y, audit:lighthouse, dev (+9 more)

### Community 4 - "dashboard.js"
Cohesion: 0.37
Nodes (13): activeShoppingItems(), el(), init(), plannedSlots(), renderCommand(), renderOpsQueue(), renderPantryAlerts(), renderPrepFlow() (+5 more)

### Community 5 - "pages.js"
Cohesion: 0.30
Nodes (11): el(), init(), renderHealth(), renderIngredients(), renderPantry(), renderPlanner(), renderProgressPage(), renderRecipeDetail() (+3 more)

### Community 6 - "storage.js"
Cohesion: 0.32
Nodes (11): getFavorites(), isFavorite(), toggleFavorite(), clearAll(), exportAll(), fullKey(), get(), importAll() (+3 more)

### Community 7 - "planner-store.js"
Cohesion: 0.32
Nodes (9): openAddToPlannerModal(), addDaysISO(), clearSlot(), copyDay(), createPlanner(), getPlanner(), loadSamplePlan(), savePlanner() (+1 more)

### Community 8 - "devDependencies"
Cohesion: 0.18
Nodes (11): @axe-core/playwright, eslint, lighthouse, devDependencies, @axe-core/playwright, eslint, lighthouse, @playwright/test (+3 more)

### Community 9 - "validate-json.mjs"
Cohesion: 0.33
Nodes (4): data, ingredientIds, jsonFiles, recipeIds

## Knowledge Gaps
- **47 isolated node(s):** `cache`, `INGREDIENT_GROUP_LABELS`, `DIFFICULTY_LABELS`, `AVAILABILITY_LABELS`, `SHOPPING_CATEGORY_BY_GROUP` (+42 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `icon()` connect `ui.js` to `recipes.js`, `planner-store.js`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `scripts`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **What connects `cache`, `INGREDIENT_GROUP_LABELS`, `DIFFICULTY_LABELS` to the rest of the system?**
  _47 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `data-service.js` be split into smaller, more focused modules?**
  _Cohesion score 0.0967741935483871 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._