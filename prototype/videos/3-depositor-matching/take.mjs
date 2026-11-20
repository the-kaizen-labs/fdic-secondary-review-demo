const { createTake } = await import(process.env.DEMO_KIT);
import { BASE, meta, initScript, openTab, confirmDialog } from "../common.mjs";

const take = await createTake({ outDir: "take", meta: meta("Depositor matching and supervisor sign-off", "Specialist → Supervisor"), initScript });
const { page } = take;
page.setDefaultTimeout(20000);
await page.goto(`${BASE}/cases/SR-301?reset=1&as=specialist`);
await page.locator('[data-demo="confirmation"]').waitFor();
await take.settle();
await take.start();

take.step("Proposal not confirmed", "Two customer keys, one person: −$60,012.50 insured");
await take.pause(800);
await take.spotlightOn("confirm", page.locator('[data-demo="confirmation"]'));
await take.pause(2600);
take.spotlightOff();

take.step("Matcher shows its evidence", "Identity token and birth year match; name alone never merges");
await openTab(take, page, "Agent review");
const m = page.locator('[data-demo="agent-matcher"]');
await m.scrollIntoViewIfNeeded();
await take.pause(500);
await take.spotlightOn("matcher", m);
await take.pause(3000);
take.spotlightOff();

take.step("Contrast: similar names", "SR-501 keeps Jordan and Jordon Lee separate");
await page.goto(`${BASE}/cases/SR-501`);
await page.locator('[data-demo="worksheet"]').waitFor();
await take.pause(600);
await take.spotlightOn("worksheet", page.locator('[data-demo="worksheet"]'));
await take.pause(2600);
take.spotlightOff();

take.step("Submit for sign-off", "Supervisor threshold: a second person must approve");
await page.goto(`${BASE}/cases/SR-301`);
const submit = page.getByRole("button", { name: "Accept and submit for sign-off" });
await submit.waitFor();
await take.pause(600);
await take.click(submit, { ax: 0.5 });
await confirmDialog(take, page, "Submit for sign-off");

take.step("Hand off to the supervisor", "Persona switch: Marcus Oyelaran's queue");
await take.click(page.getByRole("button", { name: /Switch persona/ }), { ax: 0.5 });
await take.pause(500);
await take.click(page.getByRole("menuitemradio", { name: /Marcus Oyelaran/ }), { ax: 0.3 });
const row = page.getByRole("link", { name: "SR-301", exact: true });
await row.waitFor();
await take.pause(1000);
await take.click(row, { ax: 0.5 });

take.step("Supervisor signs off", "The preparer cannot also approve");
const sign = page.getByRole("button", { name: "Sign off", exact: true });
await sign.waitFor();
await take.pause(700);
await take.click(sign, { ax: 0.5 });
const dlg = page.getByRole("alertdialog").or(page.getByRole("dialog")).last();
await dlg.waitFor();
await take.click(dlg.locator("textarea"), { ax: 0.3 });
await take.type("Identity evidence reviewed; combined worksheet approved.");
await take.pause(400);
await take.click(dlg.getByRole("button", { name: "Sign off", exact: true }), { ax: 0.5 });
await page.locator("[data-sonner-toast]").first().waitFor();
await take.pause(800);
await openTab(take, page, /Audit trail/);
await take.spotlightOn("history", page.locator('[data-demo="history"]'));
await take.pause(2600);
take.spotlightOff();
const tl = await take.finish({ hold: 1.2 });
console.log(`take: ${tl.duration.toFixed(1)}s, ${tl.steps.length} steps`);
