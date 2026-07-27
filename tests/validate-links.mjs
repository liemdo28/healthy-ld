import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const htmlFiles = [
  "index.html",
  "recipes.html",
  "recipe.html",
  "planner.html",
  "shopping.html",
  "pantry.html",
  "ingredients.html",
  "health.html",
  "reference.html",
  "progress.html",
  "settings.html",
  "404.html",
];

function localTarget(raw) {
  if (!raw || raw.startsWith("#") || raw.startsWith("http") || raw.startsWith("mailto:") || raw.startsWith("tel:")) return null;
  return raw.split("#")[0].split("?")[0];
}

for (const file of htmlFiles) {
  const html = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
  const refs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((match) => localTarget(match[1])).filter(Boolean);
  for (const ref of refs) {
    const path = join(root, dirname(file), ref);
    await assert.doesNotReject(access(path), `${file} links to missing file ${ref}`);
  }
}

console.log(`Validated local links across ${htmlFiles.length} HTML files.`);
