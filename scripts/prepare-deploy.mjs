import { cp, mkdir, rm } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const out = new URL("../dist-pages/", import.meta.url);

const entries = [
  "_headers",
  "_redirects",
  "404.html",
  "assets",
  "css",
  "data",
  "health.html",
  "index.html",
  "ingredients.html",
  "js",
  "manifest.webmanifest",
  "pantry.html",
  "planner.html",
  "progress.html",
  "recipe.html",
  "recipes.html",
  "reference.html",
  "robots.txt",
  "settings.html",
  "shopping.html",
  "sitemap.xml",
  "sw.js",
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const entry of entries) {
  await cp(new URL(entry, root), new URL(entry, out), { recursive: true });
}

console.log(`Prepared Cloudflare Pages bundle with ${entries.length} entries in dist-pages.`);
