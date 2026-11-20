const { createTake } = await import(process.env.DEMO_KIT);
import { BASE, meta, initScript, openTab, confirmDialog } from "../common.mjs";

const take = await createTake({ outDir: "take", meta: meta("Trust beneficiaries and relationship indicators", "Claims specialist · Dana Whitfield"), initScript });
const { page } = take;
page.setDefaultTimeout(20000);
await page.goto(`${BASE}/cases/SR-101?reset=1&as=specialist`);
await page.locator('[data-demo="confirmation"]').waitFor();
await take.settle();
await take.start();

take.step("Recompute from source", "$500,000 insured confirms the primary proposal");
await take.pause(800);
await take.spotlightOn("confirm", page.locator('[data-demo="confirmation"]'));
await take.pause(2200);
take.spotlightOff();

take.step("The bank join has a gap", "Appendix G omits Maya Bell on account A101");
await openTab(take, page, "Relationships");
await take.spotlightOn("join", page.getByRole("table").first());
await take.pause(2600);
take.spotlightOff();

take.step("Agents cite exact lines", "Grantor and beneficiaries, each with a verbatim quote");
await openTab(take, page, "Agent review");
const ex = page.locator('[data-demo="agent-extractor"]');
await ex.scrollIntoViewIfNeeded();
await take.pause(500);
await take.spotlightOn("extractor", ex);
await take.pause(2800);
take.spotlightOff();

take.step("Open the cited line", "The evidence opens on the line the agent quoted");
const cite = ex.getByRole("button", { name: /Maya Bell/ }).first();
await take.click(cite, { ax: 0.3 });
await page.locator("[data-cited]").first().waitFor();
await take.pause(700);
await take.spotlightOn("line", page.locator("li.outline").first());
await take.pause(2200);
take.spotlightOff();

take.step("Accept with a rationale", "The note, packet hash and policy version are recorded");
await take.click(page.getByRole("button", { name: "Accept worksheet", exact: true }).first(), { ax: 0.5 });
await confirmDialog(take, page, "Accept worksheet");

take.step("Traceable audit trail", "Export the packet with evidence, runs and history");
await openTab(take, page, /Audit trail/);
await take.spotlightOn("history", page.locator('[data-demo="history"]'));
await take.pause(2600);
take.spotlightOff();
const tl = await take.finish({ hold: 1.2 });
console.log(`take: ${tl.duration.toFixed(1)}s, ${tl.steps.length} steps`);
