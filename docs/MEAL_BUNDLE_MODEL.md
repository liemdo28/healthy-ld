# Meal Bundle Model

Healthy LD Kitchen OS treats lunch and dinner as complete Vietnamese meals, not as a single recipe.

A complete meal bundle must contain:

- `main`: protein dish, usually a recipe reference.
- `vegetable`: cooked vegetable, salad with storage rules, or a recipe reference.
- `soup`: soup component or soup recipe.
- `carb`: rice or another approved carbohydrate.

Optional components are `fruit` and `side`.

Planner slots keep the existing keys (`breakfast`, `lunch`, `dinner`, `snack`, `lunchNextDay`) but dinner and lunch-style slots should reference `mealBundleId`.

Default bundle servings are `4` for the default family profile.
