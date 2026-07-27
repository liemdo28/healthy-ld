import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

const urls = [
  "http://127.0.0.1:8080/index.html",
  "http://127.0.0.1:8080/recipes.html",
  "http://127.0.0.1:8080/planner.html",
];

const thresholds = {
  performance: 0.9,
  accessibility: 0.95,
  "best-practices": 0.95,
  seo: 0.95,
};

const browser = await chromium.launch({
  args: ["--remote-debugging-port=9222"],
});

try {
  for (const url of urls) {
    const result = await lighthouse(url, {
      port: 9222,
      output: "json",
      logLevel: "error",
      onlyCategories: Object.keys(thresholds),
      throttlingMethod: "provided",
      formFactor: "desktop",
      screenEmulation: {
        mobile: false,
        width: 1366,
        height: 900,
        deviceScaleFactor: 1,
        disabled: false,
      },
    });
    const scores = Object.fromEntries(
      Object.entries(result.lhr.categories).map(([key, category]) => [key, category.score])
    );
    console.log(
      `${url} ${Object.entries(scores)
        .map(([key, score]) => `${key}=${Math.round(score * 100)}`)
        .join(" ")}`
    );
    for (const [key, min] of Object.entries(thresholds)) {
      assert.ok(scores[key] >= min, `${url} ${key} score ${Math.round(scores[key] * 100)} is below ${min * 100}`);
    }
  }
} finally {
  await browser.close();
}
