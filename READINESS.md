# Judge simulation · 22 December 2026 IST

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
- Microphone input and push events were simulated. Test native installation, speech and background alerts on supported physical devices before claiming those bonuses. The later G1 release adds two Redis-backed WebSocket gateways while keeping one simulator. See RELEASE.md.
- Keep the reserved IP, database volume and Free Plan active through 31 January. Monitor actual credits, disk and lastSeq. A single server can be interrupted by restarts.
- No Git push, repository publication or form submission was performed. The existing history is dated 22 December. Preserve real work on later days and verify the competition’s five-day requirement. Confirm links and personal declarations before using the three-line draft. Plan for 26 December because the supplied deadlines differ.
