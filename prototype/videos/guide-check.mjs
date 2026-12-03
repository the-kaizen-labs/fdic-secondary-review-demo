// Walks every step of the guided walkthrough, clicking what a presenter would click, and fails if any step can't find
// what it points at. Run after any change to the demo:  node prototype/videos/guide-check.mjs
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:3100";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(process.env.W ?? 1440), height: Number(process.env.H ?? 900) } });
const errors = [];
// OFFLINE=1 blocks every request that leaves this machine, to prove the demo runs with no internet.
const outbound = new Set();
if (process.env.OFFLINE) {
  await page.route("**/*", (route) => {
    const host = new URL(route.request().url()).hostname;
    if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost")) return route.continue();
    outbound.add(route.request().url());
    return route.abort();
  });
}
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text().slice(0, 200)}`));
// Behind the Kaizen site's password gate: unlock once, then the cookie covers the rest.
if (process.env.PASSWORD) {
  await page.goto(`${BASE}/`);
  await page.locator("input[name=password]").fill(process.env.PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForLoadState("networkidle");
  errors.length = 0; // the password page itself answers 401 before unlock
}
await page.goto(`${BASE}/sign-in/?reset=1&as=specialist&guide=1`);

const guide = () => page.evaluate(() => {
  const g = window.__fdicGuide;
  return g ? { index: g.index, total: g.total, id: g.id, action: g.action, onPage: g.onPage, found: g.found } : null;
});
const waitFor = async (pred, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const g = await guide().catch(() => null);
    if (g && pred(g)) return g;
    await page.waitForTimeout(150);
  }
  return guide().catch(() => null);
};

const misses = [];
let g = await waitFor((x) => x.index === 0, 20000);
const total = g.total;
for (let i = 0; i < total; i += 1) {
  g = await waitFor((x) => x.index === i, 15000);
  if (!g || g.index !== i) {
    misses.push(`step ${i + 1}: guide never reached this step (stuck at ${g?.index + 1} ${g?.id})`);
    break;
  }
  g = await waitFor((x) => x.index === i && x.onPage, 2500);
  if (!g.onPage) await page.evaluate(() => window.__fdicGuide.open());
  g = await waitFor((x) => x.index === i && x.onPage && x.found, 12000);
  if (!g.onPage || !g.found) {
    misses.push(`step ${i + 1} (${g.id}): ${g.onPage ? "target not found" : "wrong page"}`);
    if (process.env.SHOTS) await page.screenshot({ path: `guide-miss-${i + 1}.png` });
    await page.evaluate(() => window.__fdicGuide.next());
    continue;
  }
  await page.waitForTimeout(400);
  const box = await page.evaluate(() => {
    const r = document.querySelector('section[aria-label="Guided walkthrough"]')?.getBoundingClientRect();
    return r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right, vw: innerWidth, vh: innerHeight } : null;
  });
  if (box && (box.top < 0 || box.left < 0 || box.bottom > box.vh || box.right > box.vw))
    misses.push(`step ${i + 1} (${g.id}): guide card runs off screen (${Math.round(box.top)}-${Math.round(box.bottom)} of ${box.vh})`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${String(i + 1).padStart(2, "0")}-${g.id}.png` });
  await page.evaluate(() => window.__fdicGuide.assist?.());
  await page.waitForTimeout(250);
  if (g.action === "click") await page.evaluate(() => window.__fdicGuide.clickTarget());
  else await page.evaluate(() => window.__fdicGuide.next());
  process.stdout.write(`ok   ${String(i + 1).padStart(2)} ${g.id}\n`);
}
// The story's state changes should all be on the record.
await page.goto(`${BASE}/activity?as=specialist`);
await page.waitForTimeout(1500);
const activity = await page.locator("main").innerText();
for (const want of ["SR-101", "SR-301", "SR-201", "routine"]) if (!activity.includes(want)) misses.push(`activity log has no entry mentioning ${want}`);
if (process.env.OFFLINE) {
  if (outbound.size) misses.push(...[...outbound].map((u) => `tried to reach the internet: ${u}`));
  else console.log("Offline: no request left this machine.");
}
await browser.close();
if (errors.length) misses.push(...[...new Set(errors)].map((e) => `page error: ${e}`));
if (misses.length) {
  console.log(`\n${misses.length} problem(s):\n- ${misses.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nAll ${total} guided steps found their targets.`);
