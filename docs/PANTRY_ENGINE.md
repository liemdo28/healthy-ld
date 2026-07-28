# Pantry Engine

Healthy LD now treats pantry stock as household inventory, not just a static checklist.

## Source of Truth

- Seed inventory lives in `data/pantry.json`.
- Browser-owned inventory is stored in localStorage under `pantry`.
- Purchase, meal-consumption, undo, waste, expiry, batch-production and batch-usage events are stored under `inventoryTransactions`.
- Sauce and broth prepared batches are stored separately as `sauceBatches` and `brothBatches`.

## Inventory Model

Inventory rows keep the legacy fields (`id`, `name`, `quantity`, `unit`, `minStock`, `storage`) and normalize into:

- `ingredientId`
- `displayName`
- `normalizedQuantity`
- `normalizedUnit`
- `storageLocation`
- `purchaseDate`
- `expiryDate`
- `minimumStock`
- `preferredStock`
- `batchId`

All stock calculations use canonical ingredient IDs and unit conversions from `data/ingredients.json`.

## Shopping Deduction

The planner still builds a full ingredient requirement from dinner and next-day lunch bundles. The pantry-aware shopping layer then:

1. Normalizes required quantity.
2. Excludes expired inventory by default.
3. Uses first-expiring matching stock first.
4. Writes `requiredQuantity`, `availablePantryQuantity`, `deductedQuantity`, `finalPurchaseQuantity`, `normalizedUnit`, `estimatedCost` and a pantry note onto each shopping row.
5. Lets the user mark an item as already owned.

When checked shopping rows are stocked in, the app merges compatible pantry rows and records purchase transactions.

## Sauce And Broth Batches

`prepareBatch()` creates sauce/broth inventory from the recipe definition yield and shelf-life rules. `consumeBatch()` deducts the first-expiring batch first and records `batch-usage` transactions.

Sauces default to refrigerator shelf life. Broths can use freezer shelf life when stored in the freezer.

## Safety Notes

The engine helps estimate pantry readiness; it is not food-safety authority. Expiry and storage hints remain conservative estimates. Users should discard food with off smell, visible spoilage, unsafe temperature history, or uncertain storage.
