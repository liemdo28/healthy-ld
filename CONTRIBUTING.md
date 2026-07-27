# Contributing

1. Install dependencies with `npm ci`.
2. Run the app with `npm run dev`; do not use `file://`.
3. Keep user data local-first and avoid new network dependencies unless documented.
4. Add or update tests for storage, planner, shopping, pantry, offline and accessibility changes.
5. Run `npm run test:ci` before pushing.

Content changes must pass `npm run validate:json` and follow `docs/CONTENT_GUIDE.md`.
