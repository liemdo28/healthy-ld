import { readFile, writeFile } from "node:fs/promises";

const DATA = new URL("../data/", import.meta.url);

async function json(path) {
  return JSON.parse(await readFile(new URL(path, DATA), "utf8"));
}

function appendMissing(list, tasks) {
  const next = [...(list || [])];
  for (const task of tasks) {
    if (!next.includes(task)) next.push(task);
  }
  return next;
}

async function main() {
  const data = await json("meal-bundles.json");
  let changed = 0;
  const bundles = data.bundles.map((bundle) => {
    const isLunch = bundle.slot === "lunch" || bundle.mealType === "tomorrowLunch" || /-lunch$/.test(bundle.id);
    const hasCarb = Boolean(bundle.components?.carb);
    let timelineTasks = bundle.timelineTasks || [];
    if (hasCarb && isLunch && !/rice/.test(timelineTasks.join(" "))) {
      timelineTasks = appendMissing(timelineTasks, ["pack-rice"]);
    }
    if (isLunch) {
      timelineTasks = appendMissing(timelineTasks, ["cool-lunch", "pack-lunch", "label-fridge"]);
    }
    if (timelineTasks.join("|") !== (bundle.timelineTasks || []).join("|")) changed += 1;
    return { ...bundle, timelineTasks };
  });
  await writeFile(new URL("meal-bundles.json", DATA), `${JSON.stringify({ ...data, bundles }, null, 2)}\n`);
  console.log(`Plan quality sync updated ${changed} bundle timeline(s).`);
}

await main();
