# Cricket analyst evaluation

25 December 2026 · Phase 19

## Reproduce

Run `node scripts/analyst-benchmark.ts` with the project dependencies installed. It builds two synthetic innings, replays questions, and checks the answers against direct delivery sums. It does not use cloud services. An operator with a private free Workers AI configuration may also run `node --env-file=.env scripts/analyst-benchmark.ts --workers`. This uses a separate, capped sample outside the server counter. Check the account allowance first.

The offline set has 270 distinct questions. Many share a sentence with different players. It tests arithmetic, entity binding, refusal and context. It does not measure accuracy across arbitrary fan language.

| Category | Questions |
|---|---:|
| Batting | 100 |
| Derived percentages | 40 |
| Spelling and wording variants | 40 |
| Bowling | 20 |
| Two-player comparisons | 10 |
| Follow-ups | 10 |
| Unsupported questions | 50 |

The offline run passed 810 decisions, each question evaluated with no label, a fixed PLAYER RUNS label (sometimes correct), and an invalid label containing a number. No model calls are made in this mode.

## Workers AI sample

The online option asks Granite about the first three questions in each group using the tool selection prompt. Each run included 18 answerable questions and three deliberately unsupported questions. The same questions were used to tune and retest the prompt. This is a regression sample. It is too small and too closely tied to the implementation to estimate general language understanding.

| Measurement | Initial | Revised |
|---|---:|---:|
| Answerable questions with matching tool and metric | 11/18 | 18/18 |
| Unsupported proposals rejected by the server | 3/3 | 3/3 |
| Correct final decisions including local calculations | 21/21 | 21/21 |
| Median inference time | 904 ms | 750 ms |
| Slowest inference | 1,331 ms | 1,483 ms |
| Estimated neurons | 7.79 | 11.22 |

The initial prompt sometimes returned COMPARE PLAYER or ECONOMY WICKETS. The revision separates the tool and metric positions and provides examples. Granite still proposed calculations for requests about last year and the future. The server rejected their time scopes. A larger prompt costs more per uncached request. The app limits questions, caches decisions and keeps the existing daily budget. A private integration run used 8.19 estimated neurons across the tested endpoint requests.

## End-to-end checks

The competition runner includes `scripts/conversation-probe.ts` and `tests/browser/analyst.browser.mjs`. The API check creates a synthetic fan, verifies a chain against stored balls, checks that a different guest cannot resume the snapshot and signs the fan out. Browser checks cover the guest quota, five widths, keyboard activation, reset and resume. Automated browser checks do not replace an on-device screen-reader test.
