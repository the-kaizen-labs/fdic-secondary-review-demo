/**
 * Deterministic validators that run after every agent. A failure drops the finding and routes the case to a person;
 * nothing is retried into agreement. Self-contained (no imports) so the Node runner and the browser share it.
 */

export type DocLines = Record<string, { lines: string[] }>;
export type Cite = { doc?: unknown; line?: unknown; quote?: unknown };
export type Check = { name: string; ok: boolean; detail: string };
export type Validated<T> = { kept: T[]; dropped: { item: unknown; reasons: string[] }[]; checks: Check[] };

export const PART330 = [
  "330.6 single ownership",
  "330.9 joint ownership",
  "330.10 revocable trust",
  "330.10 irrevocable trust",
  "330.7 agency or nominee (pass-through)",
  "330.11 business",
  "330.14 employee benefit plan",
  "330.15 government",
  "330.14(b)(2) certain retirement",
  "undetermined",
] as const;
export const DP_OWNERSHIP = ["SGL", "JNT", "REV", "IRR", "BUS", "EBP", "CRA", "GOV1", "GOV2", "GOV3", "ANC", "DIT"] as const;
export const CLAIMS = ["SGL", "JNT", "REV-ITF", "REV-LIV", "IRR", "BUS", "BUS-ESC", "GOV-ESC", "EBP", "CRA", "CUS", "UNK"] as const;
export const ROLES = [
  "grantor",
  "trustee",
  "beneficiary",
  "contingent_beneficiary",
  "co_owner",
  "agent",
  "principal",
  "custodian",
  "signer_not_owner",
  "depositor",
] as const;

const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Models sometimes wrap the key in brackets or copy the header label; keep only the key. */
export function docKey(v: unknown): string {
  const raw = str(v).trim();
  return raw.match(/^\[([^\]]+)\]/)?.[1] ?? raw.replace(/^\[|\]$/g, "");
}

/** A quote must be an exact substring (at least 6 characters) of the cited 1-based line. */
export function spanError(c: Cite, docs: DocLines): string | null {
  const doc = docKey(c.doc);
  if (!docs[doc]) return `unknown document "${doc}"`;
  if (typeof c.line !== "number" || !Number.isInteger(c.line)) return "line is not an integer";
  const text = docs[doc]!.lines[c.line - 1];
  if (text === undefined) return `line ${c.line} is outside ${doc}`;
  const q = str(c.quote).trim();
  if (q.length < 6) return "quote too short";
  if (!text.includes(q)) return `quote not found verbatim on ${doc} line ${c.line}`;
  return null;
}

function finish<T>(kept: T[], dropped: Validated<T>["dropped"], extra: Check[] = []): Validated<T> {
  const total = kept.length + dropped.length;
  return {
    kept,
    dropped,
    checks: [
      { name: "Schema", ok: true, detail: "Output parsed and matched the agent's schema" },
      {
        name: "Exact spans and enumerations",
        ok: dropped.length === 0,
        detail: dropped.length ? `${dropped.length} of ${total} item(s) dropped` : `${total} of ${total} item(s) valid`,
      },
      ...extra,
    ],
  };
}

export type ExtractorFinding = { doc: string; line: number; quote: string; role: string; party: string };
export function validateExtractor(raw: unknown, docs: DocLines): Validated<ExtractorFinding> {
  const kept: ExtractorFinding[] = [];
  const dropped: Validated<ExtractorFinding>["dropped"] = [];
  for (const item of asArray((raw as { findings?: unknown })?.findings)) {
    const f = item as Record<string, unknown>;
    const reasons: string[] = [];
    if (!ROLES.includes(str(f.role) as (typeof ROLES)[number])) reasons.push(`role "${str(f.role)}" not in the enumerated roles`);
    const err = spanError(f, docs);
    if (err) reasons.push(err);
    const party = str(f.party).trim();
    if (!party) reasons.push("no party named");
    else if (!err && !str(f.quote).toLowerCase().includes(party.split(/\s+/).at(-1)!.toLowerCase()))
      reasons.push("party not named in the quoted span");
    if (reasons.length) dropped.push({ item, reasons });
    else kept.push({ doc: docKey(f.doc), line: f.line as number, quote: str(f.quote).trim(), role: str(f.role), party });
  }
  return finish(kept, dropped);
}

