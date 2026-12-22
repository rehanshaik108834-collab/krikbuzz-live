# Krikbuzz Live

Day 1 local build. The demo simulates a two-innings T10 match and streams each committed delivery to a React scoreboard. It currently supports the public health, matches, balls and WebSocket interfaces. Accounts, prediction scoring, chat, AI, offline reopening and public hosting are pending.

## Run locally

Use Docker Desktop with Linux containers. For a new checkout copy .env.example to .env and replace POSTGRES_PASSWORD with a random password before the first start. Leave existing .env files intact. Run:

    docker compose up -d --build
    docker compose ps

Open http://localhost:8080 in two tabs. Use browser developer tools to take one tab offline, then restore its connection. The feed should recover the intervening balls. Refresh starts a new visit with the latest 16 deliveries. The working feed displays 100 recent deliveries. Full history remains in PostgreSQL.

Use Node 24 and pnpm 11.25.0 for local checks:

    pnpm install --frozen-lockfile --ignore-scripts
    pnpm build
    pnpm test
    pnpm probe

The probe opens 50 sockets for five new balls each, then replays from the saved sequence through one further live ball and compares the result with HTTP. Use node probe.ts http://127.0.0.1:8080 240 for a longer check. Timings assume synchronized clocks. Local results cannot establish public latency.

Stop with docker compose stop. The database uses a persistent volume. Do not publish .env or share the database password.

## AI usage log

22 December 2026. Codex assisted with the design, scoring function, Docker setup, TypeScript implementation, client and tests. Verification covers selected scoring cases and a local transport probe. Human review and the deployed evaluation are still required.

## Cricket engine

Open Scorecard or GET /api/matches/demo/scorecard for the active cycle. lastSeq identifies the snapshot. Player indices refer to the batting or fielding XI in teams.ts. Names and profiles are fictional. Legacy records retain their original totals. For a mixed cycle we infer batting order and flag the scorecard as reconstructed.

The simulator plays ten six-ball overs per side, ending early on ten wickets or a successful chase. It uses two fixed lineups and a five-bowler rotation. Wides and no-balls do not advance overs. A no-ball carries a free hit through any subsequent illegal delivery. Balls faced exclude wides. Bowler runs exclude byes and leg-byes. Batting and bowling rates display a dash for a zero denominator. The last ball carries the result, including ties.

This is a restricted simulated format. Wickets are bowled, caught or LBW on scoreless legal balls. There are no run-outs, stumpings, rain reductions or super overs. Boundaries are fours and sixes. Changes of strike depend on completed runs and the over boundary. The synthetic probabilities are illustrative.

Codex assisted with the engine, scorecard and tests. A failing test revealed that a winning no-ball could incorrectly credit a subsequent boundary. The fix ends play on the penalty when it wins the match. Tests include 100 seeded contests with independent checks of scorecard totals.

## Commentary feasibility

See [local test conditions and evidence](benchmarks/README.md). Codex assisted with the benchmark and review of model outputs. The benchmark is separate from the running match.

## Workers AI evaluation

Codex prepared synthetic intent, moderation and commentary cases plus a token-based cost model. See [benchmark instructions and limitations](benchmarks/workers.md). Local tests use mocked responses and do not establish hosted model quality.
