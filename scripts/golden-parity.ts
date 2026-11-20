/** Golden parity + negative controls for the TypeScript engine. Run: node scripts/golden-parity.ts */
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { review, type Snapshot } from "../src/engine/coverage.ts";

const snapshot: Snapshot = JSON.parse(readFileSync(new URL("../reference/snapshot.json", import.meta.url), "utf8"));
const golden = JSON.parse(readFileSync(new URL("../reference/golden_cases.json", import.meta.url), "utf8"));
const keep = ["id", "kind", "rule", "balance", "buckets", "risk", "status", "routing_basis", "confidence", "primary", "citations"] as const;
let pass = 0, fail = 0;
function test(name: string, fn: () => void) {
  try { fn(); pass++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${(e as Error).message.split("\n").slice(0, 6).join("\n     ")}`); }
}
const cases = review(snapshot);
test("case order and count match golden", () => assert.deepEqual(cases.map((c) => c.id), golden.cases.map((c: { id: string }) => c.id)));
for (const g of golden.cases) {
  test(`${g.id} matches golden to the cent`, () => {
    const c = cases.find((x) => x.id === g.id)!;
    const picked = Object.fromEntries(keep.map((k) => [k, c[k]]));
    assert.deepEqual(picked, g);
  });
}
test("closing totals reconcile", () => {
  const t = {
    closing: cases.reduce((n, c) => n + c.balance, 0),
    insured: cases.reduce((n, c) => n + c.buckets.reduce((m, b) => m + b.insured, 0), 0),
    uninsured: cases.reduce((n, c) => n + c.buckets.reduce((m, b) => m + b.uninsured, 0), 0),
    pending: cases.filter((c) => !c.buckets.length).reduce((n, c) => n + c.balance, 0),
  };
  assert.deepEqual(t, golden.totals);
  assert.equal(t.closing, t.insured + t.uninsured + t.pending);
  assert.equal(t.closing, snapshot.accounts.reduce((n, a) => n + a.balance + a.interest, 0));
});
const clone = (): Snapshot => structuredClone(snapshot);
test("negative: missing trust schedule leaves SR-101 pending", () => {
  const s = clone(); delete s.documents["T-17"];
  assert.equal(review(s).find((c) => c.id === "SR-101")!.buckets.length, 0);
});
test("negative: ledger mismatch leaves SR-801 pending", () => {
  const s = clone(); s.accounts.find((a) => a.id === "A801")!.balance += 100;
  s.primary!["A801"]!.uninsured += 100;
  assert.equal(review(s).find((c) => c.id === "SR-801")!.buckets.length, 0);
});
test("negative: unreconciled primary proposal throws", () => {
  const s = clone(); s.primary!["A701"]!.insured += 1;
  assert.throws(() => review(s), /does not reconcile/);
});
test("negative: unknown link throws", () => {
  const s = clone(); s.links.push({ account: "A999", customer: "C10", role: "PRI", rel_code: "PRI", bene_code: "", source_file: "G" });
  assert.throws(() => review(s), /Unlinked input row/);
});
test("negative: similar name alone never merges (SR-501 keeps two owners)", () => {
  assert.equal(cases.find((c) => c.id === "SR-501")!.buckets.length, 2);
});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
