import assert from "node:assert/strict";
import test from "node:test";
import { importAll, validateImportPayload } from "../../js/storage.js";

function installLocalStorage(seed = {}) {
  const store = new Map(Object.entries(seed));
  globalThis.window = {
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
    },
  };
  return store;
}

test("import schema rejects broken root payloads", () => {
  assert.throws(() => validateImportPayload({ planner: "broken", pantry: 123 }), /Planner phải là object/);
  assert.throws(() => validateImportPayload({ dataVersion: 999, planner: {} }), /phiên bản mới hơn/);
  assert.throws(
    () =>
      validateImportPayload({
        planner: { startDate: "2026-07-27", durationDays: 1, days: [{ date: "not-a-date" }] },
      }),
    /không đúng định dạng|không phải ngày/
  );
});

test("validated import keeps existing data when payload fails", () => {
  const store = installLocalStorage({ "hvmps.settings": JSON.stringify({ theme: "dark" }) });
  assert.throws(() => importAll({ planner: "broken" }), /Planner phải là object/);
  assert.equal(store.get("hvmps.settings"), JSON.stringify({ theme: "dark" }));
});

test("validated import accepts escaped user-facing text without executing it", () => {
  const store = installLocalStorage();
  const imported = importAll({
    dataVersion: 2,
    pantry: [
      {
        id: "safe-item",
        name: "<img src=x onerror=alert(1)>",
        quantity: 1,
        unit: "g",
        minStock: 0,
        storage: "Ngăn mát",
      },
    ],
  });
  assert.equal(imported, 1);
  assert.match(store.get("hvmps.pantry"), /<img src=x onerror=alert\(1\)>/);
});
