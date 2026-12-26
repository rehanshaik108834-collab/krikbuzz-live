# Submission readiness · 26 December 2026 IST

[Demo](https://krikbuzz-13-205-161-132.sslip.io/) · [Release evidence](RELEASE.md) · [Walkthrough](WALKTHROUGH.md) · [Form draft](SUBMISSION.txt)

## Phase 22 sign-off

- [x] Local Git author dates span 22–26 December IST. Check public parity again after the final push.
- [x] [Phase 22](RELEASE.md#phase-22) deployed at 3f4c2d9. Verified the private recap, mixed reconnects and grounded answers against the live match.
- [x] Clean clone built the public assets and passed 128 tests. Four isolated database checks passed.
- [ ] Strict external latency remains open. One of 5,800 live receipts exceeded one second during the full suite. All replay and delivery order checks passed.
- [ ] Repeat the offline scorecard and locked-screen wicket notification on Android Chrome using the two separate buttons. Verify the new recap with a signed-in pick too.
- [ ] Run the submission check against the final public revision, confirm both links and review personal declarations. Keep the host active through 31 January.
- [ ] Reserve 20 minutes with camera and microphone ready before submitting. The planning deadline is 26 December at 11:59 PM IST.

## Phase 21 historical sign-off

[Release evidence](RELEASE.md#phase-21) · [Monitoring instructions](docs/verification.md#production-monitoring) · [Practice interview](rehearsal.html)

- [x] Earlier public deployment a60a9e9 passed 25/25 checks. External timing remains variable.
- [x] Deployed 89c1ecc with separate Alerts and Offline Scoreboard controls. The new controls passed browser checks from 320 to 1280 px.
- [ ] The [split header release](RELEASE.md#split-header-deployment) passed 24/25 checks. External delivery exceeded one second for some clients. A separate repeat passed with a 298 ms maximum.
- [ ] Repeat offline launch and locked-screen wicket delivery on Android Chrome after the header change.
- [x] Fresh local clone built and passed 124 automated tests and four isolated integration checks.
- [x] Public guest screenshots refreshed. Delivery of push notifications and microphone input were simulated.
- [x] Rehan reported 8/8 passes on Android Chrome for the deployed a60a9e9 interface. This was a separate retest from Phase 11.
- [ ] Fifth genuine IST author date. On 25 December the history contains 22–25 December only.
- [ ] After publication is authorized, check anonymous default-branch parity and re-run the submission check. Keep the live URL available through 31 January.
- [ ] Verify the three lines, personal declarations and both links before locking the form. Reserve 20 uninterrupted minutes for the official walkthrough.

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

## Earlier deployment · a60a9e9

[WebSocket verification](RELEASE.md#websocket-follow-up) covers the updated gateway pacing. The full suite passed 25/25 checks with 5,800/5,800 timely external receipts. A separate 50-client workstation run had three late upper bounds across 3,000 receipts. A simultaneous server group passed 3,200/3,200. The one-second requirement remains an open risk. Replay and order checks passed.

## Phase 20 · earlier deployment

The previous release ran 0f2beed. See [production results](RELEASE.md#phase-20-production) and [timed rehearsal](rehearsal.html). The analyst, slow startup fix and offline browser tests passed. The full suite passed 24 of 25 checks. One of 116 measured live balls exceeded one second for all 50 external clients. The subsequent overlapping comparison passed. Preserve the intermittent latency risk in the walkthrough. The newer commits document these results. The earlier checks below are historical.

## Final checks on 25 December

Run `node readiness.mjs https://krikbuzz-13-205-161-132.sslip.io --submission` before locking links. It checks the live site, draft, local dates, clean working tree and anonymous public default branch against local HEAD. It cannot verify personal declarations or establish authorship.

The standard WebSocket URL without the optional sync flag passed two external checks with 25 clients per gateway. Reproduce with `node probe.ts https://krikbuzz-13-205-161-132.sslip.io 24 --contract --two-hubs --reconnect --require-compression` and then replace the arguments after the URL with `12 --contract --two-hubs --plain`.

| Window | Historical receipts | Live receipts | p99 | Maximum upper bound |
| --- | ---: | ---: | ---: | ---: |
| Reconnect, compressed, #88648–88671 | 600 | 1,200 | 576 ms | 671 ms |
| Fresh, uncompressed, #88680–88691 | 0 | 600 | 310 ms | 331 ms |

The probe checks the sampled HTTP cursor, consecutive sequences and full payload equality against replay and stored history. The first common live ball is included. Neither window reproduced the previous delays. No transport change was made. TypeScript and all 110 regression tests passed.

## Phase 19 · previous deployment

The conversational analyst is live at e3941fa. [Release evidence](RELEASE.md#phase-19) covers both the functional checks and the intermittent WebSocket delay. See [the benchmark](benchmarks/ANALYST.md) for the distinction between offline evaluation and the live model sample. The deployed suite passed 24 of 25 steps. Timing exceeded the target for six of 5,800 live receipts.

Four local author dates are present (22–25 December). Preserve genuine history and complete final device checks, repository publication, the public link check and walkthrough preparation before submitting.

## Phase 18 · previous deployment

[Public release 0f7117d](RELEASE.md#phase-18) passed all 22 checks on the second full run, including 5,800 timed receipts across two hubs with a maximum of 424 ms. The first run failed two receipt bounds, up to 1,024 ms. The repeat used the same deployment and stricter log retention. Keep this risk visible during evaluation. One asynchronous commentary patch took 16.1 seconds.

Use the [verification guide](docs/verification.md) for local and live checks. Admin access, cleanup, automatic two-tab upgrade and offline chart reload passed separately. Repeat device-specific checks after the redesign. Preserve genuine author dates (22–24 December so far), obtain authorization before pushing and verify the public repository against the release before submitting.

## Earlier WebSocket verification

Release e098242 passed ten public 50-client windows, including a five-minute run and an independent Singapore test. All 20,600 live receipts arrived within 829 ms. See [the retry experiment and release evidence](RELEASE.md) for the timing boundary, earlier failures and limitations. Repeat the suite before submission.

## Phase 17 verification

The calculation trails, catch-up highlights and prediction breakdowns are deployed. See [Phase 17 release evidence](RELEASE.md) and the [AI evaluation](benchmarks/QUALITY.md). All 92 automated tests and five database integration suites passed. Before the retry change, five upper estimates among 7,000 live receipts exceeded the deadline. The latest physical-device checks predate the redesign. The repository still needs genuine work on two further dates and an authorized push.

## Phase 12 verification

The [release report](RELEASE.md) records both deployments, the latency outlier, two restart gaps and the final 4,800 on-time live receipts. Public GitHub still needs the local changes before submission.

## Phase 11 complete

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

## Repeat testing

The procedure below also includes screen-reader and microphone denial checks. These were outside the eight reported results.

Open the site online and complete any pending update prompt before testing offline access. Record device, OS, browser version, time and observed result. Keep credentials and subscription data private.

| Check | Steps | Pass condition |
|---|---|---|
| Install | Open Offline Scoreboard beside the bell. Wait for Offline scorecard ready. Choose Install app if available or How to install. Launch from the home screen. | The standalone match centre opens and receives new deliveries. |
| Offline recovery | Note the latest delivery number. Switch on airplane mode and disable Wi-Fi. Reopen the app, then restore connectivity after ten seconds. | The saved score and timestamp remain visible offline. Back in sync shows every missed sequence in order and live play resumes. |
| Voice | Open Ask and select Speak question. Say “Who is the top scorer?” Review the text and press Ask. | The transcript appears before submission. Check the answer against the batting table for that delivery. Typed input works after permission denial. |
| Wicket push | Sign in, open the bell, enable alerts and allow notifications. Background the app without force-stopping it. Follow the same match on another screen. | A confirmed wicket during the ten-minute window produces an OS notification. Tap it to return to the match. Stop alerts afterwards. If no wicket falls, repeat the test. |
| Accessibility | Enable TalkBack or VoiceOver. Read the score and an extra. Navigate to predictions. Open and close the account dialog. | The reader distinguishes runs from wickets, identifies delivery types and labels controls. Repeat with a saved score. |

## Before locking the form links

- Run `node readiness.mjs https://krikbuzz-13-205-161-132.sslip.io`. It checks tracked documents, form length, public assets, push configuration and advancing ball history. The reported remotes and dates cannot establish public repository visibility.
- The dashboard asks for five genuine work days. Current author dates cover 22, 23 and 24 December IST. Continue documenting real work. Never backdate commits.
- Push remaining work only when authorized. Confirm the fresh repository and history are public, repeat the secret scan, clone into a clean directory and run the README setup. Check both links while signed out.
- Plan for 26 December before 11:59 PM IST because the supplied deadlines conflict. Review the three-line draft, declarations and code yourself. Prepare camera, microphone and 20 uninterrupted minutes for the single walkthrough attempt.
- Keep the AWS Free Plan, IP and database volume active through 31 January. Check credits, disk, AI usage and sequence advancement regularly.

## Earlier judge simulation · 22 December 2026 IST

[Open the demo](https://krikbuzz-13-205-161-132.sslip.io/) · [Health](https://krikbuzz-13-205-161-132.sslip.io/api/health) · [Architecture](ARCHITECTURE.md) · [Walkthrough rehearsal](WALKTHROUGH.md)

## What was checked

A clean local clone of e779333 built successfully and passed 50 tests with networking disabled during the test run. Four AWS preflight tests and five separate integration suites also passed. The original release, the Ask fixes and the presentation changes were tested in stages. The live database was preserved. Synthetic fan accounts, picks and benign test chat can appear in the demo. The private administrator used by the production role test was removed and its session revoked.

| Requirement | Public evidence |
| --- | --- |
| M1 | Signup ignored an admin role request. Login worked. Anonymous and fan simulator requests returned 401 and 403 respectively. An isolated administrator received 200 and got 401 with the same token after logout. |
| M2 | judge.ts inspected 512 stored deliveries including 20 wides, 10 no-balls and five cycle changes. Sequence, runs, wickets, legal deliveries, overs and run rate agreed with the ledger. |
| M3 | The socket replay test recovered 4169–4171 and continued through 4173. The offline browser test after the icon update recovered 4417–4419. The load runs below compared ordered sockets and HTTP history. |
| M4 | One of three concurrent predictions for the same fan and over succeeded, with two duplicate conflicts. The HTTPS flow verified the winning bucket independently using all six legal deliveries and extras, and observed a 10-point award. All nine scoring combinations and void cases have automated tests. |
| M5 | An allowed message arrived over the socket. Five blocked chat requests returned 422 and the sixth returned 429. None appeared in history. Chromium verified the blocked-message notice. |
| M6 | Granite captions for 4165–4167 matched permitted lines from individual deliveries. The corrected combined boundary count was 9 from 7 fours and 2 sixes. The top scorer at the subsequent snapshot was Asha Rao on 29. Named-team breakdowns, future results, speed and instructions to fabricate numbers were refused. |
| M7 | Chromium exercised keyboard skip navigation, dialog opening and Escape, signup, both rankings, Ask, logout and login. Browser tests checked overflow at 320, 390, 768 and 1280 pixels, offline reload and ordered reconnection. Screenshots exposed missing icons and dim over numbers. |

## What changed

- Ask now recognizes a trailing match qualifier after “so far”, adds boundaries from the scorecard and reports the result if a chase is over. Wrong model labels cannot change the requested scope.
- Inline vector icons replace missing glyphs. Explicit scoreboard text color prevents the muted global small-text color from obscuring the overs count.
- The probe now brackets the server clock with health requests before and after the run. It reports raw values separately, rejects incompatible clock samples and uses a conservative upper estimate with a monotonic client clock. The health JSON remains unchanged. Synthetic tests use a four-second clock offset and require a 1,250 ms simulated delivery to fail.

## Load evidence

The timing target applies to live balls after all 50 clients synchronize. Joining replay is checked for order separately. Only observed runs are reported. Network and device conditions can change.

| Client path | Live sequences | Receipts | p99 | Maximum | Above 1 s |
| --- | --- | ---: | ---: | ---: | ---: |
| Singapore to public Mumbai URL, original clock method | 4283–4342 | 3,000 | 129 ms | 132 ms | 0 |
| Workstation, original clock method | 4309–4344 | 1,800 | 9,204 ms | 9,716 ms | 195 |
| Workstation, clock upper estimate | 4393–4416 | 1,200 | 182 ms | 196 ms | 0 |
| Workstation, longer clock upper estimate | 4424–4483 | 3,000 | 204 ms | 2,323 ms | 5 |

All streams matched stored sequence history. The longer clock-checked run failed the one-second requirement with five late upper estimates, three of which already exceeded the limit on raw timestamps. The earlier workstation sample also recorded negative ages down to −259 ms. Clock skew makes the absolute numbers uncertain and does not explain the entire delay. Keep failed samples in the record. Do not claim guaranteed latency on every network. The Singapore test instance terminated and its security group was removed.

## Release boundaries

- Account, picks, moderation, Ask and notification integration tests run in isolated PostgreSQL databases. Cloudflare was enabled for Ask and moderation. The daily database counters are estimates. Multiple deployments share the provider allowance.
- Granite writes each call from a role and outcome. A failed check, quota cap or provider failure produces a labelled local fallback. The constrained format limits creative variation. Ask intentionally refuses unsupported scopes.
- Microphone input and push events were simulated. Rehan later verified these features on Android Chrome. The later G1 release adds two Redis-backed WebSocket gateways while keeping one simulator. See RELEASE.md.
- Keep the reserved IP, database volume and Free Plan active through 31 January. Monitor actual credits, disk and lastSeq. A single server can be interrupted by restarts.
- Public revision 8253a61 was verified before Phase 22. The form has not been submitted. Confirm links and personal declarations before using the three-line draft. Plan for 26 December because the supplied deadlines differ.
