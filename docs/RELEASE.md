# Release evidence

[Current verification guide](verification.md) · [Architecture](../ARCHITECTURE.md)

## Phase 23

On 26 December 2026, revision `9672633` advanced a waiting WebSocket queue when a live ball had an earlier deadline than an already queued caption, chat message or leaderboard update. The gateway keeps messages in order and ignores superseded timers. No additional services or paid plans were enabled.

### Controlled comparison

With two fanouts, 50 local compressed sockets and a caption 10 ms before each ball, the previous scheduler measured 225 ms at p95 and 244 ms maximum. The candidate measured 150 ms at p95 and 163 ms maximum. Each version delivered 500 ball receipts and preserved the expected event order. This isolates the queue overlap. It cannot establish a general reduction in internet latency.

The build and 131 tests passed. In a separate isolated packet-loss exercise with 20 ms delay in each direction, one candidate receipt took 1,001 ms during an 810 ms outage. Repeating the same test gave maxima of 995 ms for the old scheduler and 993 ms for the new one. The edge retry settings stayed unchanged.

### Public delivery measurements

Before deployment, four 50-client windows each measured 50 balls. All 10,000 live receipts were within one second, with maxima of 836, 651, 763 and 630 ms. These successful samples coexist with the earlier misses. After deployment, the first three windows used the standard WebSocket URL with reconnect and compared every stream against stored history.

| Public window | Live receipts | p95 | p99 | Max upper estimate | Over 1 s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compressed reconnect | 2,500 | 334 ms | 416 ms | 738 ms | 0 |
| Plain reconnect | 2,500 | 368 ms | 493 ms | 1,041 ms | 1 |
| Compressed reconnect | 2,000 | 340 ms | 496 ms | 831 ms | 0 |

The two gateways completed every expected write for those three windows within 268 ms. For sequence 139527, gateway A finished within 147 ms. External client 20 received it after 1,006–1,041 ms. The fastest peer was within 120 ms. The gateway callback does not measure proxy forwarding, network delivery or client processing. The one-second requirement remains open.

### Two-location comparison and recovery

Two simultaneous groups of 50 clients used the public endpoint with compression. The workstation received 3,000 live messages across 60 balls (p95 376 ms, p99 430 ms, maximum 618 ms). The AWS group received 3,200 across 64 balls (p95 150 ms, p99 171 ms, maximum 252 ms). Both groups covered sequences 139598–139657. Neither group recorded a late receipt.

Across all four post-deployment workstation windows, **9,999 of 10,000** live receipts met the one-second threshold. All were ordered and matched stored history. The AWS group is counted separately. The windows do not establish improved public tail latency over the baseline.

In a separate replay exercise, 25 clients remained connected and 25 disconnected twice. All 1,100 receipts matched the 22 deliveries following sequence 139647 through 139669. The production monitor reported no warnings, the backup checksum passed and temporary SSH access was revoked.

## Phase 22

On 26 December 2026, release 3f4c2d9 went live on the existing AWS Mumbai host. The Free Plan check returned USD 117.78 in credits before deployment. All six services became healthy, the backup timer was active and the temporary SSH rule was revoked. The deployment used the existing database and free AI settings.

The isolated PostgreSQL rehearsal recovered a three-point pick while offline. The public browser check then locked 6–10 in match 976, innings 1, over 4. The browser disconnected until the independent observer saw settlement. The recap and private results both showed 18 runs and three points. Rank refresh recovery and removal on sign-out passed.

The mixed replay exercise matched 1,100 receipts (22 deliveries × 50 clients) against HTTP history from sequence 120058 through 120079. Twenty-five clients stayed connected while the other 25 each disconnected twice during replay. All reached the same live boundary.

The live analyst check independently verified three runs on illegal deliveries and 53 runs from 25 legal balls since the last wicket at sequence 120098. At 120099 one of one dismissals was bowled. These answers came from stored deliveries and local calculations. The benchmark additionally exercised 270 offline cases with missing, incorrect and invalid labels.

### Final rehearsal on 26 December

The 25-step full suite ran from test revision 1983933 against application 3f4c2d9. It passed 24 steps, including keyboard and reduced motion, axe across seven views, four views at eight widths, browser offline recovery, simulated voice and push, predictions, moderation, follow-ups, AI commentary and summaries. The timing assertion failed on one receipt. All ordered delivery and HTTP replay comparisons passed.

| 50-client window | Live receipts | p50 | p95 | p99 | Max upper estimate | Over 1 s |
|---|---:|---:|---:|---:|---:|---:|
| Compressed reconnect | 800 | 110 ms | 181 ms | 265 ms | 277 ms | 0 |
| Plain | 800 | 133 ms | 234 ms | 274 ms | 278 ms | 0 |
| Compressed | 1,200 | 138 ms | 321 ms | 404 ms | 1,069 ms | 1 |
| Longer compressed reconnect | 3,000 | 130 ms | 260 ms | 341 ms | 345 ms | 0 |

Gateway B completed its writes for 120305 within 247 ms. External client 38 received that delivery in 1,037–1,069 ms after clock correction. The earliest peer's upper estimate was 38 ms. Correlation confirmed all expected gateway writes without errors, with a maximum of 250 ms across the run. The measurements do not isolate the cause of the outlier.

Mobile Lighthouse measured 100 performance and 100 accessibility with CLS 0.0094 on one run. Separate interaction checks measured CLS 0.0119 on mobile and 0.0399 on desktop. These reflect the sampled device and network conditions.

A clean local clone at b246295 installed from the frozen lockfile without a private environment file and produced the deployed index-D4qks9En.js and index-YsH_xw3g.css. All 128 regression tests and four separate PostgreSQL integration checks passed. The advisory scan reported zero known vulnerabilities. The latest private backup passed its checksum check. Android verification of the new controls remains separate.

A separate 24-ball test used the exact public `/ws?matchId=demo&since=120383` contract without the optional sync marker. The 50 clients replayed 600 historical messages and received 1,200 live messages, with p50 126 ms, p95 264 ms, p99 313 ms and maximum upper estimate 399 ms. Replay matched through 120420. This passing sample does not replace the failed full-suite timing step.

### Final public spot check

On 26 December, 50 compressed WebSocket connections using the required contract split evenly between the two hubs. The probe counted 600 replay receipts and 600 live receipts. The first live delivery reached all clients within 397 ms. Across the 12 live balls the upper estimates were 207 ms at p50, 449 ms at p95 and 773 ms at p99.

**The strict one-second check failed.** One client received sequence 138721 in 2,165–2,200 ms and another received 138724 in 1,067–1,102 ms. The fastest peers received those deliveries within 39 ms and 59 ms respectively. Both misses exceeded the target even at the lower clock bound. The probe cannot identify the cause.

## Repository layout verification

Source files moved into `src`, test scenarios into `tests` and executable support tools into `scripts` after the public Phase 22 deployment. The refactor did not redeploy the server. Local checks passed for the production build, 128 regression tests, four isolated database workflows, browser replay, offline recovery, layout and accessibility. A separate local HTTPS run split 50 sockets evenly across the two Redis hubs, replayed 600 receipts and verified 300 live receipts with a 255 ms maximum upper estimate. These local measurements do not replace the public timing results above.

The final repository review enabled stricter TypeScript checks and repeated the build, regression tests, database checks and browser scenarios locally. The automated accessibility scan reported no violations across seven views at 320 and 1280 pixels. Some contrast checks remained inconclusive where backgrounds used gradients or overlapping layers.

## Historical measurements

<details>
<summary>Earlier releases, experiments and incident investigations · 22–25 December</summary>


The following records describe earlier builds and experiments. Configuration, costs, dates and commands reflect their original context. For current local setup use the [README](../README.md).

## AWS Mumbai release, 22 December 2026

