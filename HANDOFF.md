# HANDOFF — state of the project and exactly what to do next

Written at the end of a Claude Code session because usage limits were reached. A new agent (Antigravity) should read [AGENTS.md](AGENTS.md) first, then this file.

## Who the user is and what they want

- They are building a **better version of Owli** (an Indian options-analytics site) to **show to Owli's actual owners** as a pitch. They think the current Owli is weak and want a polished demo.
- The owners previously said the first design was "too different" — they want the **exact Owli design system**. Public pages were matched by measuring owli.pro; the signed-in workspace could not be measured (login wall). The user may supply the original design files/screenshots later.
- The user said they will **not make this public**; it is a private demo. Data stays **simulated** ("leave real data, make the demo data feel real").
- The user mentioned an official paid NSE feed in MySQL. **Open question, unresolved:** whether the license allows using it here. Do not use it, and **never ask the user for or accept credentials in chat** — if it is ever wired up, read DB settings from `.env` and use a read-only DB user.
- The user is not a native-English writer and is informal; be concise and concrete.

## What is done (all verified working)

1. **Backend** (`backend/`): real options maths (Black-Scholes, Greeks, IV), max pain, PCR, gamma exposure + flip, OI walls, build-up labels, market read; NSE calendar (IST, weekly NIFTY expiry on Tuesday, others monthly); auth with scrypt hashes, hashed session/reset tokens, rate limits, demo session, password reset (link printed in server log — no email service); all market routes require sign-in.
2. **Frontend pages** rewired to the real analytics (10 pages), per-lot toggle, expiry picker, 60 s auto-refresh while market open.
3. **Design system** matched to owli.pro for: landing (desktop + mobile), `/signin`, `/register`, `/m/signin`, `/m/register` (light Archivo design), `/404`. Tokens in `src/design/tokens.css`; measurements and caveats in `docs/DESIGN.md`. Fonts via `@fontsource` (Bebas Neue, Roboto, Archivo). Logo is an inline SVG (`components/Logo.jsx`).
4. **Upstox live provider** (`backend/providers/upstox.js`): written against the official docs, daily OAuth login flow (`/api/upstox/login`, admin-only via `ADMIN_EMAILS`), `/api/provider/status`. Tested **only against a mock server** (`backend/upstox.test.js`); never run against a real account. Not needed for the demo.
5. `npm test`: 9/9 passing. `npm run build`: clean.

## In progress when the session stopped: make simulated data feel real

Only diagnostics were run; **no code has been changed for this yet.** Run `node scripts/diagnose-sim.mjs` (from repo root) to see the numbers.

### Diagnosis (measured on the current simulator)

| Problem | Measured | Real market |
| --- | --- | --- |
| OI moves one way, perfectly smooth: every 15-min row of total OI falls; 73% of 3-min changes negative | NIFTY total call OI 3584L → 3105L in one session | ~30–45% negative changes; lumpy, bursty, can rise on normal days and fall on expiry day |
| Stocks barely correlated | HDFCBANK~ICICIBANK 0.22 | ~0.7 (banks move together); cross-sector ~0.3–0.45 |
| No fat tails / no volatile streaks | kurtosis ≈ 2.6–3.1 | 4–6 |
| Cash turnover flat and too small | every stock ≈ ₹350–450 Cr; WIPRO (584) > RELIANCE (455) | RELIANCE ≈ 1800, HDFCBANK ≈ 2200, WIPRO ≈ 300 (₹ Cr/day) |
| Total OI oversized | NIFTY weekly peak per-strike CE OI 235L; totals ≈ 31 Cr units | peak ≈ 100–150L; totals ≈ 15–20 Cr |

Return SD and daily ranges are already fine (NIFTY sd 0.72, range 1.04%; stocks 1.2–2.1%). Keep those.

### The fixes to implement (all in `backend/engine/`)

1. **`simulator.js` → `dailySeries()`** (the day loop, ~line 63):
   - Add a shared **market volatility regime**: GARCH(1,1) (α≈0.10, β≈0.86) on market shocks drawn from a Student-t (df≈5, rescaled to unit variance); cache per date, computed sequentially from `ANCHOR`; clamp multiplier to [0.55, 2.6]. Multiply every instrument's daily vol by it.
   - Replace `z = beta*market + ...` with a **factor model**: stocks `z = 0.7·M + 0.4·S_sector + √(1−0.49−0.16)·ε` (sector factor seeded `SECTOR|<sector>|day|<date>`); NIFTY = M; BANKNIFTY = `0.75·M + 0.66·S_Banks`.
   - Add idiosyncratic **jumps** (≈2%/day, N(0, 3σ)) for stocks (earnings-style gaps).
   - Drive the IV mean-reversion target from the regime: `cfg.vol * mult^0.6` instead of `cfg.vol`.
   - Replace the `volume` line (~line 94) with `adv * 1e7 / price * (0.7+0.6·r) * (1+0.35·|z|)`.
