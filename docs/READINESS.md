# Submission readiness · 26 December 2026 IST

[Demo](https://krikbuzz-13-205-161-132.sslip.io/) · [Release evidence](RELEASE.md) · [Walkthrough](WALKTHROUGH.md) · [Form draft](../SUBMISSION.txt)

## Release checks

- [x] [Phase 23](RELEASE.md#phase-23) deployed at `9672633`. The build, 131 tests and production health checks passed.
- [x] Git history contains five development dates from 22 through 26 December IST.
- [x] [Phase 22](RELEASE.md#phase-22) deployed at 3f4c2d9. Verified the private recap, mixed reconnects and grounded answers against the live match.
- [x] A fresh anonymous clone of `a3d3336` built the public assets and passed all 131 tests. Four isolated database checks passed during the Phase 22 review.
- [ ] Strict external latency remains open. One of 5,800 live receipts exceeded one second during the Phase 22 full suite. Phase 23 recorded one late plain WebSocket receipt out of 10,000 external receipts. All replay and delivery order checks passed.
- [ ] Repeat the offline scorecard and locked-screen wicket notification on Android Chrome using the two separate buttons. Verify the new recap with a signed-in pick too.
- [x] Verified that GitHub’s public default branch matched the local Phase 23 release notes at `a3d3336`. The live score advanced and 50 clients matched all 1,050 receipts to stored history across 50 interruptions.
- [ ] Confirm the links pasted into the form and review personal declarations before submission. Keep the host active through 31 January.
- [ ] Reserve 20 minutes with camera and microphone ready before submitting. The personal dashboard lists 27 December at 11:59 PM IST. The general rules list 26 December.

## Before submitting

Run `node scripts/readiness.mjs https://krikbuzz-13-205-161-132.sslip.io --submission` from a clean checkout. The check compares the anonymous public default branch with local HEAD, verifies the three-line draft, checks IST dates and confirms the match advances. It does not submit the form, confirm personal declarations or guarantee future uptime.

Review the [deployment evidence](RELEASE.md#phase-23), [monitoring steps](verification.md#production-monitoring) and [timed rehearsal](rehearsal.html). Check the public links while signed out. Monitor host credits, disk, backups and AI quotas through 31 January 2027.

## Repeat testing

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
