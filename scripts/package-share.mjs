/**
 * Packages the static export (.next-export) for hosting on an exact-path static host (a claude.ai artifact):
 * renames the reserved `_next` folder to `nx`, drops root files whose names start with "_", adds an extension-less copy
 * of every page (`queue` beside `queue.html`), writes a redirect entry page, and emits files.json for publishing.
 *   node scripts/package-share.mjs <outDir>
 */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const src = new URL("../.next-export/", import.meta.url).pathname;
const out = process.argv[2];
if (!out) throw new Error("usage: node scripts/package-share.mjs <outDir>");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = {};
const TEXT = /\.(html|js|css|txt|json|map)$/;
for (const abs of walk(src)) {
  let rel = relative(src, abs);
  if (/^_(?!next\/)/.test(rel) || /^__next/.test(rel) || rel === "404.html" || rel === "index.html" || rel === "index.txt") continue;
  rel = rel.replace(/^_next\//, "nx/");
  const dest = join(out, rel);
  mkdirSync(join(dest, ".."), { recursive: true });
  if (TEXT.test(abs)) {
    let text = readFileSync(abs, "utf8").replaceAll("/_next/", "/nx/");
    // The host rejects a literal U+FFFD; in JS the escape sequence means the same character.
    if (abs.endsWith(".js")) text = text.replaceAll("\uFFFD", "\\uFFFD");
    writeFileSync(dest, text);
  }
  else cpSync(abs, dest);
  files[rel] = rel;
  if (rel.endsWith(".html") && !rel.includes("/")) files[rel.slice(0, -5)] = { from: rel, contentType: "text/html" };
}
writeFileSync(
  join(out, "index.html"),
  `<title>FDIC Secondary Review</title>
<style>:root{--bg:#ffffff;--fg:#1c2421}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#121715;--fg:#e8ede9;color-scheme:dark}}:root[data-theme="dark"]{--bg:#121715;--fg:#e8ede9;color-scheme:dark}body{background:var(--bg);color:var(--fg);font-family:system-ui,sans-serif;padding-block:40px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}</style>
<p>Opening the FDIC Deposit Insurance Determination prototype…</p>
<p><a href="/overview">Open it</a> if nothing happens.</p>
<script>location.replace("/overview");</script>
`,
);
writeFileSync(join(out, "files.json"), JSON.stringify(files, null, 1));
console.log(`${Object.keys(files).length} published paths, ${walk(out).length} files in ${out}`);
