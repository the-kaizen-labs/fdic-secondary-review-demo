/**
 * One review-case model for every population: the eight golden cases (recomputed by the TypeScript engine), the 28
 * evidence-corpus cases (answer key from the corpus generator), and the generated scale population.
 * Takes its data as arguments so the Node agent runner and the browser share it.
 */
import { LIMIT, review, type Account, type Bucket, type Citation, type Customer, type Link, type Snapshot } from "../engine/coverage.ts";
import { route, type PolicyDecision } from "../engine/policy.ts";
import { canonical, sha256 } from "../lib/sha256.ts";

export type CaseSource = "golden" | "corpus" | "generated";

/** FDIC's own words for why an account needs additional review (the written scenario). */
export const EXCEPTION_TYPES = [
  "Account ownership",
  "Depositor relationships",
  "Fiduciary capacity",
  "Beneficiary information",
  "Data quality",
] as const;
export type ExceptionType = (typeof EXCEPTION_TYPES)[number] | "Primary proposal variance" | "Balance threshold" | "None";

const GOLDEN_EXCEPTION: Record<string, ExceptionType> = {
  "SR-101": "Beneficiary information",
  "SR-201": "Fiduciary capacity",
  "SR-301": "Depositor relationships",
  "SR-401": "Account ownership",
  "SR-501": "Depositor relationships",
  "SR-601": "Data quality",
  "SR-701": "None",
  "SR-801": "Fiduciary capacity",
};
export const CORPUS_EXCEPTION: Record<string, ExceptionType> = {
  trust: "Beneficiary information",
  pod: "Beneficiary information",
  irrevocable_trust: "Beneficiary information",
  joint: "Account ownership",
  pass_through: "Fiduciary capacity",
  custodian: "Fiduciary capacity",
  identity: "Depositor relationships",
  single_official_item: "Account ownership",
  deceased_owner: "Account ownership",
};
export type CaseDoc = { title: string; kind: string; accounts: string[]; lines: string[]; hidden: number[] };
export type ReviewCase = {
  id: string;
  source: CaseSource;
  kind: string;
  category: string;
  subject: string;
  rule: string;
  reason: string;
  action: string;
  scenario?: string;
  balance: number;
  buckets: Bucket[];
  pending: boolean;
  insured: number;
  uninsured: number;
  primary: { basis: string; insured: number; uninsured: number; variance: number | null };
  confirmation: "Confirmed" | "Not confirmed" | "Pending";
  accounts: Account[];
  customers: Customer[];
  links: Link[];
  documents: Record<string, CaseDoc>;
  citations: Citation[];
  checks: string[];
  evidenceNeeded?: string;
  exceptionType: ExceptionType;
  legalQuestion: boolean;
  ownerCodeGap: boolean;
  aliasProposed: boolean;
  nearName: boolean;
  policy: PolicyDecision;
  hash: string;
  rulesVersion: string;
};

export const CORPUS_RULE: Record<string, string> = {
  trust: "330.10",
  pod: "330.10",
  irrevocable_trust: "330.10",
  joint: "330.9",
  pass_through: "330.5 / 330.7",
  custodian: "330.6",
  identity: "330.6",
  single_official_item: "330.6",
  deceased_owner: "330.6 / 330.3(j)",
};
export const CORPUS_KIND: Record<string, string> = {
  trust: "Trust beneficiary reconciliation",
  pod: "POD beneficiary reconciliation",
  irrevocable_trust: "Irrevocable trust review",
  joint: "Joint ownership review",
  pass_through: "Pass-through reconciliation",
  custodian: "Custodial account aggregation",
  identity: "Depositor matching",
  single_official_item: "Official item aggregation",
  deceased_owner: "Deceased owner review",
};
const CATEGORY: Record<string, string> = {
  "330.10": "Trust (REV / IRR)",
  "330.9": "Joint (JNT)",
  "330.6": "Single (SGL)",
  "330.5": "Unmapped",
  "330.5 / 330.7": "Agency / escrow (BUS-ESC)",
  "330.5 / 330.6 / 330.7": "Agency / escrow (BUS-ESC)",
  "330.6 / 330.3(j)": "Single (SGL)",
};

