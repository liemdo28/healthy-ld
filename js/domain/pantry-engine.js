import { estimateCost, gramsFor, normalizeUnit, priceReferenceAmount } from "./cost-engine.js";

export const STORAGE_LOCATIONS = ["pantry", "refrigerator", "freezer", "countertop", "spice-cabinet", "other"];
export const TRANSACTION_TYPES = ["purchase", "manual-addition", "meal-consumption", "waste", "expired", "adjustment", "undo", "batch-production", "batch-usage"];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function byId(ingredients) {
  return ingredients instanceof Map ? ingredients : new Map(Object.entries(Array.isArray(ingredients) ? Object.fromEntries(ingredients.map((item) => [item.id, item])) : ingredients || {}));
}

function normalizedAmount(item, ingredient) {
  const unit = normalizeUnit(item.unit, ingredient);
  const grams = gramsFor(item, ingredient);
  if (["ml", "l", "bottle"].includes(unit)) return { quantity: grams, unit: "ml" };
  if (["piece", "box", "fruit", "egg", "bunch", "package"].includes(unit) && item.quantity != null) {
    return { quantity: item.quantity, unit };
  }
  return { quantity: grams, unit: "g" };
}

function transactionId(type, ingredientId, timestamp = new Date().toISOString()) {
  return `${type}-${ingredientId}-${timestamp.replace(/[^0-9]/g, "")}-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeInventoryItem(item, ingredients, now = todayISO()) {
  const ingredient = byId(ingredients).get(item.ingredientId || item.id);
  const ingredientId = item.ingredientId || item.id;
  const normalized = normalizedAmount(item, ingredient);
  const purchaseDate = item.purchaseDate || item.lastUpdated || now;
  const storageLocation = item.storageLocation || (/ngăn mát|tủ lạnh/i.test(item.storage || "") ? "refrigerator" : "pantry");
  return {
    id: item.id || `${ingredientId}-${purchaseDate}`,
    ingredientId,
    displayName: item.displayName || item.name || ingredient?.name || ingredientId,
    quantity: item.quantity ?? 0,
    unit: item.unit || normalized.unit,
    normalizedQuantity: Math.round(normalized.quantity * 100) / 100,
    normalizedUnit: normalized.unit,
    storageLocation: STORAGE_LOCATIONS.includes(storageLocation) ? storageLocation : "other",
    purchaseDate,
    openedDate: item.openedDate || null,
    expiryDate: item.expiryDate || (item.shelfLifeDays ? addDays(purchaseDate, item.shelfLifeDays) : null),
    bestBeforeDate: item.bestBeforeDate || null,
    minimumStock: item.minimumStock ?? item.minStock ?? 0,
    preferredStock: item.preferredStock ?? item.minimumStock ?? item.minStock ?? 0,
    isOpened: Boolean(item.isOpened || item.openedDate),
    isFrozen: Boolean(item.isFrozen || storageLocation === "freezer"),
    isHomemade: Boolean(item.isHomemade),
    batchId: item.batchId || null,
    notes: item.notes || item.storage || "",
    lastUpdatedAt: item.lastUpdatedAt || new Date().toISOString(),
  };
}

export function addDays(dateStr, days) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isExpired(item, now = todayISO()) {
  return Boolean(item.expiryDate && item.expiryDate < now);
}

export function calculateAvailableQuantity(inventory = [], requirement, ingredients, options = {}) {
  const ingredient = byId(ingredients).get(requirement.ingredientId);
  const required = normalizedAmount(requirement, ingredient);
  return inventory
    .map((item) => normalizeInventoryItem(item, ingredients, options.now))
    .filter((item) => item.ingredientId === requirement.ingredientId && item.normalizedUnit === required.unit)
    .filter((item) => options.includeExpired || !isExpired(item, options.now))
    .sort((a, b) => String(a.expiryDate || "9999-12-31").localeCompare(String(b.expiryDate || "9999-12-31")))
    .reduce((sum, item) => sum + item.normalizedQuantity, 0);
}

export function calculateRequiredQuantity(requirement, ingredients) {
  return normalizedAmount(requirement, byId(ingredients).get(requirement.ingredientId));
}

export function calculateShortage(requirement, inventory, ingredients, options = {}) {
  const required = calculateRequiredQuantity(requirement, ingredients);
  const available = calculateAvailableQuantity(inventory, requirement, ingredients, options);
  const deducted = Math.min(required.quantity, available);
  return {
    ingredientId: requirement.ingredientId,
    name: requirement.name,
    requiredQuantity: required.quantity,
    availableQuantity: Math.round(available * 100) / 100,
    deductedQuantity: Math.round(deducted * 100) / 100,
    finalPurchaseQuantity: Math.round(Math.max(0, required.quantity - deducted) * 100) / 100,
    normalizedUnit: required.unit,
    unit: requirement.unit,
  };
}

export function deductInventory(inventory = [], requirements = [], ingredients, options = {}) {
  let next = inventory.map((item) => normalizeInventoryItem(item, ingredients, options.now));
  const transactions = [];
  const deductions = [];
  const shortages = [];
  for (const requirement of requirements) {
    const required = calculateRequiredQuantity(requirement, ingredients);
    let remaining = required.quantity;
    const candidates = next
      .filter((item) => item.ingredientId === requirement.ingredientId && item.normalizedUnit === required.unit && !isExpired(item, options.now))
      .sort((a, b) => String(a.expiryDate || "9999-12-31").localeCompare(String(b.expiryDate || "9999-12-31")));
    for (const item of candidates) {
      if (remaining <= 0) break;
      const used = Math.min(item.normalizedQuantity, remaining);
      item.normalizedQuantity = Math.round((item.normalizedQuantity - used) * 100) / 100;
      item.quantity = Math.round((item.quantity * (item.normalizedQuantity / Math.max(item.normalizedQuantity + used, 1))) * 100) / 100;
      remaining = Math.round((remaining - used) * 100) / 100;
      const tx = createTransaction({
        type: options.type || "meal-consumption",
        ingredientId: item.ingredientId,
        pantryItemId: item.id,
        quantity: used,
        unit: required.unit,
        normalizedQuantity: used,
        sourceType: options.sourceType || "meal-bundle",
        sourceId: options.sourceId || requirement.sourceMealIds?.[0] || requirement.sourceRecipeIds?.[0] || null,
        notes: options.notes || "Khấu trừ từ kế hoạch nấu ăn",
      });
      transactions.push(tx);
      deductions.push({ ...tx, displayName: item.displayName });
    }
    if (remaining > 0) shortages.push({ ...requirement, quantity: remaining, unit: required.unit });
  }
  return { inventory: next, transactions, deductions, shortages };
}

export function restoreInventory(inventory = [], transactions = [], ingredients) {
  const next = inventory.map((item) => normalizeInventoryItem(item, ingredients));
  const undoTransactions = [];
  for (const tx of transactions) {
    const item = next.find((candidate) => candidate.id === tx.pantryItemId);
    if (!item) continue;
    item.normalizedQuantity = Math.round((item.normalizedQuantity + tx.normalizedQuantity) * 100) / 100;
    item.quantity = item.normalizedQuantity;
    item.unit = item.normalizedUnit;
    item.lastUpdatedAt = new Date().toISOString();
    undoTransactions.push(createTransaction({ ...tx, type: "undo", notes: `Hoàn tác ${tx.id}` }));
  }
  return { inventory: next, transactions: undoTransactions };
}

export function mergeInventory(inventory = [], additions = [], ingredients) {
  const next = inventory.map((item) => normalizeInventoryItem(item, ingredients));
  for (const addition of additions) {
    const normalized = normalizeInventoryItem(addition, ingredients);
    const match = next.find((item) => item.ingredientId === normalized.ingredientId && item.normalizedUnit === normalized.normalizedUnit && item.storageLocation === normalized.storageLocation && item.expiryDate === normalized.expiryDate);
    if (match) {
      match.normalizedQuantity = Math.round((match.normalizedQuantity + normalized.normalizedQuantity) * 100) / 100;
      match.quantity = match.normalizedQuantity;
      match.unit = match.normalizedUnit;
      match.lastUpdatedAt = new Date().toISOString();
    } else {
      next.push(normalized);
    }
  }
  return next;
}

export function validateInventory(inventory = [], ingredients) {
  const ids = new Set();
  const ingredientIds = new Set(Array.from(byId(ingredients).keys()));
  return inventory.map((raw, index) => {
    const item = normalizeInventoryItem(raw, ingredients);
    if (ids.has(item.id)) throw new Error(`Pantry[${index}] trùng id ${item.id}`);
    ids.add(item.id);
    if (!ingredientIds.has(item.ingredientId)) throw new Error(`Pantry[${index}] tham chiếu nguyên liệu không tồn tại ${item.ingredientId}`);
    if (!Number.isFinite(item.normalizedQuantity) || item.normalizedQuantity < 0) throw new Error(`Pantry[${index}] số lượng không hợp lệ`);
    if (item.expiryDate && item.purchaseDate && item.expiryDate < item.purchaseDate) throw new Error(`Pantry[${index}] hạn dùng trước ngày mua`);
    return item;
  });
}

export function findExpiringItems(inventory = [], ingredients, now = todayISO(), days = 7) {
  const end = addDays(now, days);
  return inventory
    .map((item) => normalizeInventoryItem(item, ingredients, now))
    .filter((item) => item.expiryDate && item.expiryDate <= end)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}

export function findLowStockItems(inventory = [], ingredients) {
  return inventory
    .map((item) => normalizeInventoryItem(item, ingredients))
    .filter((item) => item.normalizedQuantity <= (item.minimumStock || 0));
}

export function createTransaction(input) {
  if (!TRANSACTION_TYPES.includes(input.type)) throw new Error(`Unsupported transaction type: ${input.type}`);
  const timestamp = input.timestamp || new Date().toISOString();
  return {
    id: input.id || transactionId(input.type, input.ingredientId, timestamp),
    ingredientId: input.ingredientId,
    pantryItemId: input.pantryItemId || null,
    type: input.type,
    quantity: input.quantity,
    unit: input.unit,
    normalizedQuantity: input.normalizedQuantity ?? input.quantity,
    timestamp,
    sourceType: input.sourceType || "manual-action",
    sourceId: input.sourceId || null,
    notes: input.notes || "",
  };
}

export function applyPantryDeductionToShopping(items = [], pantry = [], ingredients, options = {}) {
  return items.map((item) => {
    const shortage = calculateShortage(item, pantry, ingredients, options);
    const ingredient = byId(ingredients).get(item.ingredientId);
    const cost = estimateCost([{ ...item, quantity: shortage.finalPurchaseQuantity, unit: shortage.normalizedUnit }], ingredients);
    return {
      ...item,
      requiredQuantity: shortage.requiredQuantity,
      availablePantryQuantity: shortage.availableQuantity,
      deductedQuantity: shortage.deductedQuantity,
      finalPurchaseQuantity: shortage.finalPurchaseQuantity,
      normalizedUnit: shortage.normalizedUnit,
      estimatedCost: cost,
      pantryDeductionNote: shortage.deductedQuantity
        ? `Đã trừ ${shortage.deductedQuantity} ${shortage.normalizedUnit} từ pantry.`
        : "Không có tồn kho phù hợp hoặc tồn kho đã hết hạn.",
      unitPriceEstimate: ingredient?.priceRef ? priceReferenceAmount({ ...item, quantity: shortage.finalPurchaseQuantity, unit: shortage.normalizedUnit }, ingredient) * ingredient.priceRef.amount : 0,
    };
  });
}

export function prepareBatch(kind, definition, options = {}) {
  const shelfLifeDays = kind === "broth" && options.storageLocation === "freezer" ? definition.freezerLifeDays : definition.refrigeratorShelfLifeDays || definition.refrigeratorLifeDays || 3;
  const yieldAmount = kind === "broth" ? definition.totalYield : definition.batchYield;
  const preparedAt = options.preparedAt || todayISO();
  return {
    batchId: options.batchId || `${kind}-${definition.id}-${preparedAt.replace(/-/g, "")}`,
    [`${kind}Id`]: definition.id,
    preparedAt,
    openedAt: options.openedAt || null,
    expiryDate: options.expiryDate || addDays(preparedAt, shelfLifeDays),
    initialYield: { ...yieldAmount },
    remainingQuantity: options.remainingQuantity ?? yieldAmount.quantity,
    unit: yieldAmount.unit,
    storageLocation: options.storageLocation || "refrigerator",
    notes: options.notes || definition.storageMethod || "Ước tính hạn dùng, kiểm tra cảm quan trước khi dùng.",
  };
}

export function consumeBatch(batches = [], request, kind) {
  let remaining = request.quantity || 0;
  const next = batches.map((batch) => ({ ...batch }));
  const transactions = [];
  for (const batch of next.sort((a, b) => String(a.expiryDate).localeCompare(String(b.expiryDate)))) {
    if (remaining <= 0) break;
    const id = batch[`${kind}Id`];
    if (id !== request[`${kind}Id`]) continue;
    const used = Math.min(batch.remainingQuantity || 0, remaining);
    batch.remainingQuantity = Math.round(((batch.remainingQuantity || 0) - used) * 100) / 100;
    remaining = Math.round((remaining - used) * 100) / 100;
    transactions.push(createTransaction({
      type: "batch-usage",
      ingredientId: id,
      pantryItemId: batch.batchId,
      quantity: used,
      unit: batch.unit,
      normalizedQuantity: used,
      sourceType: `${kind}-batch`,
      sourceId: request.sourceId || null,
      notes: `Dùng ${used} ${batch.unit} từ batch ${batch.batchId}`,
    }));
  }
  return { batches: next, transactions, shortage: remaining };
}