2. **`instruments.js`**: add `adv` (avg daily turnover, ₹ Cr) per stock: RELIANCE 1800, HDFCBANK 2200, ICICIBANK 1800, TCS 900, INFY 1000, SBIN 1400, AXISBANK 1100, TATAMOTORS 900, KOTAKBANK 900, LT 800, ITC 900, BHARTIARTL 900, HINDUNILVR 500, MARUTI 600, BAJFINANCE 800, SUNPHARMA 600, TITAN 600, WIPRO 300, ADANIENT 800, ONGC 400, NTPC 500, TATASTEEL 700. Lower `NIFTY.oiScale` from 1.4e7 to ≈0.85e7 (and review BANKNIFTY/stocks so totals look plausible).
3. **`simulator.js` → `oiProfile()`** (~line 180): make the total scale evolve realistically: `scale = oiScale · build · decay · farFactor · dayScale` with `build = 1−exp(−listed/6)`, `decay = daysLeft 0 → 0.7, 1 → 0.97, else 1`, `dayScale = exp(0.04·z_day)` (z_day seeded by symbol/expiry/date). Today the day-to-day level drifts down by ~13%.
4. **`simulator.js` → `oiAt()`** (~line 248): replace the smooth `p = progress(bucket)` blend with:
   - a **shared bursty cumulative curve** F_k: U-shaped intensity (heavy at open and close) × log-normal burst per 3-minute bucket (shared across strikes), normalised so F(end)=1;
   - **per-strike Brownian-bridge noise** (σ ≈ 3% of that strike's OI, bridged to 0 at both ends);
   - occasional **persistent step jumps** (±5–25% of a strike's OI at a random bucket, mostly near ATM).
   Result should be non-monotone totals, bursts of writing, some strikes unwinding while others build.
5. **Re-run** `node scripts/diagnose-sim.mjs` and target: OI negative-change share 0.30–0.45, no one-directional drift in totals on non-expiry days, bank–bank correlation ≈ 0.6–0.75, kurtosis ≥ 4, RELIANCE/HDFCBANK turnover ≈ ₹1500–2500 Cr and WIPRO ≈ ₹250–350 Cr. Keep return SD/range as they are.
6. Make sure `npm test` still passes (the tests assert structure, not exact values; `api.test.js` pins `OWLI_SIM_NOW=2026-11-25T08:00:00Z`, expiry `2026-12-01` for NIFTY) and eyeball the Dashboard, OI Activity, Strategic Positioning and Stocks Ranked pages.

Other realism ideas if time remains: index options volume/turnover display, max-pain drifting more gradually between days, previous-day-close consistency between `oiProfile` days (the tracker is currently a little jumpy), small price "gap" opens, round-number support/resistance effects.

## Next steps after realism (in priority order)

1. **Private hosting setup**: `noindex` meta + `robots.txt`, simple password/unlisted gate, "Prototype built for Owli" label. (Offered to the user; they have not chosen yet.)
2. **Workspace polish** (dashboard etc.): loading/empty states, consistent number formatting, demo walkthrough flow. Match the real workspace if the user shares screenshots/design files; update `docs/DESIGN.md`.
3. Fill `src/design/legal.js` (company name, disclaimer, Terms/Privacy URLs) — user must supply their own wording.
4. **Only if the user confirms the data license in writing:** a MySQL provider next to `simulated.js` (see `providers/upstox.js` for the shape). It needs the table/column names — not credentials. Add a mock-DB test like `upstox.test.js`.
5. Upstox: run against a real account (only if the user wants live data), move candle calls to Upstox v3, verify the NIFTY BANK instrument key.

## Known gaps / caveats

- Workspace (signed-in) layout is approximate; only colours/fonts/logo are verified.
- Real site has no forgot-password page (redirects to 404); ours keeps one because we run our own accounts.
- Password reset has no email service; the link is printed in the server log.
- Google sign-in returns 501 (button present, not wired).
- Exchange holidays not modelled (weekends only).
- Dev server needs a restart after backend edits.
- Git was not installed on the dev machine; the folder was created from a ZIP download of `KAVYAANPRO/owli` and then heavily rewritten, so it has no git history of its own.
