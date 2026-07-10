# Ember

A real-time chat app built on the **Vura** meta-framework — and the full-surface
showcase / migration-test app for the Vura deploy platform. Ember uses every
Vura surface in one codebase:

| Surface | Routes | Runs as |
|--------|--------|---------|
| **Static** | `/`, `/features` | Pre-rendered HTML, zero JS (CDN) |
| **Client SPA** | `/app`, `/stats` | What-framework client bundle |
| **Serverless** | `/api/me`, `/api/rooms`, `/api/rooms/:id/messages`, `/api/stats-cold` | Stateless per-request functions |
| **Hot** | `/api/stats` | Long-running server with in-memory aggregates |

The pitch — *"outgrew serverless"* — is made literal by two endpoints that
return the **exact same numbers**: `/api/stats` answers from rolling in-memory
aggregates in ~0.01 ms of compute, while `/api/stats-cold` recomputes the same
snapshot from Postgres on every request (~24 ms). `/stats` fetches both side by
side and shows the round-trip difference live.

## Architecture

- **UI** — [what-framework](https://www.npmjs.com/package/what-framework) (signals + JSX).
- **API** — Vura file-based routes (CelsianJS req/reply), each declaring its `kind`.
- **DB** — Neon Postgres via the fetch-based `@neondatabase/serverless` (neon-http)
  driver. No `db.transaction()` (neon-http doesn't support it) — every call is a
  single statement.
- **Identity** — guest sessions are an HMAC-SHA256-signed, HttpOnly cookie
  (`SESSION_SECRET`). No accounts, no OAuth; the signature makes the display
  name tamper-evident.
- **Hot aggregates** — `/api/stats` bootstraps with one full DB load, then folds
  in only *new* rows (`id > lastSeenId`) on an interval, and answers every
  request from memory using the **same pure `computeStats()`** the cold route
  uses — so the two can never drift.

## Getting started

```bash
npm install
cp .env.example .env          # then fill in DATABASE_URL + SESSION_SECRET
npm run db:migrate            # create tables + seed #general, #vura, #random
npm run dev                   # Vura dev server (API + client pages)
```

> Dev note: `vura dev` only renders `server`/`hybrid` pages; `static` and
> `client` pages are served by the built server entry. To exercise the full app
> (static + client + API together) build and run the production entry:
>
> ```bash
> npm run build
> node --env-file=.env dist/server/entry.js   # serves everything on :3000
> ```

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` | Vura dev server |
| `npm run build` | `vura build` → `dist/` (+ `manifest.json`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest (unit + mocked-handler + real-DB integration) |
| `npm run db:migrate` | Apply `db/schema.sql` and seed rooms |

## Environment

| Var | Purpose |
|-----|---------|
| `DATABASE_URL` | Neon Postgres connection string |
| `SESSION_SECRET` | HMAC key for signing session cookies (required) |
| `EMBER_STATS_REFRESH_MS` | Hot-route fold interval (default 1000) |

## Tests

- `test/session.test.ts` — cookie sign/verify, tamper + wrong-secret rejection, name validation.
- `test/stats.test.ts` — aggregation math (minute buckets, active window, leaderboard) + latency histogram.
- `test/queries.test.ts` — query layer against a mocked driver, incl. cursor pagination.
- `test/api.test.ts` — every handler with the DB mocked at the driver boundary.
- `test/integration.test.ts` — real Neon DB round-trip (skips if `DATABASE_URL` is unset).

## Deploying

`vura build` writes `dist/manifest.json`; the Vura platform reads it to place
each route by `kind` (static → CDN, serverless → functions, hot → always-on
box). A `Dockerfile` and `fly.toml` for the hot server are emitted into `dist/`.
