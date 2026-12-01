// Live market data via the Upstox v2 REST API (shapes checked against the
// official docs, 2026-12). Enable with MARKET_DATA_PROVIDER=upstox.
//
// Credentials: the access token expires at 03:30 IST every day. Either set
// UPSTOX_ACCESS_TOKEN in .env, or (recommended) set UPSTOX_API_KEY,
// UPSTOX_API_SECRET and UPSTOX_REDIRECT_URI and sign in once a day through
// /api/upstox/login — the token is then stored server-side only.
//
// Notes
// - Candle endpoints used here are marked deprecated (v3 exists); responses are
//   sorted locally so the order Upstox returns does not matter.
// - Upstox's own IV values are ignored: IV is computed from option prices so units
//   are consistent with the simulated feed.
// - NIFTY BANK's key is unverified; override with UPSTOX_INSTRUMENT_KEYS.

import { gunzipSync } from 'node:zlib';
import { instrument, RISK_FREE_RATE } from '../engine/instruments.js';
import { SESSION_LENGTH, SESSION_OPEN_MIN, addDays, istParts, minuteLabel, previousTradingDay, sessionClock, yearsToExpiry } from '../engine/calendar.js';
import { getSetting, setSetting } from '../store.js';
import { randomBytes } from 'node:crypto';

const base = () => (process.env.UPSTOX_BASE_URL || 'https://api.upstox.com/v2').replace(/\/$/, '');
const instrumentsUrl = () => process.env.UPSTOX_INSTRUMENTS_URL || 'https://assets.upstox.com/market-quote/instruments/exchange/NSE.json.gz';

const DEFAULT_KEYS = {
  NIFTY: 'NSE_INDEX|Nifty 50',
  BANKNIFTY: 'NSE_INDEX|Nifty Bank',
  RELIANCE: 'NSE_EQ|INE002A01018',
  HDFCBANK: 'NSE_EQ|INE040A01034',
  ICICIBANK: 'NSE_EQ|INE090A01021',
  TCS: 'NSE_EQ|INE467B01029',
  INFY: 'NSE_EQ|INE009A01021',
  SBIN: 'NSE_EQ|INE062A01020',
  AXISBANK: 'NSE_EQ|INE238A01034',
  TATAMOTORS: 'NSE_EQ|INE155A01022',
  KOTAKBANK: 'NSE_EQ|INE237A01028',
  LT: 'NSE_EQ|INE018A01030',
  ITC: 'NSE_EQ|INE154A01025',
  BHARTIARTL: 'NSE_EQ|INE397D01024',
  HINDUNILVR: 'NSE_EQ|INE030A01027',
  MARUTI: 'NSE_EQ|INE585B01010',
  BAJFINANCE: 'NSE_EQ|INE296A01024',
  SUNPHARMA: 'NSE_EQ|INE044A01036',
  TITAN: 'NSE_EQ|INE280A01028',
  WIPRO: 'NSE_EQ|INE075A01022',
  ADANIENT: 'NSE_EQ|INE423A01024',
  ONGC: 'NSE_EQ|INE213A01029',
  NTPC: 'NSE_EQ|INE733E01010',
  TATASTEEL: 'NSE_EQ|INE081A01020',
};

function instrumentKeys() {
  try {
    return { ...DEFAULT_KEYS, ...JSON.parse(process.env.UPSTOX_INSTRUMENT_KEYS || '{}') };
  } catch {
    return DEFAULT_KEYS;
  }
}

function keyFor(symbol) {
  const key = instrumentKeys()[symbol];
  if (!key) throw Object.assign(new Error(`No Upstox instrument key for ${symbol}`), { status: 400 });
  return key;
}

const enc = encodeURIComponent;

// ------------------------------------------------------------------ token

/** Next 03:30 IST, when Upstox access tokens expire. */
export function nextTokenExpiry(now = new Date()) {
  const ist = istParts(now);
  const today = Date.parse(`${ist.date}T03:30:00+05:30`);
  return now.getTime() < today ? today : Date.parse(`${addDays(ist.date, 1)}T03:30:00+05:30`);
}

export function getToken() {
  if (process.env.UPSTOX_ACCESS_TOKEN) return { token: process.env.UPSTOX_ACCESS_TOKEN, source: 'env', expiresAt: null };
  const saved = getSetting('upstoxToken');
  if (saved && saved.expiresAt > Date.now()) return { token: saved.token, source: 'login', expiresAt: saved.expiresAt };
  return null;
}

