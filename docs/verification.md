# Verify Krikbuzz Live

[Demo](https://krikbuzz-13-205-161-132.sslip.io/) · [Setup](../README.md#run-locally) · [Architecture](../ARCHITECTURE.md) · [Measurements](RELEASE.md#phase-22)

## Browser checks

Build the browser and audit images once. In a POSIX shell, the following example runs the offline test on the local app using its network namespace. It assumes Docker Compose is running.

```sh
docker build -t krikbuzz-browser-test - < Dockerfile.browser
docker build -t kb-audit18 - < Dockerfile.audit
docker run --rm -i --network "container:$(docker compose ps -q web)" \
  -e TEST_ORIGIN=http://localhost:8080 kb-audit18 node --input-type=module < tests/browser/offline.browser.mjs
```

The [browser scenarios](../tests/browser) also cover keyboard access, reconnects, layout and prediction settlement. Check the target and the script before running one. Some scenarios need a long-running match, a browser fixture or a disposable account.

## Reconnect and private results

Run `node scripts/mixed-replay.mjs https://krikbuzz-13-205-161-132.sslip.io` for a read-only replay check. Twenty-five sockets stay connected while another 25 each lose the connection twice at different positions. The test compares every delivery with PostgreSQL-backed HTTP history through three further balls. It measures correctness separately from latency.

For a signed-in browser test, pass `-e TEST_AWAY=yes` to the browser container running `tests/browser/picks.browser.mjs`. This creates one synthetic fan and pick. Only the test tab goes offline. A separate read-only observer waits for the over to finish. The recap must show the result and remove it on sign-out.

## Local integration checks

With the [local stack](../README.md#run-locally) running, use a disposable container to create and drop temporary test databases. These commands run from the repository root. Do not point these tests at production.

```sh
docker compose run --rm --no-deps web node --test --test-concurrency=1 tests/integration/auth.integration.ts tests/integration/prediction.integration.ts tests/integration/alerts.integration.ts tests/integration/summaries.integration.ts
```

The notification test never contacts a push provider. The two optional suites below use real Workers AI requests and require the appropriate AI switches and server credentials.

```sh
docker compose run --rm --no-deps -e RUN_LIVE_CHAT=yes web node --test tests/integration/chat.integration.ts
docker compose run --rm --no-deps -e RUN_LIVE_ASK=yes web node --test tests/integration/ask.integration.ts
```

## Two-hub rehearsal

The release configuration adds Redis, two gateways and Caddy. Use a separate local Compose project. These PowerShell commands assume local development settings and temporarily trust its local certificate authority in the current shell.

```powershell
$env:PUBLIC_HOST = 'localhost'
$env:EDGE_BIND = '127.0.0.1'
$env:HTTP_PORT = '18081'
$env:HTTPS_PORT = '18444'
docker compose -p kb-g1 -f compose.yaml -f compose.release.yaml up -d --build --wait
$ca = Join-Path $env:TEMP 'kb-g1-ca.crt'
docker cp kb-g1-edge-1:/data/caddy/pki/authorities/local/root.crt $ca
$env:NODE_EXTRA_CA_CERTS = $ca
node scripts/hub-probe.ts https://localhost:18444
node scripts/probe.ts https://localhost:18444 8 --two-hubs
docker compose -p kb-g1 -f compose.yaml -f compose.release.yaml stop
```

## Choose a run

Use Git, Node 24.7+ in the 24 series, pnpm 11.25.0 and Docker with Linux containers. From the repository root, install the locked dependencies and build.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm check:repo
pnpm test
```

These steps require no cloud credentials. To exercise the public demo as its operator, choose **one** of the following commands.

| Command | Coverage |
|---|---|
| `pnpm verify:competition` | 25 steps including a single 24-ball window with 50 sockets |
| `pnpm verify:competition --full` | Same checks with four timing windows for final sign-off |

**Public writes** — The suite registers synthetic fans, places predictions, sends a benign chat message and checks moderation with controlled inputs. It consumes shared free AI quota and can leave test accounts, chat and rankings visible. Avoid repeated runs during evaluation. The analyst check creates its own test fan, revokes the bearer session, and checks the result against the public delivery log. The offline benchmark uses 270 distinct questions and makes no AI calls by default. The target is fixed in [scripts/competition.mjs](../scripts/competition.mjs). No administrator token is passed. No AWS login or infrastructure change is required to run the checks.

The runner builds two local browser images. It runs checks sequentially, including timing tests at the end. Keep the machine awake and avoid concurrent network loads. Inspect the console for measurements. After each step, `reports/<UTC timestamp>/report.md` and `results.json` record the runner's Git revision, mode, status and duration. These files are ignored by Git. Verify the deployed revision separately. Pending steps mean the run is incomplete. A failure, timeout or missing executable makes the overall command fail even if later steps pass. Preserve failed evidence alongside reruns.

The timing step also writes `timing.log` beside the report, including each window, clock bounds and any late receipt diagnostics. Keep raw logs private and publish reviewed summaries.

## What each result proves

| Area | Implementation | Evidence and limits |
|---|---|---|
| M1 | [Accounts](../src/server/accounts.ts), [permissions](../src/server/auth.ts) | Judge and verify check signup, login, rejection of fan simulation and logout. Check successful admin simulation separately in [isolated integration](../tests/integration/auth.integration.ts). |
| M2 | [Scoring](../src/cricket/score.ts) | Extended judge recalculates recorded deliveries. Unit tests cover extras and legal balls. |
| M3 | [Recovery](../src/client/recovery.ts), [hub](../src/server/hub.ts) | Catch-up compares replay with persisted history. Delayed socket and recap tests exercise the UI. [Timing](../scripts/probe.ts) separates replay from live receipts and accounts for clock offset. Inspect the worst upper bound and late count, including the first live ball. |
| M4 | [Prediction rules](../src/cricket/prediction.ts) | Check all nine bucket combinations locally, then concurrent duplicates, lock, settlement, leaderboard and browser confirmation. Both adjacent buckets earn three points. Incomplete overs are void. |
| M5 | [Chat](../src/server/chat.ts) | Verify delivery and 422 rejection. Check quotas in judge and both sockets in [integration](../tests/integration/chat.integration.ts). |
| M6 | [Caption check](../scripts/caption-probe.ts), [answer tests](../tests/unit/ask.test.ts) | Require generated captions and exact replay for 12 deliveries. Compare answers with stored events, test refusal and inspect the frozen calculation. Samples cannot establish perfect future availability. |
| M7 | [Keyboard](../tests/browser/accessibility.browser.mjs), [axe](../tests/browser/audit.browser.mjs), [layout](../tests/browser/design.browser.mjs) | Check focus and reduced motion, seven views including both header panels at two widths and four views at eight widths. Review incomplete contrast findings manually, particularly text over gradients. |
| G1 | [Hub handoff](../scripts/hub-probe.ts) | Check both Redis-backed socket instances. They share one physical host. |
| G2 | [Summary](../scripts/summary-probe.ts) | Recalculate three distinct highlights per returned innings. Strict mode rejects absent reports and scorecard fallbacks. |
| Bonus | [Offline test](../tests/browser/offline.browser.mjs) | Reload offline and reconnect. Voice and push use browser simulations. Confirm real permissions, speech and locked-screen delivery on a phone. |

## Reading performance results

[Lighthouse](../tests/browser/lighthouse.browser.mjs) reports mobile scores and timing diagnostics. A completed measurement alone does not certify a particular score. [Interaction measurements](../tests/browser/experience.browser.mjs) use cold contexts at 390 × 844 and 1440 × 900. The smaller viewport has fourfold CPU slowdown, 150 ms latency and 200,000/95,000 bytes per second down/up. Check that the initial match snapshot is requested once. Compare LCP, layout shift, time until connected and slowest observed interaction across comparable runs. Synthetic interaction duration does not measure field INP. Local versus public differences include network, match state and hardware.

## Defensive review

- Passwords use Argon2id with a random 16-byte salt, 19 MiB memory and two passes. Random 32-byte bearer tokens have a digest stored in PostgreSQL and expire after 24 hours. Logout revokes the session. Roles come from the database.
- The API validates request sizes and inputs and binds query parameters. Authentication throttles attempts per minute by IP (40) and action/email (10). Shared IPs may affect unrelated fans. In-memory limits assume one API writer.
- Only [Caddy](../Caddyfile) publishes ports in the release configuration. Preserve that single trusted proxy boundary. HTTPS uses one-day HSTS for the demo host, a same-origin resource and opener policy, framing restrictions and a content security policy. The microphone is available to the same origin for voice questions.
- Public versioned assets can be immutable. API responses and update entry points use no-store. The offline worker caches the shell separately and the app saves a public scorecard. Never include tokens or personal responses in that cache. Push destinations are restricted to approved services.
- Run `pnpm audit --json` with registry access and a local redacted history scan using `gitleaks git . --redact --log-opts="--all"` before publishing. Review staged files separately. Keep secrets in private environment configuration. Rotate any exposed credential before publication. Automated scans cover known patterns and advisories, with no guarantee of exhaustive coverage.

## Manual sign-off

Recheck on a phone with TalkBack, large text and reduced motion. Read the score, confirm a pick, navigate tabs, disconnect and verify the recap after reconnect. Test an installed cold start offline, microphone acceptance and denial, and a real push while locked. Record browser, device, date and observed outcomes. Confirm public repository visibility, five genuine work dates, live URL, hosting runway and personal declarations separately. See [physical device checks](#physical-device-checks).
## Compare two client locations

Use `node scripts/paired.mjs` in an authenticated AWS operator session with Docker available. This temporarily allows SSH from the operator IP, verifies the host identity and removes the rule on exit through the deployment helper. It launches 50 clients from the existing app container through public HTTPS, then 50 from the workstation after the server group synchronizes. It creates no hosts. Allow roughly three minutes and keep other performance checks separate.

Both groups use the exact competition WebSocket URL and require two Redis hubs. The 64-ball server and 60-ball workstation probes check every receipt, first ball included, against the one-second upper bound. The comparison requires at least 55 common sequences. The TIMING lines list sequence, minimum, median (lower middle) and maximum upper bounds in milliseconds. Compare the same delivery across locations before attributing an outlier. Neither path can guarantee performance on a third network.

The isolated loopback test in [the architecture guide](../ARCHITECTURE.md) accepts `--warm` to send two acknowledged rounds before each simulated network outage. Use this only in its disposable network-disabled container.

## Investigate a slow delivery

After a full timing run, capture the internal gateway histories promptly. Only the last 180 active delivery samples per hub are retained. Use an authenticated operator session on the existing AWS host. The status command verifies the host key and temporarily restricts SSH access to the operator's IP. Keep these files in the ignored reports directory.

```sh
node deploy/aws-upload.mjs --hub-status > reports/gateways.log
node scripts/delivery-audit.mjs reports/RUN_DIRECTORY/timing.log reports/gateways.log
```

Replace RUN_DIRECTORY with the directory printed by the competition suite. Run this in a UTF-8 shell. Each measured sequence must appear on both gateways with at least the expected client counts and successful write completions. Other spectators may increase counts. An expired history means insufficient evidence. If the client bound exceeds one second the command still fails, even when writes were fast. The gateway callback measures local socket completion. It cannot establish delivery through the proxy or network. Keep the original suite result for ordering and clock checks.

For the exact competition URL, omit the app's optional synchronization marker with `node scripts/probe.ts https://krikbuzz-13-205-161-132.sslip.io 24 --contract --two-hubs --reconnect --require-compression`. Use a separate timing window without other load tests.

## Production monitoring

Run `pnpm monitor` from the project root. This one-shot public check needs no account. It checks health, observes the demo for 6.5 seconds, and compares the new head to the stored sequence, including the preceding delivery. A stalled feed, a gap, a backwards timestamp or an observed interval above 3,000 ms fails the command. Use the longer WebSocket probe separately for client latency.

For host checks, use the existing authenticated operator session. Collect the private report using the hub-status command above and run `node scripts/monitor.mjs reports/gateways.log` within 15 minutes of collection. Do not upload this log. The first part verifies that the existing backup timer is active, the latest dump is root-only and the stored checksum matches. No backup or restore is initiated. The monitor fails on a missing or stale backup (26 hours), insufficient projected restore space, a disconnected Redis subscriber, more than one ball of gateway lag, or missing usage evidence. Exit 2 indicates recent fallback commentary or at least 90% of a feature's UTC allowance. Exit 1 means a check failed.

The disk scenario assumes a full day of 34,560 deliveries for each remaining day through 31 January IST, a constant database size per delivery and the observed compression ratio for three future dumps. It reserves three projected databases plus 2 GiB for restore. Check actual disk trends, log growth and AWS credits separately. The AI counters omit other deployments and private model experiments. This is an operator command, with no resident monitoring process or recurring cloud cost.

## Refresh the README images

Use the locally built audit image. To render the diagonal sign-in arrow, make a symbol font available to Chromium. The recorded captures used a read-only mount of the local Windows Segoe UI Symbol font at /usr/local/share/fonts/seguisym.ttf. No font file is included. This opens a guest page and captures two unedited views of the public deployment. Review both images before committing.

```sh
docker run --rm -i -v "$PWD/docs:/capture" kb-audit18 node --input-type=module < docs/capture.mjs
```

## Physical device checks

Screen-reader and microphone denial checks are additional to the earlier eight phone checks.

Open the site online and complete any pending update prompt before testing offline access. Record device, OS, browser version, time and observed result. Keep credentials and subscription data private.

| Check | Steps | Pass condition |
|---|---|---|
| Install | Open Offline Scoreboard beside the bell. Wait for Offline scorecard ready. Choose Install app if available or How to install. Launch from the home screen. | The standalone match centre opens and receives new deliveries. |
| Offline recovery | Note the latest delivery number. Switch on airplane mode and disable Wi-Fi. Reopen the app, then restore connectivity after ten seconds. | The saved score and timestamp remain visible offline. Back in sync shows every missed sequence in order and live play resumes. |
| Voice | Open Ask and select Speak question. Say “Who is the top scorer?” Review the text and press Ask. | The transcript appears before submission. Check the answer against the batting table for that delivery. Typed input works after permission denial. |
| Wicket push | Sign in, open the bell, enable alerts and allow notifications. Background the app without force-stopping it. Follow the same match on another screen. | A confirmed wicket during the ten-minute window produces an OS notification. Tap it to return to the match. Stop alerts afterwards. If no wicket falls, repeat the test. |
| Accessibility | Enable TalkBack or VoiceOver. Read the score and an extra. Navigate to predictions. Open and close the account dialog. | The reader distinguishes runs from wickets, identifies delivery types and labels controls. Repeat with a saved score. |

## Device history

### Phase 21 physical phone verification · 8/8 passed

Rehan tested all eight flows below in Chrome on a physical Android phone and reported that everything worked as expected. The device model, Android version, Chrome version and exact test time were not supplied. This result covers the deployed combined Alerts and offline menu. It predates the local split-button revision.

1. Open the regular Chrome tab online and confirm a refresh loads the latest controls.
2. Open the scorebook and inspect the graph at two overs.
3. Sign in, pick a range and verify the result in My picks.
4. Disconnect mid-over for ten seconds. Reconnect and compare the ordered recap with the current score.
5. Ask for the top scorer and follow up about sixes. Confirm the delivery number stays fixed.
6. Speak a full question with a pause. Review and edit it before sending.
7. Install or reopen offline and confirm the saved scorecard remains readable.
8. Enable wicket notifications, lock the phone and wait for a dismissal. The notification arrived and reopened the match.

### Phase 11

Rehan tested the [live demo](https://krikbuzz-13-205-161-132.sslip.io/) on a physical Android phone using Chrome and reported **8/8 passed** with no issues.

| Manual check | Result |
|---|---|
| Installed the PWA on the phone | Pass |
| Closed and reopened the app offline and viewed the saved scorecard | Pass |
| Reconnected and saw smart catch-up restore live play | Pass |
| Spoke a question and verified the transcript | Pass |
| Received a correct answer to the spoken question | Pass |
| Received a background wicket notification with the phone locked | Pass |
| Tapped the notification and opened the app | Pass |
| Checked mobile layout and interactions | Pass |
