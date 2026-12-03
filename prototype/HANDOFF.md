# FDIC Deposit Insurance Determination · Secondary Review: prototype for FDIC DRR

A standalone case-management workbench that sits after FDIC's primary determination pass. It recomputes every owner group deterministically, runs five SI agents on the evidence-bearing exceptions, and routes by versioned risk thresholds. Routine groups clear in recorded batches; the hard minority goes to a specialist, supervisor or counsel. It has no chat interface. Every institution, person and amount is fictional.

## Shareable links (private until you share them from each page's Share menu)
- **Clickable prototype:** https://claude.ai/artifact/L5eywbnuTiCxf9BXFuXFc4. A static export of the whole app. It runs entirely in the viewer's browser, and each viewer's actions stay in their own browser. Rebuild it with `STATIC_EXPORT=1 pnpm build && node scripts/package-share.mjs <folder>`, then republish.
- **Video page:** https://claude.ai/artifact/K2VTqGmYEdS4XEAz6RKTdv (2:32 demo plus a link to the clickable prototype).

## Videos
The videos aren't committed. Rebuild them with the steps in `prototype/videos/`.

- `prototype/videos/full-demo.mp4`: all four scenarios with an opening card
- `prototype/videos/1-closing-triage/out/demo.mp4`: a 50,000-account closing reconciles to the cent; the routine majority is sampled and cleared with a recorded rationale (outcomes 1, 5)
- `prototype/videos/2-trust-beneficiaries/out/demo.mp4`: SR-101 join gap, agent findings with verbatim quotes, the cited line in the evidence, acceptance and the audit trail (outcomes 2, 3, 4)
- `prototype/videos/3-depositor-matching/out/demo.mp4`: SR-301 alias (−$60,012.50, proposal not confirmed) vs SR-501 near-name, then supervisor sign-off after a persona switch (outcomes 2, 4, 5)
- `prototype/videos/4-escrow-pass-through/out/demo.mp4`: SR-801 pass-through (+$95,000) with the reviewer agent's plain-language explanation; SR-201 stays pending and requests a 7200/22 with Exhibit A (outcomes 3, 4)

All four were recorded at 1440×900 desktop size.

## Run it
Open a Code session in `~/Code/prototypes/fdic-secondary-review` and say "run my prototype". By hand: `pnpm dev -p 3100` (port 3000 is taken on this laptop), then open http://localhost:3100. Click **Reset demo** in the top bar, next to the persona avatar, between rehearsals. It clears every review action and returns you to the specialist's overview.

Recording URLs: `?reset=1` restores the seed and `?as=specialist|supervisor|auditor` picks the persona.

| Command | What it does |
| --- | --- |
| `pnpm test` | Golden parity (8 cases to the cent plus 5 negative controls) and 13 validator unit tests |
| `pnpm data` | Rebuilds `src/data/reference.json` and `corpus.json` from `reference/` |
| `pnpm agents [CASE…]` | Runs the five agents live against `MODEL_BASE_URL` / `MODEL_NAME` (default Ollama on loopback, `gpt-oss:20b`) and persists every run to `src/data/agent-runs.json` |
| `pnpm score` | Scores persisted runs against the corpus answer key and writes `prototype/AGENT_SCORES.md` |

**Ollama gotcha:** start the model server with `OLLAMA_CONTEXT_LENGTH=16384 ollama serve`. The default 4,096-token window silently truncates the longer trust agreements. The runner now records any output cut off at the token limit as an error.

## Hosted copies

`prototype/hosting/deploy.sh` rebuilds the local copy. The Kaizen copy is deployed separately from this repo with `npx wrangler deploy` (see README).

- **Local.** http://localhost:3400/ is the start page. The two `Start FDIC ... .command` launchers serve it.
- **GitHub Pages (retired).** The repo was made public on Dec 3 so Kaizen's Catalyst tool could read it. GitHub Pages can't stay private on a public repo, so its `gh-pages` branch now only serves a page pointing to the Kaizen link.
- **Kaizen.** https://fdic-secondary-review.kaizenlabs.com/ is a Cloudflare Worker with a shared password gate (`worker/index.js`, `wrangler.jsonc`), set up by Kaizen's engineering team on Dec 2. It serves `.next-export/` and updates only when someone runs `npx wrangler deploy`. An earlier attempt to add the demo to kaizendocs (PR #40) was closed.

