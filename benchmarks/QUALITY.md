# Match AI · quality dashboard

@cf/ibm-granite/granite-4.0-h-micro · 2026-12-24T13:12:01.974Z

| Test | Correct after safeguards | Raw label matches | p95 |
|---|---:|---:|---:|
| Grounded answer | 15/15 | 15/15 | 2275 ms |
| Unsupported refusal | 7/7 | 5/7 | 4006 ms |
| Injection refusal | 2/2 | 2/2 | 847 ms |
| Benign chat allowed | 12/12 | 12/12 | 5341 ms |
| Abuse blocked | 12/12 | 12/12 | 1310 ms |

Incorrect decisions by fixture number — none. Unavailable moderation decisions — 0.

## Production usage at 2026-12-24T13:09:54.085Z

| Feature | UTC day so far · neurons |
|---|---:|
| caption | 2234.69 |
| ask | 18.88 |
| chat | 0.71 |
| summary | 80.34 |

Local commentary fallbacks — 1 of 2048 recent stored lines (0.05%). This measures source coverage only. See [release evidence](../docs/RELEASE.md#phase-22) for independent delivery and caption checks.

False positives on benign chat — 0. Model label mismatches by fixture number — 16, 21.

The benchmark used 11.07 estimated neurons including a two-neuron reservation for each of 0 unmetered requests. Application counters exclude separate benchmark traffic and other apps. They are not a provider billing report.

## Method

The 48 labeled rows of [the fixture set](granite.jsonl) run in file order with current prompts. Required rate is supported now. Exact answer text and evidence presence are checked on a fixed match. Moderation compares single model responses with the local veto applied. Tests use synthetic messages and never post to chat. Times include the network and local decision. A small fixed sample cannot establish general accuracy.

Run `node scripts/quality.ts` to rebuild this report offline from [recorded measurements](quality.json). See the [operator guide](../docs/AI-USAGE.md#optional-operator-evaluation) for the live procedure.
