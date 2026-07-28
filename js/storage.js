// localStorage wrapper: namespaced keys, safe JSON parsing, schema-checked import/export.
const PREFIX = "hvmps.";
export const CURRENT_DATA_VERSION = 4;
export const DATA_VERSION = CURRENT_DATA_VERSION;
export const SCHEMA_VERSION = 4;
export const APP_VERSION = "1.0.0";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const ID_PATTERN = /^[a-z0-9-]{1,80}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const VALID_SLOT_KEYS = ["breakfast", "lunch", "dinner", "snack", "lunchNextDay"];

const KNOWN_KEYS = ["settings", "favorites", "planner", "shopping", "pantry", "inventoryTransactions", "sauceBatches", "brothBatches", "progress"];
const ROOT_KEYS = new Set(["dataVersion", "schemaVersion", "appVersion", "exportedAt", ...KNOWN_KEYS]);

function fullKey(key) {
  return `${PREFIX}${key}`;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasOnlyKeys(value, keys, label) {
  const allowed = new Set(keys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new Error(`${label} có trường không hỗ trợ: ${key}.`);
  }
}

function assertString(value, label, { optional = false, pattern, max = 240 } = {}) {
  if (value == null && optional) return undefined;
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new Error(`${label} phải là chuỗi hợp lệ.`);
  }
  if (pattern && !pattern.test(value)) throw new Error(`${label} không đúng định dạng.`);
  return value;
}

function assertNumber(value, label, { min = 0, max = 100000, optional = false, integer = false } = {}) {
  if (value == null && optional) return undefined;
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new Error(`${label} phải là số hợp lệ.`);
  }
  return value;
}

function assertBoolean(value, label, optional = false) {
  if (value == null && optional) return undefined;
  if (typeof value !== "boolean") throw new Error(`${label} phải là true/false.`);
  return value;
}

function assertDate(value, label) {
  assertString(value, label, { pattern: DATE_PATTERN, max: 10 });
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`${label} không phải ngày hợp lệ.`);
  }
  return value;
}

function addDaysISO(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + n);
  const tzOffsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffsetMs).toISOString().slice(0, 10);
}

function validateCarb(value, label) {
  if (value === null) return null;
  if (!isPlainObject(value)) throw new Error(`${label} phải là object hoặc null.`);
  hasOnlyKeys(value, ["type", "name", "gramsCookedPerPerson"], label);
  const type = assertString(value.type, `${label}.type`, { max: 40 });
  if (!["rice", "brown-rice", "noodle", "sweet-potato", "other"].includes(type)) {
    throw new Error(`${label}.type không được hỗ trợ.`);
  }
  return {
    type,
    name: assertString(value.name, `${label}.name`),
    gramsCookedPerPerson: assertNumber(value.gramsCookedPerPerson, `${label}.gramsCookedPerPerson`, { min: 1, max: 500 }),
  };
}

