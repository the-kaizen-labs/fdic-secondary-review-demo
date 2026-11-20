/**
 * Seeded generator for the scale population: owner groups over 49,950 synthetic accounts that, with the 13 golden
 * and 37 corpus accounts, make a 50,000-account closing. Field names follow the proposed Part 360 appendices.
 * Exceptions are stratified by type; primary-pass discrepancies are seeded at a stated rate. Deterministic: the same
 * seed always produces the same closing. Every name, key and amount is fictional.
 */
import { LIMIT, type Account, type Bucket, type Customer, type Link } from "../engine/coverage.ts";
import { route, type PolicyInput, type PolicyDecision } from "../engine/policy.ts";
import type { ExceptionType } from "./cases.ts";

export const GENERATED_ACCOUNTS = 49_950;
export const PRIMARY_DISCREPANCY_RATE = 0.015;

export type GenKind =
  | "single"
  | "joint"
  | "pod"
  | "business"
  | "escrow"
  | "trust-gap"
  | "escrow-no-ledger"
  | "alias"
  | "near-name"
  | "unmapped"
  | "missing-owner-join"
  | "joint-signature";

export const GEN_LABEL: Record<GenKind, { kind: string; rule: string; category: string }> = {
  single: { kind: "Individual ownership", rule: "330.6", category: "Single (SGL)" },
  joint: { kind: "Joint ownership review", rule: "330.9", category: "Joint (JNT)" },
  pod: { kind: "POD beneficiary reconciliation", rule: "330.10", category: "Trust (REV / IRR)" },
  business: { kind: "Corporation / organization", rule: "330.11", category: "Business (BUS)" },
  escrow: { kind: "Pass-through reconciliation", rule: "330.5 / 330.7", category: "Agency / escrow (BUS-ESC)" },
  "trust-gap": { kind: "Trust beneficiary reconciliation", rule: "330.10", category: "Trust (REV / IRR)" },
  "escrow-no-ledger": { kind: "Escrow ownership gap", rule: "330.5 / 330.7", category: "Agency / escrow (BUS-ESC)" },
  alias: { kind: "Duplicate depositor candidate", rule: "330.6", category: "Single (SGL)" },
  "near-name": { kind: "Similar-name collision", rule: "330.6", category: "Single (SGL)" },
  unmapped: { kind: "Unmapped capacity", rule: "330.5", category: "Unmapped" },
  "missing-owner-join": { kind: "Missing owner join row", rule: "330.5", category: "Unmapped" },
  "joint-signature": { kind: "Joint signature exception", rule: "330.9", category: "Joint (JNT)" },
};

const WEIGHTS: [GenKind, number][] = [
  ["single", 0.705],
  ["joint", 0.12],
  ["pod", 0.08],
  ["business", 0.055],
  ["escrow", 0.008],
  ["trust-gap", 0.009],
  ["escrow-no-ledger", 0.002],
  ["alias", 0.005],
  ["near-name", 0.006],
  ["unmapped", 0.003],
  ["missing-owner-join", 0.003],
  ["joint-signature", 0.004],
];

export type GenGroup = {
  id: string;
  gen: GenKind;
  accounts: Account[];
  customers: Customer[];
  links: Link[];
  balance: number;
  buckets: Bucket[];
  pending: boolean;
  primary: { basis: string; insured: number; uninsured: number; variance: number | null };
  policyInput: PolicyInput;
  policy: PolicyDecision;
  checks: string[];
  exceptionType: ExceptionType;
};

const GEN_EXCEPTION: Partial<Record<GenKind, ExceptionType>> = {
  "trust-gap": "Beneficiary information",
  "escrow-no-ledger": "Fiduciary capacity",
  escrow: "Fiduciary capacity",
  alias: "Depositor relationships",
  "near-name": "Depositor relationships",
  unmapped: "Data quality",
  "missing-owner-join": "Data quality",
  "joint-signature": "Account ownership",
};

function exceptionFor(gen: GenKind, policy: PolicyDecision, variance: number | null): ExceptionType {
  const typed = GEN_EXCEPTION[gen];
  if (typed && (gen !== "escrow" || policy.destination !== "Sample and clear")) return typed;
  if (variance) return "Primary proposal variance";
  if (policy.destination !== "Sample and clear") return "Balance threshold";
  return "None";
}

