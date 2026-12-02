// Checks the Guided walkthrough switch, resume, and the guide-aware Reset demo, with real clicks.
//   node prototype/videos/guide-controls-check.mjs
import { chromium } from "playwright";
const B = process.env.BASE ?? "http://localhost:3100";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(15000);
const fails = [];
const expect = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) fails.push(msg); };
const sw = () => p.getByRole("switch", { name: "Guided walkthrough" });
const card = () => p.locator('section[aria-label="Guided walkthrough"]');
const g = () => p.evaluate(() => window.__fdicGuide ? { i: window.__fdicGuide.index, id: window.__fdicGuide.id } : null);
const settle = (ms = 1500) => p.waitForTimeout(ms);

if (process.env.PASSWORD) {
  await p.goto(`${B}/`);
  await p.locator("input[name=password]").fill(process.env.PASSWORD);
  await p.locator("button[type=submit]").click();
  await p.waitForLoadState("networkidle");
}
await p.goto(`${B}/overview/?reset=1&as=specialist&guide=0`); await settle();
expect((await sw().getAttribute("aria-checked")) === "false" && !(await card().count()), "unguided start: switch Off, no guide");

await sw().click(); await settle();
expect((await sw().getAttribute("aria-checked")) === "true" && (await card().count()) === 1, "switch On shows the guide");
expect((await g())?.i === 0, "guide starts at step 1");

await p.getByRole("button", { name: "Sign in with your PIV card" }).click(); await settle(1800);
await card().getByRole("button", { name: /Next/ }).click(); await settle(600);
await p.getByRole("link", { name: /Open the closing/ }).or(p.getByRole("button", { name: /Open the closing/ })).first().click(); await settle(1500);
for (let k = 0; k < 3; k++) { await card().getByRole("button", { name: /Next/ }).click(); await settle(600); }
await p.getByRole("button", { name: /Watch the agent review run/ }).click(); await settle(2500);
const at = (await g())?.i;
expect(at === 7, `guide advanced to step 8 on the review run (at ${at + 1})`);

await sw().click(); await settle();
expect(!(await card().count()) && (await sw().getAttribute("aria-checked")) === "false", "switch Off hides the guide");
await p.goto(`${B}/queue?as=specialist`); await settle();
await sw().click(); await settle(3000);
expect((await g())?.i === 7 && p.url().includes("/review-run"), "switch On resumes at the same step and reopens its screen");

// Make a change, then Reset demo with the guide on.
await p.goto(`${B}/queue?as=specialist`); await settle();
await p.getByRole("button", { name: /Sample and clear all ready/ }).click(); await settle(600);
await p.locator("[role=alertdialog],[role=dialog]").getByRole("button", { name: "Clear with this rationale" }).click(); await settle();
await p.getByRole("button", { name: "Reset demo" }).click(); await settle(500);
await p.locator("[role=alertdialog],[role=dialog]").getByRole("button", { name: "Reset demo" }).click(); await settle(3000);
expect((await g())?.i === 0 && p.url().includes("/sign-in"), "Reset demo with the guide on restarts it at step 1 on sign-in");
await p.goto(`${B}/overview?as=specialist`); await settle();
const routing = await p.locator('[data-demo="routing"]').innerText();
expect(/0 cleared/.test(routing), "Reset demo restored the data (nothing cleared)");

// Guide off, then reset from the avatar menu.
await sw().click(); await settle();
await p.goto(`${B}/runs?as=specialist`); await settle();
await p.getByRole("button", { name: /Switch persona/ }).click(); await settle(400);
await p.getByRole("menuitem", { name: /Reset demo data/ }).click(); await settle(2500);
expect(p.url().includes("/sign-in") && !(await card().count()), "menu reset with the guide off goes to sign-in, guide stays off");
await p.goto(`${B}/overview?as=specialist`); await settle();
await p.getByRole("button", { name: /Switch persona/ }).click(); await settle(400);
await p.getByRole("menuitem", { name: /Guided walkthrough: off/ }).click(); await settle(2000);
expect((await card().count()) === 1 && (await sw().getAttribute("aria-checked")) === "true", "menu item turns the guide on, and the switch follows");

// Opening the guided start link again after moving ahead must start over at step 1 (the link also resets the data).
await p.goto(`${B}/sign-in/?reset=1&as=specialist&guide=1`); await settle(2000);
await p.getByRole("button", { name: "Sign in with your PIV card" }).click(); await settle(1800);
await card().getByRole("button", { name: /Next/ }).click(); await settle(600);
await p.goto(`${B}/sign-in/?reset=1&as=specialist&guide=1`); await settle(2500);
expect((await g())?.i === 0, `reopening the guided start link starts over at step 1 (at ${(await g())?.i + 1})`);

await b.close();
if (fails.length) { console.log(`\n${fails.length} failed`); process.exit(1); }
console.log("\nGuide switch and reset behave like the VA demo.");
