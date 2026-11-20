const { createTake } = await import(process.env.DEMO_KIT);
import { BASE, meta, initScript, openTab, confirmDialog } from "../common.mjs";

const take = await createTake({ outDir: "take", meta: meta("Escrow and fiduciary pass-through", "Claims specialist · Dana Whitfield"), initScript });
const { page } = take;
page.setDefaultTimeout(20000);
await page.goto(`${BASE}/cases/SR-801?reset=1&as=specialist`);
await page.locator('[data-demo="confirmation"]').waitFor();
await take.settle();
await take.start();

take.step("Pass-through recomputed", "+$95,000 insured: the proposal is not confirmed");
await take.pause(800);
await take.spotlightOn("confirm", page.locator('[data-demo="confirmation"]'));
await take.pause(2200);
take.spotlightOff();
await take.moveTo(500, 600, 400);
await take.scroll({ by: 260 });
await take.pause(400);
await take.spotlightOn("worksheet", page.locator('[data-demo="worksheet"]'));
await take.pause(2800);
take.spotlightOff();

take.step("Principals from Appendix I", "Amara Ford also holds a direct deposit");
await openTab(take, page, "Relationships");
await take.spotlightOn("join", page.getByRole("table").first());
await take.pause(2600);
take.spotlightOff();

take.step("Plain-language explanation", "The reviewer agent explains; it cannot change numbers");
await openTab(take, page, "Agent review");
const rv = page.locator('[data-demo="agent-reviewer"]');
await rv.scrollIntoViewIfNeeded();
await take.pause(500);
await take.spotlightOn("reviewer", rv);
await take.pause(3400);
take.spotlightOff();

take.step("Escrow with no ledger", "SR-201: $910,000 stays pending; Accept is disabled");
await page.goto(`${BASE}/cases/SR-201`);
await page.locator('[data-demo="confirmation"]').waitFor();
await take.pause(700);
await take.spotlightOn("pending", page.locator('[data-demo="confirmation"]'));
await take.pause(2400);
take.spotlightOff();

take.step("Request the right evidence", "Declaration of Agency Account (7200/22) with Exhibit A");
await take.click(page.getByRole("button", { name: "Request evidence", exact: true }), { ax: 0.5 });
const dlg = page.getByRole("alertdialog").or(page.getByRole("dialog")).last();
await dlg.waitFor();
await take.pause(500);
await take.spotlightOn("item", dlg.locator("input"));
await take.pause(2400);
take.spotlightOff();
await confirmDialog(take, page, "Record request");
const tl = await take.finish({ hold: 1.4 });
console.log(`take: ${tl.duration.toFixed(1)}s, ${tl.steps.length} steps`);
