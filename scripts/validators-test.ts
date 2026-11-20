/** Validator unit tests: good, invented-quote, wrong-line, wrong-role, name-only merge, changed numbers. Run: node scripts/validators-test.ts */
import assert from "node:assert/strict";
import { validateExtractor, validateMatcher, validateReviewer, validateCategorizer } from "../src/si/validators.ts";

const docs = {
  "T-17": { lines: ["Certified current schedule • page 1", "Sole grantor: Nora Bell.", "Current eligible individual beneficiary: Eli Bell.", "Current eligible individual beneficiary: Maya Bell."] },
};
let pass = 0, fail = 0;
const t = (name: string, fn: () => void) => { try { fn(); pass++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}: ${(e as Error).message}`); } };

t("extractor keeps an exact span", () => {
  const v = validateExtractor({ findings: [{ doc: "T-17", line: 4, quote: "beneficiary: Maya Bell", role: "beneficiary", party: "Maya Bell" }] }, docs);
  assert.equal(v.kept.length, 1); assert.equal(v.dropped.length, 0);
});
t("extractor drops an invented quote", () => {
  const v = validateExtractor({ findings: [{ doc: "T-17", line: 4, quote: "beneficiary: Maya R. Bell", role: "beneficiary", party: "Maya Bell" }] }, docs);
  assert.equal(v.kept.length, 0); assert.match(v.dropped[0]!.reasons.join(), /not found verbatim/);
});
t("extractor drops a wrong line", () => {
  const v = validateExtractor({ findings: [{ doc: "T-17", line: 3, quote: "beneficiary: Maya Bell", role: "beneficiary", party: "Maya Bell" }] }, docs);
  assert.equal(v.kept.length, 0);
});
t("extractor drops a wrong role", () => {
  const v = validateExtractor({ findings: [{ doc: "T-17", line: 2, quote: "Sole grantor: Nora Bell", role: "settlor-ish", party: "Nora Bell" }] }, docs);
  assert.equal(v.kept.length, 0); assert.match(v.dropped[0]!.reasons.join(), /not in the enumerated roles/);
});
t("extractor drops an unknown document and a line out of range", () => {
  const v = validateExtractor({ findings: [
    { doc: "X-1", line: 1, quote: "Sole grantor", role: "grantor", party: "Nora Bell" },
    { doc: "T-17", line: 99, quote: "Sole grantor", role: "grantor", party: "Nora Bell" },
  ] }, docs);
  assert.equal(v.dropped.length, 2);
});
const people = [
  { id: "C30", name: "Gabriel Torres", token: "X30", birth: "1982" },
  { id: "C31", name: "Gabe Torres", token: "X30", birth: "1982" },
  { id: "C50", name: "Jordan Lee", token: "X50", birth: "1970" },
  { id: "C51", name: "Jordon Lee", token: "X51", birth: "1988" },
];
const comps = (identifier: string, birth: string) => ({ identifier, birth, address: "missing", institution_confirmation: "missing" });
t("matcher keeps a strong-identifier merge", () => {
  const v = validateMatcher({ pairs: [{ a: "C30", b: "C31", decision: "same", components: comps("match", "match") }] }, people);
  assert.equal(v.kept.length, 1); assert.equal(v.kept[0]!.needsApproval, false);
});
t("matcher drops a component that contradicts the tokens", () => {
  const v = validateMatcher({ pairs: [{ a: "C50", b: "C51", decision: "same", components: comps("match", "mismatch") }] }, people);
  assert.equal(v.kept.length, 0); assert.match(v.dropped[0]!.reasons.join(), /contradicts source tokens/);
});
t("matcher holds a name-only merge for human approval", () => {
  const v = validateMatcher({ pairs: [{ a: "C50", b: "C51", decision: "same", components: comps("mismatch", "mismatch") }] }, people);
  assert.equal(v.kept[0]!.needsApproval, true); assert.equal(v.checks.find((c) => c.name === "No merge on name alone")!.ok, false);
});
t("reviewer passes when every figure is an engine amount", () => {
  const v = validateReviewer({ agreement: "confirmed", rule_section: "12 CFR 330.10", explanation: "The recomputation confirms the primary proposal of $500,000.00 insured on a closing total of $620,000.00.", citations: [{ doc: "T-17", line: 2, quote: "Sole grantor: Nora Bell" }] }, docs, { agreement: "confirmed", figures: [50000000, 62000000] });
  assert.equal(v.kept.length, 1);
});
t("reviewer is dropped when it invents a number", () => {
  const v = validateReviewer({ agreement: "confirmed", explanation: "Coverage should be $750,000.00 because three beneficiaries are named in total here.", citations: [] }, docs, { agreement: "confirmed", figures: [50000000, 62000000] });
  assert.equal(v.kept.length, 0); assert.deepEqual(v.strayFigures, ["$750,000.00"]);
});
t("reviewer is dropped when it contradicts the engine's agreement", () => {
  const v = validateReviewer({ agreement: "confirmed", explanation: "The recomputation agrees with everything in the primary proposal for this owner.", citations: [] }, docs, { agreement: "not_confirmed", figures: [] });
  assert.equal(v.kept.length, 0);
});
t("categorizer flags disagreement with the engine path and missing accounts", () => {
  const v = validateCategorizer({ accounts: [{ account: "A101", part330_category: "330.6 single ownership", dp_ownership_ind: "SGL", claims_category: "SGL", citations: [{ doc: "T-17", line: 2, quote: "Sole grantor" }] }] }, docs, ["A101", "A102"], { A101: ["330.10 revocable trust"] });
  assert.deepEqual(v.disagreements, ["A101"]); assert.equal(v.checks.find((c) => c.name === "Account coverage")!.ok, false);
});
t("categorizer abstention is kept and reported", () => {
  const v = validateCategorizer({ accounts: [{ account: "A101", part330_category: "undetermined", abstain: true }] }, docs, ["A101"], {});
  assert.deepEqual(v.abstentions, ["A101"]);
});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
