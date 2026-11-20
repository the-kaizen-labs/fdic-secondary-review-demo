const { createTake } = await import(process.env.DEMO_KIT);
import { BASE, meta, initScript, confirmDialog } from "../common.mjs";

const take = await createTake({ outDir: "take", meta: meta("Closing triage and the agent review run", "Claims specialist · Dana Whitfield"), initScript });
const { page } = take;
page.setDefaultTimeout(20000);
await page.goto(`${BASE}/overview?reset=1&as=specialist`);
await page.locator('[data-demo="funnel"]').waitFor();
await take.settle();
await take.start();

take.step("50,000 accounts in", "Only 12.9% of owner groups need a person");
await take.pause(800);
await take.spotlightOn("funnel", page.locator('[data-demo="funnel"]'));
await take.pause(3000);
take.spotlightOff();

take.step("Exceptions, in FDIC's terms", "Ownership, relationships, fiduciary, beneficiary, data quality");
await take.spotlightOn("exceptions", page.locator('[data-demo="exceptions"]'));
await take.pause(3200);
take.spotlightOff();

take.step("Watch the agents work", "Deterministic pass first, then agents on the exceptions");
await take.click(page.getByRole("button", { name: "Watch the agent review run" }), { ax: 0.5 });
await page.locator('[data-demo="pipeline"]').waitFor();
await take.pause(900);
await take.click(page.getByRole("radio", { name: "600×" }).or(page.getByRole("button", { name: "600×" })).first(), { ax: 0.5 });
await take.click(page.getByRole("button", { name: "Start review run" }), { ax: 0.5 });
await take.pause(1500);
await take.spotlightOn("current", page.locator('[data-demo="current"]'));
await take.pause(3500);
take.spotlightOff();
await take.spotlightOn("counters", page.locator('[data-demo="counters"]'));
await take.pause(3000);
take.spotlightOff();

take.step("Flags arrive with findings", "Each reviewed exception opens its case");
await take.click(page.getByRole("button", { name: "Pause" }), { ax: 0.5 });
await take.spotlightOn("results", page.locator('[data-demo="results"]'));
await take.pause(2400);
take.spotlightOff();

take.step("Clear the routine majority", "One recorded batch; the quality sample stays");
await take.click(page.getByRole("link", { name: "Work queue" }), { ax: 0.3 });
const clearAll = page.getByRole("button", { name: /Sample and clear all ready/ });
await clearAll.waitFor();
await take.pause(1200);
await take.click(clearAll, { ax: 0.5 });
await confirmDialog(take, page, "Clear with this rationale");
const tl = await take.finish({ hold: 1.2 });
console.log(`take: ${tl.duration.toFixed(1)}s, ${tl.steps.length} steps`);