function validateSlot(value, label) {
  if (value === null) return null;
  if (!isPlainObject(value)) throw new Error(`${label} phải là object hoặc null.`);
  if (value.recipeId) {
    hasOnlyKeys(value, ["recipeId", "servings"], label);
    return {
      type: "legacyRecipe",
      version: 2,
      servings: assertNumber(value.servings, `${label}.servings`, { min: 1, max: 12, integer: true }),
      mainRecipeId: assertString(value.recipeId, `${label}.recipeId`, { pattern: ID_PATTERN }),
      vegetableRecipeId: null,
      soupRecipeId: null,
      carb: null,
      isIncomplete: true,
    };
  }
  if (value.mealBundleId) {
    hasOnlyKeys(value, ["type", "mealBundleId", "servings", "completed", "timelineDone"], label);
    const timelineDone = value.timelineDone;
    return {
      type: "mealBundle",
      mealBundleId: assertString(value.mealBundleId, `${label}.mealBundleId`, { pattern: ID_PATTERN }),
      servings: assertNumber(value.servings, `${label}.servings`, { min: 1, max: 12, integer: true }),
      completed: assertBoolean(value.completed ?? false, `${label}.completed`),
      timelineDone: isPlainObject(timelineDone)
        ? Object.fromEntries(
            Object.entries(timelineDone)
              .slice(0, 80)
              .map(([taskId, done]) => [
                assertString(taskId, `${label}.timelineDone key`, { pattern: ID_PATTERN }),
                assertBoolean(done, `${label}.timelineDone.${taskId}`),
              ])
          )
        : {},
    };
  }
  hasOnlyKeys(
    value,
    ["type", "version", "servings", "mainRecipeId", "vegetableRecipeId", "soupRecipeId", "carb", "isIncomplete"],
    label
  );
  return {
    type: "legacyRecipe",
    version: assertNumber(value.version ?? 2, `${label}.version`, { min: 2, max: 3, integer: true }),
    servings: assertNumber(value.servings, `${label}.servings`, { min: 1, max: 12, integer: true }),
    mainRecipeId: assertString(value.mainRecipeId, `${label}.mainRecipeId`, { pattern: ID_PATTERN }),
    vegetableRecipeId: value.vegetableRecipeId
      ? assertString(value.vegetableRecipeId, `${label}.vegetableRecipeId`, { pattern: ID_PATTERN })
      : null,
    soupRecipeId: value.soupRecipeId ? assertString(value.soupRecipeId, `${label}.soupRecipeId`, { pattern: ID_PATTERN }) : null,
    carb: validateCarb(value.carb ?? null, `${label}.carb`),
    isIncomplete: assertBoolean(value.isIncomplete ?? true, `${label}.isIncomplete`),
  };
}

export function validatePlanner(value) {
  if (value == null) return null;
  if (!isPlainObject(value)) throw new Error("Planner phải là object.");
  hasOnlyKeys(value, ["startDate", "durationDays", "days"], "Planner");
  const durationDays = assertNumber(value.durationDays, "Planner.durationDays", { min: 1, max: 60, integer: true });
  const days = value.days;
  if (!Array.isArray(days) || days.length !== durationDays) {
    throw new Error("Planner.days phải là mảng khớp số ngày.");
  }
  const startDate = assertDate(value.startDate, "Planner.startDate");
  const seenDates = new Set();
  return {
    startDate,
    durationDays,
    days: days.map((day, index) => {
      if (!isPlainObject(day)) throw new Error(`Planner.days[${index}] phải là object.`);
      hasOnlyKeys(day, ["date", ...VALID_SLOT_KEYS], `Planner.days[${index}]`);
      const date = assertDate(day.date, `Planner.days[${index}].date`);
      if (date !== addDaysISO(startDate, index)) throw new Error("Planner.days phải liên tục từ startDate.");
      if (seenDates.has(date)) throw new Error("Planner.days không được trùng ngày.");
      seenDates.add(date);
      const clean = { date };
      for (const slotKey of VALID_SLOT_KEYS) {
        clean[slotKey] = validateSlot(day[slotKey] ?? null, `Planner.days[${index}].${slotKey}`);
      }
      return clean;
    }),
  };
}

function validateSettings(value) {
  if (value == null) return null;
  if (!isPlainObject(value)) throw new Error("Settings phải là object.");
  hasOnlyKeys(value, ["theme", "defaultServings", "defaultPlannerDuration", "currency"], "Settings");
  const theme = value.theme ?? "system";
  if (!["system", "light", "dark"].includes(theme)) throw new Error("Settings.theme không hợp lệ.");
  const currency = value.currency ?? "VND";
  if (currency !== "VND") throw new Error("Settings.currency hiện chỉ hỗ trợ VND.");
  return {
    theme,
    defaultServings: assertNumber(value.defaultServings ?? 4, "Settings.defaultServings", { min: 1, max: 12, integer: true }),
    defaultPlannerDuration: assertNumber(value.defaultPlannerDuration ?? 7, "Settings.defaultPlannerDuration", {
      min: 1,
      max: 60,
      integer: true,
    }),
    currency,
  };
}

