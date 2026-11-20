const { createTake } = await import(process.env.DEMO_KIT);
import { BASE, meta, initScript, confirmDialog } from "../common.mjs";

const take = await createTake({ outDir: "take", meta: meta("Escrow and fiduciary pass-through", "Claims specialist · Dana Whitfield"), initScript });
const { page } = take;
page.setDefaultTimeout(20000);
await page.goto(`${BASE}/case?id=SR-801&reset=1&as=specialist`);
await page.locator('[data-demo="verdict"]').waitFor();
await take.settle();
await take.start();

take.step("Pass-through recomputed", "+$95,000 insured: the proposal is not confirmed");
await take.pause(800);
await take.spotlightOn("verdict", page.locator('[data-demo="verdict"]'));
await take.pause(2600);
take.spotlightOff();

take.step("Plain-language explanation", "The reviewer agent explains; it cannot change numbers");
await take.spotlightOn("explanation", page.locator('[data-demo="explanation"]'));
await take.pause(3200);
take.spotlightOff();

take.step("Principals reconcile", "Appendix I shares match the signed ledger");
await take.moveTo(600, 650, 400);
await take.scroll({ by: 320 });
await take.pause(500);
await take.spotlightOn("recon", page.locator('[data-demo="recon"]'));
await take.pause(3000);
take.spotlightOff();

take.step("Escrow with no owner list", "SR-201: $910,000 held pending; Accept is disabled");
await page.goto(`${BASE}/case?id=SR-201`);
await page.locator('[data-demo="verdict"]').waitFor();
await take.pause(700);
await take.spotlightOn("verdict201", page.locator('[data-demo="verdict"]'));
await take.pause(2200);
take.spotlightOff();
await take.moveTo(600, 650, 400);
await take.scroll({ by: 320 });
await take.pause(400);
await take.spotlightOn("recon201", page.locator('[data-demo="recon"]'));
await take.pause(2800);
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