const FIRST = "Avery Blair Casey Dalia Emery Farrah Gideon Harlow Imogen Jasper Keira Linus Marisol Nolan Odette Pierce Quinn Rosalind Silas Talia Ulric Vera Wesley Xavi Yara Zane Amara Bennett Celeste Dorian Elio Fiona Griffin Helena Isidore Juniper Kellan Lucia Malcolm Noor Orla Percy Rhea Soren Tobias Una Viggo Willa".split(" ");
const LAST = "Abernathy Bellweather Calloway Delacroix Everhart Fairbanks Galloway Holloway Ingersoll Jessup Kinsella Lockhart Merriweather Northcott Oakhurst Pemberly Quayle Ravenscroft Stanhope Thorne Upshaw Vandermeer Whitcombe Yarborough Ashby Brightwater Cresswell Dunleavy Ellsworth Fenwick Greythorne Harcourt Iverson Jardine Kettering Lindell Marchbank Netherby Ormsby Prescott Rutherford Sinclair Treadwell Underwood Valcourt Winthrop".split(" ");
const BIZ = "Holdings,Supply Co.,Dental Group,Landscaping LLC,Builders Inc.,Veterinary Clinic,Marine Services,Bakery LLC,Logistics Inc.,Design Studio".split(",");

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cache: GenGroup[] | null = null;