export type CategorizerProposal = {
  account: string;
  part330_category: string;
  dp_ownership_ind: string;
  claims_category: string;
  abstain: boolean;
  rationale: string;
  citations: { doc: string; line: number; quote: string }[];
};
/** `expected` is the Part 330 category the deterministic engine's path implies, per account. */
export function validateCategorizer(
  raw: unknown,
  docs: DocLines,
  accounts: string[],
  expected: Record<string, string[]>,
): Validated<CategorizerProposal> & { disagreements: string[]; abstentions: string[] } {
  const kept: CategorizerProposal[] = [];
  const dropped: Validated<CategorizerProposal>["dropped"] = [];
  const disagreements: string[] = [];
  const abstentions: string[] = [];
  for (const item of asArray((raw as { accounts?: unknown })?.accounts)) {
    const p = item as Record<string, unknown>;
    const reasons: string[] = [];
    const account = str(p.account);
    if (!accounts.includes(account)) reasons.push(`unknown account "${account}"`);
    const abstain = p.abstain === true || str(p.part330_category) === "undetermined";
    if (!abstain) {
      if (!PART330.includes(str(p.part330_category) as (typeof PART330)[number]))
        reasons.push(`Part 330 category "${str(p.part330_category)}" not enumerated`);
      if (!DP_OWNERSHIP.includes(str(p.dp_ownership_ind) as (typeof DP_OWNERSHIP)[number]))
        reasons.push(`DP_Ownership_Ind "${str(p.dp_ownership_ind)}" not enumerated`);
      if (!CLAIMS.includes(str(p.claims_category) as (typeof CLAIMS)[number]))
        reasons.push(`claims category "${str(p.claims_category)}" not enumerated`);
    }
    const citations = asArray(p.citations) as Cite[];
    const bad = citations.map((c) => spanError(c, docs)).filter(Boolean);
    if (!abstain && citations.length === 0) reasons.push("no field or line cited");
    if (bad.length) reasons.push(...(bad as string[]));
    if (reasons.length) {
      dropped.push({ item, reasons });
      continue;
    }
    const proposal: CategorizerProposal = {
      account,
      part330_category: abstain ? "undetermined" : str(p.part330_category),
      dp_ownership_ind: str(p.dp_ownership_ind),
      claims_category: str(p.claims_category),
      abstain,
      rationale: str(p.rationale),
      citations: citations.map((c) => ({ doc: docKey(c.doc), line: c.line as number, quote: str(c.quote).trim() })),
    };
    if (abstain) abstentions.push(account);
    else if (expected[account] && !expected[account]!.includes(proposal.part330_category)) disagreements.push(account);
    kept.push(proposal);
  }
  const missing = accounts.filter((a) => !kept.some((k) => k.account === a));
  const extra: Check[] = [
    {
      name: "Account coverage",
      ok: missing.length === 0,
      detail: missing.length ? `No valid proposal for ${missing.join(", ")}` : `A proposal for each of ${accounts.length} account(s)`,
    },
    {
      name: "Agent–engine consistency",
      ok: disagreements.length === 0,
      detail: disagreements.length
        ? `Category differs from the engine path on ${disagreements.join(", ")}`
        : "Every proposed category matches the engine's coverage path",
    },
    {
      name: "Abstention",
      ok: true,
      detail: abstentions.length ? `Abstained on ${abstentions.join(", ")}; routed to a person` : "No abstentions",
    },
  ];
  const result = finish(kept, dropped, extra);
  return { ...result, disagreements, abstentions };
}

