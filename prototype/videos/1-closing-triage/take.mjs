const { createTake } = await import(process.env.DEMO_KIT);
import { BASE, meta, initScript, confirmDialog } from "../common.mjs";

const take = await createTake({ outDir: "take", meta: meta("Closing triage at volume", "Claims specialist · Dana Whitfield"), initScript });
const { page } = take;
page.setDefaultTimeout(20000);
await page.goto(`${BASE}/overview?reset=1&as=specialist`);
await page.locator('[data-demo="reconcile"]').waitFor();
await take.settle();
await take.start();

take.step("A 50,000-account closing", "Insured + uninsured + pending reconciles to the cent");
await take.pause(900);
await take.spotlightOn("reconcile", page.locator('[data-demo="reconcile"]'));
await take.pause(2600);
take.spotlightOff();

take.step("Every primary proposal checked", "Differences shown both ways, never netted");
await take.moveTo(700, 600, 500);
await take.scroll({ by: 330 });
await take.pause(500);
await take.spotlightOn("confirmation", page.locator('[data-demo="confirmation"]'));
await take.pause(2400);
take.spotlightOff();

take.step("Most groups clear by rule", "Only the hard minority is routed to people");
await take.scroll({ by: 360 });
await take.pause(500);
await take.spotlightOn("routing", page.locator('[data-demo="routing"]'));
await take.pause(2800);
take.spotlightOff();

take.step("Open the routine groups", "Confirmed, within thresholds, no exceptions");
const view = page.locator('[data-demo="routing"]').getByRole("button", { name: "View" }).first();
await take.click(view, { ax: 0.5 });
const clearAll = page.getByRole("button", { name: /Sample and clear all ready/ });
await clearAll.waitFor();
await take.pause(1600);

take.step("Clear with a recorded rationale", "A person clicks and writes why; the sample stays");
await take.spotlightOn("clear", clearAll);
await take.pause(1000);
take.spotlightOff();
await take.click(clearAll, { ax: 0.5 });
await confirmDialog(take, page, "Clear with this rationale");

take.step("Logged for audit", "Who cleared what, under which policy version");
await take.click(page.getByRole("link", { name: "Activity" }), { ax: 0.3 });
const first = page.getByText(/sampled and cleared/i).first();
await first.waitFor();
await take.pause(600);
await take.spotlightOn("audit", first.locator("xpath=ancestor::li[1]"));
await take.pause(2400);
take.spotlightOff();
const tl = await take.finish({ hold: 1.2 });
console.log(`take: ${tl.duration.toFixed(1)}s, ${tl.steps.length} steps`);
