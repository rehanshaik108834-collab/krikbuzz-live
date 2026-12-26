<div align="center">

<img src="public/icon-192.png" width="72" height="72" alt="">

# Krikbuzz Live

**A live T10 cricket match centre that remembers the last ball you saw.**

[Watch the match](https://krikbuzz-13-205-161-132.sslip.io/) · [Run locally](#run-locally) · [API reference](docs/API.md) · [Architecture](ARCHITECTURE.md) · [Test results](docs/RELEASE.md#phase-23)

</div>

Mumbai Waves and Delhi Kings play a continuous simulated match. Everyone follows the same deliveries. Lose your connection mid-over and the score catches up, with a separate recap of the balls you missed and any predictions that settled while you were away.

![Desktop match centre showing Delhi chasing 134, the next over prediction and the match leaderboard](docs/desktop.png)

## Try it in one minute

You can follow the game without an account. Sign in to lock a prediction, compare your points and post in chat.

1. Open the [public demo](https://krikbuzz-13-205-161-132.sslip.io/) as a guest. Watch the score change and open **Scorecard** to inspect an over.
2. Take the tab offline for about ten seconds, then reconnect. Expand **Back in sync**. Review missed balls oldest first, or filter to boundaries and wickets. The live score keeps moving.
3. Open **Ask** and try *How many runs came from illegal deliveries?* Inspect the calculation. A no-ball hit for four adds five runs to the team total, four to the batter and one to extras.
4. Open **Offline Scoreboard** beside the bell to check the saved score. **Alerts** controls wicket notifications separately.

> **A pick settled while the fan was offline.** In [match 976](docs/RELEASE.md#phase-22), a fan picked **6–10** for over four. The over produced **18** runs. On reconnect, the recap and private results both showed **+3 points** for the adjacent range.

<details>
<summary><strong>View the phone layout</strong></summary>

<br>
<img src="docs/mobile.png" width="360" alt="Mobile match centre with the score followed by three prediction ranges">

Both screenshots show match 829. Delhi needed 40 runs from seven legal balls. The demo will be on a different delivery when you open it.

</details>

## What fans can do

| Experience | How it works |
| --- | --- |
| **Follow live** | The simulator targets one delivery every 2.5 seconds. Inspect the batting pair, bowler, current over, run rate, scorecard and innings highlights. Pause commentary without pausing the score. |
| **Catch up** | A per-tab sequence cursor recovers missed deliveries across innings and match restarts. The recap includes measured time away when available, changes in the chase and settled picks. |
| **Predict** | Choose `0-5`, `6-10` or `11+` runs before the next over starts. Earn 10 points for the exact range, 3 for either neighboring range and 0 otherwise. Compare **This Match** and **All Time**. |
| **Ask the match** | Type or dictate a question, edit it before sending and ask follow-ups against the same match snapshot. Supported answers include a calculation or delivery trail where available. |
| **Chat** | Signed-in fans post to the match room. The server limits attempts to five per ten seconds and requires moderation before publishing. |
| **Return offline** | After an online visit, reopen the saved public scorecard without a connection. Opt into wicket alerts for ten minutes on a supported device. Speech and push depend on browser support and permission. |

### Match rules

Each side gets up to ten six-ball overs. Wides and no-balls add runs without advancing the legal-ball count. A no-ball carries a free hit through any further illegal deliveries. A prediction locks on the first delivery, even a wide. An incomplete or unplayed over is void.

The players and teams are fictional. The simulation models bowled, caught and LBW dismissals. It excludes run-outs, stumpings, rain adjustments and super overs. New matches reset the score and match leaderboard while sequence numbers keep increasing.

## Run locally

Use Docker Compose with Linux containers. PostgreSQL runs alongside the app. No external database URL, AWS account or AI key is needed to start the match.

**1. Clone and configure.** If you already have a checkout, keep your existing `.env`.

```sh
git clone https://github.com/rehanshaik108834-collab/krikbuzz-live.git
cd krikbuzz-live
cp .env.example .env
```

On Windows PowerShell use `Copy-Item .env.example .env`. Replace the placeholder for `POSTGRES_PASSWORD` with a random password before the first start.

**2. Start the match.**

```sh
docker compose up -d --build --wait
docker compose ps
```

Open [localhost:8080](http://localhost:8080/) in two tabs. The [health endpoint](http://localhost:8080/api/health) should return `{"status":"ok"}`. If startup fails, inspect `docker compose logs --tail 80 web db`. Stop with `docker compose stop`. The database persists in a named volume.

**3. Try a fan account.** Choose **Sign in → Create account** with a display name, unique email and an 8–128 character password. Use those details to log in again. There is no shared password. Refreshing clears the in-memory sign-in. To test the private recap, lock a pick, disconnect in the same tab and reconnect after the predicted over ends.

**Local administrator** · Run the following once with an unused address in a private terminal. The command prints the generated password. Public signup always creates a fan.

```sh
docker compose exec web node src/server/admin.ts operator@example.test
```

### Configuration

| Variable in [`.env.example`](.env.example) | Purpose |
| --- | --- |
| `POSTGRES_PASSWORD` | Required for the Compose database. The sample value is a placeholder. |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Server-only credentials for optional Workers AI calls. Never commit these values. |
| `WORKERS_FREE_COMMENTARY` | Enables generated captions and innings summaries. Without AI, local captions and scorecard highlights remain available. |
| `WORKERS_FREE_ASK` | Enables model interpretation. Supported local calculations still work without the provider. |
| `WORKERS_FREE_CHAT` | Enables moderated posting. When moderation is disabled or unavailable, the server withholds the message and returns HTTP 503. |
| `VAPID_SUBJECT` | Set a valid public HTTPS URL or contact URI for production push delivery. |
| `PUBLIC_HOST` | Hostname for the HTTPS release configuration. The default local stack does not need it. |

The three AI switches default to `no`. Set the desired switches to `yes` only after verifying provider access and quota, then recreate the web service. The switches and application budgets cannot enforce an account-wide spending limit.

## How a delivery reaches the screen

```mermaid
flowchart LR
  W[Simulator and Express API] -->|Commit delivery and settle picks| DB[(PostgreSQL)]
  W -->|Publish after commit| R[(Redis)]
  R --> A[WebSocket hub A]
  R --> B[WebSocket hub B]
  A --> C[Caddy]
  B --> C
  C --> F[React client]
  F -->|History and questions via HTTPS| C
  C --> W
  W -->|Asynchronous commentary| AI[Workers AI]
```

The [local stack](compose.yaml) serves HTTP and WebSockets from one process. The [release stack](compose.release.yaml) uses Caddy, Redis and two WebSocket hubs on one AWS host. PostgreSQL holds the durable delivery log. Redis distributes updates and the hubs read missing sequences from storage. Commentary arrives as a later patch and never blocks a ball.

A reconnecting client supplies its last confirmed `seq` to `/ws?matchId=demo&since=<seq>`. The gateway replays later deliveries in order before switching to live events. The browser keeps the recap boundary fixed while the scoreboard advances. See the [recovery sequence and failure modes](ARCHITECTURE.md) and [HTTP and socket contracts](docs/API.md).

## Verification

For source-level checks use Node.js 24.7 or newer in the 24 series and pnpm 11.25.0. Run from the repository root.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check:repo
pnpm build
pnpm test
```

With the local app running, `pnpm probe` compares 50 WebSocket streams with stored history. After at least 20 deliveries, run `node scripts/mixed-replay.mjs` to interrupt half the connections twice. The [verification guide](docs/verification.md) covers isolated database tests, browser checks and the public rehearsal. **The public rehearsal creates test accounts and posts to the demo.**

### Recorded release results · 26 December 2026

| Check | Observed result |
| --- | --- |
| Automated tests | 131 regression tests passed. Four isolated PostgreSQL checks passed in the earlier full release review. |
| Analyst benchmark | [270 offline cases](benchmarks/ANALYST.md) passed with missing, incorrect and invalid model labels. |
| Recovery | 50 clients received the same 22 deliveries. All 1,100 receipts matched stored history, including two reconnects each for 25 clients. |
| Mobile browser | Lighthouse measured 100 performance, 100 accessibility and 0.0094 cumulative layout shift in one run. |
| Full rehearsal | **24 of 25 steps passed.** All 5,800 live messages arrived in order. One exceeded one second after clock correction. A separate contract check delivered 1,200 of 1,200 within 399 ms. |
| Earlier public spot check | All 50 clients received all 12 live deliveries. 598 of 600 receipts met one second. The slowest took 2.17–2.20 seconds. |

**Latest deployment · [Phase 23](docs/RELEASE.md#phase-23)**

The gateway now advances queued updates when a ball has an earlier deadline. Across four public windows with 50 clients, all 10,000 external receipts matched stored history. **9,999 met the one-second target.** One took 1,006–1,041 ms. A separate group on AWS received 3,200 of 3,200 within 252 ms.

The one-second target remains an [open timing risk](docs/RELEASE.md#phase-23). Both hubs share one host. Browser tests simulate speech and push. The earlier Android device check predates the separate header buttons. See [manual checks](docs/READINESS.md).

## Repository map

| Directory | Contents |
| --- | --- |
| [src/client](src/client) | React screens, live connection, replay, visualizations and offline worker |
| [src/cricket](src/cricket) | Scoring, teams, scorecard aggregation, insights and prediction rules |
| [src/server](src/server) | Express, authentication, match writer, PostgreSQL storage, Redis, WebSockets and notifications |
| [src/ai](src/ai) | Commentary, moderation, constrained query planning, cricket calculations and answer evidence |
| [tests](tests) | Unit, integration and browser scenarios |
| [scripts](scripts) | Build utilities, operator checks, probes and evaluation runners |
| [deploy](deploy) | Deployment helpers, backup verification and isolated failure drills |
| [benchmarks](benchmarks) | Fixtures, AI quality measurements and the original local inference experiment |
| [docs](docs) | [Design](docs/DESIGN.md), [verification](docs/verification.md), [release evidence](docs/RELEASE.md) and [walkthrough](docs/WALKTHROUGH.md) |

## AI usage log

**Runtime.** Cloudflare Workers AI generates delivery commentary, selects innings highlights, interprets questions and moderates chat. The analyst validates the requested scope, then TypeScript computes statistics from stored deliveries. Unknown facts such as measured bowling speed are declined. See the [calculation planner](src/ai/analysis-plan.ts) and [grounding rules](src/ai/grounding.ts).

**Development.** Codex assisted with implementation, debugging, test design, release checks and repository organization. Verification included seeded matches, replay comparisons, adversarial question fixtures and browser tests. The [development log](docs/AI-USAGE.md) describes decisions, observed failures and how the results were checked.
