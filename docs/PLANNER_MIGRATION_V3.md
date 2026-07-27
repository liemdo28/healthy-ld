# Planner Migration V3

Schema v3 introduces complete meal bundles.

Old v2 slots shaped like:

```json
{ "recipeId": "ca-basa-kho-tieu", "servings": 2 }
```

are migrated into a legacy incomplete meal:

```json
{
  "type": "legacyRecipe",
  "version": 2,
  "servings": 2,
  "mainRecipeId": "ca-basa-kho-tieu",
  "vegetableRecipeId": null,
  "soupRecipeId": null,
  "carb": null,
  "isIncomplete": true
}
```

The UI shows a non-blocking warning so users can complete the meal without data loss.

Planner date invariants:

- `days.length === durationDays`
- first day equals `startDate`
- dates are continuous
- dates are unique
- duration is 1-60 days
