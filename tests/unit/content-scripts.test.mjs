import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const cwd = fileURLToPath(root);
const tracked = ["data/ingredients.json", "data/recipes.json", "data/meal-bundles.json", "data/meal-plans.json"];

async function semanticHash() {
  const payload = {};
  for (const path of tracked) payload[path] = JSON.parse(await readFile(new URL(path, root), "utf8"));
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

test("daily-use expansion script is semantically idempotent", async () => {
  execFileSync(process.execPath, ["scripts/expand-daily-use-content.mjs"], { cwd, stdio: "pipe" });
  const first = await semanticHash();
  execFileSync(process.execPath, ["scripts/expand-daily-use-content.mjs"], { cwd, stdio: "pipe" });
  const second = await semanticHash();
  assert.equal(second, first);
});