[Live match](https://krikbuzz-13-205-161-132.sslip.io/) · [Health](https://krikbuzz-13-205-161-132.sslip.io/api/health)

Initial release c4a5cad ran on a single Ubuntu 24.04 t3.small with standard CPU credits, encrypted 30 GB gp3 disk, Elastic IP and Caddy. The EC2 security group allows public TCP 80 and 443. No instance profile is needed. DNS uses sslip.io. Retain the IP and disk through judging. At launch, the AWS Free Plan had about $100 remaining and expiry in March 2027. Compute at $0.0224/hour, IPv4 at $0.005/hour and storage at $0.0912/GB-month estimate roughly $31 in credits through January, before traffic or other usage. Review remaining credits and the date in Billing. Avoid enabling paid services or upgrading.

The VM already exists. Never rerun create to update it. From a clean checkout after checking the plan and Workers Free settings, the following commands rebuild the local SSH helper if needed, upload a committed release and compare the same-host latency separately. Docker volume kb-ec2-key contains the private SSH key. Keep this volume safe. The helper image supplies OpenSSH and needs no Google login.

    docker build -f deploy/Dockerfile.gcloud -t kb-gcloud-cli deploy
    node deploy/release.mjs aws-demo upload --workers-free
    node deploy/aws-upload.mjs --probe

For a new environment only, after cost review and before upload, node deploy/aws-create.mjs --create-mumbai-demo creates the tagged infrastructure in the default VPC. Inspect partial resources before retrying. Upload and probe open SSH only from the current IPv4, compare the SSH fingerprint with the EC2 boot console and remove the rule in finally. Verify ingress after interruptions. After the retention window, back up data privately before terminating the instance, releasing the Elastic IP and removing unused project keys and security group. Termination deletes the root volume.

### External latency retest, release dbc4387

Two simultaneous sets of 50 WebSocket clients used the public TLS endpoint from different networks with overlapping live windows. Each set waited for every sync marker before measuring 36 new balls. Each connection checked every sequence including initial replay. The probe compared all streams, then checked reconnect against HTTP history through one additional delivery. The one-second test uses the unadjusted difference between client receipt time and server generation time. Clock offsets affect this metric.

| External client origin | Live sequences | Median | p99 | Maximum | Over 1 s | All synced |
| --- | --- | --- | --- | --- | --- | --- |
| Singapore EC2 to Mumbai | 704–739 | 81 ms | 131 ms | 135 ms | 0 / 1,800 | 2.957 s |
| Development workstation to Mumbai | 724–759 | 469 ms | 1,133 ms | 5,106 ms | 32 / 1,800 | 19.180 s |

Both sets passed sequence and replay checks. Only Singapore passed the latency assertion. These tests cover different paths and partially overlapping intervals. Client clock skew and network loss are possible contributors. The runs cannot establish a specific cause or guarantee performance for a judge. Initial catch-up included 100 receipts in Singapore and 400 on the workstation, excluded from live latency.

The workstation baseline missed 20 of 600. Pacing alone missed 22 of 600. After trimming old captions and adding small control frames, the short run missed 6 of 600. The longer workstation test above still failed. These samples do not isolate the effect of each change.

The server spreads bursts to a shared address over up to 96 ms, queues related events in order, and sends three empty Pong frames per ball to provide subsequent TCP segments after an otherwise idle write. This costs extra packets. On reconnect the socket supplies recent captions for replayed balls and a three-ball overlap. The centre snapshot supplies older lines. A separate public check recovered 690–692 and advanced through 694. Chromium passed offline reload and recovered 700–703. Public authentication, scoring, Cloudflare answers and moderation checks passed.

    node scripts/probe.ts https://krikbuzz-13-205-161-132.sslip.io 36

For an independent regional run, node deploy/external-probe.mjs --launch consumes Free Plan credits and creates a temporary Singapore t3.micro with a dedicated security group, no ingress and no SSH key. Run only with the verified project budget and trusted probe source. The instance schedules shutdown and the launcher terminates it and deletes the group in finally. Verify cleanup after interruption. The measured test instance and group were removed.

### Initial public results before latency changes

The first T10 cycle ended on delivery 126. Cycle two began at 127 with the sequence continuous through 129. Maximum generation interval was 2,502 ms.

- The external HTTPS test exercised signup and login, role denial, accepted and duplicate picks, leaderboard settlement (3 points), chat delivery, 422 rejection, top scorer checked from stored events, unsupported question refusal and logout. Admin success was tested on the private rehearsal only. Four consecutive public commentary events showed Granite as source.
- Chromium checked 320, 390, 768 and 1280 pixel widths, offline reload and ordered recovery of 14–16. A separate socket probe recovered 26–28 and reached 30. This run used simulated speech and push events.
- The initial 50-client external test observed 1,975 ms worst including joins. With all clients synchronized, 900 live receipts had a maximum of 2,381 ms. A second external run from local Docker had median 419 ms, p99 1,341 ms, maximum 3,056 ms and 12 of 600 above one second. No gaps or mismatches. The public one-second target failed on this path.
- The same HTTPS origin tested from the EC2 host delivered 600 receipts with median 6 ms and maximum 34 ms. This comparison excludes the external client path. Measure again from an independent network before claiming the target. Timestamp measurements depend on clock alignment.

## AWS Free Plan preflight

Skip the Google Cloud steps below for AWS. In PowerShell from the repository root run the following.

    docker run --rm -it -v kb-aws:/root/.aws public.ecr.aws/aws-cli/aws-cli:latest login --remote --region ap-south-1
    node --test deploy/aws-check.test.mjs
    node deploy/aws-check.mjs

Use the AWS browser login privately. Protect the local Docker volume containing temporary session credentials. The check queries the account plan in us-east-1 and reads Mumbai instance eligibility and default subnet availability. It creates no cloud resources. Review the remaining USD balance against an estimate for on-demand t3.small with standard CPU credits, EBS, public IPv4 and transfer through 31 January IST. Allow headroom for traffic and other usage. Free Tier eligibility still consumes credits. Check the [AWS plan rules](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) and avoid paid upgrades, Organizations, Control Tower and paid-only offers. Exhaustion or expiry ends the Free Plan and can interrupt service.

The Google commands are an alternative only. Use the aws-demo target for AWS. Do not run Google provisioning commands on this path.

## Google Cloud cost gate

Use a dedicated project on an active [Google Cloud Free Trial](https://cloud.google.com/free/docs/free-cloud-features) with sufficient credit and time remaining through 31 January. Check the billing console first. Never upgrade to paid billing. Resources consume credits including VM, disk, external IP and network traffic. Trial expiry or exhaustion can take the site down. The script cannot verify trial status. Check the balance and usage daily. Use Workers Free only, with a scoped Workers AI token. Stop other AI-enabled copies to preserve the shared daily allowance.

## Deploy without a Git push

From the repository root, use Node 24 and Docker Desktop with Linux containers. Keep Cloudflare credentials in the ignored local .env. Use a clean checkout and review the committed files. Run these in PowerShell.

    docker build -f deploy/Dockerfile.gcloud -t kb-gcloud-cli deploy
    node deploy/release.mjs rehearsal check
    docker run --rm -it -v kb-gcloud:/root/.config/gcloud gcr.io/google.com/cloudsdktool/google-cloud-cli:stable gcloud auth login --no-launch-browser

Enter the verification code privately in that terminal. Protect the Docker volumes containing the Google login and SSH keys. The operator needs permission to enable services, create Compute infrastructure, SSH and use IAP tunnels. After confirming both free plans, substitute the dedicated project ID.

    node deploy/release.mjs PROJECT_ID create --confirmed-free-trial-and-workers-free

The create command provisions one Mumbai e2-medium, 30 GB boot disk, regional IP, dedicated subnet, public HTTP/HTTPS and IAP-only SSH. It uploads a Git archive over SCP and passes only the two Workers settings over SSH stdin. The installer generates a separate database password on first run. Caddy requests HTTPS for a free sslip.io hostname based on the reserved address. This depends on third-party DNS and certificate issuance. Verify the resulting domain before sharing it.

Use create once. If provisioning fails partway, inspect the dedicated project's resources before retrying. Once the VM and address exist, use upload in place of create. Keep the same project, IP and Compose project name. For rollback use upload from a clean checkout of a known good commit after checking database compatibility. Back up PostgreSQL before schema changes. Never remove the data volume during an update.

## Verification

Replace HOST with the exact HTTPS hostname. Use a clock-synchronized machine. The contract check creates a fan, places a real pick and posts a benign chat message. A private VERIFY_ADMIN_TOKEN also exercises admin success. Keep that token out of shell history and revoke it after use.

    node scripts/verify.ts https://HOST
    node scripts/probe.ts https://HOST 12
    node scripts/catchup-probe.ts https://HOST

Check a fresh private browser, two tabs, a complete T10 loop, network loss mid-over, install and offline reload. Verify voice and push on real supported devices. Check health and advancing lastSeq daily. If health succeeds but the sequence stalls, inspect web and db logs. From a private root shell on the VM use the following commands.

    cd /opt/krikbuzz/current
    docker compose -p krikbuzz --env-file ../runtime.env -f compose.yaml -f compose.release.yaml ps
    docker compose -p krikbuzz --env-file ../runtime.env -f compose.yaml -f compose.release.yaml logs --tail 80 web db
    df -h

After the required hosting window, save any needed backups and retire the dedicated resources including the address and disk. Revoke credentials no longer in use.

## Rehearsal evidence, 22 December

Local Docker with a trusted test CA and Caddy passed the HTTPS contract including admin access, real Workers AI chat and grounded top score. Across 50 clients, 600 live receipts matched with 18 ms maximum observed latency. Reconnect recovered 162 through 164 and continued through 166. A rebuild preserved the database. In a sample of 49 captions, Granite selected 45 and local fallback supplied four. All 44 unit tests and five integration suites passed. Chromium passed offline recovery and layout checks at four widths. Speech and push were simulated.

See the AWS section for subsequent public verification. Continuous uptime through January remains an operational requirement. SUBMISSION.txt is a three-line draft. Recheck against the live product before submitting. Publish the repository only after separate authorization. Preserve genuine commit dates and verify public links before the form locks.

## G2 production check · 23 December 2026 IST

Release 8f9f596 was deployed to the existing Mumbai VM. The [summary endpoint](https://krikbuzz-13-205-161-132.sslip.io/api/matches/demo/summaries) returns a moving window of two innings. Subsequent commits strengthen the probes and document the results.

- Startup recovered both completed innings of match 192. Match 193 produced two live Granite summaries, each with three distinct highlights. Mumbai Waves scored 107/4 and Delhi Kings replied with 89/2. The winning margin was 18 runs. Both reports matched HTTP history and the corresponding WebSocket events. Play continued through deliveries 23711 and 23772 respectively.
- Chromium displayed the first report at 23710 without a reload and restored it on refresh. Both reports could be navigated by keyboard at 320, 390, 768 and 1280 pixels. The offline scorecard reopened and replayed 23728–23730.
- The 50-client public test covered deliveries 23701–23736, including the innings break. All 1,800 live receipts matched, with a 462 ms raw maximum and a 265 ms clock-adjusted upper estimate. A separate reconnect recovered 23739–23741. These samples do not guarantee future network latency.
- The API regression tests checked 512 deliveries, simultaneous picks, moderation, rate limits, account roles for guests and fans, Ask, and per-ball commentary. Local tests passed across 54 application cases and four AWS checks.
- G2 uses the existing Workers Free allocation. No new host was provisioned. The temporary deployment SSH rule was removed.

Repeat the live checks from PowerShell with the repository root as the working directory.

    $site = 'https://krikbuzz-13-205-161-132.sslip.io'
    node scripts/summary-probe.ts $site --live --require-ai
    Get-Content tests/browser/summary.browser.mjs -Raw -Encoding utf8 | docker run --rm -i -e TEST_ORIGIN=$site -e WAIT_FOR_FINISH=yes krikbuzz-browser-test node --input-type=module

## G1 production check · 23 December 2026 IST

Release f68a737 introduced two WebSocket processes and Redis on the existing Mumbai VM. The later test and documentation commits do not change the running application. No additional paid infrastructure was provisioned.

- Private Redis inspection showed two demo:events subscribers and 53 successful publish calls at the sample time. The two hubs used 35.93 and 35.62 MiB, Redis used 3.57 MiB and the VM reported 1,147 MiB available. Only TCP 80 and 443 were exposed after temporary administration.
- Public replay switched from A at 24011 to B for three missed deliveries and 24015 live. A second pair saw identical chat, leaderboard and innings-summary events, then switched hubs from 24085 through 24089 without a gap or duplicate.
- The first public workstation run split 25/25. Of 3,000 receipts, one exceeded a second. Median 81 ms, p99 309 ms, worst upper estimate 1,092 ms. The repeat split 25/25 with four late receipts out of 1,200. Median 86 ms, p99 503 ms, worst upper estimate 2,585 ms. Both passed sequence and HTTP replay comparison and failed the strict latency assertion.
- Isolated failure injection stopped only the local rehearsal broker. Both hubs delivered the next three balls in order from PostgreSQL. Both subscriptions recovered, and stopping hub B routed reconnects to A. The local 50-client run split 25/25 with 400 receipts and an 85 ms maximum upper estimate.
- The public regression checks passed for chat, rate limits, concurrent picks, scoring, AI questions, summaries, offline reload and catch-up. The build, 57 application tests and four account preflight tests passed.
- The Mumbai VM reached the public TLS endpoint with 25 clients on each hub. All 600 receipts passed, with a 59 ms maximum upper estimate. This same-host measurement excludes the external client path.

## M6(a) original commentary verification

Runtime revision 661a8bb on the AWS Mumbai demo. Granite Micro writes the primary clause directly. Names, grammatical articles and penalty labels are resolved locally. Equal outcomes may produce equal wording. The strict check rejects unsupported claims such as the invented dismissal observed when an early prompt supplied zero runs.

- Production prompt trials on 15 synthetic deliveries used about 0.107–0.132 neurons each. At 34,560 deliveries/day that range projects to about 3,700–4,562 neurons. These are short sample estimates. The deployed commentary ledger read 1,185.17 at the check, including earlier activity. The cap remains 6,500.
- Public caption-probe with 50 --require-ai checked #24350 through #24399. All 50 were granite-generated with zero local lines. HTTP delivery checks and exact reconnect comparison passed. The maximum delay from receiving a ball to its patch was 3,012 ms.
- Local isolated Compose with AI off delivered and replayed three fallback lines. With the writer stopped, removing test caption #5 and restarting recovered #5 alongside #6 and #7. The build and 59 tests passed.
- Both public hubs served 25 clients each. The first measured run had 2 late deliveries among 1,200 receipts, worst upper bound 1,183 ms. The second had 0 late among 1,200, p99 348 ms, worst upper bound 452 ms. Its separate joining window reached 1,030 ms. The external one-second target remains variable.
- The first abuse check failed closed with HTTP 503. The repeat returned 422 and passed the API checks including a grounded top scorer and a void prediction. Admin simulation, revocation, cross-hub recovery, stored summaries, four browser widths and offline reload passed. Temporary administrator and SSH access removed.

## WebSocket delivery and chat resilience

Deployed 3759300 on the existing AWS Free Plan host with Workers Free. No new paid services. The production build and 65 automated tests passed.

- The initial staggered fan-out trial recorded 0 late receipts in 1,200 (maximum 290 ms), then 1 late in 1,200 (1,171 ms). After extending conditional Ping probes one first cross-hub check timed out waiting for the second stream. Its repeat passed. A longer run recorded 1 late receipt in 2,400. For #28437 client 15 on hub A saw an upper estimate of 2,373 ms while the fastest peer saw 36 ms. This isolates a single delayed receipt but does not establish the underlying network cause.
- The browser now requests overdue deliveries by cursor. With a WebSocket frame held for 1.8 seconds, Chromium confirmed the delivery once in 328 ms locally and 253 ms on the public site (#28535), measured from intercepting the frame. Offline reload and four viewport widths passed. A separate cross-hub replay recovered three deliveries and matched HTTP. Smart catch-up also recovered three.
- Final workstation test through public HTTPS/WSS with 50 clients (24/26) over 30 balls recorded 1,500/1,500 live receipts under one second. Upper estimates were 91 ms median, 215 ms p99 and 496 ms maximum. All clients synced in 2,342 ms. The separate joining window had 50 receipts with maximum age 2,241 ms. A concurrent test from the VM through the public URL split 25/25 and measured 600/600 live receipts within 109 ms. These tests compare raw sockets to stored history and never credit HTTP fallback as WebSocket delivery. Prior outliers remain relevant to external reliability.
- The isolated live Workers AI integration passed, including denied messages, quota exhaustion, rate limits and storage. Three public API checks each delivered benign chat and returned 422 on a local veto and a model-only rejection. Each verified only the accepted message appeared in history and live chat. A separate six-request burst returned five 422 responses then one 429 with Retry-After. Unapproved messages remain withheld with 503 when the bounded retry fails or quota is unavailable.

## Phase 10 mobile and submission checks · 23 December 2026 IST

Deployed runtime 68ee72b to the existing AWS host. The browser served the new JS and CSS assets. Production build, 65 automated tests and an isolated PostgreSQL push subscription lifecycle check passed. The latter did not contact a push provider.

- Chromium showed the new header bell, install guidance, signed-out alerts and offline status at 360 px. Keyboard navigation, signup, both rankings, blocked chat, Ask, sign-out and login passed. Checked overflow at 320, 390, 768 and 1280 px. Offline reload preserved the score and saved-score label. Reconnection recovered 33441–33444 in order. Speech, permission denial and a push event were simulated. See docs/READINESS.md for the hardware test results.
- Cross-hub replay recovered three missed balls. The public audit checked 512 deliveries including 12 wides, nine no-balls and five cycle changes. Exactly one concurrent pick succeeded. Five abusive messages were blocked, the sixth was rate limited and none appeared in history. A separate verification exercised a ten-point award, approved chat and both model and local HTTP 422 rejections.
- All 12 new captions were generated, verified and replayed. The slowest patch arrived 5,575 ms after its ball. Both stored innings reports for cycle 272 had three AI-selected highlights. Unsupported and adversarial questions were refused.
- Both public latency runs split clients 25/25. During concurrent browser and API checks 31 of 1,200 receipts exceeded the target on #33453 across both hubs, maximum upper estimate 1,062 ms. A separate repeat measured 1,800/1,800 under one second, median 104 ms, p99 231 ms and maximum upper estimate 673 ms. Both matched stored history. The cause of the spike is unconfirmed.

## Interface redesign verification

Public runtime 7892f3e. The production build and 65 automated tests passed. See docs/DESIGN.md for the resource review and interface choices. The deployed Playwright run used a synthetic fan account and a real demo pick.

- Commentary, Scorecard, Fan chat and Ask passed horizontal overflow and reduced-motion checks at 320, 360, 390, 430, 768, 861, 1024 and 1440 px. Tested feed pause and resume, reading earlier balls, choosing a range as a guest, signing in without submitting a pick, explicitly locking once and signing out.
- A separate keyboard journey covered both leaderboards, blocked chat, Ask and account actions. Both innings reports rendered with three matching highlights at four widths. The ten cached resources included both local fonts and the stadium SVG. Offline reload retained the scorecard and recovered #34484–34486 in order. Speech and push events were simulated.
- In the isolated public latency check 25 clients connected to each hub. All 600 live receipts arrived within the one-second target. Median 90 ms, p99 137 ms, maximum upper estimate 170 ms. Replay matched HTTP. This sample does not remove previous latency outliers or the need for real-device testing.

## Service worker upgrade verification

Release 9ea6419. Two Chromium tabs controlled by the prior public shell 176979c7e97c3af5 stayed open during deployment. The test requested browser update discovery with registration.update() and did not reload either tab during the switch. Both displayed the new module and scorecard chart. The only remaining app cache was f94fb4ccd18f38cb. The chart then reopened offline.

Production build and 67 local checks passed. On the public link the offline journey verified all ten cached resources, saved score and ordered catch-up from 36291 through 36294. The eight-width test, keyboard and fan journeys, prediction confirmation and cross-hub replay passed. Legacy pages need browser discovery before activation. Background throttling and loss of connectivity can delay updates.

## Phase 11 engineering audit · 23 December 2026 IST

The deployed revision is bf9c1c6. A fresh local clone using the frozen lockfile built offline, passed 67 application tests and four AWS preflight tests. Six isolated PostgreSQL integration suites passed, including real Workers Free moderation and questions. The production package audit reported zero known advisories at the time of review. This is a scoped engineering check, not a security certification.

### Changes and production evidence

- Reject invisible names, invalid Unicode and control characters in account identifiers before storage. Malformed JSON, invalid cursors and missing API routes now give JSON errors. Tested malformed and oversized bodies in isolated HTTP tests. Public checks verified invalid cursors, duplicate query parameters, missing routes, signup, login, fan restrictions, admin simulation, logout and revocation.
- Move paged historical reads off the match writer connection. The extended public judge test recomputed scores and chase targets over 2,048 deliveries with 16 cycle transitions, 66 wides and 39 no-balls. Cross-hub replay and independent catch-up each recovered three deliveries. Chromium recovered a simulated delayed frame in 363 ms without a duplicate commit. Offline reload preserved the card and recovered deliveries 36486–36488. Voice and notification events were simulated. Rehan subsequently reported all eight manual checks passed on a physical Android phone using Chrome, including speech recognition and locked-screen notifications. See [Phase 11 results](READINESS.md#phase-11).
- One of three concurrent picks succeeded. A separate settlement awarded 10 points. Five abusive messages returned 422 and the sixth hit the rate limit. No blocked message entered history. The chat flow verified a separate model-only rejection and approved message delivery. Top scorer and boundaries agreed with stored facts. Unsupported and adversarial questions were declined.
- The database check skipped the ten newest rows to allow outstanding requests to finish. Across 2,048 deliveries spanning 17 cycles it found no missing sequences or captions. 2,044 lines were Granite-generated and four were fallback lines. The independent live sample had 15 of 15 generated and replayed, slowest patch 3,130 ms. Both stored summaries for match 297 contained three verified highlights.

### Resource snapshot

The AWS Free Plan check reported USD 119.53 remaining and plan expiry on 24 March 2027. The VM reported 24 GiB free disk, about 1 GiB available RAM, 37 MB database size and two Redis subscribers. The production UTC counters recorded 2,600.51 neurons for commentary, 13.28 for questions, 5.26 for chat and 55.66 for innings summaries. These are local counters, not account-wide Cloudflare usage. The temporary administrator and temporary SSH rules were removed. Continue checking credits and the live sequence through 31 January.

### Delivery timing and limits

- The three simulator intervals over 3,000 ms in the 2,048-row history ended on #34466 (14,669 ms), #36272 (13,954 ms) and #36470 (12,615 ms). These align with release restarts. A later sample after #36478 through #36583 had a maximum of 2,504 ms. The single writer pauses during replacement. Avoid changes during judging.
- Before deployment, a public 50-client run had three late receipts in 3,600, all on #36409. Median 98 ms, p99 384 ms, maximum upper estimate 1,924 ms. After deployment, the second run exceeded the target and reported 3,602 receipts including two after the measurement window. Its reported maximum was 8,928 ms. The count is invalid for an exact 3,600-receipt comparison. It still demonstrates external timing risk.
- Probe 14a93bb stops recording a socket exactly at the requested sequence. A synthetic test sends extra frames during closure and checks the exact count. A separate 1,250 ms simulated lag still fails the unchanged one-second gate. No receipt within the requested sequence window is dropped.
- Corrected public run from cursor 36594 across 72 live balls, 25 clients per hub, 3,600 receipts. All synchronized in 526 ms. Median 97 ms, p99 229 ms, maximum upper estimate 504 ms, zero late. Replay through #36667 matched HTTP. A successful sample does not guarantee future external delivery times.

## Phase 12 · 23 December 2026 IST

Deployment used the existing AWS Free Plan VM and Workers Free. Runtime revision 96f5cd0 followed b2bd53b. Later commits changed verification and documentation only. Deployment used local archives. No GitHub push.

### Public delivery measurements

Each row measures live receipts after synchronization. Each stream also had to agree with ordered replay and the HTTP log. Reconnect rows requested twelve earlier balls per socket. Receipt times are conservative upper estimates using server clock bounds.

| Build and run | Clients | Live receipts | p99 ms | Worst ms | Above 1 s |
|---|---:|---:|---:|---:|---:|
| Baseline d5bdacc | 50 | 3,000 | 150 | 182 | 0 |
| b2bd53b reconnect | 50 | 3,000 | 213 | 1,032 | 1 |
| b2bd53b reconnect | 100 | 2,000 | 247 | 270 | 0 |
| b2bd53b repeat | 50 | 3,000 | 284 | 635 | 0 |
| 96f5cd0 reconnect | 50 | 1,800 | 261 | 503 | 0 |
| 96f5cd0 reconnect | 100 | 1,200 | 292 | 629 | 0 |
| 96f5cd0 repeat | 50 | 1,800 | 204 | 224 |

The failed estimate was client 24 on hub a at #38762. Another peer received the same ball within 47 ms. The evidence does not isolate a cause. The final 100-client run needed 1,234 ms to synchronize all sockets. Initial connection and replay times are separate from live receipt latency.

The extended judge recomputed 2,048 deliveries across 17 cycle transitions, 82 wides and 52 no-balls. The two release restarts coincided with simulator gaps of 13,948 ms at #38747 and 13,010 ms at #38917. Avoid deployments during judging. The final cross-hub check recovered three balls after #38962. Chromium reloaded offline and recovered #38973–38975. Layout checks covered 320, 390, 768 and 1280 pixels. Voice and push in this browser run were simulated.

On the first release, hub processes reported 92 and 93 MiB RSS and event-loop p99 of 11.4 ms each at 25 and 27 connections. Both subscribed to Redis. In isolated Docker, both hubs delivered three consecutive balls through Redis interruption. After one gateway stopped, a client rejoined via its peer. Tests cover stalled and progressing readers, simultaneous identical reads and retries after database errors.

### AI checks and scope

79 automated checks including AWS preflight, a production build and six PostgreSQL integration suites passed. The deterministic Ask suite exercises 20 prompts with six phrasing variants and four label conditions each. These are 120 input strings and 480 assertions, not 480 live inferences. The live integration caught a refusal for “Who leads in runs?” and now passes. The public judge verified blocked attempts, the sixth-message limit, concurrent duplicate picks and unsupported question refusals. Isolated moderation allowed six benign messages and blocked three abusive ones. This small sample cannot establish population error rates.

The first public wording check caught a refusal of the full twelve-ball question. The corrected API declined before twelve legal deliveries and answered 25 runs at #38969, matching history. The first judge assertion erroneously expected only the total in a reply that also named the window length. The updated assertion checks both numbers.

The initial release generated 80/80 verified Granite lines and replayed every one. Maximum patch delay was 6,137 ms. An overlapping 2,048-caption historical sample spanning releases contained 2,038 generated lines and ten local fallbacks. The historical records lack specific fallback reasons. New writer logs identify the category. A snapshot of 2,877.76 recorded neurons across 23,623 UTC deliveries projects 4,211 per 34,560 deliveries against the 6,500 local commentary cap. Usage is estimated and excludes other applications and separate test databases. AWS Free Plan reported 119.37 USD credits at preflight. No paid resource was added.

The final 40-ball probe after #38966 verified 40 generated lines against the deliveries and replay. It recorded 23 distinct lines, zero consecutive repeats, median delay 804 ms, p95 1,481 ms and maximum 2,455 ms. Repeated wording remains possible for identical facts.

## Phase 13 local verification · 24 December 2026 IST

The production build and all 80 automated checks passed. Chromium tested all four match views at eight widths from 320 through 1440 pixels, reduced motion, guest selection, explicit prediction lock and sign-out. The isolated offline run reopened the scorecard, exercised the score slider and over selection, then recovered #89–91. A separate 320-pixel test compared 74 recovered deliveries, 17 boundaries and two wickets with HTTP history while live play continued past #75.

The public readiness check advanced from #55241 to #55243 on the previous release. Phase 13 deployment needs a renewed AWS login. No cloud resources were added.

## Phase 13 public rollout · 24 December 2026 IST

The initial archive dc41d5b reached the public AWS demo after the session was renewed. The active Free Plan showed 119.06 USD in credits. Both deployments removed the temporary SSH ingress rule. No paid service was added.

| Revision | Clients | Measured live receipts | p99 upper estimate | Maximum upper estimate | Above 1 s |
|---|---:|---:|---:|---:|---:|
| dc41d5b reconnect | 50 | 1,800 | 220 ms | 732 ms | 0 |
| dc41d5b reconnect | 100 | 1,200 | 615 ms | 617 ms | 0 |
| dc41d5b repeat | 50 | 1,800 | 484 ms | 944 ms | 0 |
| 5448474 reconnect | 50 | 1,200 | 526 ms | 640 ms | 0 |

Both Redis hubs participated in each sample. The live windows began after synchronization. The 100-client group took 1,391 ms to join. The final 50 clients synchronized in 627 ms and recovered 600 earlier deliveries. Ordered streams matched HTTP and replay. The estimates account for clock offset. Results apply to the measured windows.

A public Chromium test withheld a frame for 1,800 ms. The original browser took 1,801 ms to confirm the ball despite issuing a history read. The test did not determine why that read failed to recover the ball earlier. Revision 5448474 added a single second read if the same cursor remains outstanding after 220 ms. With the first read deliberately aborted, recovery took 553 ms locally and 398 ms on the deployment. With the normal read, recovery took 459 ms on the deployment. Neither public run committed the delayed copy twice. Two open tabs switched to the updated worker after a browser update check. The offline scorecard reopened successfully.

The extended judge checked 2,048 deliveries, 16 cycle transitions, concurrent predictions, chat limits, supported answers and refusals. Public contract tests exercised authentication, prediction scoring, chat delivery and two 422 responses. All 20 sampled commentary lines were generated and matched replay. Both summaries for match 450 passed three-highlight verification. Chromium checked the signed-in fan flow, four views at eight widths, offline reload, and 156 recovered deliveries with 39 boundaries and 10 wickets. The new tests/browser/insights.browser.mjs check loaded a completed public match in an isolated offline tab and compared 61 slider positions and 20 over breakdowns with stored deliveries. Local checks passed all 80 tests, TypeScript and six isolated integration suites.

A transient HTTP 502 occurred during the first replacement. Simulator gaps were 13,237 ms at #55432 and 14,780 ms at #55560. The 24 most recent intervals through #55589 peaked at 2,501 ms. The single writer still pauses during replacement. Avoid deploying during evaluation. Browser automation simulated speech and push events. Earlier physical Android checks were on a previous release.

The final browser repeat matched 156 recovered rows through #55612, including 34 boundaries and six wickets. Match 451 passed all 61 slider positions and 20 overs with six illegal deliveries. The final offline reload recovered #55642–55645 in order.

## Phase 14 · 24 December 2026 IST

The first public archive was bfe3818. The keyboard signup check caught a focus loss after session replacement. The dialog could restore focus to the outgoing guest controls. Revision 3aa8db3 explicitly records whether the prediction panel opened the dialog and restores focus after React mounts the new panel. The two-tab upgrade test on the first rollout also reopened the updated scorecard offline. Both direct AWS releases passed the Free Plan preflight and removed the temporary SSH rule.

All 80 local checks passed, including the TypeScript project's unit and rendering tests and AWS preflight tests. Type checking, the production build and six isolated integration suites passed. The seeded database check compared 45 scored picks with the 40-row history, including an exact streak crossing the history limit, void entries and a second user's separate statistics.

The initial public judge checked 2,048 deliveries across 16 cycle transitions with 86 wides and 47 no-balls. Concurrent predictions yielded one acceptance and two conflicts. Five blocked messages returned 422 and the sixth was rate limited. The live contract test scored an adjacent bucket at three points. Sixteen commentary lines were generated and matched replay. Two innings summaries passed the highlight checks. Browser checks covered eight widths, offline reload with four recovered balls, 156 missed deliveries with 40 boundaries and seven wickets, and 54 chart positions across 19 overs.

On the initial deployment the 50-socket reconnect run had six late receipts out of 1,800 on #55920. Upper estimates reached 1,362 ms. Both hubs were affected. The 100-socket run had zero late receipts in 1,200 with a worst upper estimate of 737 ms. Cross-hub replay recovered three deliveries. Concurrent public checks were running during this window. There is insufficient evidence to attribute the latency to a specific cause. The browser focus fix does not change WebSocket transport.

On the final public build, a standalone 50-client test recovered 600 missed deliveries and measured 1,500 live receipts. One receipt on #55996 took an estimated 1,735–1,831 ms. The next 50-client window recorded 900 receipts with no misses and an upper maximum of 878 ms. A diagnostic through the public URL from the AWS host measured 600 receipts with an upper maximum of 108 ms. These samples cannot guarantee the one-second target on external networks. The simulator paused for 13,423 ms at #55880 and 12,460 ms at #55981 during the two deployments. The latest 30 intervals through #56064 peaked at 2,502 ms.

The final public keyboard journey selected 6–10 runs, observed four runs and three points in match 455, and showed all-time rank 10 after a simulated leaderboard error and retry. The 320px Chromium accessibility tree exposed score text and slider labels. Skip navigation, dialog focus return, selected state and reduced motion passed. No physical TalkBack session was performed for this release.
The separate 360px fan flow passed signup, both leaderboard scopes, blocked chat, Ask, logout and login.

## Phase 15 · 24 December 2026 IST · d2352ae

Deployed to https://krikbuzz-13-205-161-132.sslip.io on the existing AWS Free Plan server. No new paid resources. Type checking, production build, 83 automated tests and six PostgreSQL integration suites passed. The integration run included live Cloudflare Ask and chat checks.

| Public WebSocket sample | Live receipts | p50 | p99 | Maximum upper estimate | Late |
|---|---:|---:|---:|---:|---:|
| 50 clients reconnecting during the backup service run | 2,000 | 131 ms | 417 ms | 656 ms | 0 |
| 100 reconnecting clients, 50 per hub | 1,600 | 141 ms | 243 ms | 263 ms | 0 |
| 50 clients, 25 per hub, repeat | 1,800 | 97 ms | 295 ms | 428 ms | 0 |

Run scripts/probe.ts with the public origin and 40 --two-hubs --reconnect, 16 --two-hubs --capacity --reconnect, or 36 --two-hubs. Measurements use clock bounds and exclude joining and replay. All clients synchronized in 1,216, 1,693 and 528 ms respectively. The first sample recovered 600 historical receipts. These windows passed the one-second live target. Earlier spikes remain documented above.

- Public history #56351–62394 contained 6,044 consecutive deliveries across 48 cycle changes. The deployment interval at #56398 reached 5,766 ms. After #56407 the maximum was 2,537 ms. Cross-hub reconnect from #62417 replayed three balls before live #62421.
- Public Chromium recap filters matched HTTP history for 155, 44 and 9 entries. After the first history request was deliberately dropped, the delayed #62422 appeared once in 610 ms. All 12 sampled AI captions replayed, with 11 distinct lines and a maximum patch delay of 1,458 ms. Two innings summaries each returned three verified highlights. Public checks also covered fan permissions, duplicate picks, moderation, rate limits and unsupported questions.
- Failure injection ran on the local release stack only. A 12-second write block caused one automatic restart and continuous recovery from #230 through #233. With Redis unavailable both gateways emitted the same leaderboard change at #269. One gateway continued during peer shutdown. A subsequent reconnect replayed four missed deliveries.
- The first isolated production restore verified 56,264 deliveries and their complete JSON prefix. It contained 56,264 captions, 34 picks, 18 messages, 42 users and 531 summaries. The installed service then passed a manual run with a root-owned mode 600 archive of 2,852,270 bytes and a valid checksum. The timer was active with its first scheduled run pending at 21:15 UTC. No production database was overwritten. See README.md for recovery and same-disk limitations.

## Phase 16 · 24 December 2026 IST · 5c2755f

The redesigned match centre and three original Hairline figures shipped to the existing Mumbai host. The preflight reported an active AWS Free Plan with 118.87 USD remaining and expiry on 24 March 2027. No new cloud resource was provisioned. All six services became healthy, the daily backup timer remained active and the per-deployment SSH rule was removed.

- Type checking, the production build and 86 automated tests passed. The explorer unit tests cover illegal deliveries, a chase ending on a wide, innings separation and the last three of up to ten dismissals.
- Both already-open public Chrome tabs moved from shell 2ae38d98e6063b05 to 7f7961f5e2f4dfb7 after an update check. The updated chart reopened offline. The production explorer passed 24 width and mode combinations, pointer and keyboard checks, snapshot stability during live updates and all three offline views. Chrome reported no content-security-policy violations in the explorer.
- Four public match views passed at eight widths. Both innings summaries opened at 320, 390, 768 and 1280 pixels. Keyboard navigation, focus return, reduced motion, guest draft, explicit confirmation and logout passed. A pick for match 517, innings 2, over 5 earned three points for 6–10 against five actual runs. The browser recovered from a simulated failed ranking request.
- Offline reload preserved the scorecard and recovered #63718–63720. Recap filters matched 156 deliveries, 39 boundaries and 13 wickets. A delayed frame appeared once in 339 ms. The live fan journey covered signup, both ranking periods, moderated chat, Ask and login. Chrome simulated voice and push events. This release has no new physical-device result.
- All 10 sampled captions were generated and replayed. Two innings reports returned three verified highlights each. The rolling host sample included 2 local fallbacks among 2,048 captions.

### Delivery measurements

All streams passed order and stored-history checks. Reconnect samples each received 750 joining receipts before the measured live window. A separate gateway handoff replayed three balls from cursor #63749, then advanced through #63753.

| Client location and scenario | Live receipts | Upper estimates above 1 s | Maximum upper estimate |
|---|---:|---:|---:|
| Workstation reconnect during browser tests | 1,200 | 89 | 2,194 ms |
| Workstation reconnect in isolation | 1,500 | 67 | 7,314 ms |
| AWS host through the public hostname | 600 | 0 | 107 ms |
| Workstation live only, no catch-up | 1,000 | 43 | 1,341 ms |

The one-second external target failed. The first live delivery #63837 accounted for 42 of the 43 live-only late estimates. For #63854 the slow peer took at least 1,066 ms while the fastest upper estimate was 38 ms. The initial server snapshot showed a worst arrival of 7 ms per hub before pacing and network delivery. Separate workstation HTTPS health timings ranged from 40 to 231 ms. Neither the host run nor these small HTTP responses establish the end-to-end WebSocket timing on another network. The source of the delay remains unconfirmed.

## Shared-link WebSocket experiments · 24 December 2026 IST

The workstation baseline at #64031 measured 800 live receipts after reconnect. One receipt exceeded the target, with an upper estimate of 1,054 ms. Another client received that ball within 36 ms. The earlier Phase 16 failures remain recorded above.

Commit 0f1a2b4 included small-window compression for compatible clients, pacing for secondary events and fewer redundant heartbeat probes. The local loopback fixture measured approximately 1.1 KB with compression and 5.4 KB without it for an upgrade, 12 replayed balls, sync and one live ball. Public latency was still inconsistent. Commit 648d47b widened the gap between scheduled sends on a balanced shared address to 5 ms. These sequential windows share an origin and workstation, but do not control for changing network conditions.

| Deployment | Workload | Live receipts | p50 | p99 | Worst upper bound | Above 1 s |
|---|---|---:|---:|---:|---:|---:|
| 0f1a2b4 | Compressed reconnect | 800 | 140 ms | 877 ms | 2,521 ms | 6 |
| 0f1a2b4 | Plain | 800 | 151 ms | 471 ms | 490 ms | 0 |
| 0f1a2b4 | Compressed | 1,200 | 140 ms | 796 ms | 3,702 ms | 6 |
| 648d47b | Compressed reconnect | 800 | 177 ms | 402 ms | 455 ms | 0 |
| 648d47b | Plain | 800 | 195 ms | 537 ms | 587 ms | 0 |
| 648d47b | Compressed | 1,200 | 168 ms | 358 ms | 493 ms | 0 |
| 648d47b | Sustained compressed reconnect | 3,000 | 174 ms | 607 ms | 1,311 ms | 1 |

The sole miss in the sustained run was #64451 on hub B, client 35, with an estimated 1,278–1,311 ms while the fastest upper estimate for the same ball was 33 ms. Results include every sampled live receipt after joining. The joining periods took 3.2 to 4.1 seconds on this version. Joining and historical replay remain outside the live measurement.

### Follow-up on the same public URL

We tried two extra pings for unacknowledged deliveries. The repeat did not establish a benefit. Release e7ac6dc restored the lower-traffic schedule and matches the application code of 648d47b. The tests below used 50 Windows clients with 25 on each hub.

| Deployment | Workload | Live receipts | p50 | p99 | Worst upper bound | Above 1 s |
|---|---|---:|---:|---:|---:|---:|
| 504e4b4 | Sustained compressed reconnect | 3,000 | 196 ms | 964 ms | 4,999 ms | 27 |
| 504e4b4 | Plain | 800 | 212 ms | 1,156 ms | 1,260 ms | 25 |
| 504e4b4 | Compressed | 1,200 | 177 ms | 741 ms | 844 ms | 0 |
| e7ac6dc | Compressed reconnect | 800 | 195 ms | 1,431 ms | 2,458 ms | 18 |
| e7ac6dc | Plain | 800 | 207 ms | 798 ms | 1,243 ms | 1 |
| e7ac6dc | Compressed | 1,200 | 199 ms | 1,830 ms | 2,454 ms | 50 |
| e7ac6dc | Sustained compressed reconnect | 3,000 | 173 ms | 455 ms | 626 ms | 0 |

All 50 Windows clients were late together on #64662. At #64727 both gateways reported a worst arrival of 13 ms since startup. This measures arrival at the gateway and excludes outbound scheduling, transmission and client processing. A separate 50-client check from the AWS host through the public URL passed all 600 receipts with a maximum of 254 ms. It overlapped part of the sustained external run. These observations cannot isolate the cause of the earlier delay.

The Windows repeat measured 69 late out of 5,800 live receipts. Joining took 3.4 to 5.8 seconds. Sequence and stored replay comparisons passed. Separate public checks recovered three missed balls across gateways, and Chrome recovered a delayed ball in 394 ms with zero duplicate commits. Offline reload and scorecard checks passed at 320, 390, 768 and 1280 px. Browser recovery does not count toward the raw WebSocket latency result.

Run `node scripts/latency-suite.mjs https://krikbuzz-13-205-161-132.sslip.io` to repeat the four windows in order. Each uses fresh sockets and compares replay with persisted history. Any failed window or four-minute window timeout fails the suite, even if later windows pass.

A Linux container on the same workstation repeated the suite against e7ac6dc. This changes the client environment while sharing the external connection.

| Workload | Live receipts | p50 | p99 | Worst upper bound | Above 1 s |
|---|---:|---:|---:|---:|---:|
| Compressed reconnect | 800 | 182 ms | 543 ms | 856 ms | 0 |
| Plain | 800 | 207 ms | 1,128 ms | 1,188 ms | 32 |
| Compressed | 1,200 | 180 ms | 1,282 ms | 1,906 ms | 51 |
| Sustained compressed reconnect | 3,000 | 178 ms | 431 ms | 954 ms | 0 |

The suite exited 1 as required. Both platforms passed sequence and replay checks. Across these two four-window repeats, 131 of 152 late upper estimates fell on the first live ball after all clients synchronized (53 on Windows and 78 on Linux). The probe now reports this breakdown and still fails on a single late receipt. Both long reconnect runs passed, but the one-second external target remains open. A repeat on a separate access network with concurrent gateway send timestamps would help distinguish gateway queueing from shared link delays.

## First live ball investigation · 24 December 2026 IST

The earlier miss burst did not reproduce in the fresh Windows baseline. Before deployment all four windows passed (5,800 receipts, maxima 352/585/549/422 ms). The 50 clients synchronized in 402–615 ms, already much faster than the previous 3.4–5.8 seconds. Network conditions varied. A before/after comparison cannot attribute this change to the software.

Release e38339a groups asynchronous compressed replay writes for up to one 8 ms timer interval on the gateway. The timer starts once per joining socket and does not wait on acknowledgements. Message boundaries and replay order are unchanged. A loopback test with 12 balls and 15 captions observed 29 TCP reads through sync before batching and two afterward, with the same 1,428 bytes including upgrade and the first live frame. Read counts depend on the OS and scheduling. This is evidence of less fragmentation in the fixture, not a public latency guarantee.

The internal readiness response keeps the most recent 180 active sequences per gateway. Each sample contains expected peers at broadcast, completed and failed writes, and latest successful local completion in milliseconds from generation. Counts can differ if a peer leaves during pacing. This measures the Node socket write to the proxy. It cannot measure subsequent TLS delivery or the receiving device.

| External client | Workload | Receipts | First ball worst | p99 | Worst | Late |
|---|---|---:|---:|---:|---:|---:|
| Windows | Compressed reconnect | 800 | 303 ms | 344 ms | 392 ms | 0 |
| Windows | Plain | 800 | 287 ms | 321 ms | 370 ms | 0 |
| Windows | Compressed | 1,200 | 326 ms | 302 ms | 1,353 ms | 1 |
| Windows | Sustained compressed reconnect | 3,000 | 287 ms | 289 ms | 378 ms | 0 |
| Linux | Compressed reconnect | 800 | 283 ms | 413 ms | 423 ms | 0 |
| Linux | Plain | 800 | 285 ms | 288 ms | 366 ms | 0 |
| Linux | Compressed | 1,200 | 282 ms | 401 ms | 406 ms | 0 |
| Linux | Sustained compressed reconnect | 3,000 | 288 ms | 318 ms | 538 ms | 0 |
| Singapore | Sustained compressed reconnect | 3,000 | 331 ms | 331 ms | 338 ms | 0 |

Across nine completed windows, 450/450 first live receipts and 14,599/14,600 total live receipts met the limit. Windows and Linux share the workstation link. Singapore used a separate AWS region with 25 clients per hub. The first Singapore attempt timed out awaiting console output and yielded no verdict. Commit 535ef51 separated the boot and test deadlines and required compressed reconnect and both gateways. Both temporary instances and security groups were removed. The two Singapore runs consumed Free Plan credits. The successful run overlapped part of the Linux workload. Joining took 454–1,169 ms on Windows, 261–896 ms on Linux and 4,476 ms in Singapore. First live means the next sequence after all clients synchronize. Joining and historical replay are measured separately.

The Windows suite failed on #66493. Client 47 on B measured 1,317–1,353 ms while the fastest peer measured at most 37 ms. All 25 writes on A finished within 242 ms and all 25 on B within 247 ms. The additional delay was downstream of the gateway write, with insufficient evidence to distinguish proxy buffering, transport loss or client delay. All eight workstation first-ball sequences had their last gateway write complete within 257 ms. The independent regional run passed, but repeated sub-second delivery for every ball remains unproven.

TypeScript and all 89 tests passed. Public replay checks matched storage and recovered three missed deliveries across A and B. Chrome recovered a delayed delivery in 357 ms without a duplicate and passed offline reload at 320, 390, 768 and 1280 px. Browser fallback is excluded from every socket timing above.

## Sparse TCP retry verification · 24 December 2026 IST

The pre-change proxy had 1,185 retransmitted segments and 112 TCP timeouts across all traffic since startup. The new Windows baseline passed 5,800/5,800 with a 604 ms maximum. It did not reproduce the prior isolated miss. To test retry delays directly, the isolated Linux loopback fixture dropped all traffic for 650 ms. Default TCP backoff produced three late receipts among 50 clients with a maximum of 1,489 ms. Linear retries reduced the maximum to 860 ms. Three strict repetitions covering 0/250/450/650 ms interruptions passed all 600 receipts, peaking at 862/859/858 ms across runs. The experiment with a 120 ms minimum timeout peaked at 778 ms, but the default 200 ms minimum already passed with linear retries. We kept the default minimum.

Release 2b37bb6 changed only the edge container's retry policy. Live diagnostics confirmed the setting was 1. The controlled experiment supports this mitigation but cannot establish the historical cause of #66493.

| Public link, 50 clients per window | Receipts | First live max | p99 | Overall max | Late |
|---|---:|---:|---:|---:|---:|
| Windows compressed reconnect | 800 | 297 ms | 299 ms | 547 ms | 0 |
| Windows plain | 800 | 298 ms | 299 ms | 302 ms | 0 |
| Windows compressed | 1,200 | 289 ms | 346 ms | 357 ms | 0 |
| Windows sustained reconnect | 3,000 | 296 ms | 334 ms | 396 ms | 0 |
| Singapore sustained reconnect | 3,000 | 330 ms | 330 ms | 339 ms | 0 |
| Linux compressed reconnect | 800 | 294 ms | 523 ms | 526 ms | 0 |
| Linux plain | 800 | 318 ms | 292 ms | 321 ms | 0 |
| Linux compressed | 1,200 | 292 ms | 324 ms | 505 ms | 0 |
| Linux sustained reconnect | 3,000 | 293 ms | 311 ms | 546 ms | 0 |

All 14,600 live receipts (including 450 first-ball receipts) passed the unchanged clock-adjusted one-second limit. Each window also compared streams, ordered replay and stored history. Windows and Linux share a workstation link. Singapore used temporary AWS Free Plan credits and overlapped Windows, including sequences 67792–67829 with both 50-client sustained tests active. The launcher confirmed removal of its instance and security group. Joining and replay remain separate from live timing. All clients synchronized in 260–999 ms on Windows, 459–773 ms on Linux and 4,074 ms in Singapore.

All 89 tests and TypeScript checks passed. Separate public recovery checks replayed three deliveries after a disconnect and three across B to A at cursor 67994. These are measurements under the tested conditions. They cannot guarantee a deadline during arbitrary network disruption.
## Phase 17 · 24 December 2026 IST · dfbe25e

The public match centre now includes frozen calculation trails, deterministic catch-up highlights and all-time prediction range performance with the latest five scored picks. All six services became healthy after the release. The later commits cover tests, the offline evaluation dashboard and documentation only.

- Type checking and the production build passed. The 92 automated tests passed after restoring an explicit polite live-region attribute. Five isolated PostgreSQL integration suites passed, including real Cloudflare Ask and moderation. The prediction fixture has 45 scored results, 44 exact and one adjacent, worth 443 points. The visible history contains 40 records.
- The [AI evaluation](../benchmarks/QUALITY.md) shows 48/48 correct final decisions and 46/48 correct raw labels. Both wrong labels were for unsupported questions. A first run aborted on timeout and is excluded from this completed sample. The updated runner records single timeouts and stops after repeated missing usage reports. The 11.07-neuron estimate is for the completed sample alone. The production snapshot contained one local fallback among 2,048 recent lines.
- All 32 live captions starting after #68776 passed the factual and AI-source checks, including replay. Median patch time was 793 ms, p95 2,366 ms and maximum 2,766 ms. Two stored innings reports from Granite passed the three-highlight checks. The independent public top-score check found Tara Shah on 8 at #68770. That answer was labeled local. The calculation remained fixed through later questions. The benchmark and deployment are separate measurements.
- Chrome confirmed all-time and recent points after a 6–10 pick earned 10 points on 10 actual runs. The production recap matched 155 deliveries, 36 boundaries and eight wickets against HTTP. Screen-reader announcements and visible answers matched after correcting an ambiguous test locator. Keyboard checks, four views across eight widths, 24 explorer layouts, offline reload, simulated speech and push, and the fan journey passed. Delayed delivery recovery committed once in 308 ms. Voice and push were simulated, with no new physical-device test.
- A fresh preview first rejected a second simulator through its writer lock. An isolated preview started correctly. Its recap fixture needed 32 deliveries and passed once enough history existed. The production judge checked 512 balls, 22 wides, nine no-balls and four cycle changes. Concurrent duplicate picks, chat blocks, rate limiting, unsupported requests and injection refusals passed. A 4,147 ms interval at #68761 coincided with replacing the simulator during deployment.
- Both reconnect probes recovered three missed deliveries, including a switch from B to A after #68862. The initial 50-client reconnect window had one late receipt among 1,200 at #68850, with an upper estimate of 1,073 ms. The latest gateway write for that sequence completed in 268 ms. The strict assertion failed. A separate four-window run follows.
| External 50-client repeat | Receipts | First live max | p99 | Worst upper bound | Late |
|---|---:|---:|---:|---:|---:|
| Compressed reconnect | 800 | 302 ms | 440 ms | 444 ms | 0 |
| Plain | 800 | 305 ms | 307 ms | 356 ms | 0 |
| Compressed | 1,200 | 308 ms | 310 ms | 1,350 ms | 3 |
| Sustained compressed reconnect | 3,000 | 313 ms | 440 ms | 1,383 ms | 1 |

The repeat failed on three receipts for #68924 and one for #68949. All five windows combined passed ordered replay and storage checks. All 250 first live receipts passed, but only 6,995 of 7,000 live receipts met the one-second limit. The earlier passing release does not override this failure. The subsequent interval check from #68761 through #68999 found zero intervals over three seconds and a maximum of 2,509 ms. No transport policy changed in Phase 17.
## Edge retry floor · 24 December 2026 IST · e098242

Phase 17 had five late receipts among 7,000. A new baseline before this release passed 1,200/1,200 at a maximum of 550 ms. The variation on the unchanged link means the historical cause is uncertain. To isolate retransmission timing we added an 810 ms complete packet interruption to the disposable local test. The delayed mode adds 20 ms each way even while establishing connections. The table reports the slowest receipt of 50 in the 810 ms case. All configurations kept thin-stream linear timeouts enabled.

| Minimum retry | Loopback | With 40 ms round trip added |
|---|---:|---:|
| 200 ms | 1,017 ms | 1,081 ms |
| 140 ms | 954 ms | 1,020 ms |
| 120 ms | 945 ms | 1,002 ms |
| 100 ms | 1,021–1,026 ms | 976–984 ms |
| 115 ms | 935 ms | 1,001 ms |
| 112 ms | 932 ms | 985 ms |

Six further strict runs at 112 ms passed 1,500/1,500 receipts across 0/250/450/650/810 ms outages. Worst times were 932/934/935 ms on loopback and 992/994/995 ms with delay. These trials are specific to the fixture and have little margin at the longest outage. The edge setting was confirmed on the running container after release. No changes to the application payload, simulator, thresholds or measurement start were made. Type checking and all 92 automated tests passed.

| Public 50-client window | Live receipts | First live max | p99 | Worst upper estimate | Late |
|---|---:|---:|---:|---:|---:|
| Windows compressed reconnect | 800 | 294 ms | 442 ms | 702 ms | 0 |
| Windows plain | 800 | 289 ms | 289 ms | 292 ms | 0 |
| Windows compressed | 1,200 | 173 ms | 356 ms | 421 ms | 0 |
| Windows sustained reconnect | 3,000 | 301 ms | 380 ms | 415 ms | 0 |
| Singapore sustained reconnect | 3,000 | 331 ms | 331 ms | 339 ms | 0 |
| Linux compressed reconnect | 800 | 290 ms | 290 ms | 334 ms | 0 |
| Linux plain | 800 | 288 ms | 288 ms | 738 ms | 0 |
| Linux compressed | 1,200 | 359 ms | 306 ms | 359 ms | 0 |
| Linux sustained reconnect | 3,000 | 292 ms | 817 ms | 829 ms | 0 |
| Windows 120-ball reconnect | 6,000 | 301 ms | 375 ms | 472 ms | 0 |

All ten post-release windows passed the one-second check for 20,600/20,600 receipts, including all 500 first live receipts. Each compared ordered live streams against replay and stored HTTP history. The extra five-minute window used `node scripts/probe.ts https://krikbuzz-13-205-161-132.sslip.io 120 --two-hubs --require-compression --reconnect`. Sequence numbers 72078–72130 were measured simultaneously by two groups of 50 in the Windows and Singapore sustained windows. Linux and Windows share a workstation connection. The independent Singapore probe used AWS Free Plan credits and its temporary resources were removed.

Synchronization took 258–1,131 ms on Windows, 289–1,039 ms on Linux and 4,324 ms in Singapore. This includes any initial history and is separate from the live deadline. Public intervals from #72017 through #72397 peaked at 2,503 ms. Separate reconnect and A-to-B handoff checks recovered three missed balls each. At final verification both Redis subscriptions were up. The edge reported 1,943 retransmitted segments, 223 timeouts, one spurious retry timeout and one timeout abort across all traffic since restart. No measured client failed. The aggregate counters cannot attribute individual events to a connection or prove loss-free operation. The successful windows do not guarantee latency over an arbitrary network.
## Phase 18

24 December 2026 IST · [Verification guide](verification.md)

**Before deployment** — On the public site, Lighthouse measured 99 performance and 98 accessibility with a heading-order finding. FCP was 1,363 ms, LCP 1,963 ms, TBT 7 ms and CLS 0.0334. A separate throttled mobile interaction run recorded LCP 3,552 ms, connected at 4,012 ms, CLS 0.0707 and slowest interaction 120 ms. Desktop measured 1,168 ms, 1,508 ms, 0.0318 and 48 ms respectively.

Both public reports for cycle 600 passed the three-highlight test. All 12 sampled captions were generated and replayed. The maximum patch delay was 2,535 ms. The baseline reconnect test split 50 clients evenly and delivered 1,200 timed receipts with p99 349 ms and maximum upper bound 382 ms.

**Private rehearsal** — TypeScript and 95 tests passed. All five database integration suites passed after fixing a race in the chat test. The database had the sixth message before both paced sockets had received it. The test now allows up to one second for arrival and still checks exact order. The isolated HTTPS stack passed readiness, fan verification and 400 timed receipts across 50 sockets (maximum 255 ms). The strict summary probe correctly failed on scorecard-only results with commentary disabled. The browser must use the edge in this setup because the API alone does not route sockets.

Local axe checks found no violations across ten view/width combinations after repairing heading order. Automated contrast checks were incomplete for some backgrounds. Local HTTPS interaction checks observed one compact snapshot per cold visit. The registry audit reported zero known advisories across 188 dependencies at review time. These checks do not certify full accessibility or security.
### Public deployment of 0f7117d

The AWS Free Plan check showed USD 118.87 remaining before release. The existing Mumbai host was updated in place. No infrastructure was added. All six services reported healthy. Two Chrome tabs already controlled by the previous worker switched to shell a447019efb26a2b7 after an update check. Both displayed the new chart, and the offline reload succeeded.

The live admin test verified login, simulation and session revocation. The temporary administrator and SSH rule were removed. A database sample of 2,048 deliveries across 18 cycles, excluding the newest ten, had no gaps or missing captions. It included 2,046 generated captions and two fallback lines. The separate live check passed 12 of 12 generated lines with replay, maximum patch delay 2,948 ms. Reports for cycle 602 innings one and cycle 601 innings two passed all three highlight checks. The public API test rejected both controlled abusive inputs with 422. The browser awarded three points for predicting 6-10 against 17 actual runs in cycle 602.

| Mobile Lighthouse | Before | After |
|---|---:|---:|
| Performance / accessibility | 99 / 98 | 100 / 100 |
| First contentful paint | 1,363 ms | 775 ms |
| Largest contentful paint | 1,963 ms | 1,508 ms |
| Speed index | 1,363 ms | 886 ms |
| Total blocking time | 7 ms | 27 ms |
| Layout shift | 0.0334 | 0.0323 |
| Total byte weight | 186,367 | 187,754 |

One Lighthouse run per version. Blocking time and transferred bytes increased in this sample. Match state and network conditions vary. In three separate cold interaction tests the browser requested a single compact snapshot per visit (4,298–4,552 bytes transferred). Results below are ranges across those tests.

| View | Connected | Largest contentful paint | Layout shift | Slowest interaction |
|---|---:|---:|---:|---:|
| Throttled mobile | 1,885–2,057 ms | 1,764–1,840 ms | 0.0393–0.0576 | 104–152 ms |
| Desktop | 462–2,208 ms | 368–1,956 ms | 0.0185–0.0252 | 40–48 ms |

Keyboard, focus, reduced motion and four views at eight widths passed. Axe reported zero violations across ten combinations. For incomplete contrast checks, seven solid foreground/background pairs from src/client/studio.css were checked separately using relative luminance. Primary, muted and accent on paper measured 13.21, 5.57 and 7.28 to one. White on ink measured 14.48, the match label and lime on the hero base measured 9.17 and 13.02, and small player text on its panel measured 8.20. Gradients, live animation frames, screen-reader announcements and real-device permissions still need human review.
The first full public suite passed 21 of 22 steps. All four timing windows delivered and replayed correctly, but two later receipts in the 24-ball compressed window had upper bounds above 1,000 ms (maximum 1,024 ms). The 60-ball reconnect window subsequently passed with a maximum of 655 ms. The runner truncated earlier per-receipt diagnostics, so the precise cause cannot be inferred. This remains a failed run. Subsequent runs retain the full timing log.
### Full repeat with runner 5ac6734

All 22 checks passed on the same deployed application (0f7117d). The change between runs preserved diagnostics and did not change transport settings, thresholds or the start of measurement. The first failure remains unresolved. This repeat demonstrates an on-time sample, without guaranteeing every network path will meet the deadline.

| 50-client window | Timed receipts | First live max | p99 | Maximum upper bound | Late |
|---|---:|---:|---:|---:|---:|
| 16 balls, compressed reconnect | 800 | 297 ms | 359 ms | 424 ms | 0 |
| 16 balls, plain | 800 | 295 ms | 294 ms | 300 ms | 0 |
| 24 balls, compressed | 1,200 | 298 ms | 297 ms | 321 ms | 0 |
| 60 balls, compressed reconnect | 3,000 | 297 ms | 297 ms | 409 ms | 0 |

All 5,800 timed receipts matched, with replay compared against HTTP history. Lighthouse repeated at 100 performance and 100 accessibility, LCP 1,838 ms, TBT 42 ms and CLS 0.0050. The second caption sample generated and replayed 12 of 12, with median patch delay 1,043 ms and maximum 16,100 ms. Fans saw the corresponding balls before these asynchronous patches. No missing commentary was observed in either live sample.

The final suite included 96 automated tests. The initial offline redacted history scan covered 231 commits with no matches. The AWS and GitHub workflows remain separate. This deployment did not publish the local commits.
## Interactive scorecard, live questions and speech · 24 December 2026

The Mumbai server runs c40130e. Two existing Chrome tabs adopted the new worker and the updated scorecard reopened offline. Type checking and 98 tests passed. Codex assisted with the components, grounded intent mapping, verification and documentation.

- Chrome checked 61 legal-ball positions, 20 overs and eight illegal deliveries against match 610. Mouse preview, pin, return to latest, keyboard slider and offline checks passed. Four views across eight widths had no horizontal overflow. Axe reported no violations in the sampled views. Some contrast checks remained inconclusive. One mobile Lighthouse run measured 99 performance and 100 accessibility with a 1,929 ms LCP.
- The four live example answers were checked against stored history. At #75428 Rashi Iyer was on strike with Anika Paul. At #75429 Delhi needed 23 from two balls, Zoya Mir was bowling and 21 of 58 legal deliveries were dots (36%). Private checks also covered the first innings before a target was known.
- To repeat the API check, run `node scripts/live-questions.ts https://krikbuzz-13-205-161-132.sslip.io` as the operator. It creates one test fan, consumes four questions and signs out. The test fan remains in storage.
- Simulated recognition covered a single initial word, revised partial transcripts, an unexpected end during a pause, continuation, Done, automatic stop, permission denial, editing and no automatic request. A fresh real-microphone test is still needed. Browser recognition quality and availability depend on the device and speech service.
- Follow-up on 25 December 2026. The saved 24-ball reconnect test split 50 compressed connections evenly between the two hubs. Initial synchronization took 1,543 ms for the group, including 650 replay receipts. All 1,200 live receipts passed, with first-ball maximum 289 ms, p99 315 ms and worst upper bound 602 ms. The earlier session ended without a retrievable result.
## Phase 19

25 December 2026 IST · Deployed application e3941fa · Verification runner 577f2e0

**Conversational analyst** — The existing AWS Mumbai host received the updated app. All six services were healthy, the temporary SSH rule was removed, and two open guest tabs adopted the new worker and reopened the chart offline. The AWS Free Plan check showed USD 118.34 in remaining credits with 24 March 2027 expiry. No additional server or paid model was added.

At #88165 the public API identified Asha Rao on 50 off 29. The follow-ups returned two sixes, a 172.41 strike rate, Diya Sen on 39 in second place and 32 of 50 runs from boundaries (64.0%). They preserved the original delivery number. A separate current score question advanced to #88166. Switching sides then gave Mumbai 64/104 and Delhi 16/26 in boundary runs. Both round to 61.5%. The test verified both numerators and totals independently. A guest could not reuse the fan context. A future prediction was refused. The synthetic fan session was revoked.

See [analyst evaluation](../benchmarks/ANALYST.md) for the 270-question benchmark, its limitations, the raw model failures and the revised prompt. At 02:54 UTC, the application's daily counters reported approximately 33.10 neurons for Ask, 486.04 for commentary, 18.29 for summaries and 0.24 for chat. They exclude private tests and other account usage. The free allowance is shared. Account-wide billing must be checked separately.

**Public suite** — 24 of 25 checks passed, including TypeScript, 108 tests, analyst API and browser flows, authentication, prediction settlement, moderation, commentary, summaries, both Redis hubs, replay, layout, accessibility and offline reload. Voice and push were simulated. One Lighthouse run measured performance 98, accessibility 100 and LCP 1,922 ms. Automated contrast review has limits. Real-device verification after these changes remains separate.

The first full timing run failed the strict one-second check. All four windows passed ordering and replay. The maximum upper bounds were 1,391 / 692 / 615 / 1,244 ms in order. Two clients were late on #88275 and four on #88349. All 200 first live receipts passed. For #88275 the two gateways completed all 52 writes to the proxy within 269 ms. For #88349 all 52 completed within 267 ms. The number of gateway sockets includes other connections. A write completion cannot establish how long a receipt took past the proxy. No change was made to transport settings, thresholds or the timing boundary.
The separate four-window repeat on the same deployment passed all 5,800 client receipts across 50 clients. Maximum upper bounds were 683 / 396 / 440 / 712 ms. The slowest first live receipt measured 522 ms. The repeat confirms a clean run while the intermittent delays in the first run remain unexplained.
## Phase 20

25 December 2026. The public suite started at 03:19 UTC using d5211ea on the workstation against the existing Phase 19 deployment. **24 of 25 steps passed in the combined run.** The offline browser printed its success data but Docker timed out across an interruption of roughly four hours. A separate clean run passed offline reload, simulated speech, denied permission, push events and ordered recovery of #94841–94844. This was browser simulation, not a fresh physical phone check. Lighthouse measured 100 performance, 100 accessibility and 1,655 ms LCP once.

| 50-client window | Live deliveries | Receipts | p99 | Worst upper bound |
| --- | --- | ---: | ---: | ---: |
| Compressed reconnect | 94707–94722 | 800 | 282 ms | 305 ms |
| Plain | 94725–94740 | 800 | 290 ms | 338 ms |
| Compressed | 94743–94766 | 1,200 | 408 ms | 486 ms |
| Compressed reconnect | 94769–94828 | 3,000 | 368 ms | 734 ms |

All 5,800 timed receipts passed. The first live receipt per client stayed within 296 ms across all four windows. Replay and ordering passed. The intermittent Phase 19 delay was not reproduced. The AWS session expired before a corresponding gateway snapshot could be captured. No transport setting was changed.

The existing backup timer was active. A manual service run completed its isolated restore and comparison and the 4,496,958-byte dump passed its checksum with root-only mode 0600. The host reported 23 GB free. Redis reported two subscribers. Admin simulation and logout passed and the temporary account was deleted. The audited 2,048 deliveries across 18 cycles had no gaps and all had generated captions. These are point-in-time observations.

**Local candidate** — d096f78 corrects the distinction between best and highest economy, persists runner-up and ranking direction across team switches and fixes singular ball labels. Verified with 112 tests including the gateway audit tests at 158fd0e, 810 offline analyst decisions and the isolated PostgreSQL Ask integration with Workers AI. A second local writer was refused as designed. A fresh disposable database passed independent conversation checks including both economy rankings. The offline rehearsal at 93ee33c passed in Chromium at 320 and 1280 pixels. The candidate was subsequently deployed and checked below.
## Phase 20 production

25 December 2026 IST. Deployed edb629f and then 0f2beed on the existing Mumbai host. Both releases passed the service health checks. Temporary access rules were removed. No additional infrastructure was provisioned. The AWS Free Plan check before deployment showed USD 118.12 in credits and expiry on 24 March 2027. Continued availability depends on actual usage.

**First deployment.** The suite passed 24/25 steps. All 5,800 live receipts passed with an 800 ms maximum upper bound. The separate delayed-frame browser test took 1,503 ms. Holding the initial score response for 1,200 ms reproduced a 1,609 ms wait before the history request and 1,742 ms total to confirm the ball. The initial delay was a reproducible cause, although the original sample did not log request start time. The admin success and revocation checks passed, the disposable admin was removed and the backup service verified a 4,931,072-byte archive by isolated restore and checksum. The service timer remained active.

**Corrected deployment.** At 0f2beed the slow-start case took 421 ms (#97986). Adding a failed first history request took 661 ms (#98012). The normal delayed-frame challenge took 447 ms (#98167). Each cursor advanced once. The opt-in sync timestamp improves the browser's estimate without changing the required WebSocket URL or the raw timing test.

The corrected release passed 24/25 steps including 113 unit and regression tests, 810 offline analyst evaluations, API roles, settlement, moderation, both gateways, ordered recovery, 12 generated captions, innings highlights, browser checks and offline reload. Speech and push were simulated. Lighthouse measured 100 performance and 100 accessibility with LCP 1,665 ms on one run. At #98031 highest economy was 20.00 for Nia Jain and the follow-up restricted to Delhi correctly selected Anika Paul at 11.00. Team runner-up checks also matched independent ledger calculations.

| Final external window | Receipts | p99 | Worst upper bound | Maximum gateway write | Late |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compressed reconnect | 800 | 287 ms | 290 ms | 260 ms | 0 |
| Plain | 800 | 341 ms | 364 ms | 259 ms | 0 |
| Compressed | 1,200 | 291 ms | 533 ms | 260 ms | 0 |
| Compressed reconnect | 3,000 | 1,414 ms | 1,575 ms | 259 ms | 50 |

The strict timing step failed. All 50 late receipts were for #98293. Both gateways recorded complete writes for all measured sequences. For that ball their maxima were 244 and 259 ms. The client event loop peaked below 40 ms in that window. The measurement cannot locate the stall past the gateway. All 200 first live receipts passed. No sequences were missing.

A subsequent comparison through the public URL used 50 clients on the existing server (#98331–98342, 600 receipts, maximum 260 ms) and 50 on the workstation using the standard URL with replay (#98336–98359, 1,200 receipts, maximum 474 ms). They overlapped for seven deliveries. Neither reproduced the stall. The intermittent end-to-end risk remains open.
## WebSocket follow-up

25 December 2026 IST. The two-location test used 50 clients on the existing VM through the public URL and 50 on the workstation. It sent the standard matchId and since parameters. Each path checked stored HTTP history and replay. The pre-change run overlapped on 60 live deliveries (#98483–98542). The server group peaked at 267 ms. On #98521 the server maximum was 252 ms, while one workstation client had a 969–1,030 ms interval. Its upper bound failed the strict check. The exact latency inside the interval is uncertain.

The first change (da515f4) reduced the final scheduled slot from 245 to 147 ms for 25 healthy peers per gateway. The two-location comparison passed with 60 shared deliveries (#98596–98655). The workstation median changed from 172 to 135 ms and the maximum was 356 ms. A separate full suite failed one of 5,800 timed receipts. Client 43 on hub B received #98922 in an estimated 2,380–2,419 ms. Its gateway finished writes by 151 ms. Another client saw the ball by 40 ms.

Release a60a9e9 added one last conditional Ping while keeping the socket payload, delivery order, clock bounds and deadline unchanged. An isolated, warmed 50-client network with 20 ms delay per direction passed simulated interruptions of 0, 250, 450, 650 and 810 ms. Worst receipts respectively measured 168, 378, 637, 837 and 998 ms. These are observations from a controlled fixture.

**Public release suite** — All 25 checks passed on a60a9e9, including TypeScript, 116 automated tests, the analyst benchmark, authenticated flows, ordered replay, browser recovery and simulated offline features. All 200 first live receipts were within 297 ms. Joining and replay traffic are separate from the 5,800 timed live receipts. Gateway records matched every measured sequence with no missing or failed writes. These completion times measure the local socket to the proxy.

| External clients | Sequences | Receipts | Median | p99 | Worst upper bound | Gateway maximum |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 50 compressed with reconnect | 99130–99145 | 800 | 124 ms | 307 ms | 337 ms | 258 ms |
| 50 uncompressed | 99149–99164 | 800 | 145 ms | 290 ms | 973 ms | 259 ms |
| 50 compressed | 99167–99190 | 1,200 | 157 ms | 395 ms | 878 ms | 260 ms |
| 50 compressed with reconnect | 99193–99252 | 3,000 | 141 ms | 393 ms | 722 ms | 260 ms |

**Independent comparison on the same release.** Overlapping deliveries #99273–99332 used 50 clients per location. All 3,200 server-side receipts passed (252 ms maximum). The workstation recorded 2,997/3,000 within the strict limit (142 ms median, 611 ms p99). One client per affected delivery exceeded the limit.

| Delivery | External client | Estimated interval | Fastest external peer | Server group maximum |
| --- | --- | ---: | ---: | ---: |
| 99279 | B / 35 | 951–1,017 ms | 35 ms | 161 ms |
| 99292 | B / 1 | 1,649–1,715 ms | 40 ms | 155 ms |
| 99331 | B / 1 | 1,063–1,129 ms | 56 ms | 154 ms |

The unrounded clock is uncertain. The upper bound decides every pass. All sequences and stored history matched. Two misses exceed a second even using the lower estimate. The release passed 8,797/8,800 external live receipts across these runs. It did not achieve consistent sub-second delivery. This comparison narrows the investigation to individual connections on the external path. It does not identify a specific network hop or prove either change prevented a stall. Further investigation would benefit from time-correlated TCP retransmission evidence at both ends of affected connections. No paid service or separate VM was added.
## Phase 21

25 December 2026 IST. The live release remained a60a9e9. No application update, service restart, new infrastructure or recurring monitor was introduced. The public suite used synthetic accounts, predictions and moderated chat. The operator inspection used temporary IP-restricted access and removed its rule.

### Public judge simulation

All 25 steps passed. The runner started at 10:42 UTC from 944a676, before the eight new local tests were added. It ran 116 tests and 810 offline decisions over 270 analyst questions. Live checks covered authentication, permission denial, score reconstruction, concurrent picks, scoring, chat blocking, private conversations, generated captions (12/12), summaries, Redis handoff, browser accessibility and offline recovery. A reconnect replayed three deliveries from cursor 99654. The browser confirmed the deliberately delayed #99739 in 357 ms once. Lighthouse measured 100 performance, 100 accessibility and 1,680 ms LCP on one mobile run. Voice, permission denial and push were simulated.

| Window | Live sequences | Receipts | p99 | Worst upper bound |
| --- | --- | ---: | ---: | ---: |
| Compressed reconnect | 99762–99777 | 800 | 351 ms | 352 ms |
| Uncompressed | 99780–99795 | 800 | 274 ms | 288 ms |
| Compressed | 99798–99821 | 1,200 | 393 ms | 496 ms |
| Extended reconnect | 99823–99882 | 3,000 | 594 ms | 722 ms |

All 5,800 live receipts passed. All 200 first live receipts were within 296 ms. Replay and sequence checks passed separately. The earlier [two-location run](#websocket-follow-up) recorded three late external bounds on this same deployment. Keep this limitation visible.

### Operator snapshot and runway

At 10:44 UTC both subscribed gateways and PostgreSQL agreed on #99662. Both EC2 status checks returned ok. The backup timer was active. The most recent 4,931,072-byte dump was root-only, 5,015 seconds old and passed its checksum. The earlier Phase 20 restore was separate. Local backups remain vulnerable to loss of the host.

The database used 90,822,323 bytes. The host had 23,667,113,984 bytes free. At the same average bytes per delivery and 38 full days of play, projected database size was about 1.29 GB. The [monitor](../scripts/monitor.mjs) found room for growth, three estimated dumps and a restore reserve of 6.01 GB. Actual logs and fan traffic may change this.

The active Free Plan reported USD 118.12 remaining with expiry 24 March 2027. At the earlier deployment estimate of USD 0.0224/hour for compute, USD 0.005/hour for IPv4 and USD 0.0912/GB-month for the 30 GB disk, 38 days would use about USD 28.45 before traffic and other usage. This is a planning estimate, not an account-wide guarantee. Recheck credits and disk through 31 January.

UTC usage recorded by the application was approximately 1,798/6,500 neurons for captions, 91.77/800 for questions, 1.67/2,000 for chat and 68.71/500 for summaries. The latest 2,048 caption rows contained zero local fallbacks. The counters exclude private experiments and other account usage.

### Clean checkout

A fresh local clone at 67a7b89 had no .env. Frozen dependency installation, the production build and 124 tests passed. Its JS and CSS asset names matched the public deployment. Four more tests passed in a disposable PostgreSQL 17 project covering login and roles, predictions, subscription lifecycle and summary recovery. No push provider was contacted. The local VAPID subject warning applies to localhost. The advisory scan reported zero known findings at check time.

The monitor is an on-demand local tool. The eight new tests cover monitoring failures, replay interrupted repeatedly across three matches, offline replacement, opening-wide serialization, conversation expiry and provider throttling across midnight. A fifth genuine work date, publication, personal declarations and the official walkthrough remain separate.

### Phase 21 device sign-off

Rehan reported eight passes on Android Chrome using the unchanged public build a60a9e9. The checks covered reopening the latest UI, interactive scoreboard and graph, authentication and pick settlement, reconnect recap, conversational follow-ups, complete voice transcription, offline launch and locked-screen wicket notifications. See the [physical verification record](READINESS.md#device-history). This completes the Phase 21 device checks. Publication, the fifth work date and submission remain separate.

### Local header revision 67abfdf

The production build and all 124 automated tests passed locally. Chromium verified separate Alerts and Offline Scoreboard controls at 320, 360, 390, 480, 768, 861, 1024 and 1280 CSS pixels. Checks covered touch target dimensions, panel switching, keyboard dismissal, focus return and outside clicks. The saved scorecard also opened through the new control after an offline reload. Voice and push events were simulated in this run.

The device sign-off above covers the earlier interface. Repeat offline launch and locked-screen alerts on Android Chrome for the new controls.

### Split header deployment

On 25 December 2026 the existing Mumbai VM received 89c1ecc. Public assets index-BTQcP5Lt.js and index-YsH_xw3g.css matched the build. The six services passed health checks. The backup timer was active and the latest dump passed checksum verification. Temporary SSH access was revoked. The existing AWS Free Plan showed USD 118.12 in credits before release.

The competition suite passed 24 of 25 steps. These included 124 automated tests, the 270-question benchmark, live predictions, chat, Ask, commentary, summaries, Redis handoff and reconnect. Chromium required separate controls at eight widths. Touch emulation opened the account dialog from Alerts and the scorecard from Offline Scoreboard at 390 and 768 px. A tablet-sized offline reload recovered the stored card and returned to live play. Push events and speech were simulated.

The axe run covered seven views at 320 and 1280 px, including both open panels. The runner started before its five-view label was updated. No violations were reported. The header text pairs flagged for manual contrast review measured at least 5.53 to 1 using the stylesheet colors. Mobile Lighthouse measured 96 performance and 100 accessibility in one run, with a layout shift score of 0.123.

The 50-client test received all 1,200 live messages across both hubs, checked ordering and matched replay with storage. Sequences 102262–102285 had a median upper estimate of 155 ms, p99 of 976 ms and maximum of 2,676 ms. Eleven upper estimates exceeded one second across three deliveries, nine even at the lower bound. All first live receipts were within 291 ms. Both hubs completed all expected writes within 260 ms without errors. Write completion does not measure browser arrival or identify where the delay occurred.

The unchanged public deployment passed a second 50-client window with per-ball tracing. All 1,200 receipts for 102308–102331 were within 298 ms, with a median of 123 ms and p99 of 272 ms. Replay matched through 102332. The repeat passed independently and the original timing failure remains open.

</details>
