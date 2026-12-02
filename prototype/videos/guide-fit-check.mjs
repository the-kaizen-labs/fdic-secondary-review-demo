// Run: node prototype/videos/guide-fit-check.mjs  (BASE=... for another copy)
// Short landscape screens, with the chapter list open on several steps: the card must stay fully on screen.
import { chromium } from "playwright";
const B = process.env.BASE ?? "http://localhost:3100";
const b = await chromium.launch(); const fails = [];
for (const [w, h] of [[1280, 500], [900, 420], [1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  for (const ch of ["closing", "beneficiaries", "matching", "trust"]) {
    await p.goto(`${B}/sign-in/?reset=1&as=specialist&guide=${ch}`); await p.waitForTimeout(3500);
    for (const menu of [false, true]) {
      if (menu) { await p.evaluate(() => document.querySelector('[data-guide-ui] button[aria-label="Chapters"]').click()); await p.waitForTimeout(400); }
      const r = await p.evaluate(() => { const x = document.querySelector('section[aria-label="Guided walkthrough"]').getBoundingClientRect(); return { t: x.top, b: x.bottom, l: x.left, r: x.right }; });
      const ok = r.t >= 0 && r.b <= h && r.l >= 0 && r.r <= w;
      if (!ok) fails.push(`${w}x${h} ${ch}${menu ? " +chapters" : ""}: ${Math.round(r.t)}..${Math.round(r.b)}`);
    }
  }
  await p.close();
}
await b.close();
console.log(fails.length ? `FAIL\n${fails.join("\n")}` : "Card stays on screen at all sizes, with and without the chapter list.");
process.exit(fails.length ? 1 : 0);