export function generatedGroups(): GenGroup[] {
  if (cache) return cache;
  const r = rng(20261113);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  // Lognormal-ish balances in cents: median about $14,000, long tail.
  const amount = (scale = 1) => {
    const u = Math.max(1e-9, r()),
      v = r();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    return Math.max(5_000, Math.round(Math.exp(14.15 + 1.35 * z) * scale));
  };
  const interest = (bal: number) => (r() < 0.35 ? Math.round(bal * r() * 0.002) : 0);
  let acct = 2_000_000,
    cust = 100_000,
    token = 10_000;
  const person = (name?: string, birth?: string): Customer => ({
    id: `CS-${++cust}`,
    name: name ?? `${pick(FIRST)} ${pick(LAST)}`,
    token: `T${++token}`,
    birth: birth ?? String(int(1935, 2004)),
  });
  const account = (title: string, product: string, ownership: string, scale = 1): Account => {
    const balance = amount(scale);
    return { id: `HV-${++acct}`, title, product, ownership, balance, interest: interest(balance) };
  };
  const link = (a: Account, c: Customer, rel: string, bene = "", file = "G"): Link => ({
    account: a.id,
    customer: c.id,
    role: rel,
    rel_code: rel,
    bene_code: bene,
    source_file: file,
  });
  const bucket = (owner: string, bal: number, limit = LIMIT): Bucket => ({
    owner,
    balance: bal,
    limit,
    insured: Math.min(bal, limit),
    uninsured: Math.max(0, bal - limit),
  });
  const total = (xs: Account[]) => xs.reduce((n, a) => n + a.balance + a.interest, 0);

  const groups: GenGroup[] = [];
  let used = 0,
    n = 0;
  while (used < GENERATED_ACCOUNTS) {
    let x = r(),
      gen: GenKind = "single";
    for (const [k, w] of WEIGHTS) {
      if (x < w) {
        gen = k;
        break;
      }
      x -= w;
    }
    const accounts: Account[] = [],
      customers: Customer[] = [],
      links: Link[] = [];
    let buckets: Bucket[] = [];
    const checks: string[] = [];
    const flags: Partial<PolicyInput> = {};
    let primaryBasis = "";
    let primaryInsured: number | null = null;
    switch (gen) {
      case "single": {
        const p = person();
        customers.push(p);
        for (let i = 0, k = r() < 0.7 ? 1 : int(2, 3); i < k; i++) {
          const a = account(p.name, pick(["Checking", "Savings", "Money market", "Certificate"]), "SGL");
          accounts.push(a);
          links.push(link(a, p, "PRI"));
        }
        buckets = [bucket(p.name, total(accounts))];
        primaryBasis = "Single-ownership deposits aggregated by customer key";
        break;
      }
      case "joint":
      case "joint-signature": {
        const a1 = person(),
          a2 = person(undefined, undefined);
        a2.name = `${pick(FIRST)} ${a1.name.split(" ")[1]}`;
        customers.push(a1, a2);
        for (let i = 0, k = r() < 0.75 ? 1 : 2; i < k; i++) {
          const a = account(`${a1.name} and ${a2.name}`, pick(["Joint checking", "Joint savings", "Joint certificate"]), "JNT", 1.4);
          a.balance += (a.balance + a.interest) % 2; // even split to the cent
          accounts.push(a);
          links.push(link(a, a1, "PRI"), link(a, a2, "SEC"));
        }
        const t = total(accounts);
        primaryBasis = "Joint category; equal shares across qualifying joint accounts";
        if (gen === "joint") buckets = [bucket(a1.name, t / 2), bucket(a2.name, t / 2)];
        else {
          checks.push(`Signature card for ${accounts[0]!.id} lacks ${a2.name}'s signature; §330.9(c) qualifying-joint requirements unmet.`);
          primaryInsured = Math.min(t, LIMIT * 2);
        }
        break;
      }
      case "pod":
      case "trust-gap": {
        const o = person(undefined, String(int(1930, 1965)));
        const k = int(1, 4);
        const benes = Array.from({ length: k }, () => person(`${pick(FIRST)} ${o.name.split(" ")[1]}`));
        customers.push(o, ...benes);
        const a = account(`${o.name} POD`, pick(["POD certificate", "POD savings", "Trust savings"]), "REV", 1.8);
        accounts.push(a);
        links.push(link(a, o, "PRI"));
        const joined = gen === "trust-gap" ? benes.slice(0, Math.max(1, k - 1)) : benes;
        if (gen === "trust-gap" && k === 1) {
          benes.push(person(`${pick(FIRST)} ${o.name.split(" ")[1]}`));
          customers.push(benes.at(-1)!);
        }
        for (const b of joined) links.push(link(a, b, "BNF", "P"));
        const t = total(accounts);
        buckets = [bucket(`${o.name} · ${benes.length} distinct beneficiaries`, t, LIMIT * Math.min(benes.length, 5))];
        primaryBasis = `Revocable trust category (POD); ${joined.length} beneficiaries from the join`;
        if (gen === "trust-gap") {
          checks.push(`POD designation on file names ${benes.length} beneficiaries; Appendix G carries ${joined.length}.`);
          flags.ownerCodeGap = true;
          primaryInsured = Math.min(t, LIMIT * joined.length);
        }
        break;
      }
      case "business": {
        const b = person(`${pick(LAST)} ${pick(BIZ)}`, "");
        customers.push(b);
        const a = account(b.name, pick(["Business checking", "Business money market"]), "BUS", 2.2);
        accounts.push(a);
        links.push(link(a, b, "PRI"));
        buckets = [bucket(b.name, total(accounts))];
        primaryBasis = "Corporation, partnership or unincorporated association";
        break;
      }
      case "escrow":
      case "escrow-no-ledger": {
        const ag = person(`${pick(LAST)} Title & Escrow`, "");
        const principals = Array.from({ length: int(2, 5) }, () => person());
        customers.push(ag, ...principals);
        const a = account(`${ag.name} FBO clients`, "Escrow demand deposit", "BUS", 4);
        accounts.push(a);
        links.push(link(a, ag, "AGT"));
        const t = total(accounts);
        if (gen === "escrow") {
          let left = t;
          principals.forEach((p, i) => {
            const share = i === principals.length - 1 ? left : Math.floor((t / principals.length) * (0.6 + r() * 0.8));
            const s = Math.min(share, left);
            left -= s;
            links.push(link(a, p, "PRI", "", "I"));
            buckets.push(bucket(p.name, s));
          });
          primaryBasis = "Pass-through allocated per the agent's Appendix I records";
        } else {
          checks.push(`${a.id} has an AGT join only; no Appendix I principal records were delivered.`);
          flags.ownerCodeGap = true;
          primaryBasis = "Coded BUS with an AGT join; treated as the agent's corporate deposit";
          primaryInsured = Math.min(t, LIMIT);
        }
        break;
      }
      case "alias": {
        const p = person();
        const twin: Customer = { ...person(p.name.replace(/^(\w)\w+/, (m) => m.slice(0, 1) + m.slice(1, 3) + ".")), token: p.token, birth: p.birth };
        twin.name = `${p.name.split(" ")[0]!.slice(0, 1)}. ${p.name.split(" ")[1]}`;
        customers.push(p, twin);
        for (const c of [p, twin]) {
          const a = account(c.name, pick(["Checking", "Savings", "Certificate"]), "SGL", 2.6);
          accounts.push(a);
          links.push(link(a, c, "PRI"));
        }
        buckets = [bucket(p.name, total(accounts))];
        checks.push(`${p.id} and ${twin.id} share identity token ${p.token} and birth year ${p.birth}.`);
        flags.aliasProposed = true;
        primaryBasis = "Two source customer keys treated as two single-ownership depositors";
        primaryInsured = accounts.reduce((m, a) => m + Math.min(a.balance + a.interest, LIMIT), 0);
        break;
      }
      case "near-name": {
        const p = person();
        const q = person(`${p.name.split(" ")[0]} ${p.name.split(" ")[1]!.replace(/[aeiou](?=[^aeiou]*$)/, "e")}`);
        if (q.name === p.name) q.name = `${p.name}e`;
        customers.push(p, q);
        for (const c of [p, q]) {
          const a = account(c.name, pick(["Checking", "Savings"]), "SGL", 2.2);
          accounts.push(a);
          links.push(link(a, c, "PRI"));
          buckets.push(bucket(c.name, a.balance + a.interest));
        }
        checks.push(`Similar names; identity tokens ${p.token} and ${q.token} differ, so owner groups stay separate.`);
        flags.nearName = true;
        primaryBasis = "Two single-ownership depositors keyed on distinct customer identifiers";
        break;
      }
      case "unmapped":
      case "missing-owner-join": {
        const p = person();
        customers.push(p);
        const a = account(gen === "unmapped" ? `${p.name} (product code 7Q)` : `${p.name} account`, gen === "unmapped" ? "Unmapped product 7Q" : "Savings", gen === "unmapped" ? "" : "SGL", 1.5);
        accounts.push(a);
        links.push(link(a, p, gen === "unmapped" ? "PRI" : "CUS"));
        checks.push(
          gen === "unmapped"
            ? `${a.id} DP_Ownership_Ind is blank and the product code has no validated mapping.`
            : `${a.id} has no PRI, SEC or MIN join row. Appendix G expects at least one owner relationship per account.`,
        );
        if (gen === "missing-owner-join") flags.ownerCodeGap = true;
        primaryBasis = "Treated as single ownership of the linked customer";
        primaryInsured = Math.min(total(accounts), LIMIT);
        break;
      }
    }
    const balance = total(accounts);
    const pending = buckets.length === 0;
    const secondaryInsured = buckets.reduce((m, b) => m + b.insured, 0);
    let pInsured = primaryInsured ?? secondaryInsured;
    // Seeded primary discrepancies on otherwise clean groups (the pass rated one account separately, etc.).
    if (primaryInsured === null && !pending && r() < PRIMARY_DISCREPANCY_RATE) {
      const delta = Math.min(balance - pInsured, int(1, 40) * 250_000);
      if (delta > 0) {
        pInsured += delta;
        primaryBasis += "; one account rated separately";
      } else if (pInsured > 0) {
        pInsured -= Math.min(pInsured, int(1, 20) * 100_000);
        primaryBasis += "; accrued interest omitted";
      }
    }
    const variance = pending ? null : secondaryInsured - pInsured;
    const policyInput: PolicyInput = {
      balance,
      pending,
      variance,
      kind: gen,
      ...flags,
      sampled: !pending && !variance && !Object.keys(flags).length && balance <= LIMIT && r() < 0.05,
    };
    groups.push({
      id: `GR-${String(++n).padStart(6, "0")}`,
      gen,
      accounts,
      customers,
      links,
      balance,
      buckets,
      pending,
      primary: { basis: primaryBasis, insured: pInsured, uninsured: balance - pInsured, variance },
      policyInput,
      policy: route(policyInput),
      checks,
      exceptionType: "None",
    });
    groups.at(-1)!.exceptionType = exceptionFor(gen, groups.at(-1)!.policy, variance);
    used += accounts.length;
  }
  // Trim the final group so the population is exactly GENERATED_ACCOUNTS accounts.
  while (used > GENERATED_ACCOUNTS) {
    const last = groups.pop()!;
    used -= last.accounts.length;
  }
  while (used < GENERATED_ACCOUNTS) {
    const p = person();
    const bal = amount();
    const a: Account = { id: `HV-${++acct}`, title: p.name, product: "Savings", ownership: "SGL", balance: bal, interest: 0 };
    const policyInput: PolicyInput = { balance: bal, pending: false, variance: 0, kind: "single" };
    groups.push({
      id: `GR-${String(++n).padStart(6, "0")}`,
      gen: "single",
      accounts: [a],
      customers: [p],
      links: [link(a, p, "PRI")],
      balance: bal,
      buckets: [bucket(p.name, bal)],
      pending: false,
      primary: { basis: "Single-ownership deposits aggregated by customer key", insured: Math.min(bal, LIMIT), uninsured: Math.max(0, bal - LIMIT), variance: 0 },
      policyInput,
      policy: route(policyInput),
      checks: [],
      exceptionType: "None",
    });
    used++;
  }
  cache = groups;
  return groups;
}
