# FDIC Deposit Insurance Determination · Secondary Review: FDIC Division of Resolutions and Receivables (DRR)

**Demo:** Open-ended. It's given as needed after the 12 November 2026 intro meeting. It's a live walkthrough plus recorded clips, and the Kaizen BD lead presents.
**Source material:** The FDIC written scenario "Deposit Insurance Determination" (received after the 12 Nov 2026 meeting), plus the Kaizen reference package in `~/Desktop/Account Plans/Strategic Accounts/FDIC/fdic-deposit-insurance-determination/kaizen` (CLAUDE.md, README.md, DEMO.md, RESEARCH.md, REVIEW_NOTES.md, engine.py, data/snapshot.json, data/golden_cases.json and data/evidence_corpus/).

## Audience
FDIC DRR claims and determination staff, their supervisors, and DIT (the IT division, which scans and authorizes containers). They judge whether the tool shortens secondary review for large, complex failed institutions without weakening control.

## What they must believe
1. It's a familiar case-management workbench (a queue, case tabs, dispositions and an audit trail), not a chat window. It sits after FDIC's primary pass and checks each proposal independently.
2. SI does the categorization, depositor matching and relationship extraction at scale. Every finding cites a document line, and invalid output is dropped by deterministic validators.
3. The dollars are deterministic. Integer-cent arithmetic recomputes insured, uninsured and pending amounts, and the closing population reconciles to the cent. Models never set limits, merge people or allocate dollars.
4. Risk-based thresholds route only the hard minority to people. Routine groups clear in bulk with a recorded rationale, and High-risk acceptances need a supervisor who isn't the preparer.
5. Every number drills down to its source row, document line, rules version, policy version, model run and reviewer rationale.

## Must-see scenarios
These scenarios are ordered by FDIC's desired outcomes.

### 1. Closing triage: secondary review at volume
**Persona:** Claims specialist
**Proves:** 1, 4
**Happy path:**
1. Land on Closing overview: 50,000 accounts, with insured + uninsured + pending reconciling to the cent. Primary totals sit beside secondary totals.
2. See how the agents routed the population: cleared by rule, sampled, sent to a specialist, to a supervisor or to counsel.
3. Open the Work queue and filter to Routine, primary confirmed.
4. Select routine groups and choose Sample and clear, with a recorded rationale.
5. The queue counts and Activity update.

**Data it needs:** a generated population of 50,000 accounts, the 8 golden cases, the 28 evidence-corpus cases, and seeded primary discrepancies.

### 2. Trust beneficiaries: ownership and relationship indicators
**Persona:** Claims specialist
**Proves:** 2, 3, 5
**Happy path:**
1. Open SR-101, the Nora Bell Living Trust.
2. The Relationships tab shows that Appendix G omits Maya Bell (CS_Bene_Code gap).
3. The Agent review tab shows the extractor's grantor and beneficiary findings, each with a document line and an exact quote. Validator results appear alongside them.
4. Evidence tab: the cited lines are highlighted.
5. Worksheet: $500,000 insured, which confirms the primary proposal.
6. Accept with the scripted rationale, then open the Audit trail and export the packet.

### 3. Depositor matching and aggregation
**Persona:** Claims specialist, then Supervisor
**Proves:** 2, 3, 4
**Happy path:**
1. Open SR-301 (Gabriel Torres). The matcher shows the same identity token and birth year plus a maintenance record. Proposal not confirmed: −$60,012.50.
2. Contrast with SR-501: a similar name, but different tokens, so the groups stay separate.
3. The specialist confirms the match and submits for sign-off.
4. Switch to the Supervisor, who signs off. The preparer can't approve their own case.