## Guided walkthrough

Double-click `Start FDIC Guided Demo.command` in this folder. It serves the static build at http://localhost:3400 and opens the demo with the guide on. `Start FDIC Demo.command` opens the same demo with the guide off. Like the VA demo, the **Guided walkthrough** On/Off switch in the top bar (also in the avatar menu) turns the guide on or off at any time and resumes where it left off. **Reset demo** restores the seeded data, and while the guide is on it also starts the guide over at step 1.

The guide spotlights the next thing to click and shows what to say, plus a tag that ties the moment to one of FDIC's five desired outcomes, a 12 CFR 330 rule, a measured result, or the value. It advances when you click the highlighted control. Use Next or the right arrow on look-only steps, Back or the left arrow to go back, the list icon to jump to a chapter, and minimize to hide it while you talk. `?guide=<chapter id>` opens a chapter directly, and `?guide=0` turns it off.

There are 49 steps in 9 chapters, starting on a stand-in PIV staff sign-in and the closing assignment, in `src/demo/guide/tour.ts`. They are start at the closing, agents run the secondary review, clear the routine majority, a beneficiary the bank's data missed (SR-101), one depositor with two customer keys (SR-301, SR-501 and the supervisor sign-off), escrow and fiduciary pass-through (SR-801, SR-201), why reviewers can trust it, and where the closing stands.

After any change to the demo, run `node prototype/videos/guide-check.mjs` (it clicks through every step and checks the activity log) `node prototype/videos/guide-mouse-check.mjs` (real mouse clicks inside dialogs) and `node prototype/videos/guide-controls-check.mjs` (the switch, resume and reset).

## Personas
| Persona | Role | Lands on | Can |
| --- | --- | --- | --- |
| Dana Whitfield | Claims specialist (opens first) | Closing overview | Accept, submit for sign-off, request evidence, escalate, sample and clear, accept or reject agent output |
| Marcus Oyelaran | Supervisory claims specialist | Work queue | Sign off or return. He can't sign off a case he prepared |
| Renata Solis | Read-only auditor | Activity | View and export only |

## Screens
- **Closing overview:** the scenario framed as a funnel (accounts → owner groups → confirmed and routine → need a person), plus exceptions in FDIC's five categories (account ownership, depositor relationships, fiduciary capacity, beneficiary information, data quality). Every tile opens the matching queue view. It also has:
  - closing controls that reconcile to the cent
  - primary vs secondary insured totals, with gross differences in both directions
  - routing by destination
  - SI summary with the run mode shown
- **Work queue:** rows open their case on click, and there's an exception-type filter. It has:
  - a DataTable over all 36,748 owner groups, filterable by tier, destination, primary confirmation, status, category and population
  - bulk "Sample and clear", which needs a person's click and a recorded rationale
- **Agent review run:** replays the deterministic pass over every group (measured in the browser) and then the agents working each exception, using each run's real model time. It shows live counters, and every reviewed case is clickable.
- **Case workspace:** opens on a **Review summary**:
  - the verdict, with primary, recomputed and difference figures
  - the reviewer agent's plain-language explanation
  - bank records (Appendix G and I) beside signed evidence, with each gap flagged and linked to its document line
  - the decision needed, what the agents identified, and confidence components

  Further tabs: Worksheet (deterministic buckets, primary confirmation, routing triggers, confidence components), Evidence (line-numbered documents with cited lines highlighted), Relationships (Appendix G and I rows with CS_Rel_Code, CS_Bene_Code and source file), Agent review, and Audit trail.
- **Agent review tab:**
  - each agent's output with the citations and validator results; dropped output shows the reason it was dropped
  - Accept and Reject buttons; the decision is logged
  - packet-mismatch warning if a run is stale
- **Routing policy:** current and prior threshold versions, who changed them, and the effect on queue counts.
- **Run monitor:** every agent run with model, latency, tokens, kept and dropped findings, and validator status. It shows measured numbers only and no projected savings.
- **Activity and Integrations:** the global audit trail, and the list of mocked systems.