function validateFavorites(value) {
  if (value == null) return null;
  if (!Array.isArray(value) || value.length > 500) throw new Error("Favorites phải là mảng ID.");
  return [...new Set(value.map((id, index) => assertString(id, `Favorites[${index}]`, { pattern: ID_PATTERN })))];
}

function validateShopping(value) {
  if (value == null) return null;
  if (!isPlainObject(value)) throw new Error("Shopping phải là object.");
  hasOnlyKeys(value, ["updatedAt", "pantryMode", "items"], "Shopping");
  if (!Array.isArray(value.items) || value.items.length > 1000) throw new Error("Shopping.items phải là mảng hợp lệ.");
  const pantryMode = value.pantryMode || "auto";
  if (!["auto", "review", "ignore"].includes(pantryMode)) throw new Error("Shopping.pantryMode không được hỗ trợ.");
  return {
    updatedAt: assertString(value.updatedAt, "Shopping.updatedAt", { optional: true, max: 40 }) || new Date().toISOString(),
    pantryMode,
    items: value.items.map((item, index) => {
      if (!isPlainObject(item)) throw new Error(`Shopping.items[${index}] phải là object.`);
      hasOnlyKeys(
        item,
        [
          "ingredientId",
          "name",
          "quantity",
          "unit",
          "sources",
          "sourceRecipeIds",
          "sourceMealIds",
          "checked",
          "category",
          "requiredQuantity",
          "availablePantryQuantity",
          "deductedQuantity",
          "finalPurchaseQuantity",
          "normalizedUnit",
          "estimatedCost",
          "actualCost",
          "actualQuantity",
          "actualUnit",
          "manuallyOwned",
          "excluded",
          "pantryDeductionNote",
        ],
        `Shopping.items[${index}]`
      );
      const sources = item.sourceRecipeIds ?? item.sources ?? [];
      return {
        ingredientId: assertString(item.ingredientId, `Shopping.items[${index}].ingredientId`, {
          optional: true,
          pattern: ID_PATTERN,
        }),
        name: assertString(item.name, `Shopping.items[${index}].name`),
        quantity: assertNumber(item.quantity, `Shopping.items[${index}].quantity`, { min: 0, max: 100000 }),
        unit: assertString(item.unit, `Shopping.items[${index}].unit`, { max: 40 }),
        sourceRecipeIds: Array.isArray(sources)
          ? sources.slice(0, 50).map((s) => assertString(s, "Shopping.sourceRecipeIds", { max: 120, pattern: ID_PATTERN }))
          : [],
        sourceMealIds: Array.isArray(item.sourceMealIds)
          ? item.sourceMealIds.slice(0, 50).map((s) => assertString(s, "Shopping.sourceMealIds", { max: 120, pattern: ID_PATTERN }))
          : [],
        checked: assertBoolean(item.checked ?? false, `Shopping.items[${index}].checked`),
        category: assertString(item.category, `Shopping.items[${index}].category`, { optional: true, max: 40 }),
        requiredQuantity: assertNumber(item.requiredQuantity, `Shopping.items[${index}].requiredQuantity`, { optional: true, min: 0, max: 100000 }),
        availablePantryQuantity: assertNumber(item.availablePantryQuantity, `Shopping.items[${index}].availablePantryQuantity`, {
          optional: true,
          min: 0,
          max: 100000,
        }),
        deductedQuantity: assertNumber(item.deductedQuantity, `Shopping.items[${index}].deductedQuantity`, { optional: true, min: 0, max: 100000 }),
        finalPurchaseQuantity: assertNumber(item.finalPurchaseQuantity, `Shopping.items[${index}].finalPurchaseQuantity`, {
          optional: true,
          min: 0,
          max: 100000,
        }),
        normalizedUnit: assertString(item.normalizedUnit, `Shopping.items[${index}].normalizedUnit`, { optional: true, max: 40 }),
        estimatedCost: assertNumber(item.estimatedCost, `Shopping.items[${index}].estimatedCost`, { optional: true, min: 0, max: 100000000 }),
        actualCost: assertNumber(item.actualCost, `Shopping.items[${index}].actualCost`, { optional: true, min: 0, max: 100000000 }),
        actualQuantity: assertNumber(item.actualQuantity, `Shopping.items[${index}].actualQuantity`, { optional: true, min: 0, max: 100000 }),
        actualUnit: assertString(item.actualUnit, `Shopping.items[${index}].actualUnit`, { optional: true, max: 40 }),
        manuallyOwned: assertBoolean(item.manuallyOwned ?? false, `Shopping.items[${index}].manuallyOwned`),
        excluded: assertBoolean(item.excluded ?? false, `Shopping.items[${index}].excluded`),
        pantryDeductionNote: assertString(item.pantryDeductionNote, `Shopping.items[${index}].pantryDeductionNote`, { optional: true, max: 280 }),
      };
    }),
  };
}

