# Adaptive Household Intelligence V3

Healthy LD V3 keeps the existing planner engine as the single recommendation engine. The adaptive layer only prepares deterministic inputs for it.

## Data Flow

1. Household profiles and feedback events are stored in localStorage and validated by `js/storage.js`.
2. `buildLearningState()` turns behavior into:
   - hard constraints: allergies and excluded ingredients
   - soft preferences: named weight deltas
   - rejected bundle IDs after repeated negative feedback
   - natural-language explanations
3. `applyLearningToPlannerInput()` merges those changes into the selected planner preset.
4. `generatePlan()` still performs ranking, constraints, deterministic tie-breaking, pantry/expiry/budget/nutrition scoring, and plan explanations.
5. `summarizeHouseholdAnalytics()` summarizes feedback, waste, cost forecast, and diversity from the same plan and transaction data.

## Hard Constraints

- Allergy ingredient IDs are copied into planner `constraints.allergies` and `constraints.excludedIngredients`.
- A bundle with a repeated negative pattern reaches `rejectedBundleIds` only after the named threshold in `LEARNING_SCORE_TARGETS`.
- Locked plan days are passed through `lockedDays` when adapting the remaining plan.

## Soft Preferences

Soft changes are explicit weight deltas. They never replace the planner preset wholesale.

- Liked meals increase `familySuitability`.
- Waste increases `expiryUtilization` and `reheatingSuitability`.
- Skipped meals increase `kitchenWorkload`.

All deltas are capped by `LEARNING_SCORE_TARGETS.maxWeightDelta`.

## Determinism

With the same pantry, profiles, feedback events, preset, and dates, V3 returns the same learning state, adjusted planner input, and adapted plan. Tests cover this directly.

## Closed-Loop Validation

- A single feedback event can only move a score by its named boost and is still capped by `maxWeightDelta`.
- Feedback older than 30 days decays; feedback older than 90 days has only limited residual influence.
- Removing feedback and household profiles removes the learning signature and returns planner output to the baseline deterministic result.
- Profile/feedback changes create a learning state signature; pantry changes add a pantry signature at plan generation time.
- Analytics count meal success by unique meal attempt so cooked+liked and skipped+waste do not double-count the same meal.
- Analytics use `null` plus `insufficient-data` when there is no observation, and reserve `0` for observed zero values.

## Current Product Surface

- Planner page: generated plans include learning explanations when feedback/profile data exists.
- Progress page: user can record cooked, liked, skipped, and waste feedback against meals in the current planner.
- Settings page: user can store a household profile with servings, allergies, and health goals.

## Open Boundaries

- There is no probabilistic model training or remote LLM dependency.
- Health goals are stored and exported, but only allergy constraints and behavior-derived weights currently affect recommendations.
- Long-term analytics are deterministic summaries, not forecasts trained on multi-month real data.
