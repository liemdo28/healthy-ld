# Nutrition Scoring

Nutrition values are estimates per serving. They are not medical claims.

Required fields:

- caloriesKcal
- proteinG
- carbohydratesG
- fatG
- saturatedFatG
- fiberG
- sodiumMg

Ingredient nutrition is stored on each ingredient as `nutritionPer100gEstimate`.
Recipe nutrition is calculated from recipe ingredients plus seasonings, scaled
by `baseServings`. Meal bundle nutrition is calculated from:

- scaled recipe ingredients and seasonings
- complete simple component ingredients and seasonings
- sauce ingredients scaled by `requirement.quantity / sauce.batchYield.quantity`
- broth batch ingredients scaled by `requirement.quantity / broth.totalYield.quantity`
- rice or approved carbohydrate component ingredients

All calculated nutrition objects must set `isEstimate: true`.

`js/domain/nutrition-engine.js` is the single implementation for nutrition and score calculations. It uses `data/ingredients.json` as the canonical nutrition database and delegates unit conversion to `js/domain/cost-engine.js`. Repair scripts, validators and future UI should import the engine rather than duplicating formulas.

Scores are deterministic product signals generated from the calculated bundle
nutrition and component methods:

- `heartHealthyScore`: improves with lower saturated fat, adequate fiber and controlled sodium.
- `fattyLiverFriendlyScore`: improves with lean protein, vegetables, fiber and moderate energy density.
- `mealPrepScore`: improves when food stores and reheats well.
- `lunchFriendlyScore`: improves when components can be cooled, packed and reheated safely.
- `familyFriendlyScore`: improves when ingredients are common, mild and practical for four people.

Current formulas:

```text
heartHealthyScore =
  clamp(55, 95, 92 - saturatedFatG * 3 - max(0, sodiumMg - 700) / 70 + fiberG * 1.2)

fattyLiverFriendlyScore =
  clamp(55, 95, 88 + proteinG * 0.2 + fiberG - fatG * 0.8 - max(0, caloriesKcal - 620) / 20)

mealPrepScore =
  clamp(40, 95, 70 + lunchBonus + braiseOrStewBonus - saladPenalty)

lunchFriendlyScore =
  clamp(35, 95, mealPrepScore + lunchSlotBonus - saladPenalty)

familyFriendlyScore =
  clamp(60, 95, 88 - saladMethodPenalty - stirFryMethodPenalty)
```

Where:

- `lunchBonus` is 14 for `tomorrowLunch`, otherwise 0.
- `braiseOrStewBonus` is 8 when the main recipe uses `kho` or `ham`, otherwise 0.
- `saladPenalty` is 12 for meal prep and 8 for lunch friendliness when a bundle contains salad or raw mixed vegetables.
- `lunchSlotBonus` is 4 for `tomorrowLunch`, otherwise -6.
- `saladMethodPenalty` is 3 when a recipe method is `salad`.
- `stirFryMethodPenalty` is 1 when a recipe method is `xao`.

Example explanation:

“Điểm hỗ trợ tim mạch cao nhờ ít chất béo bão hòa và có rau, nhưng cần kiểm soát lượng nước mắm.”
