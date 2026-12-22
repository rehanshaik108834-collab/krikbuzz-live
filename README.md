# Krikbuzz Live

Local build. The demo simulates a two-innings T10 match and streams each committed delivery to a React scoreboard. It currently supports the public health, matches, balls and WebSocket interfaces. Fan accounts, admin simulation control and optional hosted commentary are available. Prediction scoring and both leaderboards are live locally. Chat, Ask the Match, offline reopening and public hosting are pending.

## Run locally

Use Docker Desktop with Linux containers. For a new checkout copy .env.example to .env and replace POSTGRES_PASSWORD with a random password before the first start. Leave existing .env files intact. Run:

    docker compose up -d --build
    docker compose ps

Open http://localhost:8080 in two tabs. Use browser developer tools to take one tab offline, then restore its connection. The feed should recover the intervening balls. Refresh starts a new visit with the latest 16 deliveries. The working feed displays 100 recent deliveries. Full history remains in PostgreSQL.

Use Node 24.7+ and pnpm 11.25.0 for local checks:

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

## Accounts and permissions

Guests can follow live matches without signing in. Create a disposable fan through Create account on a fresh database. No default admin password is shipped. Provision an administrator once from a private terminal using an unused email. Store the generated password privately. This command refuses existing emails.

    docker compose exec web node admin.ts operator@example.test

POST /api/auth/signup accepts name, email and password. POST /api/auth/login takes email and password. Both return token and user. Signup ignores role input. Display names may repeat. Email is trimmed and lowercased. Passwords must contain 8 to 128 characters. The server uses salted Argon2id via Node crypto.

Send Authorization with Bearer followed by the token for GET /api/auth/me, POST /api/auth/logout and POST /api/matches/demo/simulate. The last route requires an admin and ensures the single producer is running. It never resets the score. Missing or expired credentials return 401 and insufficient permissions return 403. Each request checks the current database role. Logout revokes the current token. PostgreSQL stores only token digests with 24-hour expiry. Reload discards the in-memory browser copy. Use Sign out to revoke it immediately.

Rolling limits per minute are 10 validly formatted attempts per email per action and 40 total per connecting IP per process. Restart clears counters. Before public release configure HTTPS and check client IP handling behind the chosen reverse proxy.

After building web and starting db, run the isolated integration test. It requires a PostgreSQL role able to create a temporary database and removes that database afterward.

    docker compose run --rm --no-deps web node --test auth.integration.ts

Codex assisted with account code, permission tests and documentation. Local verification included concurrent signup, login, expiry, role changes, rate limiting, keyboard login and live feed regression checks. See [hosted commentary](benchmarks/hosted.md) for live Cloudflare results.
## Predictions and leaderboards

GET /api/matches includes nextPrediction. Fans and admins send a bearer token and POST /api/matches/demo/predictions with innings (1 or 2), over (1–10) and bucket (0-5, 6-10 or 11+ as strings). The UI also sends the optional cycle to reject stale submissions across loops. Omission refers to the currently offered window. Only the next over is available. Over ten opens over one of the following innings or match. The first delivery locks the pick, even a wide. Conflicts return 409 with LOCKED, DUPLICATE or STALE.

The single simulator process serializes submissions and ticks. A unique user, cycle, innings and over constraint prevents double picks. The sixth legal ball and all results commit in one PostgreSQL statement. Extras count. An exact pick earns 10, either neighbor earns 3 and opposite buckets earn 0. A partial over or one skipped at innings end is void. Results live on the pick row. GET /api/matches/demo/predictions/me returns the latest 40 private picks.

GET /api/matches/demo/leaderboard defaults to the current cycle. Append ?scope=all for all cycles. Only scored picks count. Ties share rank with stable user ID ordering. Exact percentage is exact picks divided by scored picks. A leaderboard WebSocket event triggers a fresh read after settlement or rollover. Reconnect also refreshes both the selected board and private history. Only ball events advance the replay cursor.

Run pnpm test for scoring rules. With Docker web built and db running, run the following for the isolated API, database and WebSocket tests.

    docker compose run --rm --no-deps web node --test --test-concurrency=1 auth.integration.ts prediction.integration.ts

Codex assisted with prediction storage, simulation integration, UI and tests. The rankings query aggregates scored rows on demand. At larger scale, measure the burst of reads per settlement before adding shared snapshots.
