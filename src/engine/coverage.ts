/**
 * Deterministic coverage engine, ported line for line from the Python reference (kaizen/engine.py).
 * Integer cents throughout. No model is involved in any number this module produces.
 * Self-contained (no imports) so `node scripts/golden-parity.ts` can run it directly.
 */

export const LIMIT = 25_000_000;
export const RULES_VERSION = "demo-part330-2026.11.19.1";

export type Account = { id: string; title: string; product?: string; ownership?: string; balance: number; interest: number };
export type Customer = { id: string; name: string; token: string; birth: string };
export type Link = {
  account: string;
  customer: string;
  role: string;
  rel_code: string;
  bene_code: string;
  source_file: string;
};
export type SourceDoc = { accounts: string[]; lines: string[]; title?: string; kind?: string };
export type PrimaryProposal = { basis: string; insured: number; uninsured: number };
export type Snapshot = {
  institution: string;
  idi: string;
  close: string;
  accounts: Account[];
  customers: Customer[];
  links: Link[];
  documents: Record<string, SourceDoc>;
  primary?: Record<string, PrimaryProposal>;
};

export type Bucket = { owner: string; balance: number; limit: number; insured: number; uninsured: number };
export type Citation = { doc: string; line: number; quote: string };
export type Risk = "High" | "Elevated" | "Routine";
export type CaseResult = {
  id: string;
  kind: string;
  subject: string;
  rule: string;
  reason: string;
  action: string;
  balance: number;
  buckets: Bucket[];
  risk: Risk;
  status: "Evidence missing" | "Ready to verify";
  checks: string[];
  citations: Citation[];
  documents: Record<string, SourceDoc>;
  accounts: Account[];
  customers: Customer[];
  relationships: Link[];
  version: string;
  idi: string;
  close: string;
  primary: (PrimaryProposal & { variance: number | null }) | null;
  confidence: string;
  routing_basis: string;
  pairs: MatchPair[];
};
export type MatchPair = { a: string; b: string; strong: boolean; score: number };

