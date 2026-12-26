# Local CPU commentary experiment · 22 December 2026

This is a standalone benchmark. It reads the real demo feed, queues work in memory and writes measurements to stdout. It never publishes generated prose to fans or stores it in the match database.

## Repeat on the target machine

Use the root README for the app setup. Run from the repository root with Node 24. The additional Compose file exposes only a loopback inference endpoint. Budget for the image download (3.5 GB) and model (397 MB).

    docker compose up -d --build web
    docker compose -f compose.yaml -f compose.bench.yaml up -d inference
    docker compose -f compose.yaml -f compose.bench.yaml exec inference ollama pull qwen2.5:0.5b
    node --test tests/unit/score.test.ts tests/unit/commentary.test.ts
    node scripts/benchmark.ts 15 --baseline
    node scripts/benchmark.ts --samples
    node scripts/benchmark.ts 60
    docker compose -f compose.yaml -f compose.bench.yaml stop inference

On Windows use ./scripts/measure.ps1 in place of the live command to collect Docker stats as well. On Linux sample docker stats in a separate terminal. Run the baseline before loading the model. Keep the origin on the same machine for clock consistency. Check model ID because tags can change.

## Conditions and limitations

Intel i5-13450HX, Docker Desktop reporting 16 logical CPUs and 7.6 GiB total. Ollama 0.40.25, Qwen2.5 0.5B ID a8b0c5157701, CPU only, one thread, 512-token context, 40-token generation cap, temperature 0.65. Container limited to one CPU and 2 GiB. The other processes had access to the rest of the host. This is not a two-vCPU VM benchmark.

## Factual review

See fixtures.json for both answers for all 14 events. First unrestricted request took 3,025 ms including 776 ms of model load. Across the 14 events unrestricted median was 1,555 ms (nearest rank), constrained median 480 ms. Compare cautiously because the second request benefits from a warm model and shared prompt.

Manual review required the right outcome and no unsupported facts. None of the 14 unrestricted samples met both requirements. The dot became a wicket, the no-ball invented 25 runs and a dismissal, and the six became a partnership total. Those failures apply to this specific prompt and model. All 14 constrained outputs matched the event. Here the model selects one of two or three allowed sentences per ball using an enum schema. Membership is checked before acceptance. The options are human-readable templates, so the factual guarantee depends on the generator of those options. This does not demonstrate safe free-form writing or establish that constrained selection earns full competition credit.

## Measurement protocol

Fifty sockets share one cursor. Each checks every sequence and the first stream is compared with HTTP history. The first stream feeds one serial worker shared by all fans. Pause dequeueing for 60 seconds beginning with ball 13. Count the maximum waiting jobs, then measure time until the queue and in-flight job are empty. This is a controlled stall, not a process crash. The script fails on missing or reordered events, live latency over one second, a generation gap over three seconds, capacity at or below 24/min or recovery over two minutes. It measures generation timestamp to Node client receipt, excluding browser rendering. Capacity is extrapolated from mean service time under load, excluding intentional idle time.

## Results

| Measurement | Baseline | Inference with stall |
|---|---:|---:|
| Sequence range | 445–459 | 862–921 |
| Live receipts | 750/750 | 3000/3000 |
| Client p50 / p95 / max (ms) | 6 / 14 / 23 | 4 / 7 / 9 |
| Largest generation gap (ms) | 2504 | 2506 |

These independent short local runs do not establish a speed improvement. In live.txt all 60 captions finished in sequence. Inference p50 / p95 / max was 803 / 965 / 1196 ms. Estimated serial capacity was 76 lines/min against 24 arrivals/min. During the intentional stall the queue reached 24, the oldest caption took 61 seconds and recovery took 27.345 seconds after resuming. Among 46 Docker samples, peak inference memory was 1.061 GiB and CPU peaked around one full core (100.04%). Sampled mean CPU including the pause was 35.21%.

Decision: conditional pass for local constrained throughput. Reject unrestricted output. Before release, test on the actual host, including real worker termination, durable retry, concurrent chat, restart and long-run latency. The model is not integrated with the published feed.
