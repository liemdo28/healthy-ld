# Planner Engine

Healthy LD planner generation is local-first and deterministic. It does not call an external AI API.

## Plan Types

- `canonical-owner`: protected owner-authored content. `mau-7-ngay` is the canonical owner menu.
- `curated`: maintained sample plans such as `mau-14-ngay` and `mau-30-ngay`.
- `generated`: offline planner output from `js/domain/planner-engine.js`.
- `customized`: user-created or user-edited copies.

Protected plans are never mutated by generation. Loading a protected sample creates an editable copy.

## Engine Inputs

The planner accepts duration, servings, health priorities, budget targets, pantry mode, expiry window, cooking workload, preferred proteins, excluded ingredients, allergies, preferred/excluded methods, and locked days.

Hard constraints reject a bundle. Examples: excluded ingredients, allergies, strict budget cap, missing complete meal components, missing main recipe, excluded methods, and invalid generated references.

Soft preferences score a bundle. Examples: pantry usage, use-soon expiry coverage, lower cost, higher protein, higher fiber, lower saturated fat/sodium, reheating suitability, cooking workload, and family suitability.

## Presets

Implemented presets:

- Balanced family
- Weight-management support
- Higher protein
- Higher fiber
- Lower sodium
- Heart-friendly planning
- Fatty-liver-friendly planning
- Pantry-first
- Expiry-first
- Budget-first

These are planning preferences, not medical diagnosis or treatment.

## Scoring

Each bundle receives explainable sub-scores:

- pantry utilization
- expiry utilization
- budget fit
- protein rotation
- vegetable diversity
- soup diversity
- cooking-method diversity
- nutrition fit
- reheating suitability
- kitchen workload
- family suitability

Plans are generated as paired kitchen sessions: dinner tonight plus tomorrow's lunch. Locked days are preserved during regeneration, and rejected bundles are excluded.
