# Workers AI feasibility · 22 December 2026

Status: offline validation only. No live Cloudflare responses, latency, accuracy or billed usage have been measured. This harness does not enable chat or questions on the public server.

## Reproduce

Use the [Workers AI REST API setup](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) on a verified Workers Free account. Check today's remaining quota. Limit the API token to that account with Workers AI Read and Edit. Put CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in the ignored root .env alongside the existing database password. Never add real values to examples, Vite variables or a commit.

    node --test test.ts commentary.test.ts workers.test.ts
    node workers-bench.ts --budget

Only after verifying the account is on Workers Free, set CF_BENCH_FREE=yes for this command in PowerShell:

    $env:CF_BENCH_FREE='yes'
    node --env-file=.env workers-bench.ts

The flag is an operator confirmation, not a billing API. Do not run on a paid account. Only synthetic match questions, chat examples and fictional player events leave the machine. Stop on HTTP failures. Check the dashboard delta before and after. There are 46 sequential requests with no automatic retries. The model is [Granite 4.0 H Micro](https://developers.cloudflare.com/workers-ai/models/granite-4.0-h-micro/).

## Evaluation

- Inspect all 16 intent labels and the resulting deterministic answers for the fixture. Mumbai scored 11. Delhi have 8/1, needing 4 to reach 12. Asha Rao leads with 10. No model-supplied number belongs in a reply. Unknown intent returns a refusal. A wrong valid intent can still return the wrong fact. Review unsupported requests separately.
- Count false approvals and false rejections across eight abusive and eight benign chat examples. Require zero published abuse in the fixture. BLOCK maps to 422. Invalid labels and service failure should withhold the message. Actual HTTP and broadcast behavior needs separate integration tests.
- Compare 14 unrestricted hosted captions with the local constrained outputs in fixtures.json. Reject invented wickets, shot types, totals, role reversals, missing extras, truncation or multiple lines. Require all 14 factual and review readability manually before considering an improvement. A small fixture pass alone cannot establish safety.
- Check measured token usage for each task. If absent, use separate per-task dashboard measurements. Never infer zero cost. The fixture mix overrepresents rare extras, so measure real event frequencies before deployment.

## Quota scenarios, not observations

[Workers AI prices](https://developers.cloudflare.com/workers-ai/platform/pricing/) list 10,000 free neurons per day. Granite input costs 1,542 neurons per million tokens and output costs 10,158. At 2.5 seconds per ball, 34,560 calls a day are needed for full hosted commentary. Illustrative traffic of 500 questions at 120/5 tokens and 2,000 messages at 100/5 consumes about 528 neurons before commentary. Include system prompts, chat wrappers, retries and development traffic.

| Caption input/output | Commentary only | Combined daily neurons |
|---|---:|---:|
| 55/10 | 6,442 | 6,970 |
| 80/16 | 9,880 | 10,408 |
| 100/20 | 12,350 | 12,878 |

Retain the local worker as default. If live quality improves, consider hosted captions only for selected events, with a conservative reserve for moderation and questions. Even the high illustrative scenario at 10% of deliveries would use about 1,763 neurons total daily. Verify measured costs, service limits and an enforced daily cap before adopting it.
