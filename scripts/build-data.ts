/**
 * Shapes the reference package into app data. Run: node scripts/build-data.ts
 * - src/data/reference.json  the eight-case golden snapshot (unchanged)
 * - src/data/corpus.json     the 28 evidence-corpus cases with line-addressable documents and seeded primary proposals
 * Packet hashes are SHA-256 over the canonical JSON of each case's inputs.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), "utf8");
const LIMIT = 25_000_000;

function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v as object)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v);
}
const sha = (v: unknown) => createHash("sha256").update(canonical(v)).digest("hex");

const snapshot = JSON.parse(read("reference/snapshot.json"));
const corpus = JSON.parse(read("reference/evidence_corpus/cases.json"));

const DOC_LABEL: Record<string, string> = {
  fdic_trust_account_declaration: "Declaration for Trust Account (7200/27)",
  fdic_testamentary_declaration: "Testamentary / POD declaration (7200/09)",
  fdic_joint_declaration: "Declaration for Joint Ownership Account (7200/08)",
  fdic_custodian_declaration: "Custodian declaration (7200/13)",
  fdic_agency_declaration: "Declaration of Agency Account (7200/22) with Exhibit A",
  fdic_depositor_interview: "Depositor interview (7200/26)",
  revocable_trust_agreement: "Revocable trust agreement",
  irrevocable_trust_agreement: "Irrevocable trust agreement",
  trust_amendment: "Trust amendment",
  certification_of_trust: "Certification of trust",
  pod_beneficiary_designation: "POD beneficiary designation",
  signature_card: "Signature card",
  escrow_agreement: "Escrow agreement",
  escrow_trial_balance: "Escrow trial balance",
  customer_maintenance_record: "Customer maintenance record",
};

/**
 * Seeded primary-pass proposals for the corpus. Synthetic: each models a plausible shortcut a bank-data-only pass could
 * take (join rows as-is, accounts rated separately). They do not describe any FDIC system.
 */
type Seed = { insured: number; basis: string };
function primaryFor(c: any): Seed {
  const a = c.answer;
  const resolvedInsured = (a.buckets ?? []).reduce((n: number, b: any) => n + b.insured, 0);
  const same = (basis: string): Seed => ({ insured: resolvedInsured, basis });
  const bnf = new Set(c.links.filter((l: any) => l.rel_code === "BNF").map((l: any) => l.customer)).size;
  switch (c.id) {
    case "EX-007":
      return { insured: Math.min(c.total, LIMIT * 6), basis: "Revocable trust; six join beneficiaries counted without the five-beneficiary cap" };
    case "EX-012":
      return { insured: Math.min(c.total, LIMIT * 3), basis: "Irrevocable trust; three join beneficiaries counted including an organization" };
    case "EX-017":
      return { insured: resolvedInsured + 6_500_000, basis: "Pass-through allocated per Exhibit A; principal's direct savings rated separately" };
    case "EX-021":
      return { insured: resolvedInsured + 5_000_000, basis: "Custodial account rated separately from the minor's own savings" };
    case "EX-022":
      return { insured: resolvedInsured + 3_500_000, basis: "Custodial account rated separately from the minor's own savings" };
    case "EX-025":
      return { insured: c.total, basis: "Two source customer keys treated as two single-ownership depositors" };
    case "EX-027":
      return { insured: c.total, basis: "Official item rated separately from the payee's single-ownership account" };
  }
  if (a.status === "pending") {
    if (c.kind === "pass_through")
      return { insured: Math.min(c.total, LIMIT), basis: "Coded BUS with an AGT join; treated as the agent's corporate deposit" };
    if (c.kind === "joint") return { insured: Math.min(c.total, LIMIT * 2), basis: "Joint category; equal shares from the join" };
    return { insured: Math.min(c.total, LIMIT * Math.max(1, bnf)), basis: `Trust category; ${bnf} beneficiaries taken from the join` };
  }
  const basis: Record<string, string> = {
    trust: "Revocable trust category; unique beneficiaries taken from joins and declarations",
    pod: "Revocable trust category (POD); beneficiaries per the bank's designation on file",
    joint: "Joint category; equal shares across qualifying joint accounts",
    irrevocable_trust: "Irrevocable trust category; beneficiaries from the trust agreement",
    identity: "Single-ownership depositors keyed on distinct customer identifiers",
    deceased_owner: "Single ownership; owner's death within six months of failure",
    pass_through: "Pass-through allocated per Exhibit A",
    custodian: "Single ownership of the minor",
    single_official_item: "Single ownership with official item aggregated",
  };
  return same(basis[c.kind] ?? "Primary category per Appendix C ownership indicator");
}

const BOILERPLATE = /^(PRIVACY ACT STATEMENT|PAPERWORK REDUCTION ACT NOTICE)/;
const corpusCases = corpus.cases.map((c: any) => {
  const documents: Record<string, { title: string; kind: string; accounts: string[]; lines: string[]; boilerplate: number[] }> = {};
  for (const name of c.documents) {
    const text = read(`reference/evidence_corpus/clean/${name}`);
    const lines = text.split("\n");
    const kind = name.replace(/^SYNTH_/, "").replace(/_\d{3}_.*$/, "");
    const key = name.replace(/^SYNTH_/, "").replace(/\.md$/, "");
    documents[key] = {
      title: DOC_LABEL[kind] ?? kind,
      kind,
      accounts: c.accounts.map((a: any) => a.id).filter((id: string) => text.includes(id)),
      lines,
      boilerplate: lines.flatMap((l, i) => (BOILERPLATE.test(l) ? [i + 1] : [])),
    };
  }
  const primary = primaryFor(c);
  const answerInsured = (c.answer.buckets ?? []).reduce((n: number, b: any) => n + b.insured, 0);
  const pending = c.answer.status === "pending";
  const out = {
    id: c.id,
    kind: c.kind,
    scenario: c.scenario,
    accounts: c.accounts,
    customers: c.customers,
    links: c.links,
    documents,
    answer: c.answer,
    total: c.total,
    primary: {
      basis: primary.basis,
      insured: primary.insured,
      uninsured: c.total - primary.insured,
      variance: pending ? null : answerInsured - primary.insured,
    },
  };
  return { ...out, hash: sha({ accounts: c.accounts, customers: c.customers, links: c.links, documents, primary: out.primary }) };
});

mkdirSync(new URL("src/data/", root), { recursive: true });
writeFileSync(new URL("src/data/reference.json", root), JSON.stringify({ ...snapshot, hash: sha(snapshot) }));
writeFileSync(new URL("src/data/corpus.json", root), JSON.stringify(corpusCases));
const notConfirmed = corpusCases.filter((c: any) => c.primary.variance).length;
console.log(`reference: ${snapshot.accounts.length} accounts; corpus: ${corpusCases.length} cases, ${notConfirmed} seeded primary discrepancies`);
