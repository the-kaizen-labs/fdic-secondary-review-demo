// Dark-mode visitors (system setting, or "dark" saved by the old appearance menu) still get the light app.
import { chromium } from "playwright";
const B = process.env.BASE ?? "http://localhost:3100";
const b = await chromium.launch(); const fails = [];
for (const saved of [null, "dark"]) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const p = await ctx.newPage();
  if (saved) await p.addInitScript((v) => localStorage.setItem("theme", v), saved);
  for (const path of ["/sign-in/?reset=1&as=specialist&guide=0", "/overview/?as=specialist", "/queue/?as=specialist", "/case/?id=SR-101&as=specialist"]) {
    await p.goto(B + path); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => ({ dark: document.documentElement.classList.contains("dark"), h1: getComputedStyle(document.querySelector("h1")).color, main: getComputedStyle(document.querySelector("main") ?? document.body).backgroundColor }));

    if (r.dark) fails.push(`${saved ?? "system"} ${path}: dark class present`);
    console.log(saved ?? "system", path, JSON.stringify(r));
  }
  if (!saved) await p.screenshot({ path: process.argv[2] + "/dark-fixed.png" });
  await ctx.close();
}
await b.close();
console.log(fails.length ? "FAIL\n" + fails.join("\n") : "Light app in dark mode, including a saved dark preference.");
process.exit(fails.length ? 1 : 0);
