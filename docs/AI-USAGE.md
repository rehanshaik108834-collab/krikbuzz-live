# AI usage and verification

[Runtime architecture](../ARCHITECTURE.md#ai-boundaries) · [Analyst evaluation](../benchmarks/ANALYST.md) · [Quality report](../benchmarks/QUALITY.md)

## Development log

Codex assisted with design, implementation, testing, documentation and debugging. These entries describe work performed with that assistance. They do not certify authorship or an individual's understanding.

| Date, IST | Work | How it was checked |
| --- | --- | --- |
| 22 Dec 2026 | Cricket scoring, storage, authentication, prediction settlement, Docker and model experiments | Seeded simulations and independent scorecard totals. A winning no-ball initially credited a later boundary. The scorer now stops when the penalty wins the chase. |
| 23 Dec | Service worker, accessibility, wicket alerts, moderation, two WebSocket hubs and innings highlights | Browser and isolated database checks, synthetic push events, Redis handoff and summary comparisons against stored deliveries. |
| 24 Dec | Interactive scorecard, motion, reconnect highlights, keyboard controls, grounded calculations and the verification runner | Mobile and desktop layouts, repeated replay, simulated speech, API checks and clock-bounded delivery probes. |
| 25 Dec | Conversational questions, gateway diagnostics, monitoring, deployment checks and separate device controls | Fixed a reversed economy ranking, checked tied leaders and frozen follow-ups, and compared server writes with client receipt. Physical phone results apply to the earlier combined menu. |
| 26 Dec | Private recap results, ambiguous dismissal percentages, illegal-delivery runs, testing, repository organization and a tracked-file validator and WebSocket scheduling tests | Verified answers against HTTP history. A guest recap test exposed missing history defaults. Repeated interruptions matched the stored sequence. The strict timing outlier remains documented. |

## Runtime boundaries

- **Commentary.** A worker receives a single ball's outcome. Checked output is attached to its sequence after broadcast. A local line covers a failure or unavailable budget.
- **Ask.** A model can propose an intent or a read-only calculation. The server resolves names and scope, computes numbers from a frozen delivery set and refuses unsupported requests. A missing or incorrect model label is tested independently of the provider.
- **Moderation.** A local veto rejects obvious abuse. Remaining messages require a positive provider decision. An unavailable provider cannot publish a message.
- **Innings summaries.** The model selects from computed facts. The application validates the selection and can produce a local scorecard summary.

The local Qwen experiment and earlier provider comparisons in [benchmarks](../benchmarks) are historical evaluations. Production uses [Cloudflare Workers AI](../src/ai/workers.ts). Do not paste provider keys or private account information into questions, examples or logs.

## Repeat the checks

From the repository root, run `node scripts/analyst-benchmark.ts` for the offline question benchmark and `node scripts/quality.ts` to rebuild the recorded quality report. These commands use local fixtures by default. The second rewrites the generated Markdown and HTML reports. Review any changes before committing.

The [public rehearsal](verification.md) uses shared quota and writes synthetic data. The [release record](RELEASE.md#phase-22) distinguishes local fixtures, live checks and simulated device behavior.

### Optional operator evaluation

Use the [recorded evaluation](../benchmarks/QUALITY.md) or open the [interactive report](../benchmarks/quality.html) locally. To replace those measurements, an authenticated AWS operator can collect only the aggregate usage line in PowerShell and run the following commands. Confirm both Ask and chat are enabled, and check the free allowance first. The script can send 48 synthetic prompts outside the server counters.

```powershell
node deploy/aws-upload.mjs --hub-status | Where-Object { $_ -like 'AI_USAGE *' } | ForEach-Object { $_.Substring(9) } | Set-Content .data-usage.log -Encoding utf8
node --env-file=.env scripts/quality.ts --live .data-usage.log
```
