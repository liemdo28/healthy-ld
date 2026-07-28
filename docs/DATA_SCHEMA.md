# Data Schema

## Recipe

Required:

- `id`, `slug`, `name`, `description`
- `category`, `cookingMethods`
- `baseServings`, `prepMinutes`, `cookMinutes`
- `estimatedCost`
- `ingredients`, `seasonings`, `steps`
- `storage`, `reheating`, `freezing`
- `healthTags`, `mealPrepTags`, `mealPrepScore`
- `image`, `status`

IDs and slugs must be unique. Ingredient references must exist in `data/ingredients.json`.

## Ingredient

Required:

- `id`, `name`, `group`
- `aliases`
- `priceRef`
- `unitConversions`
- `nutritionPer100gEstimate`
- `storageTips`
- `substitutions`
- `allergens`

`priceRef` is the commercial price source. Supported units include `kg`, `g`, `ml`, `l`, `mieng`, `hop`, `qua`, `bo` and bottle forms such as `chai-500ml`.

`unitConversions` is the ingredient-specific conversion source used by `js/domain/cost-engine.js` and `js/domain/nutrition-engine.js`.

Examples:

```json
{
  "unitConversions": {
    "egg": { "grams": 55, "aliases": ["quả", "qua"] },
    "bottle": { "ml": 500, "aliases": ["chai"] }
  }
}
```

Use exact commercial units when possible: eggs price per egg, tofu price per piece or box, sauces price per bottle and leafy vegetables price per bunch. Generic fallbacks exist only for older content that has not yet declared ingredient-specific conversions.

## Import Payload

Supported root keys:

- `dataVersion`, `schemaVersion`, `appVersion`, `exportedAt`
- `settings`, `favorites`, `planner`, `shopping`, `pantry`, `progress`

Unsupported future `dataVersion` values are rejected.

## Meal Bundle

Required for lunch and dinner:

- `id`, `name`, `servings`
- `components.main`
- `components.vegetable`
- `components.soup`
- `components.carb`
- `nutritionSummary` with `isEstimate: true`
- `scores`
- `storage`, `reheating`

Default servings for sample bundles is `4`.

Planner slots should use:

```json
{ "type": "mealBundle", "mealBundleId": "day-1-dinner", "servings": 4 }
```

Legacy single-recipe slots are migrated to incomplete meals and must show a user-facing warning.

See `MEAL_BUNDLE_MODEL.md` and `PLANNER_MIGRATION_V3.md`.

## Sauce And Broth

Sauces live in `data/sauces.json`; broths live in `data/broths.json`.

Meal bundles may reference `sauceRequirements` and `brothRequirements`. The shopping builder includes these quantities with the rest of the meal components.
