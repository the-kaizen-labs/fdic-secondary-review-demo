# Agent scores against the evidence-corpus answer key

Model **gpt-oss:20b** on Apple M5, 24 GB unified memory (Metal), Ollama 0.40.16, 16k context. Runs persisted 2026-11-20T18:00:41.080Z. 36 cases.

The answer key is synthetic and generated with the corpus. Have a claims specialist adjudicate it before quoting any score.
Extractor precision and recall compare (role, party) pairs per document with `annotations/`; golden-fixture cases have no annotations, so only span validity is scored for them.

| Case kind | Cases | Extractor precision | Extractor recall | Findings kept / dropped by validators | Pending routed to a person | Mean model time per case | Mean tokens per case |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| custodian | 2 | 100% | 25% | 1 / 5 | — | 44.5s | 5,263 |
| deceased_owner | 1 | 0% | 0% | 2 / 0 | — | 86.4s | 5,023 |
| golden fixture | 8 | — | — | 14 / 6 | 2 of 2 | 33.4s | 3,474 |
| identity | 2 | — | — | 4 / 0 | — | 100.7s | 5,841 |
| irrevocable_trust | 2 | 79% | 69% | 14 / 7 | — | 221.9s | 18,271 |
| joint | 3 | 75% | 67% | 16 / 2 | 1 of 1 | 150.7s | 7,074 |
| pass_through | 4 | 92% | 21% | 12 / 21 | 2 of 2 | 99.6s | 11,970 |
| pod | 2 | 73% | 73% | 12 / 3 | 1 of 1 | 46.1s | 6,697 |
| single_official_item | 1 | 50% | 50% | 2 / 0 | — | 61.5s | 4,904 |
| trust | 11 | 95% | 52% | 82 / 31 | 3 of 3 | 298.9s | 23,592 |
| **All** | **36** | **87%** | **48%** | **159 / 75** | **9 of 9** | **149.4s** | **12,180** |

Validator checks passed across all runs: 406 of 465.

## Depositor matcher

| Case | Expected | Matcher decision | Correct |
| --- | --- | --- | --- |
| SR-301 | same | same | yes |
| SR-501 | different | different | yes |
| EX-025 | same | same | yes |
| EX-026 | different | different | yes |
