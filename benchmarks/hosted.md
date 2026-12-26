# Hosted commentary decision

The simulator runs without Ollama. Set WORKERS_FREE_COMMENTARY=yes in the ignored .env only on a verified Workers Free account with the two Cloudflare variables from workers.md. Run docker compose up -d --build web. Set the flag back to no and recreate web to stop spending neurons. Compose maps this confirmation to CF_BENCH_FREE. The default is deterministic local fallback. Never expose credentials to Vite.

## Historical selection experiment from 22 December (superseded by src/ai/call.ts)

Run node --env-file=.env scripts/api-bench.ts with CF_BENCH_FREE=yes for the full-line test and append --index for numbered selection. These consume real quota. See api.jsonl and index.jsonl. Each run uses the same 14 synthetic events. Estimated daily commentary usage multiplies the sample mean by 34,560.

| Cloudflare model and task | Valid | Neurons/day |
|---|---:|---:|
| Granite Micro repeating one supplied sentence | 10/14 | 4,468 |
| Llama 3.2 1B | HTTP 410 | unknown |
| Llama 3.2 3B repeating one supplied sentence | 14/14 | 19,777 |
| Granite Micro choosing a number | 14/14 | 3,267 |

Granite chose option two twelve times. Rotate the candidate order by sequence for variety. The model selects a verified line, so the system cannot claim original AI prose. Unrestricted Granite failed factual review in workers.md. With 357 projected interactive neurons, total usage is about 3,624 of [10,000 daily](https://developers.cloudflare.com/workers-ai/platform/pricing/). Actual traffic, token lengths and other applications can change this.

One call per live delivery at most. Reserve one neuron in PostgreSQL before each request, settle against reported or estimated usage and retain the reservation on error. Stop admitting calls at 7,000 daily UTC for commentary. This is local accounting only. A slow request, invalid response or spent budget selects a local line. Transient failures back off from two seconds to one minute. HTTP 401, 403 and 429 pause calls for a minute. No second cloud provider is configured.

Run node scripts/probe.ts after health responds, then node scripts/caption-probe.ts. The initial connection during container replacement failed before readiness. After startup 50 local clients received 250/250 balls with maximum 12 ms and replay matched HTTP. The caption probe matched lines to live sequences 2170–2172 on Granite and 2176–2178 after disabling cloud calls. No public load test. WebSocket joins receive the latest 100 stored caption patches. Earlier ball history remains available without captions. A crash before caption storage can leave a missing line.

## Other providers screened from documentation only

No other keys were configured. [Groq](https://console.groq.com/docs/rate-limits) listed 100 requests/day for its free text models. [OpenRouter](https://openrouter.ai/collections/free-models/) listed 50/day without purchase. [Cerebras](https://inference-docs.cerebras.ai/support/rate-limits) limits trial credits to 30 days, short of the hosting window. [Gemini](https://ai.google.dev/gemini-api/docs/rate-limits) requires checking effective project quotas in AI Studio. None established sustainable free coverage at 24 requests/minute.
