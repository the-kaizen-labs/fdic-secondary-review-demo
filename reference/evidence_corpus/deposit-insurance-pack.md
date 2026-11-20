# Domain pack: deposit insurance determination evidence

Written after the first run (20 Nov 2026). Use it as a prior for the next run in this domain, and correct it against the real sample.

## Archetypes
| Archetype | Typical length | Defining apparatus |
|---|---|---|
| FDIC claimant declaration (7200/27, /09, /08, /13, /22) | 250–750 words | Section I institution block with Depositor ID; Section II/III declaration; beneficiary or owner tables; 28 U.S.C. § 1746 attestation; 18 U.S.C. § 1007 penalty notice; Privacy Act and PRA notices (OMB 3064-0143) |
| FDIC depositor interview (7200/26) | 300–600 | completed by a claims agent; AOSS check; insurance categories REV-ITF, REV-LIV, IRR, BUS-ESC, GOV-ESC, EBP; official items; deceased owners |
| Revocable or irrevocable trust agreement | 2,500–6,000+ | articles; settlor and trustees; revocation or irrevocability; dispositive article with primary and contingent beneficiaries; powers; spendthrift; schedules; notarial acknowledgement |
| Trust amendment | 300–1,500 | references the original by date; replaces an article; effective date |
| Certification of trust | 350–900 | statutory elements; not-revoked statement; signed by all acting trustees; no dispositive provisions |
| POD designation | 250–600 | accounts; beneficiaries with DOB and last-4; equal shares; individuals only; revokes prior designations; notary |
| Signature card | 150–400 | ownership checkbox; signers; withdrawal rights; often scanned |
| Escrow agreement and trial balance | 600–2,600 / 200–1,000 | FBO titling; agent-only capacity; ordinary-course records; daily and three-way reconciliation |

## Standard language
The 7200-series notices, attestation and penalty text are public federal form language. Reuse them verbatim and allowlist them; paraphrasing a federal form makes it less realistic and no more original.

## Vocabulary
AOSS (Account Ownership Summary Statement); Depositor ID; Download; Group / Grouping; Receivership Certificate; RLS (Receivership Liability System); Notice of Insurance Determination; official items; pass-through; primary vs contingent beneficiary; Exhibit A customer ownership list.

## Edge cases worth generating
Beneficiary missing from the Appendix G join; amendment before close; amendment after close; contingent beneficiaries coded BNF; more than five beneficiaries; grantor listed as beneficiary; deceased primary with unidentified takers; certification of trust only; unrecognized charity; missing co-owner signature; three co-owners; Exhibit A short of the bank balance; three-way reconciliation variance; principal with a direct account; custodian disclosing the principal's other account; later POD revoking an earlier one; POD naming a trust; alias keys; near-name collision; official item; owner deceased before failure; OCR noise on scanned cards.

## Privacy notes
Real FDIC pages list staff names, phone numbers and a Dallas mailing address. Strip them during extraction and never carry them into generated files.

## Format notes
The FDIC forms are fillable PDFs that extract cleanly. The archived claims manual is a 157-page PDF behind a web-archive wrapper; request the raw capture (`id_` URL form) to get the PDF.