function validatePantry(value) {
  if (value == null) return null;
  if (!Array.isArray(value) || value.length > 1000) throw new Error("Pantry phải là mảng hợp lệ.");
  return value.map((item, index) => {
    if (!isPlainObject(item)) throw new Error(`Pantry[${index}] phải là object.`);
    hasOnlyKeys(
      item,
      [
        "id",
        "ingredientId",
        "displayName",
        "name",
        "quantity",
        "unit",
        "normalizedQuantity",
        "normalizedUnit",
        "minStock",
        "minimumStock",
        "preferredStock",
        "storage",
        "storageLocation",
        "purchaseDate",
        "openedDate",
        "lastUpdated",
        "lastUpdatedAt",
        "category",
        "expiryDate",
        "bestBeforeDate",
        "shelfLifeDays",
        "isOpened",
        "isFrozen",
        "isHomemade",
        "batchId",
        "notes",
        "freezable",
        "substitutes",
        "healthTags",
      ],
      `Pantry[${index}]`
    );
    return {
      id: assertString(item.id, `Pantry[${index}].id`, { pattern: ID_PATTERN }),
      ingredientId: assertString(item.ingredientId ?? item.id, `Pantry[${index}].ingredientId`, { pattern: ID_PATTERN }),
      displayName: assertString(item.displayName ?? item.name, `Pantry[${index}].displayName`),
      name: assertString(item.name, `Pantry[${index}].name`),
      quantity: assertNumber(item.quantity, `Pantry[${index}].quantity`, { min: 0, max: 100000 }),
      unit: assertString(item.unit, `Pantry[${index}].unit`, { max: 40 }),
      normalizedQuantity: assertNumber(item.normalizedQuantity, `Pantry[${index}].normalizedQuantity`, { min: 0, max: 100000, optional: true }),
      normalizedUnit: assertString(item.normalizedUnit, `Pantry[${index}].normalizedUnit`, { optional: true, max: 40 }),
      minStock: assertNumber(item.minStock ?? 0, `Pantry[${index}].minStock`, { min: 0, max: 100000 }),
      minimumStock: assertNumber(item.minimumStock ?? item.minStock ?? 0, `Pantry[${index}].minimumStock`, { min: 0, max: 100000 }),
      preferredStock: assertNumber(item.preferredStock ?? item.minimumStock ?? item.minStock ?? 0, `Pantry[${index}].preferredStock`, {
        min: 0,
        max: 100000,
      }),
      storage: assertString(item.storage ?? "Không ghi chú", `Pantry[${index}].storage`),
      storageLocation: assertString(item.storageLocation ?? "pantry", `Pantry[${index}].storageLocation`, { max: 40 }),
      purchaseDate: item.purchaseDate ? assertDate(item.purchaseDate, `Pantry[${index}].purchaseDate`) : undefined,
      openedDate: item.openedDate ? assertDate(item.openedDate, `Pantry[${index}].openedDate`) : undefined,
      lastUpdated: item.lastUpdated ? assertDate(item.lastUpdated, `Pantry[${index}].lastUpdated`) : undefined,
      lastUpdatedAt: assertString(item.lastUpdatedAt, `Pantry[${index}].lastUpdatedAt`, { optional: true, max: 40 }),
      category: assertString(item.category, `Pantry[${index}].category`, { optional: true, max: 80 }),
      expiryDate: item.expiryDate ? assertDate(item.expiryDate, `Pantry[${index}].expiryDate`) : undefined,
      bestBeforeDate: item.bestBeforeDate ? assertDate(item.bestBeforeDate, `Pantry[${index}].bestBeforeDate`) : undefined,
      shelfLifeDays: assertNumber(item.shelfLifeDays, `Pantry[${index}].shelfLifeDays`, { min: 0, max: 3650, optional: true }),
      isOpened: assertBoolean(item.isOpened ?? false, `Pantry[${index}].isOpened`),
      isFrozen: assertBoolean(item.isFrozen ?? false, `Pantry[${index}].isFrozen`),
      isHomemade: assertBoolean(item.isHomemade ?? false, `Pantry[${index}].isHomemade`),
      batchId: assertString(item.batchId, `Pantry[${index}].batchId`, { optional: true, pattern: ID_PATTERN }),
      notes: assertString(item.notes, `Pantry[${index}].notes`, { optional: true, max: 400 }),
      freezable: assertBoolean(item.freezable, `Pantry[${index}].freezable`, true),
      substitutes: Array.isArray(item.substitutes) ? item.substitutes.map((id) => assertString(id, "Pantry.substitutes", { pattern: ID_PATTERN })) : [],
      healthTags: Array.isArray(item.healthTags) ? item.healthTags.map((id) => assertString(id, "Pantry.healthTags", { pattern: ID_PATTERN })) : [],
    };
  });
}