/** Lines hidden from reviewers and models: the generator's front matter (it carries answer-key hints). */
export function hiddenLines(lines: string[]): number[] {
  const open = lines.indexOf("---");
  const close = open >= 0 ? lines.indexOf("---", open + 1) : -1;
  if (open < 0 || close < 0) return [];
  return Array.from({ length: close - open + 1 }, (_, i) => open + i + 1);
}

const confirmation = (pending: boolean, variance: number | null): ReviewCase["confirmation"] =>
  pending ? "Pending" : variance ? "Not confirmed" : "Confirmed";

/* ---------------------------------------------- golden ---------------------------------------------- */
export function goldenCases(snapshot: Snapshot & { hash: string }): ReviewCase[] {
  return review(snapshot).map((c) => {
    const pending = c.buckets.length === 0;
    const insured = c.buckets.reduce((n, b) => n + b.insured, 0);
    const uninsured = c.buckets.reduce((n, b) => n + b.uninsured, 0);
    const ownerCodeGap = c.checks.some((x) => /join omits|has no PRI, SEC or MIN/.test(x));
    const aliasProposed = c.kind === "Duplicate depositor candidate";
    const nearName = c.kind === "Similar-name collision";
    const variance = c.primary?.variance ?? null;
    const documents: Record<string, CaseDoc> = {};
    for (const [k, d] of Object.entries(c.documents))
      documents[k] = { title: d.lines[0] ?? k, kind: "excerpt", accounts: d.accounts, lines: d.lines, hidden: [] };
    const evidenceNeeded =
      c.id === "SR-201"
        ? "Declaration of Agency Account (7200/22) with an Exhibit A ownership list that reconciles to the $910,000.00 bank balance"
        : c.id === "SR-601"
          ? "Signed account agreement and a validated mapping for the account's ownership capacity"
          : undefined;
    return {
      id: c.id,
      source: "golden" as const,
      kind: c.kind,
      category: CATEGORY[c.rule] ?? c.rule,
      subject: c.subject,
      rule: c.rule,
      reason: c.reason,
      action: c.action,
      balance: c.balance,
      buckets: c.buckets,
      pending,
      insured,
      uninsured,
      primary: { basis: c.primary!.basis, insured: c.primary!.insured, uninsured: c.primary!.uninsured, variance },
      confirmation: confirmation(pending, variance),
      accounts: c.accounts,
      customers: c.customers,
      links: c.relationships,
      documents,
      citations: c.citations,
      checks: c.checks,
      evidenceNeeded,
      exceptionType: GOLDEN_EXCEPTION[c.id] ?? "None",
      legalQuestion: false,
      ownerCodeGap,
      aliasProposed,
      nearName,
      policy: route({ balance: c.balance, pending, variance, kind: c.kind, ownerCodeGap, aliasProposed, nearName }),
      hash: sha256(canonical({ accounts: c.accounts, customers: c.customers, links: c.relationships, documents: c.documents, primary: c.primary })),
      rulesVersion: c.version,
    };
  });
}

/* ---------------------------------------------- corpus ---------------------------------------------- */
export type CorpusCase = {
  id: string;
  kind: string;
  scenario: string;
  accounts: Account[];
  customers: Customer[];
  links: Omit<Link, "role">[];
  documents: Record<string, { title: string; kind: string; accounts: string[]; lines: string[]; boilerplate: number[] }>;
  answer: { status: string; buckets?: Bucket[]; pending?: number; basis?: string; reason?: string; needed?: string; evidence_needed?: string };
  total: number;
  primary: { basis: string; insured: number; uninsured: number; variance: number | null };
  hash: string;
};

