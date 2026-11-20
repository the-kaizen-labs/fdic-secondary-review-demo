const { createTake } = await import(process.env.DEMO_KIT);
import { BASE, meta, initScript, openTab, confirmDialog } from "../common.mjs";

const take = await createTake({ outDir: "take", meta: meta("Trust beneficiaries and relationship indicators", "Claims specialist · Dana Whitfield"), initScript });
const { page } = take;
page.setDefaultTimeout(20000);
await page.goto(`${BASE}/case?id=SR-101&reset=1&as=specialist`);
await page.locator('[data-demo="verdict"]').waitFor();
await take.settle();
await take.start();

take.step("The verdict comes first", "$500,000 insured confirms the primary proposal");
await take.pause(800);
await take.spotlightOn("verdict", page.locator('[data-demo="verdict"]'));
await take.pause(2600);
take.spotlightOff();

take.step("Explained in plain language", "The reviewer agent cites the rule and the lines");
await take.spotlightOn("explanation", page.locator('[data-demo="explanation"]'));
await take.pause(3200);
take.spotlightOff();

take.step("Bank records vs. evidence", "The join omits Maya Bell on account A101");
const recon = page.locator('[data-demo="recon"]');
await take.moveTo(600, 650, 400);
await take.scroll({ by: 320 });
await take.pause(500);
await take.spotlightOn("recon", recon);
await take.pause(3200);
take.spotlightOff();

take.step("Open the signed line", "The declaration names her as a beneficiary");
await take.click(recon.getByRole("button", { name: /Beneficiary · T-17 line 4/ }).first(), { ax: 0.3 });
await page.locator("li.outline").first().waitFor();
await take.pause(700);
await take.spotlightOn("line", page.locator("li.outline").first());
await take.pause(2400);
take.spotlightOff();

take.step("Accept with a rationale", "Note, packet hash and policy version recorded");
await take.click(page.getByRole("button", { name: "Accept worksheet", exact: true }).first(), { ax: 0.5 });
await confirmDialog(take, page, "Accept worksheet");
await openTab(take, page, /Audit trail/);
await take.spotlightOn("history", page.locator('[data-demo="history"]'));
await take.pause(2600);
take.spotlightOff();
const tl = await take.finish({ hold: 1.2 });
console.log(`take: ${tl.duration.toFixed(1)}s, ${tl.steps.length} steps`);