function validateTransactions(value, label = "InventoryTransactions") {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 5000) throw new Error(`${label} phải là mảng hợp lệ.`);
  return value.map((item, index) => {
    if (!isPlainObject(item)) throw new Error(`${label}[${index}] phải là object.`);
    hasOnlyKeys(
      item,
      ["id", "ingredientId", "pantryItemId", "type", "quantity", "unit", "normalizedQuantity", "timestamp", "sourceType", "sourceId", "notes"],
      `${label}[${index}]`
    );
    return {
      id: assertString(item.id, `${label}[${index}].id`, { max: 120 }),
      ingredientId: assertString(item.ingredientId, `${label}[${index}].ingredientId`, { pattern: ID_PATTERN }),
      pantryItemId: assertString(item.pantryItemId, `${label}[${index}].pantryItemId`, { optional: true, max: 120 }),
      type: assertString(item.type, `${label}[${index}].type`, { max: 40 }),
      quantity: assertNumber(item.quantity, `${label}[${index}].quantity`, { min: 0, max: 100000 }),
      unit: assertString(item.unit, `${label}[${index}].unit`, { max: 40 }),
      normalizedQuantity: assertNumber(item.normalizedQuantity, `${label}[${index}].normalizedQuantity`, { min: 0, max: 100000, optional: true }),
      timestamp: assertString(item.timestamp, `${label}[${index}].timestamp`, { max: 40 }),
      sourceType: assertString(item.sourceType, `${label}[${index}].sourceType`, { optional: true, max: 80 }),
      sourceId: assertString(item.sourceId, `${label}[${index}].sourceId`, { optional: true, max: 120 }),
      notes: assertString(item.notes, `${label}[${index}].notes`, { optional: true, max: 400 }),
    };
  });
}

