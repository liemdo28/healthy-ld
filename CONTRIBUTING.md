# Contributing

1. Install dependencies with `npm ci`.
2. Run the app with `npm run dev`; do not use `file://`.
3. Keep user data local-first and avoid new network dependencies unless documented.
4. Add or update tests for storage, planner, shopping, pantry, offline and accessibility changes.
5. Run `npm run test:ci` before pushing.

Content changes must pass `npm run validate:json` and follow `docs/CONTENT_GUIDE.md`.

For planner/content work, read `docs/MEAL_BUNDLE_MODEL.md`, `docs/PLANNER_MIGRATION_V3.md`, `docs/SAUCE_SYSTEM.md`, `docs/BROTH_SYSTEM.md` and `docs/NUTRITION_SCORING.md` first.

Do not duplicate cost, unit conversion, nutrition or score formulas. Use `js/domain/cost-engine.js` and `js/domain/nutrition-engine.js`.

After source changes, run `graphify update .`. Keep the tracked graph report and graph artifacts intentional, but do not commit temporary AST cache or dated backup snapshots unless they are explicitly needed for review.
