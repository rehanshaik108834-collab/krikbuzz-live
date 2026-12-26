# Krikbuzz Live API

[Quick start](../README.md#run-locally) · [Delivery and recovery](../ARCHITECTURE.md#delivery-and-recovery) · [Verification](verification.md)

Use `http://localhost:8080` locally or the [public demo](https://krikbuzz-13-205-161-132.sslip.io/). Send JSON bodies with `Content-Type: application/json`. Signed-in requests use `Authorization: Bearer <token>`. The simulator's match identifier is always `demo`. A new `cycle` starts each T10 match.

## Accounts and discovery

| Method | Path | Access and result |
| --- | --- | --- |
| GET | `/api/health` | Public. Returns `{"status":"ok"}` and the server clock in `X-Server-Time-Ms`. |
| GET | `/api/matches` | Public array. Each record includes `id`, `cycle`, `innings`, `lastSeq`, `score` and `nextPrediction`. |
| POST | `/api/auth/signup` | Send `email`, `password` and `name`. Returns `token` and `user`. Public signup always creates a fan. |
| POST | `/api/auth/login` | Send `email` and `password`. Returns `token` and `user`. |
| GET | `/api/auth/me` | Signed in. Returns `user`. |
| POST | `/api/auth/logout` | Signed in. Revokes the current session. |

## Match operations

Prefix every path in this table with `/api/matches/demo`.

| Method | Path | Access and behavior |
| --- | --- | --- |
| GET | `/centre?compact=1` | Public startup snapshot containing `deliveries` and recent commentary `lines` keyed by sequence. |
| GET | `/balls?since=<seq>` | Public. Returns `{"balls":[...]}` in increasing order, strictly after the supplied sequence through the request's fixed upper bound. |
| GET | `/scorecard` | Public. The current cycle, `lastSeq`, result, reconstruction flag and innings scorecards. |
| GET | `/summaries` | Public. Recent completed innings summaries. |
| POST | `/predictions` | Signed in. Send `innings`, `over` and `bucket`. Include `cycle` to reject stale drafts. |
| GET | `/predictions/me` | Signed in. Last 40 private predictions and aggregate stats. Settled entries include `settledSeq`. |
| GET | `/leaderboard?scope=match` | Public. Use `scope=all` for all cycles. Response contains `cycle`, `scope` and `leaderboard`. |
| GET | `/chat` | Public recent messages. |
| POST | `/chat` | Signed in. Send `text` of 1–280 characters on one line. Only approved messages are stored and broadcast. |
| POST | `/ask` | Guest or signed in. Send `question` of up to 240 characters and optional `context`. Returns `answer` with snapshot metadata and evidence when available. |
| GET | `/wickets` | Public VAPID key for browser subscription. |
| POST | `/wickets` | Signed in. Register the browser push subscription for ten minutes. |
| DELETE | `/wickets` | Revoke the exact subscription with its endpoint and keys, including after logout. |
| POST | `/simulate` | Admin only. Ensures the existing producer is running without resetting the match. |

### Subscribe and reconnect

Run this read-only example in the browser console on a Krikbuzz page. It starts from the current head so it does not download the entire match archive.

```js
const [match] = await fetch('/api/matches').then(r => r.json())
let cursor = match.lastSeq
function follow() {
  const url = new URL('/ws', location.origin)
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  url.search = new URLSearchParams({ matchId: 'demo', since: String(cursor) })
  const socket = new WebSocket(url)
  socket.onmessage = ({ data }) => {
    const event = JSON.parse(data)
    if (event.type !== 'ball' || event.seq <= cursor) return
    if (event.seq !== cursor + 1) return socket.close()
    console.log(event.seq, event.overs, event.runs, event.wickets)
    cursor = event.seq
  }
  return socket
}
let socket = follow()
```

Call `socket.close()`, wait several seconds, then run `socket = follow()`. The first new ball should follow the retained cursor. The app also requests `sync=1` to receive a `throughSeq` marker. A commentary patch, chat message, summary or leaderboard refresh never advances the delivery cursor. Invalid subscriptions close with code 1008.

### Make a prediction

Read `nextPrediction` from the latest match list. Copy its cycle, innings and over into the request and add one of `0-5`, `6-10` or `11+`. For example, if the next over is over 4 of the second innings of cycle 12, the body would be

```json
{"cycle":12,"innings":2,"over":4,"bucket":"6-10"}
```

A pick locks at the first delivery, including a wide. The sixth legal ball resolves it. The server rejects duplicate, stale and late attempts with HTTP 409.

### Ask a grounded question

```sh
curl -sS -H 'Content-Type: application/json' \
  -d '{"question":"Who is the top scorer?"}' \
  http://localhost:8080/api/matches/demo/ask
```

When the response includes `context`, send it back with a follow-up from the same session. Preserve the guest cookie if using a guest session. The follow-up uses the original snapshot. Start a new question for an updated score.

## Failure handling

| Signal | Meaning |
| --- | --- |
| 400 | Malformed input or an invalid cursor. |
| 401 / 403 | Missing or expired session / insufficient role. |
| 409 | A prediction conflict or an expired question context. |
| 422 | Moderation rejected the message. |
| 429 | A rate limit was reached. Respect `Retry-After` when present. |
| 503 | A service is unavailable. Chat is withheld if moderation cannot verify it. |

Guest and fan question limits are three and twenty requests respectively per ten minutes, subject to a shared network limit. Chat permits five attempts per ten seconds. Keep tokens, subscription keys and private test logs out of screenshots and public reports.