function validateBatches(value, label, idKey) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 1000) throw new Error(`${label} phải là mảng hợp lệ.`);
  return value.map((item, index) => {
    if (!isPlainObject(item)) throw new Error(`${label}[${index}] phải là object.`);
    hasOnlyKeys(
      item,
      ["batchId", idKey, "preparedAt", "openedAt", "expiryDate", "initialYield", "remainingQuantity", "unit", "storageLocation", "notes"],
      `${label}[${index}]`
    );
    return {
      batchId: assertString(item.batchId, `${label}[${index}].batchId`, { pattern: ID_PATTERN }),
      [idKey]: assertString(item[idKey], `${label}[${index}].${idKey}`, { pattern: ID_PATTERN }),
      preparedAt: assertDate(item.preparedAt, `${label}[${index}].preparedAt`),
      openedAt: item.openedAt ? assertDate(item.openedAt, `${label}[${index}].openedAt`) : null,
      expiryDate: assertDate(item.expiryDate, `${label}[${index}].expiryDate`),
      initialYield: isPlainObject(item.initialYield)
        ? {
            quantity: assertNumber(item.initialYield.quantity, `${label}[${index}].initialYield.quantity`, { min: 0, max: 100000 }),
            unit: assertString(item.initialYield.unit, `${label}[${index}].initialYield.unit`, { max: 40 }),
          }
        : null,
      remainingQuantity: assertNumber(item.remainingQuantity, `${label}[${index}].remainingQuantity`, { min: 0, max: 100000 }),
      unit: assertString(item.unit, `${label}[${index}].unit`, { max: 40 }),
      storageLocation: assertString(item.storageLocation ?? "refrigerator", `${label}[${index}].storageLocation`, { max: 40 }),
      notes: assertString(item.notes, `${label}[${index}].notes`, { optional: true, max: 400 }),
    };
  });
}

function validateProgress(value) {
  if (value == null) return null;
  if (!isPlainObject(value)) throw new Error("Progress phải là object.");
  if (JSON.stringify(value).length > 500000) throw new Error("Progress quá lớn.");
  return value;
}

function migratePayload(payload) {
  const version = payload.dataVersion ?? 1;
  if (!Number.isInteger(version) || version < 1) throw new Error("dataVersion không hợp lệ.");
  if (version > CURRENT_DATA_VERSION) throw new Error("File đến từ phiên bản mới hơn app hiện tại.");
  return { ...payload, dataVersion: CURRENT_DATA_VERSION };
}

export function validateImportPayload(payload) {
  if (!isPlainObject(payload)) throw new Error("File không đúng định dạng dữ liệu Healthy LD.");
  const size = new Blob([JSON.stringify(payload)]).size;
  if (size > MAX_IMPORT_BYTES) throw new Error("File quá lớn (giới hạn 5MB).");
  for (const key of Object.keys(payload)) {
    if (!ROOT_KEYS.has(key)) throw new Error(`File có trường không hỗ trợ: ${key}.`);
  }
  const migrated = migratePayload(payload);
  const clean = {};
  if ("settings" in migrated) clean.settings = validateSettings(migrated.settings);
  if ("favorites" in migrated) clean.favorites = validateFavorites(migrated.favorites);
  if ("planner" in migrated) clean.planner = validatePlanner(migrated.planner);
  if ("shopping" in migrated) clean.shopping = validateShopping(migrated.shopping);
  if ("pantry" in migrated) clean.pantry = validatePantry(migrated.pantry);
  if ("inventoryTransactions" in migrated) clean.inventoryTransactions = validateTransactions(migrated.inventoryTransactions);
  if ("sauceBatches" in migrated) clean.sauceBatches = validateBatches(migrated.sauceBatches, "SauceBatches", "sauceId");
  if ("brothBatches" in migrated) clean.brothBatches = validateBatches(migrated.brothBatches, "BrothBatches", "brothId");
  if ("progress" in migrated) clean.progress = validateProgress(migrated.progress);
  const importedKeys = Object.keys(clean).filter((key) => clean[key] !== null);
  if (!importedKeys.length) throw new Error("Không tìm thấy dữ liệu Healthy LD hợp lệ trong file.");
  return { data: clean, importedKeys };
}

