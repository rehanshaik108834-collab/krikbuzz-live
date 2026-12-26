# Krikbuzz Live

[Watch the live T10 match](https://krikbuzz-13-205-161-132.sslip.io/) · [Run locally](#run-locally) · [Verification guide](docs/verification.md) · [Architecture](ARCHITECTURE.md) · [Release evidence](RELEASE.md#phase-22) · [Requirement map](docs/verification.md#what-each-result-proves)

Follow Mumbai Waves and Delhi Kings through a continuous T10 simulation. Predict the next over, compare your results with other fans, and ask questions you can check against the original deliveries.

![Desktop match centre showing the score, next-over pick, highlights and commentary](docs/desktop.png)

### A one-minute tour

1. Open the [demo](https://krikbuzz-13-205-161-132.sslip.io/) as a guest and let the score advance.
2. Switch off the connection for ten seconds in the same tab. The saved score remains available.
3. Reconnect and expand **Back in sync**. Read the missed balls in order while the scoreboard continues to advance. Switch between all deliveries, boundaries and wickets.
4. Open **Ask** and try “How many runs came from illegal deliveries?” Inspect the calculation. A no-ball hit for four contributes five runs to that total and one penalty run to extras.
5. Open **Offline Scoreboard** beside the bell for the last saved score. **Alerts** opens wicket notifications separately.

For a signed-in test, lock a prediction before the next over. Go offline in the same tab and reconnect after that over finishes. Expand **Back in sync** to see your range and points, or the reason an incomplete over was void. Reloading clears the in-memory sign-in.

<details>
<summary>Mobile preview at 390 pixels</summary>

<img src="docs/mobile.png" width="390" alt="Phone layout with the live score and run ranges above the commentary tabs">

</details>

Both screenshots capture the deployed guest view during match 829. Delhi needed 40 from 7 balls. The simulator continues through new matches. React and TypeScript connect through Caddy to Express and two WebSocket gateways on one AWS Mumbai host. PostgreSQL records every ball. Redis distributes updates. Cloudflare Workers AI runs outside the scoring transaction.

### Review the release

| What to check | Where to look |
| --- | --- |
| Missed balls during a network interruption | [Sequence handling](recovery.ts) · [Live replay](replay.ts) · [Repeated disconnect tests](release.test.ts) |
| Why a follow-up still refers to the same batter | [Conversation lifetime](turns.ts) · [Verified calculations](cricket-tools.ts) |
| What happens at the opening wide of an over | [Serialized pick and delivery writes](picks.ts) · [Scoring rules](prediction.ts) |
| How the two WebSocket gateways share a match | [Architecture diagram](ARCHITECTURE.md#single-host-release) · [Timing evidence](RELEASE.md#websocket-follow-up) |

The latest public suite passed all 25 checks. In that run 50 clients received 5,800 live updates within one second. The worst upper bound was 722 ms. A separate earlier comparison on this release had three late bounds out of 3,000 external receipts. Timing varies across runs.

### Reproduce the competition checks

With the prerequisites below, run `pnpm verify:competition` for the deployed demo. The command **creates synthetic fan accounts, submits picks and sends test chat**. It also uses the deployment's AI quota. Read the [verification guide and requirement map](docs/verification.md) before running it. For a review without writing to the demo, open [recorded results](RELEASE.md) or run `pnpm test` locally.

[Interface design and resource review](DESIGN.md) explains the score-and-predict layout, the visual system and browser checks. During this redesign Codex helped review the supplied references, draw original SVGs, implement responsive styles and test the application. The two font packages include their own license files.

## Inspect a match answer

Open **Ask**, choose **Who is the top scorer?** and expand **View calculation**. Check the balls faced, boundaries and score against the numbered source deliveries. Ask again as play advances. Each answer keeps its own match, innings and sequence. An unavailable statistic has no calculation. The model classifies the question. It never supplies the numbers.

Reconnect after a few balls and expand **Back in sync**. The fixed recap highlights a result, wicket or boundary when present. In a chase it shows the change in required rate when both endpoints belong to the same innings. Under **My picks**, signed-in fans can compare the last five scored picks and their all-time record by chosen range. Void and pending picks do not enter those figures.

### AI quality dashboard

Open the [recorded evaluation](benchmarks/QUALITY.md) or download and open [the interactive report](benchmarks/quality.html) locally. Expand any test group for individual examples, timings and label mismatches. Run `node quality.ts` offline to reproduce both views. The production commentary check is separate. Run `node caption-probe.ts https://krikbuzz-13-205-161-132.sslip.io 32 --require-ai` to compare sampled lines with their deliveries and replay.

For a fresh hosted evaluation on this project's AWS deployment, the operator can run the following in PowerShell after confirming the Workers Free switches in .env and available quota. Use the existing deployment credentials. Only the aggregate AI_USAGE record belongs in the input file. The live run replaces the recorded sample, uses up to 48 model requests outside the application's own ledger, and sends synthetic input directly to Workers AI. Leave headroom for other applications on the same account.

    node deploy/aws-upload.mjs --hub-status | Where-Object { $_ -like 'AI_USAGE *' } | ForEach-Object { $_.Substring(9) } | Set-Content .data-usage.log -Encoding utf8
    node --env-file=.env quality.ts --live .data-usage.log

Codex helped develop and test the Phase 17 calculation trails, catch-up highlights, prediction aggregates, accessible controls and quality checks. The [release log](RELEASE.md) separates live observations, fixed examples and test limitations.

## Try the match explorer

Below the over strip, open **This over**, **Wickets** or **Scorebook**. Move across the illustration or use the numbered buttons to inspect the underlying deliveries. The view holds its match and over while live play advances. Choose **Back to match** to resume watching. Reopen to inspect the new state. All three views also work on the saved offline scorecard.

Codex helped implement the approved Phase 16 design, the canvas ball, the original Hairline figures, snapshot grouping and tests. The [design notes](DESIGN.md) identify the third-party engine and its MIT license. The figures use match history and do not call a model.

## Judge access and feature status

The demo opens as a guest. For a fan test login choose Sign in → Create account with a unique email, display name and new password of 8–128 characters. Reuse those credentials to log in. Admin setup is private.

The deployment includes two Redis-backed WebSocket hubs and three AI-selected innings highlights. The public build a60a9e9 passed all eight Android Chrome checks with a combined header menu. The live header now separates Alerts (bell) and Offline Scoreboard (download icon). Ask supports voice input where available. Intermittent external latency remains an open issue. See [submission readiness](READINESS.md).

## Run locally

Use Docker Desktop with Linux containers. For a new checkout copy .env.example to .env and replace POSTGRES_PASSWORD with a random password before the first start. Leave existing .env files intact. Run:

    docker compose up -d --build
    docker compose ps

Open http://localhost:8080 in two tabs. Use browser developer tools to take one tab offline, then restore its connection. The feed should recover the intervening balls. Refresh resumes from the confirmed delivery cursor in this tab. Account tokens still clear on refresh. Commentary opens on the latest 18 deliveries. Show earlier balls pauses the feed and reveals up to 100 recent deliveries in batches. The score continues updating. Full history remains in PostgreSQL.

Use Node 24.7+ and pnpm 11.25.0 for local checks:

    pnpm install --frozen-lockfile --ignore-scripts
    pnpm build
    pnpm test
    pnpm probe

The probe opens 50 sockets for five new balls each, then replays from the saved sequence through one further live ball and compares the result with HTTP. Use node probe.ts http://127.0.0.1:8080 240 for a longer check. Timings assume synchronized clocks. Local results cannot establish public latency.

Stop with docker compose stop. The database uses a persistent volume. Do not publish .env or share the database password.

## AI usage log

26 December 2026 · Phase 22. Codex assisted with the reconnect recap, prediction privacy checks, calculation scope, loading behavior, repeated socket interruptions and live release verification. The browser test separately observed a settlement while its tab was offline. See [Phase 22 results](RELEASE.md#phase-22).

25 December 2026 · Phase 21. Codex assisted with the local monitor, synthetic regression cases, public verification, updated documentation and guest-view browser captures. The monitor does not run continuously. Browser simulations and previous physical phone results are reported separately. No application deployment was made in this phase.

25 December 2026 · WebSocket follow-up. Codex assisted with comparing two locations, using Pong timing to reduce pacing on healthy shared connections, testing loss in an isolated container and adding one bounded final Ping. [Timing records](RELEASE.md#websocket-follow-up) include earlier misses and the final deployment.

25 December 2026 · Phase 20. Codex assisted with reproducing the reversed economy ranking, preserving ranks through team changes, matching gateway write logs to client measurements, correcting the recovery timer after slow startup and preparing a timed practice session. The API probe calculates the highest and lowest rates separately from stored deliveries. See [verification instructions](docs/verification.md).

25 December 2026 · Phase 19. Codex assisted with the read-only cricket tools, conversational API, mobile interface, model prompt and test fixtures. [The analyst benchmark](benchmarks/ANALYST.md) records the incorrect model proposals, the prompt revision and how the final answers were checked.

24 December 2026 · Phase 18. Codex assisted with the compact startup snapshot, cache policy, heading fixes, browser measurements, verification runner and review documentation. Checks included regression tests, isolated PostgreSQL integration, HTTPS rehearsal and comparison against the public demo. See [measured results](RELEASE.md#phase-18) for scope and limitations.

22 December 2026. Codex assisted with the design, scoring function, Docker setup, TypeScript implementation, client and tests. Verification covers selected scoring cases and a local transport probe. Human review and the deployed evaluation are still required.

23 December 2026. Codex assisted with device controls, screen-reader labels, automated checks and deployment verification. Browser automation simulated speech and push events. These results do not establish real microphone capture or OS notification delivery.

## Cricket engine

Open Scorecard or GET /api/matches/demo/scorecard for the active cycle. lastSeq identifies the snapshot. Player indices refer to the batting or fielding XI in teams.ts. Names and profiles are fictional. Legacy records retain their original totals. For a mixed cycle we infer batting order and flag the scorecard as reconstructed.

The simulator plays ten six-ball overs per side, ending early on ten wickets or a successful chase. It uses two fixed lineups and a five-bowler rotation. Wides and no-balls do not advance overs. A no-ball carries a free hit through any subsequent illegal delivery. Balls faced exclude wides. Bowler runs exclude byes and leg-byes. Batting and bowling rates display a dash for a zero denominator. The last ball carries the result, including ties.

This is a restricted simulated format. Wickets are bowled, caught or LBW on scoreless legal balls. There are no run-outs, stumpings, rain reductions or super overs. Boundaries are fours and sixes. Changes of strike depend on completed runs and the over boundary. The synthetic probabilities are illustrative.

Codex assisted with the engine, scorecard and tests. A failing test revealed that a winning no-ball could incorrectly credit a subsequent boundary. The fix ends play on the penalty when it wins the match. Tests include 100 seeded contests with independent checks of scorecard totals.

## Live commentary

Enable WORKERS_FREE_COMMENTARY=yes only on Workers Free with the Cloudflare settings below. The writer sends a compact role and outcome to Granite Micro after broadcasting each delivery. For example, given “Batter: two runs”, Granite wrote “Batter scores two runs.” The server checks the complete sentence, fills the name from the ball and labels penalties separately. A single event may repeat the same wording. No response cache or list of choices is used for generation.

The commentary WebSocket patch includes seq, line and source. New model lines use granite-generated. Older granite records came from the retired selection experiment. A rejected line, outage, concurrency or budget limit produces local text. Each request reserves one neuron against 6,500 per UTC day and returns unused capacity on known cost. Failures retain the debit. A network error, timeout or HTTP 5xx can trigger one separately reserved retry, limited to one retry per minute across the writer. A restricted response such as 429 starts a one-minute cooldown. The writer logs the fallback category without the model output. This counter cannot account for other applications on the same account.

Run node caption-probe.ts $site 50 --require-ai to check live coverage, HTTP facts and matching replay. Omit --require-ai to allow verified local fallbacks. Codex helped test prompts, reject invented totals and dismissals, and implement these checks.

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

Select a range and press Lock to confirm. Guests can sign in with a range selected. A draft applies only while that exact match, innings and over are open. The server is the authority on whether a pick was accepted.

GET /api/matches includes nextPrediction. Fans and admins send a bearer token and POST /api/matches/demo/predictions with innings (1 or 2), over (1–10) and bucket (0-5, 6-10 or 11+ as strings). The UI also sends the optional cycle to reject stale submissions across loops. Omission refers to the currently offered window. Only the next over is available. Over ten opens over one of the following innings or match. The first delivery locks the pick, even a wide. Conflicts return 409 with LOCKED, DUPLICATE or STALE.

The single simulator process serializes submissions and ticks. A unique user, cycle, innings and over constraint prevents double picks. The sixth legal ball and all results commit in one PostgreSQL statement. Extras count. An exact pick earns 10, either neighbor earns 3 and opposite buckets earn 0. A partial over or one skipped at innings end is void. Results live on the pick row. GET /api/matches/demo/predictions/me returns the latest 40 private picks plus lifetime stats (played, exact, current, best). The last two fields count consecutive exact scored picks. Void and pending entries are ignored. An adjacent or opposite bucket ends the streak. A skipped window has no pick and does not affect the calculation.

GET /api/matches/demo/leaderboard defaults to the current cycle. Append ?scope=all for all cycles. Only scored picks count. Ties share rank with stable user ID ordering. Exact percentage is exact picks divided by scored picks. A leaderboard WebSocket event triggers a fresh read after settlement or rollover. Reconnect also refreshes both the selected board and private history. Only ball events advance the replay cursor. The signed-in rank strip uses the full selected board, even when the first ten rows are visible. Changes in rank compare consecutive refreshes in the same scope. The results panel can refresh independently if the board is unavailable.

Run pnpm test for scoring rules. With Docker web built and db running, run the following for the isolated API, database and WebSocket tests.

    docker compose run --rm --no-deps web node --test --test-concurrency=1 auth.integration.ts prediction.integration.ts

Codex assisted with prediction storage, simulation integration, UI and tests. The rankings query aggregates scored rows on demand. At larger scale, measure the burst of reads per settlement before adding shared snapshots.

## Real-time fan chat

On Workers Free only, set WORKERS_FREE_CHAT=yes in .env with the account ID and API token described in benchmarks/workers.md. Run docker compose up -d --build web. Commentary has a separate switch. Without moderation enabled, reading still works and sending returns 503.

Guests can read the latest 50 approved messages at GET /api/matches/demo/chat. The room follows the demo match ID across T10 loops. Fans and admins can POST a JSON text field to the same URL with their bearer token. Send one line of up to 280 characters. Do not share sensitive information. Only normalized message text goes to Workers AI for classification. Approved text and public identity appear in chat. Display names come from the account, outside the message classifier.

Each valid draft reserves one of five slots per fan in a rolling ten seconds across sessions. PostgreSQL serializes reservations before inference. Blocked attempts count. A 429 response includes Retry-After. The chat budget reserves two neurons per provider call against a local 2,000-neuron UTC daily cap and reconciles reported or estimated usage. Failed calls keep their reservation. This accounting is separate from other services on the Cloudflare account.

A local veto blocks clear direct abuse before spending neurons. All other messages require explicit ALLOW from Workers AI. Blocked messages return 422. Ambiguous labels, invalid responses, timeouts, fetch failures and provider 5xx errors can trigger one separately budgeted retry within the same fan rate-limit slot. No retry is made on provider 401, 403 or 429. Unresolved cases and exhausted quota return 503 and stay private. Only approved messages are stored and then broadcast as chat events with matchId and message. On reconnect the client merges recent history and live events by message ID. Older messages remain in PostgreSQL. Chat never advances the ball cursor.

Codex assisted with the moderation adapter, chat interface, storage and tests. Run pnpm test for offline checks. The following opt-in Docker test sends synthetic drafts to Cloudflare using the configured credentials and consumes free quota. It creates a temporary database, opens two listeners and verifies approvals, blocked content, rate limits and quota exhaustion.

    docker compose run --rm --no-deps -e RUN_LIVE_CHAT=yes web node --test chat.integration.ts

## Ask the Match

Ask “Who is the top scorer?”, then “How many sixes did she hit?” and “What is her strike rate?” If the lead is tied, choose a name first. Sign in for longer chains such as “Compare her with the second-highest scorer” followed by “What percentage of her runs came from boundaries?” The first player stays in focus. Second place uses the next distinct run total.

**Follow-ups keep the match and delivery number shown above the input.** A new subject like “Current score?” reads fresh data. Use **New question** to clear the focus or **Follow up on this answer** to return to a previous calculation. The server keeps at most 512 snapshots for ten minutes each. A restart or eviction can require a fresh question. Each turn counts toward the normal allowance.

Try “Which Delhi batter has the highest boundary share?”, “Who has the best economy?”, “Compare Asha Rao and Tara Shah”, “Highest partnership?” or “What happened in over 1?” For a team calculation, ask “What percentage of Mumbai runs came from boundaries?” followed by “What about Delhi?”. The tools use this simulated match. They cannot access external records, predict future events or run arbitrary database queries. See the [analyst evaluation](benchmarks/ANALYST.md).

Try “What is boundary runs percentage?”, “What share of Mumbai’s runs came from extras in over 2?” or “What percentage of Delhi batters got bowled?” The default team is the current batting side. Name either team to isolate that innings. Boundary share uses runs off fours and sixes divided by all runs including extras. The scorecard rounds to whole percentages, while Ask shows up to one decimal place. A general question about percentage of runs shows the split between boundaries, other bat runs and extras.

For a dismissal percentage, “batters” counts everyone who has come in, even a non-striker who has faced no balls. “Wickets” counts dismissals only. “Playing XI” uses the full side. A side yet to bat or a zero denominator receives an explanation. The demo records bowled, caught and LBW.

Try “Who are the current batsmen?”, “Who is bowling?”, “How many runs does Delhi Kings need to win the match?” or “What is the dot-ball percentage?” Open **View calculation** to check the arithmetic and delivery evidence for percentages. Both batters reflect strike rotation after the last delivery. At an over boundary the bowler is identified as the one who just completed the over. Before the chase starts, the answer explains when a target becomes available. Dot percentage defaults to the current innings. Add “in this match” for both innings. Zero-run legal balls include scoreless wickets and exclude all wides and no-balls. Each answer stays tied to its original delivery number.

Open Ask or POST /api/matches/demo/ask with JSON {"question":"Who is the top scorer?"}. A success includes answer, source, cycle, innings, overs, throughSeq and remaining. The client shows the last ten replies in memory. The answer is a snapshot at request time and may trail the live score when inference takes time.

On Workers Free set WORKERS_FREE_ASK=yes in .env and use the same server credentials as chat. Recreate web with docker compose up -d --build web. Each valid question may send its text to Cloudflare. Keep private data out of questions. The model sees no account details or batting figures. No question history is written to PostgreSQL. The local daily UTC budget is 800 neurons for questions, separate from 2,000 for chat, 6,500 for commentary and 500 for innings summaries. Initial reservations cost two neurons and reconcile to measured or estimated usage on success. These local counters cannot enforce account-wide billing.

Guests get three questions per rolling ten minutes per anonymous cookie. Fans and admins get 20 per account, subject to a shared 120 per network. Invalid credentials return 401. A 429 response supplies Retry-After. Counters are in memory and reset on process restart. Clearing cookies can reset guest identity. The network cap remains. Configure the trusted proxy boundary before hosting.

### Walkthrough

Open [the offline practice session](rehearsal.html) from a local checkout for ten questions in twenty minutes. It requires no account or microphone. Use it before the interview. Close practice aids during the actual assessment.

1. The server copies current-cycle delivery references before calling the model. The simulator appends only after the PostgreSQL write commits and restores history on restart.
2. Cloudflare Granite suggests a category or a calculation plan. grounding.ts validates the snapshot and analysis-plan.ts checks the population, measure and denominator independently. Common direct questions work from the scorecard even if the model disagrees or is offline. Less direct supported paraphrases require agreement. Unexpected labels and generated prose are never interpolated into replies.
3. card.ts adds only runs off the bat for each player. workers.ts finds the highest score across both innings and lists ties. Match totals cover fours, sixes and their combined boundary count. Once a chase ends, a runs-needed question returns the result. Current innings questions cover score, wickets, extras and run rate. Target, required rate and runs needed require a chase. Ask also supports the active partnership, runs in the last twelve legal balls, most boundaries by a batter, highest batting strike rate, most expensive over and fastest to twenty. Unsupported team or player breakdowns, hypothetical questions, unknown speeds and incomplete data receive a refusal.
4. Run pnpm test, then the following opt-in live test with a built web image and running db. It uses synthetic questions and consumes Workers AI quota.

    docker compose run --rm --no-deps -e RUN_LIVE_ASK=yes web node --test ask.integration.ts

Codex assisted with the route, scope rules, UI and tests. A live test initially expected both openers' combined 76 as one player's score. Checking strike rotation showed the split was 40 and 36. The corrected test checks Asha Rao at 40, compares other answers against stored deliveries through the cited sequence, checks concurrent guest limits and simulates budget exhaustion. Scope checks prioritize refusing ambiguous requests, so some valid phrasings can be declined.

## Score and predict • smart catch-up

The live score, batting pair, current over and next pick share one snapshot. The desktop competition rail becomes an inline pick panel on small screens. The Leaderboard link jumps below the match views. Pause feed holds commentary while the score, picks and socket continue. Resume returns to the newest 100 rows. The account dialog uses native keyboard focus and Escape handling.

1. GET /api/matches/demo/centre captures committed innings history and the latest 100 deliveries through a fixed sequence. A new tab starts there. A returning tab displays that score immediately and uses its sessionStorage cursor as the WebSocket since parameter.
2. The client rejects gaps and ignores duplicates. Deliveries through the snapshot boundary build the oldest-first recap. Later balls advance the score even during replay. Only balls affect the delivery cursor.
3. The sync marker confirms a contiguous range and commits the new cursor. A failed replay restarts from the previous confirmed position. With storage unavailable the cursor can survive a socket retry in memory but cannot survive a reload. A ten-second delivery watchdog reconnects stalled sockets.
4. Back in sync shows runs, wickets and the before/after score for one innings. Across innings it sums delivery outcomes and labels the change. Expand for every missed delivery, in groups of 30. A retry with no missing deliveries clears the recap. Very long gaps use memory proportional to the number of missed deliveries.

With the local container running, run node catchup-probe.ts and node probe.ts. Both also accept a deployed origin. The catch-up probe disconnects for eight seconds and deliberately leaves a second gap between the snapshot and socket handshake. It compares the entire received range with stored history. pnpm test includes rendered component and recovery checks.

Codex assisted with the layout, original inline stadium illustration, replay cursor and tests. Before release, visually check 320 px, 390 px, tablet and desktop widths, keyboard navigation, zoom, screen reader announcements and offline recovery in a browser.

## Offline app, voice and wickets

Build with pnpm build or Docker Compose so the build step generates dist/sw.js. Use localhost for development or HTTPS for deployment. Open the site online, select Offline Scoreboard beside the bell, wait for Offline scorecard ready and install from the app button when offered or use the browser's Add to Home Screen option. Online navigations prefer fresh HTML. The worker installs the complete offline shell before replacing the previous cache. Visible tabs check for a release every minute and when returning online or to the foreground. If new app code is available, idle guest tabs reload automatically. Signed-in tabs, open account dialogs and drafts get a Reload now option. Finish any work before reloading because sessions are in memory. Legacy builds without this listener may reload once when the browser discovers the new worker.

To test upgrades, start upgrade.browser.mjs in the Chromium image with TEST_ORIGIN set before deploying a changed UI and wait for the two controlled tabs. It triggers a worker update check after deployment and verifies the new module and offline chart without manually refreshing either tab during the switch.

The service worker precaches only the public shell, icons, manifest and versioned build assets. The app saves the current cycle of public deliveries in localStorage after sync. It reconstructs batting, bowling, partnerships, extras and dismissals with the same scorecard function used online. Account tokens, picks, questions and chat are excluded. The stored copy is device-local and can be evicted. A first visit needs connectivity. On offline reopening the app labels the saved delivery and its time, opens Scorecard and disables live actions. Reconnecting retrieves a fresh snapshot. Ordered catch-up uses the tab cursor when available.

Ask → Speak question uses browser speech recognition in en-IN when supported. Allow microphone access, speak naturally and tap Done or wait for about 3.5 seconds of silence after the last transcript update. The field shows partial results as they arrive. Review or edit the text, then press Ask. Recognition stops after 30 seconds and never submits automatically. The recognizer may use an online browser service. Typed questions remain available if voice fails.

Wicket alerts are opt-in for signed-in fans on supported browsers. Open the header bell and enable them on the device to receive public demo wickets for ten minutes, including across loops. Stop alerts there even after sign-out. The simulator sends notifications asynchronously on committed wickets only. Subscriptions are stored in PostgreSQL and inactive entries are cleaned up on subsequent wickets. The server generates a persistent VAPID key pair in PostgreSQL. Keep database backups private. Set VAPID_SUBJECT in .env to a real mailto contact or public HTTPS URL before deployment. Apple rejects the localhost subject. Enabled endpoint hosts are FCM, Mozilla and Apple. Delivery depends on device, permission and push service. Subscriptions expire on the server and pending notifications have a 30-second TTL.

### Phase 7 verification

Run pnpm test and docker compose up -d --build web first. In PowerShell, run the following from the repository root.

    docker compose run --rm --no-deps web node --test alerts.integration.ts
    docker build -f Dockerfile.browser -t krikbuzz-browser-test .
    $web = docker compose ps -q web
    Get-Content offline.browser.mjs -Raw -Encoding utf8 | docker run --rm -i --network "container:$web" krikbuzz-browser-test node --input-type=module

Codex assisted with PWA assets, worker, device controls and tests. Isolated Chromium checked real offline reload and ordered reconnection, the shell allowlist, dialog Escape and horizontal overflow at 320, 390, 768 and 1280 pixels. Speech and push events were simulated. The subscription test used a temporary database without dispatching to a real device. Rehan separately confirmed installation, voice input and locked-screen wicket alerts on Android Chrome. See the [eight manual checks](READINESS.md#phase-11-complete).

## Release and AI usage log

See the [walkthrough rehearsal](WALKTHROUGH.md), [architecture](ARCHITECTURE.md), [deployment and rehearsal results](RELEASE.md) and the [submission draft](SUBMISSION.txt). For a fan test login use Create account with a fresh email and a password of your own. Guest viewing requires no credentials. Admin setup is private as described above.

Codex helped prepare Caddy, Docker release configuration, Google Cloud provisioning scripts, contract tests and documentation. During local verification a single transient commentary failure caused a minute of fallback. The dispatcher now retries transient errors with a shorter initial delay and increases backoff for repeated failures. Permission and quota failures retain the longer pause. The rehearsal used real Workers AI for a sample of requests. Codex also assisted with the AWS Free Plan checks, EC2 deployment and live verification. The AWS release ran on EC2. Alternate provider scripts remain unverified on those clouds.

## Competition rehearsal

Use Node 24 with dependencies installed. PowerShell examples below run against the live service. The two write tests create disposable fan records and predictions. Verify also sends a benign chat message. Run them only on a deployment you operate.

    $site = 'https://krikbuzz-13-205-161-132.sslip.io'
    node judge.ts $site --extended
    node verify.ts $site
    node caption-probe.ts $site
    node catchup-probe.ts $site
    node probe.ts $site 36
    docker build -f Dockerfile.browser -t krikbuzz-browser-test .
    Get-Content fan.browser.mjs -Raw -Encoding utf8 | docker run --rm -i -e TEST_ORIGIN=$site krikbuzz-browser-test node --input-type=module
    Get-Content offline.browser.mjs -Raw -Encoding utf8 | docker run --rm -i -e TEST_ORIGIN=$site krikbuzz-browser-test node --input-type=module

The extended judge check verifies up to 2,048 deliveries and requires two cycle transitions. Use the default without --extended on a fresh database. The check reports intervals over three seconds, including server restarts, separately from WebSocket receipt latency.

The fan browser journey creates an account and tests blocked chat. The offline journey simulates speech and notification events. Real-device behavior requires separate verification.

Phase 9 AI usage included Codex-assisted test design, production checks, a fix for rejected questions about batting leaders and boundaries, completed chase answers, SVG icon rendering and walkthrough preparation. Independent checks recomputed statistics from the HTTP delivery log, exercised duplicate predictions and moderation limits, and tested the committed code from a clean local clone.

## G2 · Innings summaries

Open **3 highlights** under the live score to review either of the last two completed innings. Each card identifies the match, innings, team, score, target or result, and source delivery range. The newest finish becomes the default selection. A scorecard fallback is explicitly labeled.

G2 shares the existing Workers Free commentary credentials and opt-in. No extra account, paid model or server is required. The daily UTC allocation across AI features stays at 9,800 neurons plus a 200-neuron buffer. Summaries reserve two per request and reconcile cost when available. Model input contains only the computed score and candidate facts from this innings. Granite selects and orders three facts by ID. The server writes the score line and resolves IDs to verified text. No model-generated number or player name is displayed. Failure, invalid IDs or budget exhaustion selects three deterministic facts instead.

GET /api/matches/demo/summaries returns the two latest persisted reports in descending throughSeq order. WebSocket subscribers receive a summary event after persistence. The feed and Ask continue independently. A fresh local database needs a completed innings before a card appears.

    pnpm test
    docker compose build web
    docker compose up -d db
    docker compose run --rm --no-deps web node --test summaries.integration.ts
    node summary-probe.ts http://127.0.0.1:8080 --live

For live release verification use the deployed HTTPS origin with --live --require-ai to require Granite at the next finish. With two saved reports, run summary.browser.mjs like offline.browser.mjs, using the same TEST_ORIGIN variable. Both tests read public data only.

Codex assisted with the extractive summarizer, budget and restart handling, responsive card and checks. Development tests used a local PostgreSQL instance seeded with real public demo rows and a live Cloudflare model. Tests cover short chases, ties, incomplete histories, corrupted totals, invalid AI selections, provider failure, duplicate work and exhausted budgets.

## G1 · Two WebSocket instances

The production Docker release includes Caddy, two ws gateways, Redis, one Express API and simulator, and PostgreSQL. No extra AWS host is required. The plain compose.yaml keeps the lightweight standalone development setup. For a separate two-hub rehearsal run these commands in PowerShell with a local .env and Docker Desktop. The temporary CA setting applies only to this PowerShell session. The failure test stops and restarts the named local Redis and hub containers.

    $env:PUBLIC_HOST='localhost'
    $env:EDGE_BIND='127.0.0.1'
    $env:HTTP_PORT='18081'
    $env:HTTPS_PORT='18444'
    docker compose -p kb-g1 -f compose.yaml -f compose.release.yaml up -d --build --wait
    $ca=Join-Path $env:TEMP 'kb-g1-ca.crt'
    docker cp kb-g1-edge-1:/data/caddy/pki/authorities/local/root.crt $ca
    $env:NODE_EXTRA_CA_CERTS=$ca
    node hub-probe.ts https://localhost:18444 --local-failure
    node probe.ts https://localhost:18444 8 --two-hubs
    docker compose -p kb-g1 -f compose.yaml -f compose.release.yaml stop

From a normal terminal, use the public probes below. The first test verifies that a client switches hubs and receives the same contiguous deliveries as a continuously connected peer. The second requires both hubs and reports distribution, worst latency and sequence consistency. The WebSocket upgrade reports X-Krikbuzz-Hub and X-Krikbuzz-Transport. Ball payloads and the since contract are unchanged.

    node hub-probe.ts https://krikbuzz-13-205-161-132.sslip.io
    node probe.ts https://krikbuzz-13-205-161-132.sslip.io 60 --two-hubs

For an event comparison, start hub-probe.ts with --events, then run verify.ts against the same origin from another terminal to trigger a chat message and prediction. The observer waits for the next live innings finish. Only the contract test creates fan activity.

Codex assisted with separating the single writer from the gateways, Redis integration, cursor tests, Docker routing and deployment verification. See ARCHITECTURE.md for failure behavior and RELEASE.md for observed results.

## Phase 12 verification

Run the probes separately to keep capacity tests distinct from the 50-client measurement. Set $site to the public HTTPS origin. The extended judge creates a synthetic account and submits a pick. The other probes below read the live stream and stored history.

    node probe.ts $site 60 --two-hubs --reconnect
    node probe.ts $site 20 --two-hubs --capacity --reconnect
    node probe.ts $site 60 --two-hubs
    node caption-probe.ts $site 40 --require-ai
    node judge.ts $site --extended

The reconnect flag starts each client twelve deliveries behind. All streams must match replay and HTTP. Delivery age for the historical prefix is reported separately. Synchronized live receipts still have a hard 1,000 ms upper bound. Capacity mode uses 100 sockets.

Codex assisted with concurrent replay reads, slow-reader recovery, commentary retry limits, Ask scopes, the evaluation suite and live checks. The first integration run caught a run-leader refusal. A live wording check exposed another refusal for a twelve-ball question. Regression tests now cover both. See [release evidence](RELEASE.md).

## Catch-up and scorecard controls

Open Back in sync after reconnecting. All shows the recovered sequence oldest first. Boundaries and Wickets filter that same fixed window as live play continues. Show more loads another 30 entries. A gap spanning innings has separate score transitions for each batting side.

Under Scorecard, choose a played over to see the delivery order and extras. Follow latest returns to the current over. Recent form includes up to five overs ending with the latest partial over. Boundary share counts fours and sixes off the bat as a fraction of total runs. Dot percentage counts legal zero-run deliveries, including scoreless wickets. An undefined percentage displays a dash.

Score progression opens automatically. Hover for a preview, tap or drag to pin a delivery, or use the slider with arrow keys. Rings mark wickets. Inspect an over below the graph for its deliveries, extras and wickets. Each position includes all runs at that legal-ball count, including wides and no-balls before the next legal delivery. During a chase the two curves compare the teams at that position. Latest resumes tracking. The charts use saved deliveries and work offline.

Codex assisted with the recap filters, chart controls, calculations and browser regressions. Run recap.browser.mjs using the same Chromium container as offline.browser.mjs after at least 32 deliveries. The test sets a past cursor in an isolated tab and compares each filtered sequence with HTTP history.

## Phase 14 keyboard and prediction checks

Press Tab from the top of the page to find shortcuts to the match, prediction and leaderboard. Choose a range with Space, then confirm explicitly. The countdown shows remaining legal balls in the current over. A chase can finish early. Open My picks for all-time accuracy and recent entries in groups of five.

Codex assisted with the streak query, keyboard focus, status announcements, private history and regression tests. Run accessibility.browser.mjs in the browser container to check the Chromium accessibility tree. Run picks.browser.mjs for a synthetic fan signup and prediction. It waits for a live outcome and simulates a single failed ranking request inside that browser. Use a test deployment when synthetic activity is undesirable.

## Phase 15 recovery and operations

The simulator uses bounded database queries and a monotonic watchdog. If commits stall for 15 seconds the process exits so Docker can restart it from PostgreSQL. A gateway also expires silent peers after a missed pong deadline. Inspect both hubs with `node deploy/aws-upload.mjs --hub-status` using the configured deployment credentials. Check the latest sequence against public history and investigate recurring restarts before redeploying.

The persistent `krikbuzz-backup.timer` runs daily at 21:15 UTC (02:45 IST the following day). Run `node deploy/aws-upload.mjs --backup` for a fresh verified archive. Use `node deploy/aws-upload.mjs --verify-timer` to check the schedule, run the installed service immediately and verify its latest checksum. Both actions create a new generation. On the host check `sudo journalctl -u krikbuzz-backup.service -n 50` and the age of the latest successful archive. Investigate missed runs, low disk space and failed restores. Rotation retains the last three successes.

1. As root, select a known good directory under `/opt/krikbuzz/backups/verified-YYYYMMDDTHHMMSSZ`. Run `sha256sum -c SHA256SUMS` there. Keep dumps private because they contain accounts, messages and subscriptions.
2. Use a fresh isolated PostgreSQL 17 instance with no public ports. Inside it, run `createdb -U postgres -T template0 restore_check` then `pg_restore -U postgres --exit-on-error --single-transaction -d restore_check < demo.dump` with the verified archive on stdin. See deploy/backup.sh for the exact Docker commands and SQL checks.
3. Verify sequence continuity, JSON sequence fields, the immutable prefix against the original if available, and table counts against the backup log. Test replay and login privately. For recovery, stop writes, preserve the original volume and confirm the recovery point before switching databases. Review stale sessions and clients with cursors beyond the restored tip. Verify the next delivery and reconnect flow before reopening traffic.

Backups share the server disk. Disk loss can destroy every generation. Recovery can lose a day of writes or more after failed runs. This procedure tests isolated restores and leaves production data untouched.

Codex assisted with the WebSocket cursor, heartbeat, leaderboard recovery, writer watchdog, backup automation and verification. See RELEASE.md for measured results.

### Measuring shared-link delivery

Use Node 24 with the installed dependencies and a deployment you control. Run each command separately so browser traffic and other probes do not share the measurement window.

    $site = 'https://krikbuzz-13-205-161-132.sslip.io'
    node probe.ts $site 16 --two-hubs --reconnect --require-compression
    node probe.ts $site 16 --two-hubs --plain
    node probe.ts $site 24 --two-hubs --require-compression
    node probe.ts $site 60 --two-hubs --reconnect --require-compression

Each run opens 50 independent WebSockets. The plain option disables compression. The compression check fails if any client fails to negotiate permessage-deflate. Both modes use the same JSON payloads and one-second assertion. The reconnect option starts 12 sequences behind. Joining time and replay receipts are reported separately. The live window begins after all clients have synchronized. The probe compares all streams with an additional reconnect and stored HTTP history, and uses server-clock bounds before and after the sample. Keep failed samples when reporting results. Test a different network if delays cluster around a shared link.

Codex assisted with transport pacing, compression negotiation, the probe flags and regression tests. The controlled socket test checks wire bytes, JSON equivalence and replay order. Public measurements are recorded in RELEASE.md.
