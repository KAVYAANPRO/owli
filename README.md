# Owli

Options and futures market-reading workspace: landing page, accounts, and ten analysis views (dashboard, OI ladder, OI activity, option chain, max pain, strategic positioning, gamma map, stocks ranked, top movers, stock history), backed by a Node analytics API.

See [docs/PRD.md](docs/PRD.md) for the product analysis.

## Run

```sh
npm install
npm run dev -- --port 3000
```

Open http://localhost:3000. Register an account, or use **Explore demo dashboard** on the sign-in page.

```sh
npm test        # backend unit + API tests
npm run build   # production bundle in dist/
```

## Architecture

```
backend/
  api.js                 HTTP routes (mounted into the Vite dev/preview server)
  store.js               accounts, sessions, password reset, rate limiting (.data/db.json)
  engine/
    blackscholes.js      BSM pricing, Greeks, implied volatility
    analytics.js         PCR, max pain, OI walls, GEX + gamma flip, build-up, market read, volume profile
    calendar.js          NSE session clock (IST) and expiry calendar
    instruments.js       F&O universe: lot sizes, strike steps
    simulator.js         simulated market feed
  providers/
    simulated.js         default provider
    upstox.js            live provider (Upstox v2 REST)
src/                     React frontend
```

All analytics run on the provider's normalized snapshot, so the same formulas apply to simulated and live data.

### Market data

- **Simulated (default).** Prices follow a mean-reverting random walk with a shared market factor, and each session's intraday path runs between that day's open and close. Option prices come from Black-Scholes with a volatility smile. Open interest is spread across strikes the way writers usually position (calls above spot, puts below, more at round strikes) and builds up through the session. The feed follows the real IST clock while the market is open and shows the last session in full after hours. It is always labelled "Simulated data" in the UI.
- **Live (Upstox).** See "Going live" below.

### Going live (Upstox)

1. Create an app at <https://account.upstox.com/developer/apps>. Set its redirect URI to `http://localhost:3000/api/upstox/callback` (use your real domain in production).
2. In `.env` (copied from `.env.example`) set `MARKET_DATA_PROVIDER=upstox`, `UPSTOX_API_KEY`, `UPSTOX_API_SECRET`, `UPSTOX_REDIRECT_URI`, and `ADMIN_EMAILS=<your registered email>`. Restart the server.
3. Register/sign in to Owli as that admin, then open `/api/upstox/login`. You sign in on Upstox's own page; the server receives the token and stores it server-side only. **Repeat daily** — Upstox tokens expire at 03:30 IST.
4. `GET /api/provider/status` shows whether the connection works (it never returns the token). When the token is missing or expired, the app shows an explicit message rather than falling back to fake data.

Never paste the API secret or a token into chats, tickets or source files.

What the adapter does with Upstox's API:

| Data | Source |
| --- | --- |
| Option chain (LTP, OI, previous OI, volume) | `GET /v2/option/chain` |
| Expiries and lot sizes | `GET /v2/option/contract` |
| Spot, OHLC, previous close, volume | `GET /v2/market-quote/quotes` |
| Futures price and OI | nearest-expiry future from the NSE instrument master, quoted via `market-quote/quotes`; previous OI from its daily candles |
| Intraday price, daily history | `historical-candle` endpoints (sorted locally) |
| Intraday OI tape | built from successive polls while the server runs (Upstox has no intraday OI history) |

Notes: IV and Greeks are computed from option prices, not taken from Upstox, so units match the simulated feed. The candle endpoints used are marked deprecated by Upstox (v3 exists) and the NIFTY BANK key is unverified; override keys with `UPSTOX_INSTRUMENT_KEYS` if needed. The adapter is tested against a mock server that reproduces the documented response shapes (`backend/upstox.test.js`), but **has not been run against a real Upstox account** — expect to fix small differences on first connection.

### Formulas

| Reading | Definition |
| --- | --- |
| PCR | Total put OI ÷ total call OI (also change-PCR and volume-PCR) |
| Max pain | Settlement strike minimizing Σ call OI·max(0, S−K) + put OI·max(0, K−S) |
| Support / resistance | Strikes with the largest put / call OI |
| Greeks, IV | Black-Scholes-Merton on spot, r = 6.5%, IV implied from each LTP |
| GEX | (Γcall·OIcall − Γput·OIput)·S²·1%, in ₹ Cr per 1% move; dealers assumed long calls, short puts; T floored at ½ day |
| Gamma flip | Spot level where total GEX changes sign |
| Build-up | Price ↑ OI ↑ long build-up · price ↓ OI ↑ short build-up · price ↑ OI ↓ short covering · price ↓ OI ↓ long unwinding |
| NPW | Put OI change − call OI change over ATM ±5 strikes |
| Market read | Score from PCR, NPW, futures build-up; reasons listed in the UI |

### Accounts and security

- scrypt password hashes; session and reset tokens stored only as SHA-256 hashes.
- HttpOnly, SameSite=Lax session cookies (7 days; demo sessions 12 hours). Set `COOKIE_SECURE=1` behind HTTPS.
- All market endpoints return 401 without a session.
- POST requests must be JSON, which blocks cross-site form posts.
- Rate limits on login, register, forgot and reset.
- **Password reset:** no email service is configured yet, so the reset link is printed in the server log.
- Google sign-in returns 501 until an OAuth client and callback are added.

## API

All endpoints require a session except `/api/health` and `/api/auth/*`.

| Endpoint | Returns |
| --- | --- |
| `GET /api/market?symbol&expiry` | Full snapshot: quote, futures, chain rows with Greeks, totals, max pain, levels, IV, gamma, breath, read, intraday series, history, rankings |
| `GET /api/contracts/symbols`, `/api/contracts/expiries?symbol` | Universe and expiries |
| `GET /api/optionchain?strikesCount`, `/optionchain/full`, `/minute-totals?interval`, `/most-active-strikes`, `/maxpain`, `/futures-price-series` | Chain views |
| `GET /api/oi/activity?interval`, `/api/oi/ladder`; `POST /api/oi/atm-strike`, `/api/oi/compare` | Open interest |
| `GET /api/maxpain/tracker?days` | Max pain by session |
| `GET /api/greeks/latest`, `/netgex`, `/staircase`, `/intraday` | Greeks and gamma |
| `GET /api/signals/stream`, `/signals/volume-profile-events` | Market read |
| `GET /api/market/summary`, `/market/top-movers`, `/market/volume-profile` | Summaries |
| `GET /api/stocks/ranked?sortBy&sector&buildup&search`, `/api/stocks/history?symbol&range` | Stocks |
| `GET /api/strategic-positioning?period=1D\|1W\|2W\|1M` | Build-up groups |
| `POST /api/auth/register`, `/login`, `/logout`, `/demo`, `/forgot`, `/reset`, `/change-password`; `GET /api/auth/session` | Accounts |

## Not done yet

- Exchange holiday calendar (weekends only for now).
- Email delivery for password reset; Google OAuth.
- Running the Upstox adapter against a real account (only mock-tested); moving candle calls to Upstox v3.
- Persisting intraday OI and daily OI snapshots for live data across restarts (needed for a multi-day max pain tracker); a database instead of the JSON file.