function backupCorruptKey(key, raw) {
  try {
    window.localStorage.setItem(`${fullKey(key)}.corrupt.${Date.now()}`, raw);
    window.localStorage.removeItem(fullKey(key));
  } catch {
    // Best-effort recovery only.
  }
}

export function get(key, fallback) {
  try {
    const raw = window.localStorage.getItem(fullKey(key));
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    const raw = window.localStorage.getItem(fullKey(key));
    if (raw !== null) backupCorruptKey(key, raw);
    console.warn(`[storage] Corrupt data for "${key}", using fallback.`, err);
    return fallback;
  }
}

export function getSettingsSafe(fallback) {
  try {
    return validateSettings(get("settings", fallback) ?? fallback);
  } catch (err) {
    console.warn("[storage] Invalid settings shape, using fallback.", err);
    remove("settings");
    return fallback;
  }
}

export function getPlannerSafe(fallback = null) {
  try {
    const raw = get("planner", fallback);
    return raw == null ? fallback : validatePlanner(raw);
  } catch (err) {
    console.warn("[storage] Invalid planner shape, using fallback.", err);
    remove("planner");
    return fallback;
  }
}

export function getShoppingSafe(fallback = null) {
  try {
    const raw = get("shopping", fallback);
    return raw == null ? fallback : validateShopping(raw);
  } catch (err) {
    console.warn("[storage] Invalid shopping shape, using fallback.", err);
    remove("shopping");
    return fallback;
  }
}

export function getPantrySafe(fallback = null) {
  try {
    const raw = get("pantry", fallback);
    return raw == null ? fallback : validatePantry(raw);
  } catch (err) {
    console.warn("[storage] Invalid pantry shape, using fallback.", err);
    remove("pantry");
    return fallback;
  }
}

export function getInventorySafe(fallback = null) {
  return getPantrySafe(fallback);
}

export function getInventoryTransactionsSafe(fallback = []) {
  try {
    return validateTransactions(get("inventoryTransactions", fallback) ?? fallback);
  } catch (err) {
    console.warn("[storage] Invalid inventory transactions shape, using fallback.", err);
    remove("inventoryTransactions");
    return fallback;
  }
}

export function getSauceBatchesSafe(fallback = []) {
  try {
    return validateBatches(get("sauceBatches", fallback) ?? fallback, "SauceBatches", "sauceId");
  } catch (err) {
    console.warn("[storage] Invalid sauce batches shape, using fallback.", err);
    remove("sauceBatches");
    return fallback;
  }
}

export function getBrothBatchesSafe(fallback = []) {
  try {
    return validateBatches(get("brothBatches", fallback) ?? fallback, "BrothBatches", "brothId");
  } catch (err) {
    console.warn("[storage] Invalid broth batches shape, using fallback.", err);
    remove("brothBatches");
    return fallback;
  }
}

export function set(key, value) {
  try {
    window.localStorage.setItem(fullKey(key), JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[storage] Failed to save "${key}".`, err);
    return false;
  }
}

export function remove(key) {
  window.localStorage.removeItem(fullKey(key));
}

export function exportAll() {
  const data = {
    dataVersion: CURRENT_DATA_VERSION,
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
  };
  KNOWN_KEYS.forEach((key) => {
    const value = get(key, null);
    if (value !== null) data[key] = value;
  });
  return data;
}

export function importAll(payload) {
  const { data, importedKeys } = validateImportPayload(payload);
  const previous = new Map(importedKeys.map((key) => [key, window.localStorage.getItem(fullKey(key))]));
  try {
    importedKeys.forEach((key) => {
      if (!set(key, data[key])) throw new Error(`Không thể ghi ${key} vào bộ nhớ trình duyệt.`);
    });
  } catch (err) {
    previous.forEach((raw, key) => {
      if (raw === null) remove(key);
      else window.localStorage.setItem(fullKey(key), raw);
    });
    throw err;
  }
  return importedKeys.length;
}

export function clearAll() {
  KNOWN_KEYS.forEach((key) => remove(key));
}

export const STORAGE_KEYS = KNOWN_KEYS;