export function oauthConfigured() {
  return Boolean(process.env.UPSTOX_API_KEY && process.env.UPSTOX_API_SECRET && process.env.UPSTOX_REDIRECT_URI);
}

const pendingStates = new Map();

export function authorizeUrl() {
  const state = randomBytes(16).toString('hex');
  pendingStates.set(state, Date.now() + 10 * 60000);
  const params = new URLSearchParams({
    client_id: process.env.UPSTOX_API_KEY,
    redirect_uri: process.env.UPSTOX_REDIRECT_URI,
    response_type: 'code',
    state,
  });
  return `${base()}/login/authorization/dialog?${params}`;
}

export async function exchangeCode(code, state) {
  const expires = pendingStates.get(state);
  pendingStates.delete(state);
  if (!expires || expires < Date.now()) throw Object.assign(new Error('Login session expired. Start again.'), { status: 400 });
  const response = await fetch(`${base()}/login/authorization/token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.UPSTOX_API_KEY,
      client_secret: process.env.UPSTOX_API_SECRET,
      redirect_uri: process.env.UPSTOX_REDIRECT_URI,
      grant_type: 'authorization_code',
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.access_token) throw Object.assign(new Error('Upstox did not accept the login code.'), { status: 502 });
  setSetting('upstoxToken', { token: body.access_token, expiresAt: nextTokenExpiry(), user: body.user_name || null, savedAt: Date.now() });
  cache.clear();
  return { user: body.user_name || null, expiresAt: nextTokenExpiry() };
}

export function disconnect() {
  setSetting('upstoxToken', null);
  cache.clear();
}

// ------------------------------------------------------------------ http

const cache = new Map();

async function call(path, ttlMs = 5000) {
  const cacheKey = base() + path;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  const auth = getToken();
  if (!auth) {
    throw Object.assign(new Error(oauthConfigured()
      ? 'Upstox is not connected. An admin must sign in at /api/upstox/login (tokens expire daily at 03:30 IST).'
      : 'Upstox is not configured. Set UPSTOX_ACCESS_TOKEN, or UPSTOX_API_KEY / UPSTOX_API_SECRET / UPSTOX_REDIRECT_URI.'), { status: 503 });
  }
  const response = await fetch(base() + path, { headers: { Accept: 'application/json', Authorization: `Bearer ${auth.token}` } });
  if (response.status === 401) {
    throw Object.assign(new Error('Upstox session expired. Sign in again (tokens expire daily at 03:30 IST).'), { status: 503 });
  }
  if (response.status === 429) throw Object.assign(new Error('Upstox rate limit reached. Try again shortly.'), { status: 503 });
  if (!response.ok) throw Object.assign(new Error(`Upstox request failed (${response.status})`), { status: 502 });
  const body = await response.json();
  const value = body.data ?? body;
  cache.set(cacheKey, { at: Date.now(), value });
  if (cache.size > 400) cache.delete(cache.keys().next().value);
  return value;
}

function candlesOf(data) {
  // [timestamp, open, high, low, close, volume, oi] — sorted oldest → newest here.
  return [...(data?.candles || [])].sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]));
}

function quoteFrom(data, key) {
  // Requests use "NSE_EQ|ISIN"; responses are keyed "NSE_EQ:SYMBOL" (instrument_token keeps the pipe).
  const entry = data[key.replace('|', ':')] || Object.values(data).find(v => v.instrument_token === key);
  if (!entry) return null;
  const change = entry.net_change ?? 0;
  return {
    spot: entry.last_price,
    open: entry.ohlc?.open ?? entry.last_price,
    high: entry.ohlc?.high ?? entry.last_price,
    low: entry.ohlc?.low ?? entry.last_price,
    prevClose: entry.last_price - change,
    volume: entry.volume ?? 0,
    oi: entry.oi ?? null,
  };
}

// ------------------------------------------------------------- futures

let futuresIndex = null; // { day, bySymbol: { SYMBOL: { key, expiry, lot } } }

async function loadFutures() {
  const today = istParts().date;
  if (futuresIndex?.day === today) return futuresIndex.bySymbol;
  const bySymbol = {};
  try {
    const response = await fetch(instrumentsUrl());
    if (!response.ok) throw new Error(String(response.status));
    const rows = JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer())).toString('utf8'));
    const names = new Set(Object.keys(instrumentKeys()));
    const now = Date.now();
    for (const row of rows) {
      if (row.segment !== 'NSE_FO' || row.instrument_type !== 'FUT' || !names.has(row.underlying_symbol)) continue;
      const expiry = Number(row.expiry);
      if (!(expiry > now - 86400000)) continue;
      const best = bySymbol[row.underlying_symbol];
      if (!best || expiry < best.expiry) bySymbol[row.underlying_symbol] = { key: row.instrument_key, expiry, lot: row.lot_size };
    }
  } catch (error) {
    console.warn('[owli] Upstox futures lookup failed:', error.message);
  }
  futuresIndex = { day: today, bySymbol };
  return bySymbol;
}

const prevOiCache = new Map(); // `${key}|${day}` → number | null

async function previousOi(futKey) {
  const day = istParts().date;
  const id = `${futKey}|${day}`;
  if (prevOiCache.has(id)) return prevOiCache.get(id);
  let value = null;
  try {
    const data = await call(`/historical-candle/${enc(futKey)}/day/${previousTradingDay(day)}/${addDays(day, -12)}`, 3600000);
    const candles = candlesOf(data).filter(c => c[0].slice(0, 10) < day);
    value = candles.length ? candles.at(-1)[6] ?? null : null;
  } catch {
    value = null;
  }
  prevOiCache.set(id, value);
  return value;
}

function expiryString(ms) {
  return new Date(ms + 330 * 60000).toISOString().slice(0, 10);
}

async function futuresQuotes(symbols) {
  const index = await loadFutures();
  const wanted = symbols.filter(s => index[s]);
  if (!wanted.length) return {};
  const data = await call(`/market-quote/quotes?instrument_key=${wanted.map(s => enc(index[s].key)).join(',')}`);
  const out = {};
  await Promise.all(wanted.map(async symbol => {
    const q = quoteFrom(data, index[symbol].key);
    if (!q) return;
    const prevOi = await previousOi(index[symbol].key);
    out[symbol] = {
      expiry: expiryString(index[symbol].expiry),
      price: q.spot,
      prevClose: q.prevClose,
      oi: q.oi ?? 0,
      prevOi: prevOi ?? q.oi ?? 0,
    };
  }));
  return out;
}

// -------------------------------------------------------------- provider

const oiTape = new Map(); // `${symbol}|${expiry}|${day}` → [{ minute, totalCE, totalPE, strikes }]

export const upstoxProvider = {
  name: 'upstox',
  label: 'Live (Upstox)',
  live: true,

  async clock() {
    return sessionClock(new Date());
  },

  async status() {
    const auth = getToken();
    const result = {
      provider: 'upstox',
      configured: Boolean(auth) || oauthConfigured(),
      oauthConfigured: oauthConfigured(),
      connected: false,
      tokenSource: auth?.source || null,
      tokenExpiresAt: auth?.expiresAt ? new Date(auth.expiresAt).toISOString() : null,
      error: null,
    };
    if (!auth) {
      result.error = 'No access token';
      return result;
    }
    try {
      await call(`/market-quote/quotes?instrument_key=${enc(keyFor('NIFTY'))}`, 0);
      result.connected = true;
    } catch (error) {
      result.error = error.message;
    }
    return result;
  },

  async expiries(symbol) {
    const data = await call(`/option/contract?instrument_key=${enc(keyFor(symbol))}`, 3600000);
    const today = istParts().date;
    return [...new Set(data.map(c => c.expiry))].filter(e => e >= today).sort();
  },

  async lotSize(symbol) {
    const data = await call(`/option/contract?instrument_key=${enc(keyFor(symbol))}`, 3600000);
    return data[0]?.lot_size ?? instrument(symbol)?.lot ?? null;
  },

  async snapshot(symbol, expiry) {
    const cfg = instrument(symbol);
    const key = keyFor(symbol);
    const clock = await this.clock();
    const [chainData, quoteData, intraday, daily, expiries, lot, futures] = await Promise.all([
      call(`/option/chain?instrument_key=${enc(key)}&expiry_date=${expiry}`),
      call(`/market-quote/quotes?instrument_key=${enc(key)}`),
      call(`/historical-candle/intraday/${enc(key)}/1minute`, 30000).catch(() => ({ candles: [] })),
      call(`/historical-candle/${enc(key)}/day/${clock.date}/${addDays(clock.date, -400)}`, 3600000).catch(() => ({ candles: [] })),
      this.expiries(symbol),
      this.lotSize(symbol),
      futuresQuotes([symbol]).then(r => r[symbol] || null).catch(() => null),
    ]);

    const quote = quoteFrom(quoteData, key)
      || { spot: chainData[0]?.underlying_spot_price, open: 0, high: 0, low: 0, prevClose: 0, volume: 0 };
    if (!(quote.spot > 0)) throw Object.assign(new Error('Upstox returned no price for this instrument.'), { status: 502 });

    const side = data => ({
      ltp: data?.market_data?.ltp ?? 0,
      prevLtp: data?.market_data?.close_price ?? null,
      oi: data?.market_data?.oi ?? 0,
      prevOi: data?.market_data?.prev_oi ?? null,
      volume: data?.market_data?.volume ?? 0,
      // iv intentionally omitted: computed from prices in analytics.
    });
    const chain = chainData
      .map(row => ({ strike: row.strike_price, ce: side(row.call_options), pe: side(row.put_options) }))
      .sort((a, b) => a.strike - b.strike);
    if (!chain.length) throw Object.assign(new Error(`No option chain for ${symbol} ${expiry}.`), { status: 404 });

    // Build the 3-minute OI tape from successive polls (Upstox has no intraday OI history).
    const minute = clock.live ? Math.max(0, istParts().minutes - SESSION_OPEN_MIN) : SESSION_LENGTH;
    const bucket = Math.floor(minute / 3) * 3;
    const tapeKey = `${symbol}|${expiry}|${clock.date}`;
    const tape = oiTape.get(tapeKey) || [];
    const totals = chain.reduce((acc, row) => ({ ce: acc.ce + row.ce.oi, pe: acc.pe + row.pe.oi }), { ce: 0, pe: 0 });
    const strikes = Object.fromEntries(chain.map(row => [row.strike, [row.ce.oi, row.pe.oi]]));
    const point = { minute: bucket, time: minuteLabel(bucket), totalCE: totals.ce, totalPE: totals.pe, strikes };
    if (!tape.length || tape.at(-1).minute !== bucket) tape.push(point);
    else tape[tape.length - 1] = point;
    oiTape.set(tapeKey, tape);
    if (oiTape.size > 200) oiTape.delete(oiTape.keys().next().value);

    const price = candlesOf(intraday)
      .map(c => {
        const m = istParts(new Date(c[0])).minutes - SESSION_OPEN_MIN;
        return { minute: m, time: minuteLabel(m), price: c[4], volume: cfg.type === 'index' ? null : c[5] };
      })
      .filter(p => p.minute >= 0 && p.minute <= SESSION_LENGTH);

    const history = candlesOf(daily).map(c => ({
      date: c[0].slice(0, 10), open: c[1], high: c[2], low: c[3], close: c[4], volume: c[5], futOI: null,
    }));

    return {
      source: 'live',
      provider: 'upstox',
      symbol,
      name: cfg.name,
      type: cfg.type,
      lotSize: lot,
      step: chain.length > 1 ? chain[1].strike - chain[0].strike : cfg.step,
      asOf: new Date().toISOString(),
      session: { date: clock.date, minute: clock.minute, time: minuteLabel(clock.minute), status: clock.status, live: clock.live },
      quote,
      futures,
      expiry,
      expiries,
      T: yearsToExpiry(expiry, clock.date, clock.minute),
      r: RISK_FREE_RATE,
      chain,
      intraday: { price, oi: tape },
      history,
      oiHistory: [{ date: clock.date, close: quote.spot, chain: chain.map(row => ({ strike: row.strike, ceOI: row.ce.oi, peOI: row.pe.oi })) }],
    };
  },

  async quotes(symbols) {
    const keys = symbols.map(keyFor);
    const [data, futures] = await Promise.all([
      call(`/market-quote/quotes?instrument_key=${keys.map(enc).join(',')}`),
      futuresQuotes(symbols).catch(() => ({})),
    ]);
    return symbols.map((symbol, i) => {
      const q = quoteFrom(data, keys[i]);
      const cfg = instrument(symbol);
      if (!q) return null;
      return {
        symbol, name: cfg.name, sector: cfg.sector || 'Index',
        price: q.spot, prevClose: q.prevClose, open: q.open, high: q.high, low: q.low,
        change: +(q.spot - q.prevClose).toFixed(2),
        changePct: q.prevClose ? +(((q.spot - q.prevClose) / q.prevClose) * 100).toFixed(2) : 0,
        volume: q.volume, futures: futures[symbol] || null,
      };
    }).filter(Boolean);
  },

  async history(symbol, days) {
    const to = istParts().date;
    const from = addDays(to, -Math.ceil(days * 1.6 + 10));
    const data = await call(`/historical-candle/${enc(keyFor(symbol))}/day/${to}/${from}`, 600000);
    return candlesOf(data).slice(-days).map(c => ({
      date: c[0].slice(0, 10), open: c[1], high: c[2], low: c[3], close: c[4], volume: c[5], futOI: null,
    }));
  },
};
