# Krikbuzz Live walkthrough rehearsal

[Open the timed rehearsal](rehearsal.html) from your checkout. Start the timer, explain each decision aloud, then expand the evidence and mark what to revisit. The score is a self-assessment. No audio, answers or personal data are stored. The browser test covers both screen sizes, keyboard focus, the end screen, retry and expiry.

Use this as a practice plan. Explain each decision in your own words and distinguish personal decisions from AI-assisted implementation. Never show the environment file, cloud console, admin credentials or bearer headers during a recording.

## Two final practice rounds

1. Take a real prediction offline during its over. Explain why a wicket can end an innings and void an unplayed pick, how the settlement sequence ties that outcome to the recap, and why a result after the snapshot stays outside it. Demonstrate sign-out.
2. Explain what counts on a no-ball hit for four. Check the team score, legal-ball count, extras and batter credit against one stored row. Then explain how a mismatched AI label is rejected and how delivery evidence is frozen.

For the scaling discussion, start with the [latest measured windows](RELEASE.md#phase-22). Distinguish a WebSocket write callback from arrival on the device. Explain how you would observe proxy queues, retransmissions and slow consumers before choosing a change. Two gateway containers on one VM share a failure domain.

## Before the timer

Use [the three-line draft](../SUBMISSION.txt) as the opening. Pick one delivery from the live match and follow it through the table below. Use a fresh example each time. Close notes and rehearsal tools before the official assessment.

| Judge prompt | Code to inspect | Demonstration |
| --- | --- | --- |
| Why can a wide lock a pick without advancing the over? | [Scoring](../src/cricket/score.ts), [writer](../src/server/picks.ts), [settlement](../src/cricket/prediction.ts) | Draw the order of an early pick, a wide and a late pick. Count runs and legal balls separately. |
| What if the same fan reconnects twice during replay? | [Cursor](../src/client/useMatch.ts), [history](../src/server/replay.ts), [regression](../tests/unit/release.test.ts) | Start at 57, interrupt at 119 and replay again. Point out why a partial recap cannot commit the boundary. |
| What if Redis loses a notification? | [Gateway](../src/server/hub.ts), [delivery log](../src/server/delivery-log.ts) | Trace a missing sequence through the ordered database read and explain the 350 ms polling fallback. |
| Are all 50 always below one second? | [Probe](../scripts/probe.ts), [paired test](../scripts/paired.mjs), [measurements](RELEASE.md#phase-22) | Explain the 5,799 timely receipts and one late arrival. Sequence 120305 reached the fastest peer in at most 38 ms, while client 38 took 1,037–1,069 ms. Distinguish gateway write time from receipt. |
| Can the model name a fake top scorer? | [Scope checks](../src/ai/grounding.ts), [tool selection](../src/ai/analyst.ts), [statistics](../src/ai/cricket-tools.ts) | Count bat runs in the saved innings, identify ties and test an unsupported question. |
| Why might a valid question stop working after ten minutes? | [Token store](../src/ai/turns.ts), [Ask endpoint](../src/server/ask.ts) | Show account-bound expiry and explain that another live question starts a fresh snapshot. |
| What if a provider is down? | [Commentary](../src/ai/hosted.ts), [moderation](../src/ai/moderate.ts), [summaries](../src/server/summaries.ts) | Contrast a labelled local caption with a chat message withheld during moderation failure. |
| What is the single biggest operational risk? | [Storage](../deploy/backup.sh), [checks](../scripts/monitor.mjs) | Both gateways and backups share one machine. A checksum does not establish that a restore works. Describe the isolated restore separately. |

## Minutes 0–3 · Demonstrate the fan journey

Open [the public match](https://krikbuzz-13-205-161-132.sslip.io/) in two tabs. Show the same match number, innings and delivery number. Sign up as a disposable fan and choose a range for the next over. Explain why the current over is locked even if its opening delivery was a wide. When six legal balls have arrived, compare My picks with This Match and All Time.

## Minutes 3–7 · Lose signal and recover

Take one tab offline for eight seconds. Keep the other online. Show the saved scorecard, then restore connectivity. Expand Back in sync. Check the oldest missed sequence against the number visible before disconnecting.

- In src/client/useMatch.ts, find the session cursor and centre request. The snapshot immediately restores the scoreboard and sets a fixed recap boundary.
- In src/server/replay.ts, find replay(). Each page reads committed rows strictly after the cursor and checks continuity. If another ball commits during the database read, the loop observes the newer head on its next check. No await separates the final check and live registration.
- In src/client/recovery.ts, explain why the server sync marker must match the cursor. A ball newer than the snapshot updates the score without duplicating an earlier delivery. An interrupted replay restarts from the previously confirmed cursor.
- Explain the trade-off. A single writer makes ordering straightforward. Redeployments interrupt live connections. The advisory lock prevents a second simulator from writing concurrently.

If asked about a real failure, show deliveryClock in recovery.ts. A deliberately delayed starting snapshot moved the browser’s first recovery read to 1,609 ms after the held frame arrived. The browser now incorporates the timestamp at WebSocket sync. The same experiment recovered in 421 ms on the new release and in 661 ms when the first read also failed. The cursor advanced once. These measurements cover a browser fallback. The separate 50-client probe measures the socket alone.

## Minutes 7–11 · Show the AI boundary

Ask “Who is the top scorer so far in this match?” Compare the answer with the scorecard at the displayed sequence. If the lead is tied, name a player. Ask “How many sixes did she hit?” and “What percentage of her runs came from boundaries?” Adjust the pronoun to the player. Show the unchanged delivery number while the live score advances. Open the calculation and check boundary runs divided by batter runs. If the player has no runs, explain why that percentage is undefined. Ask for the current score to return to fresh data. Then ask “What was the fastest delivery?” Speed is absent from the simulator.

Show how src/ai/analyst.ts selects a permitted calculation, src/ai/cricket-tools.ts computes it and src/ai/turns.ts keeps the conversation private for up to ten minutes. Explain the choice to retain a snapshot so that a change of top scorer cannot silently change who a follow-up refers to.

Trace the immutable request snapshot in src/server/ask.ts, the scope checks in src/ai/grounding.ts and the batting totals in src/cricket/card.ts and workers.ts. A top score uses bat runs only and includes ties. A model label never supplies numbers. Grounded fallback handles known wording when AI is unavailable. Some valid paraphrases still receive refusals.

For commentary, show the separate publish path after persistence and broadcast. Show fact and render in call.ts. Granite writes the sentence. The server rejects added claims, restores names and marks no-ball penalties. Compare source granite-generated with local in the WebSocket frames. A timeout leaves a deterministic fallback line. Chat is withheld when moderation is unavailable. Explain why those failure policies differ.

## Minutes 11–15 · Demonstrate engineering checks

Show the concurrent submissions in scripts/judge.ts and the unique key and serialized writer in picks.ts. Explain 10 points for exact, 3 for either adjacent range and no award for void overs. Show the nine combinations in prediction.test.ts. Discuss the per-user rolling chat window across sessions and the difference between a blocked attempt and a sixth attempt.

A real issue to rehearse is the top-scorer question with “so far” before “in this match”. The original parser removed a time suffix only when it came last, then stripped the match qualifier. The remaining time phrase caused a refusal. The regression test checks the combined wording with missing and incorrect labels, plus named-team and past-match refusals.

## Minutes 15–18 · Explain the load tests

Show the external results in RELEASE.md. State where each probe ran. Each test checks 50 identical, consecutive streams and a replay against HTTP. Connection setup and historical replay are measured separately. The single worst live receipt matters for the one-second rule. Clock differences affect raw timestamp subtraction. Share failed runs as well as passed ones.

At 100,000 concurrent fans, estimate outbound payload per second as average serialized delivery bytes × 100,000 ÷ 2.5, then add framing, captions, reconnects and chat. Inspect open sockets, buffered bytes, event-loop delay, egress and database replay latency. Show src/server/hub.ts and delivery-log.ts. Each hub subscribes to Redis and fills sequence gaps from PostgreSQL. Explain why two gateways on a single VM still share the same CPU, network and failure domain. Moving them across hosts and making Redis redundant would be future work.

## Minutes 18–20 · Ownership and next steps

Review the actual commits and AI assistance log. Be ready to explain one generated change you checked against independent evidence. Describe what has been verified on real devices and which checks used simulation. Before submission, verify the repository and public URL in a signed-out browser, close anything displaying secrets, and allow a continuous 20-minute interview window.

## Four live demonstrations

1. Ask for the top scorer. Expand **View calculation** and compare the player, runs, balls faced and sequence with the source deliveries. Ask again after another ball. The first answer retains its original sequence. Ask for the crowd attendance and verify there is no invented number or calculation.
2. Disconnect during a chase for a few deliveries. Restore the connection, expand **Back in sync**, inspect what changed and check the oldest-first delivery list while live play continues. A wicket or boundary is only shown if one occurred.
3. After a prediction settles, open **My picks**. Point out the difference between all-time totals, five scored results and the recent list. A void result does not count against accuracy.
4. Open benchmarks/quality.html locally. Expand the unsupported questions. Explain why a mistaken model label cannot override the scope check. Describe the timeout on the first benchmark attempt, the completed sample, and how a fallback differs from a generated caption.