### 4. Escrow and fiduciary pass-through
**Persona:** Claims specialist
**Proves:** 2, 3, 5
**Happy path:**
1. Open SR-801 (Meadow Closing Agency FBO). Appendix I principal rows reconcile to the escrow. Amara Ford has $240,000 through the agent plus $85,000 directly, so $75,000 is uninsured. The proposal isn't confirmed (+$95,000).
2. The Secondary reviewer's plain-language explanation cites §330.7 and the ledger line.
3. Open SR-201 (Aster Title, $910,000). It has an agent join only, and Accept is disabled.
4. Request evidence: a Declaration of Agency Account (7200/22) with an Exhibit A that reconciles to $910,000.00.

## Personas
| id | Name | Role | Lands on |
|---|---|---|---|
| specialist | Dana Whitfield | Claims specialist, DRR | /overview |
| supervisor | Marcus Oyelaran | Supervisory claims specialist, DRR | /queue |
| auditor | Renata Solis | Read-only auditor | /activity |

All names are fictional.

## Domain content
- **12 CFR Part 330:**
  - §330.6 single ownership
  - §330.9 joint
  - §330.10 trust accounts ($250,000 per unique eligible beneficiary, five maximum)
  - §§330.5/330.7 pass-through
- **Proposed Part 360 appendices (NPR RIN 3064-AG35, published 4 Nov 2026):**
  - C: DP_Acct_Identifier, DP_Ownership_Ind, DP_Cur_Bal, DP_Acc_Int
  - F: CS_Cust_Identifier
  - G: CS_Rel_Code PRI, SEC, MIN, AGT, BNF, TTE, CUS; CS_Bene_Code R, T, P, I, M, O
  - I: pass-through
- **Claims forms:**
  - 7200/27 Declaration for Trust Account
  - 7200/09 testamentary
  - 7200/08 joint
  - 7200/13 custodian
  - 7200/22 Declaration of Agency Account with Exhibit A
  - 7200/26 depositor interview
  - AOSS
- **Claims insurance categories:** SGL, JNT, REV-ITF, REV-LIV, IRR, BUS-ESC, GOV-ESC, EBP, CRA.

## Outside systems
| System | Owner | Shown as | Status |
|---|---|---|---|
| Primary determination pass (proposals and exceptions) | FDIC DRR | Primary proposal per owner group | mocked |
| IDI closing extract (Part 360 Appendices C/F/G/I) | Failed institution / FDIC | Closing snapshot with control counts | mocked |
| Open-weight model (gpt-oss-20b on Ollama, loopback) | Agency-hosted in production | Agent runs, replayed from persisted live runs | canned (recorded live) |
| Evidence intake (7200-series declarations, agreements) | Claimants / agents | Evidence tab documents | mocked |

## AI features
Five agents run on the open-weight gpt-oss-20b model, served locally by Ollama:
- categorizer
- depositor matcher
- relationship extractor
- secondary reviewer
- router (explains the policy decision)

They ran live on this laptop, and every run was saved in full: model, prompt hash, packet hash, raw output, latency and tokens. The demo replays those saved runs, labeled "Replay of run · model · timestamp". The validators run deterministically in the browser against the raw output.

## Dropped or changed from the source
- **CLAUDE.md's server stack** (Postgres, Taproot lifecycle, access, audit and rules servers, background jobs, Docker) is replaced by a browser-only prototype that simulates the same controls. The full stack is the engineering follow-on.
- **"live" run mode in the browser:** the prototype ships replay and off modes. A live run from the UI needs the server stack.
- **Loan-file analysis** (the meeting's main example) is excluded. It's a separate module.

## Out of scope for this build
- Policy editor with versioned thresholds (a read-only view is included)
- Run monitor beyond summary counts
- PDF packet export (JSON only)
- Sweeps (Appendix D) and holds (Appendix E)
- Multiple IDIs

## Assumptions to confirm
- The persona names and the DRR office label are illustrative.
- The risk-threshold values are illustrative policy `demo-policy-2026.11.20`.
- The 50,000-account population is generated, and its primary discrepancy rate (about 2%) is illustrative.
- The primary pass's output shape (a proposal per owner group with basis text) is assumed. Ask FDIC what RRMP or the determination system actually hands to secondary review.
- Corpus case answers come from the corpus generator's answer key and are pending specialist adjudication.
