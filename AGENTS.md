# AGENTS.md — read this first

Instructions for any AI coding agent (Antigravity, Claude Code, etc.) working in this repo. Full session history and the exact next steps are in [HANDOFF.md](HANDOFF.md).

## What this project is

A prototype of an options/futures analysis workspace in the style of **Owli** (owli.pro): landing page, accounts, and ten analysis views (dashboard, OI ladder, OI activity, option chain, max pain, strategic positioning, gamma map, stocks ranked, top movers, stock history). It is a **private pitch/demo to show Owli's owners** — not a public product. Treat it that way (see Rules).

Stack: Vite + React 19 frontend, plain Node backend mounted into the Vite dev/preview server as middleware (no Express). No database server; accounts live in `.data/db.json`.

## Run

```sh
npm install
npm run dev -- --port 3000     # http://localhost:3000
npm test                       # backend tests (node --test), 9 tests, all passing
npm run build
```

Backend code is **not hot-reloaded** by Vite: restart the dev server after editing anything in `backend/`.
Demo login: open `/signin` → register any account, or add `?demo` to any URL.

## Layout

```
backend/
  api.js                 routes + auth + dispatcher (all /api/* endpoints)
  store.js               users, sessions, reset tokens, settings, rate limiter (.data/db.json)
  engine/
    simulator.js         SIMULATED market feed (deterministic per symbol/date/minute)   <- being improved
    analytics.js         PCR, max pain, GEX/gamma flip, build-up, market read (provider-independent)
    blackscholes.js      pricing, Greeks, implied vol
    calendar.js          NSE session clock (IST) + expiry rules
    instruments.js       F&O universe: lot sizes, strike steps, vol, oiScale
  providers/
    simulated.js         default provider
    upstox.js            live provider (mock-tested only)
    index.js             picks provider from MARKET_DATA_PROVIDER
  *.test.js              api.test.js, upstox.test.js (mock Upstox server)
src/
  design/tokens.css      design tokens measured from owli.pro  <- single source of truth for colours/fonts
  design/public.css      landing, auth (dark + light /m/*), 404
  design/workspace.css   signed-in workspace overrides
  design/legal.js        footer legal entity/disclaimer (placeholders — user fills in)
  pages/                 one file per route
  components/            Shell, headers, charts, Logo
  lib.js                 fetch helpers + number formatting (Indian L/Cr units)
docs/DESIGN.md           what was measured from the real site vs not
docs/PRD.md              original product analysis
scripts/diagnose-sim.mjs realism diagnostics for the simulated feed
```

## Rules (important)

1. **Never put credentials, API keys, tokens or passwords in code, commits, chats or logs.** They go in `.env` (git-ignored). `.env.example` shows the names.
2. **Keep this a private prototype.** Do not deploy it publicly or index it. It uses Owli-style branding for a pitch; if hosted, hide it from search engines and put it behind a password/unlisted link, and label it "Prototype".
3. **Data stays simulated** for now. Do not wire real NSE/broker data unless the user confirms in writing that the data license allows it. Simulated data must always be labelled "Simulated data" in the UI.
4. **Do not copy other companies' legal text** (e.g. the real site's footer disclaimer/copyright entity). `src/design/legal.js` holds placeholders the user fills in.
5. Colours/fonts come from `src/design/tokens.css`; do not hard-code new hex values in components.
6. The signed-in workspace layout is an **approximation** (the real one is behind a login). If the user provides screenshots or design files of it, match them and update `docs/DESIGN.md`.
7. After backend changes run `npm test`; after UI changes run `npm run build` and look at the page in a browser.
8. Windows + PowerShell environment; Git was not installed when this was written.

## Where to continue

See **"Next steps"** in [HANDOFF.md](HANDOFF.md). Top priority: make the simulated data feel like real NSE data (a specific, already-diagnosed list of fixes).
