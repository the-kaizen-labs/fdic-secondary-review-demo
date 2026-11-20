# Synthetic deposit-insurance evidence corpus (FDIC secondary-review demo)

## Job header (Phase 0, 20 Nov 2026)
- **Purpose:** agent evaluation plus demo seed. Edge cases and messy documents with a ground-truth answer key; a clean subset for the live walkthrough.
- **Target:** about 60 synthetic evidence documents tied to about 40 exception groups in the structured generator (CLAUDE.md §6).
- **Scenario anchor:** FDIC's written use case for secondary review of deposit insurance determinations (escrow, fiduciary, beneficiary and data-quality exceptions). Documents exist to be checked against Appendix C/F/G/I records.
- **Organization:** fictional failed bank (Harbor Vale Bank) and fictional depositors. Claimant declarations reuse real FDIC 7200-series titles and form numbers, carry a "not an authentic FDIC record" banner, and have no FDIC logo and no real contact details.
- **Sources to profile:** FDIC 7200-series claimant declarations; FDIC Deposit Broker Processing Guide affidavits and agency requirements; archived DRR Claims Manual Vol. II (2004, structure and edge cases only); public bank-side templates (POD designations, certifications of trust, escrow and IOLTA agreements).
- **Answer key:** marked-up masters → clean document + annotations JSON (ownership facts with character offsets). No redacted versions; redaction is outside the scenario.

## Result
- **65 documents** in **28 exception cases**, generated 2026-11-20. The review gates were waived at the user's request; the plan in `generation_plan.md` is the case specification that drove generation.
- Every document is synthetic: banner on the first line, `SYNTH_` filename prefix, and a footer line. Institution, people, addresses, account numbers and amounts are fictional. FDIC 7200-series titles and form numbers are real public forms, completed with fictional data, with no seal or logo and no real contact details.
- Verification (`verification.md`): banner 65/65; no 12-word overlap with source text outside allowlisted public form language; no identifier-shaped strings; plan coverage 65/65; no broken cross-references; one last-4 tax ID per person across all documents.

### Case mix
| Case kind | Count |
| --- | ---: |
| trust | 11 |
| pass_through | 4 |
| joint | 3 |
| irrevocable_trust | 2 |
| custodian | 2 |
| pod | 2 |
| identity | 2 |
| single_official_item | 1 |
| deceased_owner | 1 |

7 cases are pending: the evidence cannot support an allocation. Control totals across all cases: closing 17,556,028.45; insured 11,418,019.80; uninsured 1,833,008.65; pending 4,305,000.00 (dollars). Insured plus uninsured plus pending equals the closing total for every case, which the generator asserts.

### Document mix
| Archetype | Files | Words (min–max) |
| --- | ---: | --- |
| fdic_trust_account_declaration | 13 | 685–722 |
| revocable_trust_agreement | 9 | 1363–5025 |
| signature_card | 7 | 228–293 |
| pod_beneficiary_designation | 5 | 291–371 |
| escrow_agreement | 4 | 674–680 |
| escrow_trial_balance | 4 | 236–261 |
| fdic_agency_declaration | 4 | 724–754 |
| fdic_testamentary_declaration | 3 | 616–627 |
| trust_amendment | 3 | 342–368 |
| fdic_joint_declaration | 3 | 510–526 |
| certification_of_trust | 2 | 380–399 |
| irrevocable_trust_agreement | 2 | 2646–2923 |
| fdic_custodian_declaration | 2 | 543–547 |
| customer_maintenance_record | 2 | 187–200 |
| fdic_depositor_interview | 2 | 457–468 |

Length bands: micro 14, short 40, medium 7, long 4. Trust agreements run about 1,400–5,500 words. That is shorter than many real instruments (often 15–40 pages); if extraction at full length matters, generate longer variants before scoring.

### Answer key
- `annotations/<doc>.json`: every ownership fact in the document, with type, exact text and character offsets into `clean/<doc>`. Offsets are correct by construction because the clean text and annotations both derive from `master/`.
- Annotation types and counts: beneficiary_primary 103, account_number 47, principal 42, principal_amount 40, grantor 37, closing_date 29, trust_name 29, trustee 28, effective_date 20, co_owner 18, agent 12, ledger_total 8, bank_balance 8, account_title 7, customer_key 4, identity_token 4, birth_year 4, recon_variance 4, beneficiary_contingent 4, agency_disclosure 4, ordinary_course_records 4, identity_determination 2, depositor 2, owner 2, beneficiary_charity_unrecognized 2, beneficiary_deceased 2, beneficiary_charity 2, signature_missing 2, irrevocable 2, principal_other_account 2, custodian 2, beneficiary_revoked 2, owner_deceased 1, official_item 1, effective_date_after_close 1, grantor_as_beneficiary 1, beneficiary_invalid_trust 1.
- `cases.json`: per case, the accounts (DP_Ownership_Ind), customers (synthetic tokens), Appendix G join rows (`rel_code`, `bene_code`, `source_file` G or I, with deliberate omissions and stale rows), the documents in the packet, and the adjudicated answer: owner buckets with limit, insured and uninsured, or pending with the reason and the evidence needed.

### How it maps to FDIC's scenario
- *Ownership and relationship indicators (outcome 3):* trust, POD, joint, agency/escrow, custodian and identity cases, each pairing bank records with depositor evidence that agrees or disagrees with them.
- *SI categorization and matching (outcome 2):* the relationship extractor and depositor matcher can be scored on precision and recall against `annotations/`.
- *Traceable explanations (outcome 4):* every fact has a span, so a cited explanation can be validated mechanically.
- *Secondary review and routing (outcome 5):* pending cases and edge cases test whether the agent routes to a person instead of guessing.

### Rules applied in the answer key
12 CFR 330.10 trust accounts ($250,000 per unique eligible primary beneficiary, capped at five per owner; contingent beneficiaries, the owner and charities not recognized by the IRS are not counted). 12 CFR 330.9 joint (equal shares; missing signature evidence held pending). 12 CFR 330.5 and 330.7 pass-through (each principal's share aggregated with single-ownership deposits; unreconciled ledgers held pending). 12 CFR 330.6 single ownership (aliases aggregated; official items payable to the depositor aggregated). Cases where the rules need a specialist's judgment (a deceased primary beneficiary with unidentified takers, a certification without dispositive provisions, a POD naming a trust) are pending rather than computed. Have a claims specialist adjudicate the answer key before using it to score anything.

### Files
`clean/` documents · `annotations/` answer key per document · `master/` marked-up sources · `cases.json` structured records and answers · `manifest.csv` · `generation_plan.md` · `entities.md` · `corpus_profile.json` (hand-corrected) and `corpus_profile_auto.json` (script) · `source_manifest.csv` and `extracted/` (public source text used for profiling only) · `notes/` · `allowed_phrases.txt` · `verification.md` · `deposit-insurance-pack.md` (domain pack for future runs) · `tools/generate.py` and `tools/clauses.py` (deterministic; `python3 tools/generate.py .` rebuilds everything).

Every document in this corpus is synthetic. No file is an authentic record of the FDIC, Harbor Vale Bank, or any other organization.
