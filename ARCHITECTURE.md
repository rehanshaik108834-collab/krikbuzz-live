# Krikbuzz Live architecture

[Project overview](README.md) · [API reference](docs/API.md) · [Verification guide](docs/verification.md) · [Release measurements](docs/RELEASE.md#phase-22)

## Single-host release

```mermaid
flowchart TD
  Fan[React app and service worker] <-->|HTTPS and WSS| Edge[Caddy]
  Fan --> Local[Public shell and last cycle on device]
  Edge <-->|HTTP| Node[Express API]
  Edge <-->|WebSocket| A[Hub A]
  Edge <-->|WebSocket| B[Hub B]
  Node -->|Publish committed events| R[(Redis)]
  R -->|Subscribe| A
  R -->|Subscribe| B
  A -->|Read gaps| DB
  B -->|Read gaps| DB
  Tick[T10 timer inside Node] --> Node
  Node <-->|Transactions and HTTP history| DB[(PostgreSQL 17)]
  Node -->|Intent, moderation, commentary and highlights| AI[Cloudflare Workers AI]
  Node -->|Opt-in wicket alerts| Push[Browser push service]
```

Caddy owns ports 80 and 443. The app trusts one proxy in the release configuration. The database and port 8080 have no published ports. Compose keeps PostgreSQL data and certificate volumes across rebuilds. Losing the VM disk can still lose all state.

## Delivery and recovery

```mermaid
sequenceDiagram
  participant Fan as Browser
  participant API as Express
  participant Hub as Either gateway
  participant DB as PostgreSQL
  Fan->>API: Request compact snapshot
  API-->>Fan: Current cycle and recent deliveries through N
  Fan->>Hub: Subscribe from last confirmed sequence K
  loop While behind the committed head
    Hub->>DB: Read next ordered page after cursor
    DB-->>Hub: Stored deliveries
    Hub-->>Fan: Replay in order
  end
  Hub->>Hub: Check head and subscribe without yielding
  Hub-->>Fan: Sync through S
  Fan->>Fan: Commit cursor and freeze recap through N
  Hub-->>Fan: Follow S+1 and later deliveries
```

The compact snapshot carries one copy of each delivery. The API reads only the older prefix needed to fill the 100-ball commentary window. The client derives both views from this snapshot, keeping the original response shape available for older tabs. Deliveries between N and S update the score but stay outside the recap. An interrupted sync restarts from the last confirmed cursor.

The server holds a PostgreSQL advisory lock on a dedicated connection. A single writer schedules deliveries 2.5 seconds apart. It restores the latest committed row and current cycle on startup. Wides and no-balls add runs without incrementing legal balls. Six legal balls complete an over. Each T10 cycle starts afresh while the sequence continues.

The API uses a separate read-only PostgreSQL pool capped at four connections for paged history and centre snapshots. The dedicated writer connection does not queue those reads ahead of a new delivery. This isolates the client query queue. Database CPU, disk and network remain shared. The public history response has a fixed upper sequence and observes response backpressure.

1. The writer commits the ball and any prediction settlement before broadcasting. Commentary and push run separately. A process crash after commit leaves a replayable delivery.
2. A reconnecting tab supplies its last confirmed sequence. The server reads ordered pages strictly after that cursor. It checks continuity and pauses when the socket buffer grows.
3. Each database wait can let new deliveries arrive. The replay loop checks the current head again and reads those rows before joining the live set. The final comparison and registration run synchronously on one event loop.
4. The optional sync marker tells the app when replay has caught up. The live score stays visible while the fan reviews missed deliveries. The offline scorecard uses the last synced public cycle. Browser storage may be evicted.

## Data and permissions

| Store | Purpose and boundary |
| --- | --- |
| demo_balls | Immutable JSON score and event, keyed by sequence for demo. Historical cycles remain available. |
| demo_captions | Late lines keyed to their delivery, including source for auditing. |
| users, sessions | Server roles, salted Argon2id hashes and expiring session token digests. Public signup creates fans only. |
| demo_picks | Unique fan, cycle, innings and over. Scoring uses 10 for exact, 3 for either neighbor and 0 otherwise. Incomplete and unplayed overs are void. Both boards aggregate the same records. |
| demo_chat, chat_attempts | Accepted messages and rolling rate checks. A blocked message gets 422. Provider failure closes the posting path. |
| Budget tables and push state | Daily AI reservations, persistent VAPID keys and expiring subscriptions. Protect backups like credentials. |

## AI boundaries

Ask maps a question to a supported intent or a constrained calculation plan. For derived statistics the model can propose a scope, numerator and denominator such as DELHI BOWLED BATTERS. The application checks the proposal against the user's terms, independently extracts a single over when requested, and evaluates approved operations on one frozen set of deliveries. Some clear queries work without a model. Idioms such as “via the ropes” need a matching model proposal. An ambiguous run share returns a breakdown and a clarification. New statistics still require appropriate data and supported operations. The application checks scope and computes the answer from stored match events at a specific sequence. For top score, sum bat runs by batter across this cycle and return all tied leaders. Extras stay out. Unsupported statistics such as bowling speed receive a refusal. Model-generated prose and numbers never enter the answer. The HTTPS probe independently recomputes the leader from the balls endpoint.

After broadcast, Granite writes a short sentence from a single outcome. src/ai/call.ts checks the whole sentence against the ball and fills player roles and compound-event labels from the scorer. No totals or earlier balls enter the prompt. Each of up to eight asynchronous calls holds its own UTC budget reservation. The writer saves the result by sequence and sends a late patch over Redis. Startup repairs missing captions in the latest 100 deliveries. [Chat moderation](src/ai/moderate.ts) uses a normalized copy for targeted English and Hinglish insults, including shorthand like “are u mad?”. A local veto returns HTTP 422 before inference. Other messages require an explicit ALLOW from Granite, which sees the original cleaned text for context. BLOCK returns 422. Unresolved decisions return 503. Neither failure is saved or broadcast. Ambiguous jokes and slang can still be misclassified. Daily counters are local to each database, so simultaneous deployments can compete for the same provider quota.

## Capacity and failure modes

At 100,000 fans the first likely limits are socket memory, file descriptors and outbound bandwidth on one host, especially during reconnect storms. Measure event loop delay, open sockets, buffered bytes, slow clients, replay query duration, egress and end-to-end p99 latency. Both gateways currently share one machine and one failure domain. For a larger deployment move gateways across hosts, add broker redundancy, and load-test reconnect storms, database limits and shared network capacity. The 50-client test cannot establish capacity at that scale.

## Redis and WebSocket delivery

In the release configuration only Caddy publishes ports. It routes new /ws upgrades round-robin between two independently running Node processes on the private network. Each connection remains on its chosen process. Caddy checks /ready and can retry another hub during the handshake. A dropped socket still needs to reconnect. Standalone development runs the same replay and fan-out code inside the web process.

The sole writer sends committed balls, late commentary, chat, leaderboard changes and innings summaries to demo:events. Neither gateway has an AI token or a simulator. Each maintains its own live connections and uses read-only PostgreSQL sessions. Both receive each channel publication. Sequence number deduplication precedes local delivery.

Each hub checks the durable log every 350 ms, independent of client count. A forward gap triggers immediate recovery. Each hub maintains one committed sequence cursor. A contiguous Redis ball advances it immediately even while a SQL poll is pending. When the query returns, the hub skips overlapping rows and applies missing sequences in order. Hubs derive leaderboard refreshes from committed over and innings boundaries so that a missed Redis notification cannot suppress the update. New connections independently replay from PostgreSQL to that cursor. A reconnect ahead of a lagging gateway forces a refresh before cursor validation. A stale duplicate cannot advance either cursor.

Redis is ephemeral. During a broker outage committed deliveries keep flowing from PostgreSQL. Ancillary live updates such as chat may be missed until clients refresh or reconnect to read saved state. Neither the polling interval nor the shared-host deployment guarantees one-second delivery across all networks. A failed database or VM remains a single point of failure.

## Completed innings

After committing the final ball and scheduling fan-out, the simulator passes the completed innings to the [summary worker](src/server/summaries.ts). It runs outside the delivery writer. The summary worker checks continuity and recomputes totals, then builds independent batting, bowling, over, partnership, boundary and extras facts as available. The Workers AI request has a timeout. A failed request retains its budget reservation.

PostgreSQL stores each report in demo_summaries with a unique cycle and innings and a foreign key to the final delivery. summary_budget tracks UTC usage. An index of innings-ending rows supports startup recovery of the two latest completed innings. Repeated reads incur no inference. A crash before saving can cause a second AI call on restart, but only one row per innings can be saved. The UI subscribes before fetching the latest two rows and merges them by final sequence so a stale HTTP response cannot replace a newer finish.

### WebSocket burst handling

Each hub groups peers by forwarded address behind Caddy. With a balanced 25/25 split, hub A initially schedules deliveries at 0, 10, …, 240 ms and B at 5, 15, …, 245 ms relative to their own Redis arrival. A single hub with 50 clients can schedule up to 315 ms. Captions, chat and ranking updates keep the initial spacing.

For each new ball, a gateway checks the peers sharing each address. If every peer in that group acknowledged its last two ball probes within 150 ms of the send attempt and none has an outstanding probe, it schedules the group at six millisecond intervals with a three millisecond offset on B. For 25 peers per gateway this reduces the last scheduled slot to 147 ms. A missing, slow or new peer brings its group back to conservative spacing. Each gateway decides independently. A Pong is a transport signal and cannot prove the fan saw a rendered score. The threshold is a tuning choice, and clients behind the same NAT can affect one another. If a ball remains unacknowledged after five probes, one final Ping is scheduled around 810–910 ms from broadcast. It is skipped if the socket is busy, closed, acknowledged, superseded or the callback would run at 950 ms or later. A Ping cannot bypass TCP ordering or force retransmission. Queued events stay in arrival order. A ball advances the entire queue if its own deadline is earlier. For example, a caption scheduled for 245 ms and a ball arriving 10 ms later with a 147 ms slot both go out at 157 ms. The original timer checks the batch identity and exits without sending a duplicate. Later events never extend the wait. After 32 peers per hub, the next group interleaves at a two millisecond offset. Slots repeat every 64 peers and never exceed 317 ms.

A tagged WebSocket Ping follows each ball batch after 12 ms. A matching Pong cancels further probes. Unconfirmed writes get probes at about 100, 205, 360 and 570 ms after send, followed by the conditional final probe described above. This can help TCP detect lost segments while limiting traffic on healthy connections. A Pong indicates transport progress only. Client sequence checks and PostgreSQL replay remain responsible for recovery. External timing includes application, network and client delays.

Public match streams negotiate permessage-deflate with supporting clients. A small 2 KiB server history reuses common JSON fields across deliveries. Deflate level 1 and four concurrent zlib jobs per process limit CPU pressure. Replay pages starting more than 32 deliveries behind the tip bypass compression so bulk history does not monopolize zlib. Clients without the extension receive the same JSON in the same order. Keep private account responses and authentication tokens out of this public stream.

### Overdue browser deliveries

The demo writer aims for a 2,500 ms interval. After initial sync the browser schedules a history read at 2,825 ms from the last ball's server timestamp. If the cursor has still not advanced 220 ms later, it tries once more. This covers slow, failed and empty responses. The browser subtracts local monotonic receipt time from each server timestamp. It keeps the greatest observed offset for the connection. The centre response provides the first sample. The opt-in sync frame includes serverTime, and later deliveries supply generatedAt. Each sample is a lower bound because transmission takes time. A stale centre response no longer shifts all later reads by its full delay. Reconnecting starts a new estimate. A normal on-time ball cancels the pending read. Delayed HTTP and socket copies go through the same contiguous sequence check. Only WebSocket traffic resets the socket watchdog. If that connection stays silent, normal reconnect and ordered replay still run.

This protects the displayed score when a single socket stalls. It adds a database read for each overdue client and cannot guarantee delivery under a full network outage. The raw 50-socket probe never uses this fallback to meet its timing assertion. Run tests/browser/late-ball.browser.mjs in the Chromium test image with TEST_ORIGIN set to the site to hold one incoming frame for 1.8 seconds and verify a single cursor advance. Set SLOW_SNAPSHOT=yes to hold the compact response for 1,200 ms. Add FAIL_FIRST=yes to abort the first history request. The browser test measures from interception to cursor persistence. The raw probe measures generation to receipt.

## Concurrent recovery and statistics

Each gateway shares one pending PostgreSQL read for identical replay bounds. Settlement removes the entry even on failure. Each socket tracks its own sequence, checks for newly committed deliveries after each page, and waits independently when its send buffer exceeds 256 KiB. A replay buffer stalled for 30 seconds causes a disconnect. The client resumes from its confirmed sequence. The internal readiness response includes process RSS and event-loop delay since gateway startup.

For conversational questions the existing POST route accepts an optional `context` string returned by a previous answer. A random identifier resolves only for the same fan ID or guest cookie. First requests sharing an IP can share a provisional rate limit while receiving separate conversation identifiers. A missing or expired follow-up reference returns HTTP 409. The in-memory store holds at most 512 entries with a ten-minute lifetime. The retained snapshot contains references to committed balls plus a validated subject or calculation. It contains no question text. A restart clears the store. A multi-writer deployment would need shared state or session affinity.

The model proposes a tool and metric such as PLAYER STRIKE or RANK SHARE. The server resolves names from the roster, checks scope and dispatches fixed TypeScript functions in [the cricket tools](src/ai/cricket-tools.ts). Explicit terms have a local fallback. Certain indirect phrases require a matching model choice. No executable expression or model-supplied number is trusted. One question makes at most one inference request. The local 512-entry cache stores labels by question digest to coalesce duplicate requests. Scores and player references are recomputed from the selected snapshot. The existing 800-neuron Ask budget and per-user limits still apply.

Ask freezes the current cycle before inference. The last twelve legal balls include all extras since the preceding legal ball, including any subsequent illegal deliveries. An incomplete window is unavailable. The current partnership starts after the latest wicket and ends with the innings. Required rate uses six times runs remaining divided by remaining legal balls in the 60-ball chase. Strike rate and fastest to twenty count balls faced excluding wides. Boundary leaders count bat fours and sixes. Over totals include extras and the current partial over. Tied leaders are included. These calculations use stored facts even when model classification fails.

## Recovery from short packet loss

Release compose sets `net.ipv4.tcp_thin_linear_timeouts=1` in the edge container only. Public WebSocket TCP connections terminate there. The [Linux kernel documentation](https://docs.kernel.org/networking/ip-sysctl.html#tcp-variables) describes linear retries for up to six timeouts when fewer than four packets are in flight. This can cost more retries during a sustained outage. The edge sets `net.ipv4.tcp_rto_min_us=112000` (112 ms). This is a floor. TCP can still wait longer on slower paths, and a lower floor may cause redundant retransmissions during jitter. Both namespaced settings require kernel support. Verify that the target host exposes both entries under /proc/sys/net/ipv4 before using the release compose file. The local development compose file does not require either setting. Check the running value and aggregate transport counters with `node deploy/aws-upload.mjs --hub-status`. These counters include HTTPS traffic and cannot identify which socket lost a segment.

The loopback fixture runs two paced fanouts with 50 real sockets in a disposable Linux network namespace. It blocks all loopback traffic during each specified interval and measures through receipt of the original frame. It omits TLS, Redis and the proxy, isolating TCP recovery. Run the following from the project root with Docker Desktop in Linux mode. The application image supplies Node and ws. Keep the test network disabled, never use host networking, and do not run the loss fixture on the public service.

```sh
docker build -t kb-g1-web:latest .
docker build -f deploy/Dockerfile.loopback -t kb-loopback-test .
docker run --rm --network none --cap-add NET_ADMIN -e KB_LOOPBACK_TEST=isolated kb-loopback-test
docker run --rm --network none --cap-add NET_ADMIN -e KB_LOOPBACK_TEST=isolated --sysctl net.ipv4.tcp_thin_linear_timeouts=1 --sysctl net.ipv4.tcp_rto_min_us=112000 kb-loopback-test node deploy/loopback-test.ts --strict --wan
```

The first run reports the local default for comparison. The second enforces one second including outages up to 810 ms and adds 20 ms per direction. Omit `--wan` to repeat without the added delay. To compare the previous release use 200000 instead of 112000 and omit `--strict` to print all samples even on failure. A scheduler stall or a longer real outage can still exceed the target. Public probes separately enforce ordered replay, persistent history and clock-bounded receipt times.
## Stable explanations during live play

- **Ask.** The route snapshots the active match before awaiting AI. The scope rules in src/ai/grounding.ts reject unsupported qualifiers and inconsistent cumulative or component totals. Supported replies include structured notes and source deliveries from [the evidence builder](src/ai/evidence.ts). The client keeps the latest ten answers in memory per session and expands six deliveries initially. This increases bounded response size but avoids fetching a newer state when a fan expands an old answer. A refusal carries no evidence. The response source records label agreement, so a local answer alone cannot distinguish an AI outage from a mismatched label.
- **Catch-up.** The recap uses the fixed gap. A result takes precedence over a wicket, then six, four or the last ball. A partnership may use the corresponding current-match snapshot to find an earlier wicket. If the previous wicket is missing from an older partial match, the stand is omitted. The required rate compares legal-ball counts only within one chase. This is a deterministic summary, with no extra model call.
- **Both leaderboards.** PostgreSQL ranks scored picks by points, unrounded exact-pick rate and exact count, all descending. Dense ranks keep ties together without gaps. User ID only stabilizes display order within a tie. This Match filters by cycle before aggregation. All Time includes every cycle.
- **Probe cleanup.** On writer startup, probe_archive records pick and chat ID cutoffs for fans matching both a repository probe name and its UUIDv4 address on example.test. Public queries exclude those records before ranking or limiting chat. Private history stays intact. Fresh verification runs exercise public endpoints until the next restart.
- **Prediction history.** The private authenticated query uses all scored picks to compute range totals, adjacent hits, points, streaks and five most recent scores. The separate list remains limited to 40 recent picks, including pending and void. The existing user filter and no-store response apply throughout. This trades a user-scoped aggregate on refresh for no extra write path or new tables.
- **Quality.** The operator obtains aggregate day counters and the latest 2,048 stored caption sources through the private status command. The synthetic evaluation never reads public fan messages or submits the fixture set to public chat. The offline report escapes fixture text, runs without scripts and requires no production credentials.

## Private results during recovery

The match writer already records the sequence that settles each prediction, including voids for incomplete or unplayed overs. The authenticated history response includes that sequence. The recap matches the fan's 40 most recent records against its fixed delivery range, cycle and innings. A single ball can settle one over and void another. No private result is published to Redis or cached in the offline scorecard. If history is unavailable, the ball replay still works. Signing out clears the private results.

The time away counts from detected connection loss to the sync marker in the same tab. A restored cursor without a measured outage shows only the number of missed deliveries. Delayed network failure detection can make the displayed interval shorter than the physical outage.
