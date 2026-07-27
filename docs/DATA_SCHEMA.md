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
- `storageTips`
- `substitutions`
- `allergens`

## Import Payload

Supported root keys:

- `dataVersion`, `schemaVersion`, `appVersion`, `exportedAt`
- `settings`, `favorites`, `planner`, `shopping`, `pantry`, `progress`

Unsupported future `dataVersion` values are rejected.