export function money(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toLocaleString("en-US");
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, "0")}`;
}

/* ---------- difflib.SequenceMatcher(None, a, b).ratio() for short strings (no autojunk below 200 chars) ---------- */
export function similarity(a: string, b: string): number {
  const b2j = new Map<string, number[]>();
  for (let j = 0; j < b.length; j++) {
    const list = b2j.get(b[j]!) ?? [];
    list.push(j);
    b2j.set(b[j]!, list);
  }
  function longest(alo: number, ahi: number, blo: number, bhi: number): [number, number, number] {
    let besti = alo,
      bestj = blo,
      bestsize = 0;
    let j2len = new Map<number, number>();
    for (let i = alo; i < ahi; i++) {
      const next = new Map<number, number>();
      for (const j of b2j.get(a[i]!) ?? []) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) ?? 0) + 1;
        next.set(j, k);
        if (k > bestsize) {
          besti = i - k + 1;
          bestj = j - k + 1;
          bestsize = k;
        }
      }
      j2len = next;
    }
    return [besti, bestj, bestsize];
  }
  let matches = 0;
  const queue: [number, number, number, number][] = [[0, a.length, 0, b.length]];
  while (queue.length) {
    const [alo, ahi, blo, bhi] = queue.pop()!;
    const [i, j, k] = longest(alo, ahi, blo, bhi);
    if (k) {
      matches += k;
      if (alo < i && blo < j) queue.push([alo, i, blo, j]);
      if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
    }
  }
  const total = a.length + b.length;
  return total ? (2 * matches) / total : 1;
}

/** Block on surname. Never merge on a name: a strong pair needs the same identity token and birth year. */
export function candidatePairs(customers: Customer[]): { a: Customer; b: Customer; strong: boolean; score: number }[] {
  const blocks = new Map<string, Customer[]>();
  for (const row of customers) {
    const key = row.name.split(/\s+/).at(-1)!.toLowerCase();
    blocks.set(key, [...(blocks.get(key) ?? []), row]);
  }
  const out: { a: Customer; b: Customer; strong: boolean; score: number }[] = [];
  for (const group of blocks.values()) {
    for (let x = 0; x < group.length; x++)
      for (let y = x + 1; y < group.length; y++) {
        const a = group[x]!,
          b = group[y]!;
        const score = similarity(a.name.toLowerCase(), b.name.toLowerCase());
        const strong = Boolean(a.token && a.token === b.token && a.birth && a.birth === b.birth);
        if (strong || score >= 0.85) out.push({ a, b, strong, score });
      }
  }
  return out;
}

const RISK_ORDER: Record<Risk, number> = { High: 0, Elevated: 1, Routine: 2 };

export function review(snapshot: Snapshot): CaseResult[] {
  const accts = new Map(snapshot.accounts.map((a) => [a.id, a]));
  const people = new Map(snapshot.customers.map((p) => [p.id, p]));
  if (accts.size !== snapshot.accounts.length || people.size !== snapshot.customers.length)
    throw new Error("Duplicate input key");
  const related = new Map<string, Set<string>>();
  const byPerson = new Map<string, Set<string>>();
  for (const link of snapshot.links) {
    if (!accts.has(link.account) || !people.has(link.customer)) throw new Error("Unlinked input row");
    byPerson.set(link.customer, (byPerson.get(link.customer) ?? new Set()).add(link.account));
  }
  const connect = (ids: Set<string>) => {
    for (const i of ids) {
      const set = related.get(i) ?? new Set<string>();
      ids.forEach((x) => set.add(x));
      related.set(i, set);
    }
  };
  for (const ids of byPerson.values()) connect(ids);
  const pairs = candidatePairs([...people.values()]);
  for (const { a, b } of pairs)
    connect(new Set([...(byPerson.get(a.id) ?? []), ...(byPerson.get(b.id) ?? [])]));

  const remaining = new Set(accts.keys());
  const cases: CaseResult[] = [];
  while (remaining.size) {
    const todo = [[...remaining].sort()[0]!];
    const ids = new Set<string>();
    while (todo.length) {
      const key = todo.pop()!;
      if (ids.has(key)) continue;
      ids.add(key);
      for (const r of related.get(key) ?? []) if (!ids.has(r)) todo.push(r);
    }
    ids.forEach((i) => remaining.delete(i));
    const rows = [...ids].sort().map((i) => accts.get(i)!);
    const edges = snapshot.links.filter((l) => ids.has(l.account));
    const parties = new Map<string, Customer>();
    for (const l of edges) parties.set(l.customer, people.get(l.customer)!);
    const docs: Record<string, SourceDoc> = {};
    for (const [k, v] of Object.entries(snapshot.documents)) if (v.accounts.some((a) => ids.has(a))) docs[k] = v;
    cases.push(analyze(snapshot, rows, edges, parties, docs, pairs));
  }
  return cases.sort((x, y) => RISK_ORDER[x.risk] - RISK_ORDER[y.risk] || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}

function setEq<T>(a: Set<T>, b: Set<T>): boolean {
  return a.size === b.size && [...a].every((x) => b.has(x));
}

function analyze(
  s: Snapshot,
  rows: Account[],
  edges: Link[],
  parties: Map<string, Customer>,
  docs: Record<string, SourceDoc>,
  pairs: ReturnType<typeof candidatePairs>,
): CaseResult {
  const roles = new Set(edges.map((l) => l.role));
  const balance = rows.reduce((n, a) => n + a.balance + a.interest, 0);
  if (rows.some((a) => [a.balance, a.interest].some((v) => !Number.isInteger(v) || v < 0)))
    throw new Error("Invalid closing amount");
  let kind = "Unmapped capacity",
    rule = "330.5",
    reason = "Ownership capacity is missing or unsupported.",
    action = "Obtain the signed account agreement and validated code mapping.";
  const buckets: Bucket[] = [];
  let evidence: [string, number, string][] = [];
  const checks: string[] = [];
  const casePairs: MatchPair[] = [];
  const bucket = (who: string, amount: number, limit: number) =>
    buckets.push({
      owner: who,
      balance: amount,
      limit,
      insured: Math.min(amount, limit),
      uninsured: Math.max(0, amount - limit),
    });
  const lines = (phrase: string): [string, number, string][] => {
    const out: [string, number, string][] = [];
    for (const [doc, v] of Object.entries(docs))
      v.lines.forEach((line, i) => {
        if (line.toLowerCase().includes(phrase.toLowerCase())) out.push([doc, i + 1, line]);
      });
    return out;
  };
  const after = (line: string) => line.split(": ").slice(1).join(": ").replace(/\.+$/, "");

  if (setEq(roles, new Set(["GRANTOR", "BEN"]))) {
    kind = "Trust beneficiary reconciliation";
    rule = "330.10";
    reason = "Compare each grantor and unique eligible beneficiary across trust deposits at this institution.";
    action =
      "Confirm the signed schedule, beneficiary eligibility and duplicate references before accepting the worksheet.";
    const grants = new Set(edges.filter((e) => e.role === "GRANTOR").map((e) => e.customer));
    const beneficiaryIds = new Set<string>();
    let complete = grants.size === 1;
    for (const row of rows) {
      const source = Object.values(docs).filter((d) => d.accounts.includes(row.id));
      const names = new Set(
        source.flatMap((d) =>
          d.lines.filter((l) => l.startsWith("Current eligible individual beneficiary: ")).map(after),
        ),
      );
      const linkNames = new Set(
        edges.filter((e) => e.account === row.id && e.role === "BEN").map((e) => parties.get(e.customer)!.name),
      );
      const missing = [...names].filter((n) => !linkNames.has(n)).sort();
      if (missing.length)
        checks.push(`${row.id} join omits ${missing.join(", ")}. Signed evidence supplies the candidate relationship.`);
      complete &&=
        names.size > 0 &&
        [...linkNames].every((n) => names.has(n)) &&
        source.length === 1 &&
        [...names].every((n) => [...parties.values()].some((p) => p.name === n));
      const grantorNames = new Set(
        source.flatMap((d) => d.lines.filter((l) => l.startsWith("Sole grantor: ")).map(after)),
      );
      complete &&= setEq(grantorNames, new Set([...grants].map((g) => parties.get(g)!.name)));
      for (const name of names) {
        const matched = [...parties.entries()].filter(([, p]) => p.name === name).map(([k]) => k);
        complete &&= matched.length === 1;
        matched.forEach((m) => beneficiaryIds.add(m));
      }
    }
    if (complete) {
      const n = beneficiaryIds.size;
      bucket(`${parties.get([...grants][0]!)!.name} · ${n} distinct beneficiaries`, balance, LIMIT * Math.min(n, 5));
      checks.push(
        "Unique eligible individuals in the closed fixture: " +
          [...beneficiaryIds]
            .map((k) => parties.get(k)!.name)
            .sort()
            .join(", ") +
          ".",
      );
    }
    evidence = [...lines("beneficiary:"), ...lines("Sole grantor")];
  } else if (setEq(roles, new Set(["AGENT", "PRINCIPAL", "PRI"]))) {
    kind = "Pass-through reconciliation";
    rule = "330.5 / 330.6 / 330.7";
    reason =
      "The account title discloses agency. The signed register identifies the principals and their interests. Combine each principal’s share with individual deposits held here.";
    action =
      "Confirm actual ownership, disclosure, ordinary-course recordkeeping, capacity and the closing-date ledger before accepting.";
    evidence = [...lines("title discloses"), ...lines("ledger at close"), ...lines("signed fiduciary")];
    const ledger = lines("ledger at close");
    if (ledger.length === 1) {
      const [doc, , line] = ledger[0]!;
      const allocations = [...line.matchAll(/(C[0-9]+) ([0-9]+) cents/g)].map((m) => [m[1]!, m[2]!] as const);
      const principalRows = edges.filter((e) => e.role === "PRINCIPAL");
      const escrowAccounts = new Set(principalRows.map((e) => e.account));
      const amounts = new Map<string, number>(allocations.map(([k, v]) => [k, Number(v)]));
      const byId = new Map(rows.map((a) => [a.id, a]));
      let eligible =
        escrowAccounts.size === 1 &&
        allocations.length === amounts.size &&
        setEq(new Set(amounts.keys()), new Set(principalRows.map((e) => e.customer))) &&
        setEq(escrowAccounts, new Set(docs[doc]!.accounts)) &&
        ["title discloses agency", "own the funds in their individual capacities", "signed fiduciary register"].every(
          (phrase) => docs[doc]!.lines.some((l) => l.includes(phrase)),
        );
      if (eligible) {
        const escrow = byId.get([...escrowAccounts][0]!)!;
        eligible = [...amounts.values()].reduce((n, v) => n + v, 0) === escrow.balance + escrow.interest;
      }
      for (const row of rows) {
        if (escrowAccounts.has(row.id)) continue;
        const owner = edges.filter((e) => e.account === row.id && e.role === "PRI").map((e) => e.customer);
        if (owner.length !== 1 || !amounts.has(owner[0]!)) {
          eligible = false;
          break;
        }
        amounts.set(owner[0]!, amounts.get(owner[0]!)! + row.balance + row.interest);
      }
      if (eligible) {
        checks.push(
          "Principal shares reconcile to the escrow account. Individually owned balances enter the same owner buckets.",
        );
        for (const [key, amount] of amounts) bucket(parties.get(key)!.name, amount, LIMIT);
      }
    }
  } else if (roles.has("AGENT")) {
    kind = "Escrow ownership gap";
    rule = "330.5 / 330.7";
    reason =
      "The title and agreement disclose an agency relationship. The ledger does not establish each principal’s ownership interest.";
    action =
      "Request a Declaration of Agency Account (7200/22) with an Exhibit A ownership list that reconciles to the bank balance, then check each principal’s other deposits in the same capacity.";
    evidence = [...lines("agent"), ...lines("absent")];
  } else if (setEq(roles, new Set(["CO"]))) {
    kind = "Joint ownership review";
    rule = "330.9";
    reason = "Aggregate each co-owner’s interests across qualifying joint accounts at this institution.";
    action = "Verify signatures, withdrawal rights and recorded shares for both accounts.";
    evidence = [...lines("co-owners"), ...lines("equal interests")];
    const record = new Set(
      Object.values(docs)
        .filter(
          (v) =>
            v.lines.some((x) => x.includes("equal withdrawal rights")) && v.lines.some((x) => x.includes("equal interests")),
        )
        .flatMap((v) => v.accounts),
    );
    const partyIds = new Set(parties.keys());
    if (
      parties.size === 2 &&
      rows.every(
        (a) =>
          record.has(a.id) &&
          setEq(new Set(edges.filter((e) => e.account === a.id).map((e) => e.customer)), partyIds) &&
          (a.balance + a.interest) % 2 === 0,
      )
    )
      for (const p of parties.values()) bucket(p.name, Math.floor(balance / 2), LIMIT);
  } else if (setEq(roles, new Set(["PRI"]))) {
    kind = "Individual ownership";
    rule = "330.6";
    reason = "Aggregate individually owned deposits by verified owner within this institution.";
    action = "Verify the owner and closing balance.";
    const alias = new Map<string, string>();
    for (const { a, b, strong, score } of pairs) {
      if (!parties.has(a.id) || !parties.has(b.id)) continue;
      casePairs.push({ a: a.id, b: b.id, strong, score });
      if (strong) {
        kind = "Duplicate depositor candidate";
        alias.set(b.id, a.id);
        checks.push(`${a.id} and ${b.id} share identity token and birth year. Name similarity ${score.toFixed(2)}.`);
        evidence = [...lines("identifiers"), ...lines("preferred")];
        action = "Confirm the two source customers represent one person and accept the combined worksheet.";
      } else {
        kind = "Similar-name collision";
        checks.push(
          `Name similarity ${score.toFixed(2)}. Distinct identity tokens and birth years require separate owner groups in this fixture.`,
        );
        evidence = [...lines("different"), ...lines("distinct")];
        action = "Review the conflicting identifiers and retain separate owner groups.";
      }
    }
    const amounts = new Map<string, number>();
    let ok = true;
    for (const row of rows) {
      const owners = edges.filter((e) => e.account === row.id).map((e) => e.customer);
      if (owners.length !== 1) {
        ok = false;
        break;
      }
      const key = alias.get(owners[0]!) ?? owners[0]!;
      amounts.set(key, (amounts.get(key) ?? 0) + row.balance + row.interest);
    }
    if (ok) for (const [owner, value] of amounts) bucket(parties.get(owner)!.name, value, LIMIT);
  } else evidence = lines("blank");

  const pending = buckets.length === 0;
  for (const row of rows) {
    const ownerCodes = new Set(
      edges.filter((e) => e.account === row.id && (e.source_file || "G") === "G").map((e) => e.rel_code),
    );
    if (!["PRI", "SEC", "MIN"].some((c) => ownerCodes.has(c)))
      checks.push(`${row.id} has no PRI, SEC or MIN join row. Appendix G expects at least one owner relationship per account.`);
  }
  const first = s.primary?.[rows[0]!.id];
  let primary: CaseResult["primary"] = null;
  if (first) {
    if (first.insured + first.uninsured !== balance) throw new Error("Primary proposal does not reconcile to closing balance");
    const insured = buckets.reduce((n, b) => n + b.insured, 0);
    primary = { ...first, variance: pending ? null : insured - first.insured };
    if (pending)
      checks.push(`Primary proposal of ${money(first.insured)} insured cannot be confirmed until ownership evidence arrives.`);
    else if (primary.variance) {
      const direction = primary.variance > 0 ? "higher" : "lower";
      checks.push(
        `Primary proposal of ${money(first.insured)} insured could not be confirmed. The recomputed insured amount is ${money(Math.abs(primary.variance))} ${direction}; confirm the evidence before accepting.`,
      );
    } else checks.push(`Recomputation confirms the primary proposal of ${money(first.insured)} insured.`);
  }
  const differs = Boolean(primary && primary.variance);
  const status = pending ? "Evidence missing" : "Ready to verify";
  const nearName = kind === "Similar-name collision";
  const risk: Risk =
    pending || differs || kind.startsWith("Trust") ? "High" : balance > LIMIT || nearName ? "Elevated" : "Routine";
  checks.push(`${rows.length} deposit row(s) • book balance plus unpaid interest = ${money(balance)}.`);
  const confidence = pending
    ? "Incomplete evidence"
    : ["Trust beneficiary reconciliation", "Similar-name collision", "Duplicate depositor candidate"].includes(kind)
      ? "Requires reconciliation"
      : "Corroborated within fixture";
  const routing_basis = pending
    ? "Missing ownership evidence"
    : differs
      ? "Primary proposal not confirmed"
      : kind.startsWith("Trust")
        ? "Conflicting relationship sources"
        : balance > LIMIT
          ? "Group balance above illustrative $250,000 review threshold"
          : "Routine quality check";
  return {
    id: "SR-" + rows[0]!.id.slice(1),
    kind,
    subject: rows[0]!.title,
    rule,
    reason,
    action,
    balance,
    buckets,
    risk,
    status,
    checks,
    citations: evidence.map(([doc, line, quote]) => ({ doc, line, quote })),
    documents: docs,
    accounts: rows,
    customers: [...parties.values()],
    relationships: edges,
    version: RULES_VERSION,
    idi: s.idi,
    close: s.close,
    primary,
    confidence,
    routing_basis,
    pairs: casePairs,
  };
}
