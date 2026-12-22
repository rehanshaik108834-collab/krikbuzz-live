# Krikbuzz Live

Day 1 local build. The demo simulates a two-innings T10 match and streams each committed delivery to a React scoreboard. It currently supports the public health, matches, balls and WebSocket interfaces. Accounts, prediction scoring, chat, AI, offline reopening and public hosting are pending.

## Run locally

Use Docker Desktop with Linux containers. For a new checkout copy .env.example to .env and replace POSTGRES_PASSWORD with a random password before the first start. Leave existing .env files intact. Run:

    docker compose up -d --build
    docker compose ps

Open http://localhost:8080 in two tabs. Use browser developer tools to take one tab offline, then restore its connection. The feed should recover the intervening balls. Refresh starts a new visit with the latest 16 deliveries. The working feed displays 100 recent deliveries. Full history remains in PostgreSQL.

Use Node 24 and pnpm 11.25.0 for local checks:

    pnpm install --frozen-lockfile --ignore-scripts
    pnpm build
    pnpm test
    pnpm probe

The probe opens 50 sockets for five new balls each, then replays from the saved sequence through one further live ball and compares the result with HTTP. Use node probe.ts http://127.0.0.1:8080 240 for a longer check. Timings assume synchronized clocks. Local results cannot establish public latency.

Stop with docker compose stop. The database uses a persistent volume. Do not publish .env or share the database password.

## AI usage log

22 December 2026. Codex assisted with the design, scoring function, Docker setup, TypeScript implementation, client and tests. Verification covers selected scoring cases and a local transport probe. Human review and the deployed evaluation are still required.
