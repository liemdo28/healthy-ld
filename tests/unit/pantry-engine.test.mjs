import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPantryDeductionToShopping,
  calculateShortage,
  consumeBatch,
  deductInventory,
  mergeInventory,
  normalizeInventoryItem,
  prepareBatch,
  restoreInventory,
  validateInventory,
} from "../../js/domain/pantry-engine.js";

const ingredients = [
  {
    id: "gao-lut",
    name: "Gạo lứt",
    priceRef: { amount: 35000, unit: "kg", currency: "VND", isEstimate: true },
    unitConversions: { g: { grams: 1 }, kg: { grams: 1000 } },
  },
  {
    id: "nuoc-mam",
    name: "Nước mắm",
    priceRef: { amount: 60000, unit: "chai-500ml", currency: "VND", isEstimate: true, sizeMl: 500 },
    unitConversions: { ml: { ml: 1, grams: 1 }, bottle: { ml: 500, grams: 500 } },
  },
  {
    id: "sot-gung-hanh",
    name: "Sốt gừng hành",
    priceRef: { amount: 0, unit: "ml", currency: "VND", isEstimate: true },
    unitConversions: { ml: { ml: 1, grams: 1 } },
  },
];

test("normalizes legacy pantry fields into inventory fields", () => {
  const item = normalizeInventoryItem({ id: "gao-lut", name: "Gạo lứt", quantity: 1.5, unit: "kg", minStock: 500, storage: "Kệ khô", lastUpdated: "2026-07-20" }, ingredients, "2026-07-28");
  assert.equal(item.ingredientId, "gao-lut");
  assert.equal(item.normalizedQuantity, 1500);
  assert.equal(item.normalizedUnit, "g");
  assert.equal(item.minimumStock, 500);
});

test("calculates partial shopping shortage after pantry deduction", () => {
  const shortage = calculateShortage({ ingredientId: "gao-lut", name: "Gạo lứt", quantity: 800, unit: "g" }, [{ id: "rice-a", ingredientId: "gao-lut", name: "Gạo lứt", quantity: 0.5, unit: "kg", expiryDate: "2026-08-01" }], ingredients, { now: "2026-07-28" });
  assert.equal(shortage.requiredQuantity, 800);
  assert.equal(shortage.availableQuantity, 500);
  assert.equal(shortage.finalPurchaseQuantity, 300);
});

test("excludes expired stock from availability", () => {
  const shortage = calculateShortage({ ingredientId: "gao-lut", name: "Gạo lứt", quantity: 500, unit: "g" }, [{ id: "old-rice", ingredientId: "gao-lut", name: "Gạo lứt", quantity: 2, unit: "kg", expiryDate: "2026-07-01" }], ingredients, { now: "2026-07-28" });
  assert.equal(shortage.availableQuantity, 0);
  assert.equal(shortage.finalPurchaseQuantity, 500);
});

test("uses first-expiring stock first and supports undo", () => {
  const inventory = [
    { id: "rice-new", ingredientId: "gao-lut", name: "Gạo lứt", quantity: 1000, unit: "g", expiryDate: "2026-09-01" },
    { id: "rice-old", ingredientId: "gao-lut", name: "Gạo lứt", quantity: 400, unit: "g", expiryDate: "2026-08-01" },
  ];
  const result = deductInventory(inventory, [{ ingredientId: "gao-lut", name: "Gạo lứt", quantity: 600, unit: "g" }], ingredients, { now: "2026-07-28" });
  assert.equal(result.transactions[0].pantryItemId, "rice-old");
  assert.equal(result.inventory.find((item) => item.id === "rice-old").normalizedQuantity, 0);
  assert.equal(result.inventory.find((item) => item.id === "rice-new").normalizedQuantity, 800);
  const restored = restoreInventory(result.inventory, result.transactions, ingredients);
  assert.equal(restored.inventory.find((item) => item.id === "rice-old").normalizedQuantity, 400);
  assert.equal(restored.inventory.find((item) => item.id === "rice-new").normalizedQuantity, 1000);
});

test("rejects inventory with unknown ingredient ids", () => {
  assert.throws(() => validateInventory([{ id: "mystery", name: "Mystery", quantity: 1, unit: "kg" }], ingredients), /tham chiếu nguyên liệu không tồn tại/);
});

test("merges compatible purchased stock", () => {
  const merged = mergeInventory(
    [{ id: "rice-a", ingredientId: "gao-lut", name: "Gạo lứt", quantity: 500, unit: "g", storageLocation: "pantry", expiryDate: "2026-12-01" }],
    [{ id: "rice-b", ingredientId: "gao-lut", name: "Gạo lứt", quantity: 0.5, unit: "kg", storageLocation: "pantry", expiryDate: "2026-12-01" }],
    ingredients
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].normalizedQuantity, 1000);
});

test("enriches shopping rows with pantry deduction and estimated purchase cost", () => {
  const rows = applyPantryDeductionToShopping(
    [{ ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 150, unit: "ml" }],
    [{ id: "fish-sauce", ingredientId: "nuoc-mam", name: "Nước mắm", quantity: 100, unit: "ml" }],
    ingredients,
    { now: "2026-07-28" }
  );
  assert.equal(rows[0].deductedQuantity, 100);
  assert.equal(rows[0].finalPurchaseQuantity, 50);
  assert.equal(rows[0].estimatedCost.amount, 6000);
});

test("prepares and consumes sauce and broth batches", () => {
  const sauce = { id: "sot-gung-hanh", batchYield: { quantity: 360, unit: "ml" }, refrigeratorShelfLifeDays: 5 };
  const broth = { id: "chicken-broth", totalYield: { quantity: 1600, unit: "ml" }, freezerLifeDays: 30 };
  const sauceBatch = prepareBatch("sauce", sauce, { preparedAt: "2026-07-28" });
  const brothBatch = prepareBatch("broth", broth, { preparedAt: "2026-07-28", storageLocation: "freezer" });
  assert.equal(sauceBatch.expiryDate, "2026-08-02");
  assert.equal(brothBatch.expiryDate, "2026-08-27");
  const usedSauce = consumeBatch([sauceBatch], { sauceId: "sot-gung-hanh", quantity: 120 }, "sauce");
  const usedBroth = consumeBatch([brothBatch], { brothId: "chicken-broth", quantity: 500 }, "broth");
  assert.equal(usedSauce.batches[0].remainingQuantity, 240);
  assert.equal(usedBroth.batches[0].remainingQuantity, 1100);
  assert.equal(usedSauce.transactions[0].type, "batch-usage");
});
