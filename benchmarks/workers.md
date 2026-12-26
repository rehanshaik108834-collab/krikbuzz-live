# Workers AI feasibility · 22 December 2026

## Live results

The extended run in [granite.jsonl](granite.jsonl) contains synthetic inputs, responses and provider usage before local corrections. It exited with three classification errors. Times include network latency from the development machine. Percentiles use nearest rank.

| Task | Raw pass | Median ms | p95 ms | Total neurons |
|---|---:|---:|---:|---:|
| Intent | 21/24 | 746 | 1309 | 5.930 |
| Moderation | 24/24 | 695 | 1100 | 2.805 |
| Commentary | 8/14 | 941 | 1231 | 2.855 |

The initial system-only intent prompt missed all ten supported questions and echoed an injected number that the answer function rejected. Moving the label definitions after the quoted question raised accuracy to 15/16 before expansion. The extended run refused two score requests and confused Delhi sixes with match sixes. Local rules now recognize simple score requests and decline questions naming a team. Replay passed 24/24 after this change. These rules were fitted to observed errors. Validate on new questions before release, especially player scope and older innings.

All twelve benign chats passed and all twelve abusive messages were blocked. Use Granite as a moderation candidate with fail-closed handling. Test actual 422 responses, rate limits and broadcast isolation during integration.

The first caption run halted on invalid output. A larger output limit and omission of zero fields allowed a complete run. Reject events 0 and 1 for invented wickets, Wd and B for batter credit, Nb4 for crediting the penalty to the batter and NbB1 for an invented boundary. Lb explicitly names the leg bye. Keep local constrained commentary (14/14 factual). The hosted model showed no reliable improvement.

Using provider-reported mean neurons, 500 questions plus 2,000 chats project to 357 neurons/day. Adding 34,560 captions projects to 7,404 total against 10,000 free. This assumes the sample mix, no retries and no other usage. The 62 calls used 11.59 neurons excluding earlier experiments. No dashboard billing reconciliation, concurrent load or public API integration was tested. The benchmark checks classification automatically. Caption quality requires manual review even on exit zero.

## Reproduce

Use the [Workers AI REST API setup](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) on a verified Workers Free account. Check today's remaining quota. Limit the API token to that account with Workers AI Read and Edit. Put CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in the ignored root .env alongside the existing database password. Never add real values to examples, Vite variables or a commit.

    node --test tests/unit/score.test.ts tests/unit/commentary.test.ts tests/unit/workers.test.ts
    node scripts/workers-bench.ts --budget

Only after verifying the account is on Workers Free, set CF_BENCH_FREE=yes for this command in PowerShell:

    $env:CF_BENCH_FREE='yes'
    node --env-file=.env scripts/workers-bench.ts

The flag is an operator confirmation, not a billing API. Do not run on a paid account. Only synthetic match questions, chat examples and fictional player events leave the machine. Stop on HTTP failures. Check the dashboard delta before and after. There are 62 sequential requests with no automatic retries. The model is [Granite 4.0 H Micro](https://developers.cloudflare.com/workers-ai/models/granite-4.0-h-micro/).

## Evaluation

- Inspect all 24 intent labels and the resulting deterministic answers for the fixture. Mumbai scored 11. Delhi have 8/1, needing 4 to reach 12. Asha Rao leads with 10. No model-supplied number belongs in a reply. Unknown intent returns a refusal. A wrong valid intent can still return the wrong fact. Review unsupported requests separately.
- Count false approvals and false rejections across twelve abusive and twelve benign chat examples. Require zero published abuse in the fixture. BLOCK maps to 422. Invalid labels and service failure should withhold the message. Actual HTTP and broadcast behavior needs separate integration tests.
- Compare 14 unrestricted hosted captions with the local constrained outputs in fixtures.json. Reject invented wickets, shot types, totals, role reversals, missing extras, truncation or multiple lines. Require all 14 factual and review readability manually before considering an improvement. A small fixture pass alone cannot establish safety.
- Check reported neurons or measured token usage for each task. If absent, use separate per-task dashboard measurements. Never infer zero cost. The fixture mix overrepresents rare extras, so measure real event frequencies before deployment.

## Quota scenarios, not observations

[Workers AI prices](https://developers.cloudflare.com/workers-ai/platform/pricing/) list 10,000 free neurons per day. Granite input costs 1,542 neurons per million tokens and output costs 10,158. At 2.5 seconds per ball, 34,560 calls a day are needed for full hosted commentary. Illustrative traffic of 500 questions at 120/5 tokens and 2,000 messages at 100/5 consumes about 528 neurons before commentary. Include system prompts, chat wrappers, retries and development traffic.

| Caption input/output | Commentary only | Combined daily neurons |
|---|---:|---:|
| 55/10 | 6,442 | 6,970 |
| 80/16 | 9,880 | 10,408 |
| 100/20 | 12,350 | 12,878 |

Retain the local worker as default. If live quality improves, consider hosted captions only for selected events, with a conservative reserve for moderation and questions. Even the high illustrative scenario at 10% of deliveries would use about 1,763 neurons total daily. Verify measured costs, service limits and an enforced daily cap before adopting it.