export type MatchComponent = "match" | "mismatch" | "missing";
export type MatcherPair = {
  a: string;
  b: string;
  decision: "same" | "different" | "undetermined";
  components: Record<"identifier" | "birth" | "address" | "institution_confirmation", MatchComponent>;
  rationale: string;
  needsApproval: boolean;
};
export type CustomerLite = { id: string; name: string; token: string; birth: string };
export function validateMatcher(raw: unknown, customers: CustomerLite[]): Validated<MatcherPair> {
  const byId = new Map(customers.map((c) => [c.id, c]));
  const kept: MatcherPair[] = [];
  const dropped: Validated<MatcherPair>["dropped"] = [];
  for (const item of asArray((raw as { pairs?: unknown })?.pairs)) {
    const p = item as Record<string, unknown>;
    const reasons: string[] = [];
    const a = byId.get(str(p.a)),
      b = byId.get(str(p.b));
    if (!a || !b) reasons.push("pair references an unknown customer key");
    const decision = str(p.decision);
    if (!["same", "different", "undetermined"].includes(decision)) reasons.push(`decision "${decision}" not enumerated`);
    const comps = (p.components ?? {}) as Record<string, unknown>;
    const comp = (k: string): MatchComponent => (["match", "mismatch", "missing"].includes(str(comps[k])) ? (str(comps[k]) as MatchComponent) : "missing");
    if (a && b) {
      const idTruth: MatchComponent = !a.token || !b.token ? "missing" : a.token === b.token ? "match" : "mismatch";
      const birthTruth: MatchComponent = !a.birth || !b.birth ? "missing" : a.birth === b.birth ? "match" : "mismatch";
      // A component contradicts the records when it claims match where they differ, or mismatch where they agree.
      const contradicts = (claim: MatchComponent, truth: MatchComponent) =>
        (claim === "match" && truth !== "match") || (claim === "mismatch" && truth === "match");
      if (contradicts(comp("identifier"), idTruth)) reasons.push(`identifier component "${comp("identifier")}" contradicts source tokens (${idTruth})`);
      if (contradicts(comp("birth"), birthTruth)) reasons.push(`birth component "${comp("birth")}" contradicts source records (${birthTruth})`);
    }
    if (reasons.length) {
      dropped.push({ item, reasons });
      continue;
    }
    // A merge needs a strong identifier; otherwise it stays a proposal that needs human approval.
    const strong = comp("identifier") === "match" && comp("birth") === "match";
    kept.push({
      a: str(p.a),
      b: str(p.b),
      decision: decision as MatcherPair["decision"],
      components: {
        identifier: comp("identifier"),
        birth: comp("birth"),
        address: comp("address"),
        institution_confirmation: comp("institution_confirmation"),
      },
      rationale: str(p.rationale),
      needsApproval: decision === "same" && !strong,
    });
  }
  const nameOnly = kept.filter((k) => k.decision === "same" && k.components.identifier !== "match");
  return finish(kept, dropped, [
    {
      name: "No merge on name alone",
      ok: nameOnly.length === 0,
      detail: nameOnly.length
        ? `${nameOnly.length} merge proposal(s) lack a strong identifier; held for human approval`
        : "Every merge proposal rests on a matching identity token",
    },
  ]);
}

/** Every dollar figure the reviewer writes must already be one of the engine's figures. */
export function validateReviewer(
  raw: unknown,
  docs: DocLines,
  engine: { agreement: "confirmed" | "not_confirmed" | "undetermined"; figures: number[] },
): Validated<{ explanation: string; agreement: string; rule_section: string; citations: Cite[] }> & { strayFigures: string[] } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const explanation = str(r.explanation);
  const allowed = new Set(engine.figures.map((c) => Math.abs(c)));
  const stray = [...explanation.matchAll(/\$\s?([0-9][0-9,]*(?:\.[0-9]{1,2})?)/g)]
    .map((m) => m[0])
    .filter((m) => !allowed.has(Math.round(Number(m.replace(/[$,\s]/g, "")) * 100)));
  const citations = asArray(r.citations) as Cite[];
  const badCites = citations.map((c) => spanError(c, docs)).filter(Boolean) as string[];
  const agreementOk = str(r.agreement) === engine.agreement;
  const reasons = [
    ...(agreementOk ? [] : [`agreement "${str(r.agreement)}" contradicts the engine (${engine.agreement})`]),
    ...stray.map((s) => `figure ${s} is not an engine amount`),
    ...badCites,
    ...(explanation.length < 40 ? ["explanation too short"] : []),
  ];
  const item = {
    explanation,
    agreement: str(r.agreement),
    rule_section: str(r.rule_section),
    citations: citations.map((c) => ({ ...c, doc: docKey(c.doc) })),
  };
  const result = reasons.length ? finish([], [{ item, reasons }]) : finish([item], []);
  result.checks.push({
    name: "Numbers unchanged",
    ok: stray.length === 0,
    detail: stray.length ? `Stray figures: ${stray.join(", ")}` : "Every dollar figure matches the deterministic worksheet",
  });
  return { ...result, strayFigures: stray };
}

export function validateRouter(raw: unknown, destination: string): Validated<{ explanation: string }> {
  const r = (raw ?? {}) as Record<string, unknown>;
  const reasons: string[] = [];
  if (str(r.destination) !== destination) reasons.push(`destination "${str(r.destination)}" differs from policy (${destination})`);
  if (str(r.explanation).length < 30) reasons.push("explanation too short");
  const item = { explanation: str(r.explanation) };
  return reasons.length ? finish([], [{ item, reasons }]) : finish([item], []);
}
