// localStorage wrapper — namespaced keys, safe JSON parsing, import/export.
const PREFIX = "hvmps.";
export const DATA_VERSION = 1;

const KNOWN_KEYS = [
  "settings",
  "favorites",
  "planner",
  "shopping",
  "pantry",
  "progress",
];

function fullKey(key) {
  return `${PREFIX}${key}`;
}

export function get(key, fallback) {
  try {
    const raw = window.localStorage.getItem(fullKey(key));
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`[storage] Corrupt data for "${key}", using fallback.`, err);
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
  const data = { dataVersion: DATA_VERSION, exportedAt: new Date().toISOString() };
  KNOWN_KEYS.forEach((key) => {
    const value = get(key, null);
    if (value !== null) data[key] = value;
  });
  return data;
}

const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5MB safety cap

export function importAll(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("File không đúng định dạng dữ liệu HVMPS.");
  }
  const size = new Blob([JSON.stringify(payload)]).size;
  if (size > MAX_IMPORT_BYTES) {
    throw new Error("File quá lớn (giới hạn 5MB).");
  }
  let imported = 0;
  KNOWN_KEYS.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(payload, key)) {
      set(key, payload[key]);
      imported += 1;
    }
  });
  if (imported === 0) {
    throw new Error("Không tìm thấy dữ liệu HVMPS hợp lệ trong file.");
  }
  return imported;
}

export function clearAll() {
  KNOWN_KEYS.forEach((key) => remove(key));
}

export const STORAGE_KEYS = KNOWN_KEYS;