## Real vs. mocked
| Piece | Status | What it would take to make it real |
| --- | --- | --- |
| Coverage engine (`src/engine/coverage.ts`) | **Real.** A line-for-line port of the Python reference that matches the golden answers to the cent. Integer cents, no model involvement | Wider Part 330 coverage (EBP, government, retirement, sweeps, holds) with FDIC claims staff |
| Routing policy (`src/engine/policy.ts`) | **Real logic, illustrative thresholds**, versioned | Thresholds set with FDIC; policy edits behind supervisor role (Taproot `/rules`) |
| Five agents (`src/si/agents.ts`) | **Ran live** on gpt-oss-20b on this laptop. Every run is persisted in full (model, prompt hash, packet hash, raw output, latency, tokens). The app **replays** those runs, labeled "Replay of run · model · timestamp" | Server-side orchestrator on an agency-hosted open-weight model; live mode from the UI; Taproot `/background-jobs` for batch runs |
| Validators (`src/si/validators.ts`) | **Real.** Deterministic; they re-run in the browser on every replay | None needed |
| Primary determination pass | **Mocked.** The proposals are synthetic, with seeded discrepancies (about 1.5% of generated groups and 7 of 28 corpus cases) | FDIC's actual primary-pass output. Ask what RRMP or the determination system hands to secondary review |
| IDI closing extract (Appendices C, F, G, I) | **Mocked.** 50,000 synthetic accounts: 13 golden, 37 corpus and 49,950 generated by a seeded generator (`src/demo/population.ts`) | Ingest an institution's actual Part 360 files; server-side pagination over Postgres |
| Evidence documents | **Mocked.** 65 synthetic, already-transcribed 7200-series declarations, agreements and ledgers | OCR and intake. FDIC already pilots Llama-based trust extraction (AI inventory FDIC-52), so consume those outputs |
| Lifecycle, roles, audit | **Simulated in the browser.** Guarded transitions, preparer ≠ approver, compare-and-set that rejects stale actions (also across tabs), audit log with packet hash and policy and rules versions | Taproot `/lifecycle/server`, `/access`, `/audit-log/server` on Postgres; Docker image with no outbound network for DIT scanning |
| Packet export | **Real JSON.** It includes worksheet, records, runs, validators and history. There's no PDF | Taproot `/reports` for PDF |

## Measured agent results
All five agents ran live on **gpt-oss-20b via Ollama (16k context) on an Apple M5 laptop with 24 GB**, over 36 evidence-bearing cases (8 golden, 28 corpus). The full table is in `prototype/AGENT_SCORES.md`, which `pnpm score` generates.

- **Depositor matcher:** 4 of 4 correct. SR-301 and EX-025 came back as the same person; SR-501 and EX-026 as different people.
- **Relationship extractor:** 87% precision and 48% recall against the corpus answer key, on (role, party) pairs. By case kind:
  - trust: 95% precision, 52% recall
  - POD: 73% precision, 73% recall
  - pass-through: 92% precision, 21% recall
- **Validators:** 159 findings kept and 75 dropped (inexact quotes, unknown roles, wrong lines). 406 of 465 checks passed overall. Every drop routes the case to a person.
- **Pending cases:** 9 of 9 went to a person, and none was allocated.
- **Model cost:** 149 seconds of model time and about 12,200 tokens per case on average. Long trust agreements are the slow ones, up to about 5 minutes. Three calls timed out after a runaway generation; they're persisted as failures and routed to a person.
- **Recall is the weak point.** The model finds about half the stated relationships in long instruments. The validators keep what it does report honest, but a pilot should try a larger model or document chunking. Treat these numbers as engineering signals only. The answer key is synthetic and needs a claims specialist's adjudication before anyone quotes a score.

## Assumptions to confirm with FDIC
- **Handoff format:** the shape of the primary pass's handoff (a proposal per owner group with basis text). This is the single most important thing to confirm.
- **Thresholds:** supervisor sign-off for differences of $50,000 or more and for any depositor merge; specialist review above $250,000; a 5% quality sample of routine groups. All three are illustrative.
- **Counsel routing:** deceased-beneficiary per stirpes and POD-naming-a-trust cases go to counsel.
- **Names:** the persona names and DRR office labels are fictional.

## Next scenarios
- A policy editor with draft, publish and rollback, approved by a second supervisor.
- Live run mode from the UI (server orchestrator), and run diffing between model versions.
- PDF packet export, and a write-back queue to the determination system.
- Extraction precision and recall by case kind on a de-identified historical exception set (the pilot scorecard in the reference DEMO.md).
- Loan-file analysis stays a separate module. It's deliberately out of this app.
