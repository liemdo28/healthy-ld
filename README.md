# Healthy LD Kitchen OS

Healthy LD is a static, local-first Vietnamese Kitchen OS for meal prep: recipe library, recipe detail, weekly planner, shopping list, pantry tracking, health tags, kitchen reference, settings, and safe export/import.

Live production: https://healthy-ld.pages.dev

## Screenshots

Screenshots are generated during release smoke checks and should be attached to release notes. Until then, use the live production URL above as the canonical visual preview.

## Features

- Vietnamese recipe search with diacritic-insensitive matching.
- Recipe cards and detail pages with AI-generated cartoon illustrations.
- 7/14 day planner with complete dinner and next-day lunch meal bundles for a default family of 4.
- Shopping list generated from every meal component, sauce and broth requirement, then persisted locally.
- Pantry quantity tracking with low-stock states.
- Local-only settings, favorites, export/import and clear-data controls.
- Offline-capable PWA with service worker cache strategies for shell, JSON and assets.
- Playwright E2E, axe accessibility, offline test, Lighthouse script and GitHub Actions CI.

## Tech Stack

- Static HTML/CSS/ES modules.
- Vite dev server for local development.
- localStorage for user data.
- Service Worker for offline support.
- Playwright, axe-core, Node test runner, ESLint and Lighthouse.
- Cloudflare Pages for hosting.

## Project Structure

```text
assets/                 PWA icons and recipe illustrations
css/                    Design system, layout, page and responsive CSS
data/                   Static recipe, ingredient, pantry and reference JSON
docs/                   Architecture, schema, deployment and release docs
js/                     App shell, data layer, storage, planner and page modules
js/domain/              Shared cost, unit conversion, nutrition and scoring engines
scripts/                Build/deploy packaging helpers
tests/                  Unit, E2E, accessibility, offline and validation tests
.github/workflows/      CI quality gate
```

## Requirements

- Node.js 24 recommended. CI uses Node 24.
- npm.
- Playwright browsers for E2E: `npx playwright install`.

## Install

```bash
npm ci
```

Do not open `index.html` with `file://`; the app loads JSON with `fetch()` and needs a local server.

## Local Development

```bash
npm run dev
```

Open http://127.0.0.1:8080.

## Build And Preview

```bash
npm run build
npx serve dist-pages
```

The production bundle is `dist-pages/`.

## Tests

```bash
npm run validate:json
npm run validate:links
npm run lint
npm run test:unit
npm run test:e2e
npm run test:accessibility
npm run test:offline
npm run lighthouse
npm run test:ci
```

## Deployment

Cloudflare Pages:

- Build command: `npm run build`
- Output directory: `dist-pages`
- Node version: `24`

Direct Wrangler deploy:

```bash
npm run deploy:cloudflare
```

Headers and redirects are copied from `_headers` and `_redirects` into `dist-pages`.

## Data Model

Primary JSON files live in `data/`:

- `recipes.json`: recipes, ingredients, steps, storage, image and tags.
- `ingredients.json`: ingredient catalog, aliases, storage notes and substitutions.
- `meal-plans.json`: sample planner templates.
- `meal-bundles.json`: complete Vietnamese meals with main protein, vegetable, soup and rice/carb.
- `sauces.json`: reusable sauce batches, shelf life, sodium notes and recipe compatibility.
- `broths.json`: reusable broth batches, cube size, storage life and substitution rules.
- `pantry.json`: default pantry seed.
- `health-tags.json`: health and meal-prep tag definitions.

See `docs/DATA_SCHEMA.md`, `docs/MEAL_BUNDLE_MODEL.md`, `docs/SAUCE_SYSTEM.md`, `docs/BROTH_SYSTEM.md` and `docs/NUTRITION_SCORING.md` for contribution rules.

Cost, unit conversion, nutrition and scoring logic lives in `js/domain/`. Content repair scripts and validators import those engines so recipe, bundle, shopping and future UI calculations share the same source of truth.

## Adding Content

- Add ingredients before referencing them in a recipe.
- Recipe IDs and slugs must be unique lowercase kebab-case.
- Recipe images must point to an existing file under `assets/illustrations/`.
- Run `npm run validate:json` after every content change.
- Lunch and dinner content must be a complete meal bundle. Do not treat a salad, soup or protein recipe alone as a full lunch/dinner.

## Import/Export And Privacy

User data stays in the browser localStorage. Export creates a JSON backup with app/schema/data versions. Import validates the whole file before writing and rolls back if writing fails. See `PRIVACY.md`.

## Offline Behavior

The service worker caches the app shell, static assets and JSON data separately. Navigation can fall back to cached pages; JSON and image requests never fall back to HTML.

## Browser Support

The CI matrix covers Desktop Chromium, Mobile Chrome emulation and WebKit. The app is designed for modern evergreen browsers with ES module and service worker support.

## Known Limitations

- Nutrition and cost values are estimates, not medical advice.
- Cloud sync and multi-device merge are not implemented.
- Recipe detail “add to planner” preserves old single-recipe behavior as a visible incomplete legacy meal. Complete dinner/lunch planning should use meal bundles in the planner.

## Content Disclaimer

Healthy LD provides general cooking and meal-prep information. It does not diagnose, treat or guarantee health outcomes. People with allergies, medical conditions or special diets should verify ingredients and consult a qualified professional.

## Contributing

Read `CONTRIBUTING.md`, `docs/CONTENT_GUIDE.md` and `docs/RELEASE_CHECKLIST.md` before changing content or release code.