const LEGAL = new Set(["EX-009", "EX-024"]);
const EVIDENCE_NEEDED: Record<string, string> = {
  "EX-009": "Death certificate for the deceased beneficiary and counsel's reading of the per stirpes provision",
  "EX-010": "Full trust agreement with dispositive provisions, or a Declaration for Trust Account (7200/27) listing beneficiaries",
  "EX-011": "Full trust agreement with dispositive provisions, or a Declaration for Trust Account (7200/27) listing beneficiaries",
  "EX-015": "Signature card and Declaration for Joint Ownership Account (7200/08) signed by every co-owner",
  "EX-019": "Revised Exhibit A to the Declaration of Agency Account (7200/22) that allocates the full bank balance",
  "EX-020": "Escrow trial balance as of close that reconciles to the bank balance",
  "EX-024": "Counsel's determination on a POD designation that names a trust",
};

export function corpusCases(cases: CorpusCase[]): ReviewCase[] {
  return cases.map((c) => {
    const pending = c.answer.status !== "resolved";
    const buckets = c.answer.buckets ?? [];
    const insured = buckets.reduce((n, b) => n + b.insured, 0);
    const uninsured = buckets.reduce((n, b) => n + b.uninsured, 0);
    const variance = c.primary.variance;
    const rule = CORPUS_RULE[c.kind] ?? "330";
    const ownerCodeGap = /omits|still (lists|carries)|coded BNF|coded as a beneficiary/.test(c.scenario);
    const aliasProposed = c.kind === "identity" && buckets.length === 1;
    const nearName = c.kind === "identity" && buckets.length > 1;
    const legalQuestion = LEGAL.has(c.id);
    const documents: Record<string, CaseDoc> = {};
    for (const [k, d] of Object.entries(c.documents))
      documents[k] = { title: d.title, kind: d.kind, accounts: d.accounts, lines: d.lines, hidden: hiddenLines(d.lines) };
    const links: Link[] = c.links.map((l) => ({ ...l, role: l.rel_code }));
    return {
      id: c.id,
      source: "corpus" as const,
      kind: CORPUS_KIND[c.kind] ?? c.kind,
      category: CATEGORY[rule] ?? rule,
      subject: c.accounts[0]!.title,
      rule,
      reason: c.scenario,
      action: pending
        ? `Hold ${pending ? "the group" : ""} pending: ${EVIDENCE_NEEDED[c.id] ?? "additional ownership evidence"}.`
        : "Verify the cited evidence against the Appendix G join and accept the worksheet.",
      scenario: c.scenario,
      balance: c.total,
      buckets,
      pending,
      insured,
      uninsured,
      primary: c.primary,
      confirmation: confirmation(pending, variance),
      accounts: c.accounts,
      customers: c.customers,
      links,
      documents,
      citations: [],
      checks: [
        c.scenario,
        ...(c.answer.basis ? [c.answer.basis] : []),
        pending
          ? `Primary proposal of ${usd(c.primary.insured)} insured cannot be confirmed until ownership evidence arrives.`
          : variance
            ? `Primary proposal of ${usd(c.primary.insured)} insured could not be confirmed. The recomputed insured amount is ${usd(Math.abs(variance))} ${variance > 0 ? "higher" : "lower"}.`
            : `Recomputation confirms the primary proposal of ${usd(c.primary.insured)} insured.`,
        `${c.accounts.length} deposit row(s) • closing total ${usd(c.total)}.`,
      ],
      evidenceNeeded: pending ? EVIDENCE_NEEDED[c.id] : undefined,
      exceptionType: CORPUS_EXCEPTION[c.kind] ?? "Account ownership",
      legalQuestion,
      ownerCodeGap,
      aliasProposed,
      nearName,
      policy: route({ balance: c.total, pending, variance, kind: c.kind, legalQuestion, ownerCodeGap, aliasProposed, nearName }),
      hash: c.hash,
      rulesVersion: "corpus-answer-key-2026.11.20",
    };
  });
}

function usd(cents: number) {
  const abs = Math.abs(cents);
  return `${cents < 0 ? "-" : ""}$${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
}

export { LIMIT };
