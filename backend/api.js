import { getProvider } from './providers/index.js';
import { authorizeUrl, disconnect as disconnectUpstox, exchangeCode, oauthConfigured } from './providers/upstox.js';
import { analyze, aggregateOiSeries, classifyBuildup, sortUniverse, universeAnalytics } from './engine/analytics.js';
import { bsm } from './engine/blackscholes.js';
import { INSTRUMENTS, SYMBOLS, instrument } from './engine/instruments.js';
import {
  changePassword, consumeResetToken, createResetToken, createSession, createUser, deleteSession,
  getSession, normalizeEmail, publicUser, rateLimit, validEmail, validPassword, verifyUser,
} from './store.js';

const COOKIE = 'owli_session';
const SNAPSHOT_TTL_MS = 15000;
const snapshotCache = new Map();
const universeCache = new Map();

// ---------------------------------------------------------------- helpers

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(JSON.stringify(body));
}

function readCookie(req, name) {
  const part = req.headers.cookie?.split(';').map(v => v.trim()).find(v => v.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

function isSecure(req) {
  return process.env.COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket?.encrypted);
}

function sessionCookie(req, token, maxAge) {
  return `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${isSecure(req) ? '; Secure' : ''}`;
}

function clearCookie(req) {
  return `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${isSecure(req) ? '; Secure' : ''}`;
}

function clientIp(req) {
  return (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket?.remoteAddress || 'unknown';
}

async function readBody(req) {
  const type = String(req.headers['content-type'] || '');
  if (!type.includes('application/json')) throw new HttpError(415, 'Send a JSON body with Content-Type: application/json.');
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 16384) throw new HttpError(413, 'Request too large');
  }
  try {
    return JSON.parse(text || '{}');
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}

function limit(req, bucket, max, windowMs) {
  const result = rateLimit(`${bucket}|${clientIp(req)}`, max, windowMs);
  if (!result.ok) throw Object.assign(new HttpError(429, 'Too many attempts. Please wait and try again.'), { retryAfter: result.retryAfter });
}

function intParam(url, name, fallback, low, high) {
  const value = Number(url.searchParams.get(name));
  return Number.isFinite(value) && value > 0 ? Math.max(low, Math.min(high, Math.round(value))) : fallback;
}

function symbolParam(url) {
  const symbol = String(url.searchParams.get('symbol') || url.searchParams.get('Symbol') || 'NIFTY').trim().toUpperCase();
  if (!instrument(symbol)) throw new HttpError(400, `Unknown symbol "${symbol}".`);
  return symbol;
}

async function resolveExpiry(provider, symbol, requested) {
  const expiries = await provider.expiries(symbol);
  if (!expiries.length) throw new HttpError(404, `No active expiries for ${symbol}.`);
  const wanted = String(requested || '').slice(0, 10);
  if (!wanted) return expiries[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(wanted)) throw new HttpError(400, 'Expiry must be YYYY-MM-DD.');
  // Snap to the first listed expiry on or after the requested date.
  return expiries.find(e => e >= wanted) || expiries.at(-1);
}

async function marketFor(url, provider = getProvider()) {
  const symbol = symbolParam(url);
  const expiry = await resolveExpiry(provider, symbol, url.searchParams.get('expiry') || url.searchParams.get('expiryDate') || url.searchParams.get('ExpiryDate'));
  const clock = await provider.clock();
  const key = `${provider.name}|${symbol}|${expiry}|${clock.date}|${clock.minute}`;
  const hit = snapshotCache.get(key);
  if (hit && Date.now() - hit.at < SNAPSHOT_TTL_MS) return hit.value;
  const value = analyze(await provider.snapshot(symbol, expiry));
  value.provider = { name: provider.name, label: provider.label, live: provider.live };
  if (snapshotCache.size > 60) snapshotCache.delete(snapshotCache.keys().next().value);
  snapshotCache.set(key, { at: Date.now(), value });
  return value;
}

async function universe(provider = getProvider()) {
  const clock = await provider.clock();
  const key = `${provider.name}|${clock.date}|${clock.minute}`;
  const hit = universeCache.get(key);
  if (hit && Date.now() - hit.at < SNAPSHOT_TTL_MS) return hit.value;
  const value = { ...universeAnalytics(await provider.quotes(SYMBOLS)), source: provider.live ? 'live' : 'simulated', asOf: new Date().toISOString(), session: clock };
  universeCache.clear();
  universeCache.set(key, { at: Date.now(), value });
  return value;
}

function around(rows, atm, count) {
  const index = rows.findIndex(row => row.strike === atm);
  return rows.slice(Math.max(0, index - count), index + count + 1);
}

function meta(market) {
  return { source: market.source, symbol: market.symbol, expiry: market.expiry, asOf: market.asOf, session: market.session };
}

const RANGE_DAYS = { '1W': 5, '1M': 22, '3M': 66, '6M': 130, '1Y': 250 };

// ---------------------------------------------------------------- routes

const routes = [];
const route = (method, paths, handler, { auth = true } = {}) => {
  for (const path of [].concat(paths)) routes.push({ method, path, handler, auth });
};

route('GET', '/api/health', async () => {
  const provider = getProvider();
  return { ok: true, provider: provider.name, live: provider.live, session: await provider.clock() };
}, { auth: false });

// ---- data provider / broker connection

function requireAdmin(auth) {
  const admins = String(process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  if (auth.demo || !admins.includes(auth.user.email)) throw new HttpError(403, 'Only an admin can manage the market-data connection.');
}

route('GET', '/api/provider/status', async ({ auth }) => {
  const provider = getProvider();
  const status = provider.status ? await provider.status() : { provider: provider.name, connected: true };
  const admins = String(process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  return { ...status, live: provider.live, canManage: !auth.demo && admins.includes(auth.user.email) };
});

route('GET', '/api/upstox/login', async ({ res, auth }) => {
  requireAdmin(auth);
  if (!oauthConfigured()) throw new HttpError(400, 'Set UPSTOX_API_KEY, UPSTOX_API_SECRET and UPSTOX_REDIRECT_URI first.');
  res.writeHead(302, { Location: authorizeUrl(), 'Cache-Control': 'no-store' });
  res.end();
});

route('GET', '/api/upstox/callback', async ({ res, url, auth }) => {
  requireAdmin(auth);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) throw new HttpError(400, 'Missing authorization code.');
  await exchangeCode(code, state);
  snapshotCache.clear();
  universeCache.clear();
  res.writeHead(302, { Location: '/dashboard?upstox=connected', 'Cache-Control': 'no-store' });
  res.end();
});

route('POST', '/api/upstox/disconnect', async ({ auth }) => {
  requireAdmin(auth);
  disconnectUpstox();
  snapshotCache.clear();
  universeCache.clear();
  return { ok: true };
});

// ---- auth

route('GET', '/api/auth/session', async ({ auth }) => (
  auth ? { signedIn: true, email: auth.user.email, user: publicUser(auth.user, auth.demo) } : { signedIn: false, email: null, user: null }
), { auth: false });

route('POST', ['/api/auth/register', '/api/users/register'], async ({ req, res }) => {
  limit(req, 'register', 10, 15 * 60000);
  const body = await readBody(req);
  const email = normalizeEmail(body.email);
  if (!validEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (!validPassword(body.password)) throw new HttpError(400, 'Password must be 8–128 characters.');
  const user = createUser(email, body.password, body.name);
  if (!user) throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
  const { token, maxAge } = createSession(email);
  json(res, 201, { signedIn: true, email, user: publicUser(user) }, { 'Set-Cookie': sessionCookie(req, token, maxAge) });
}, { auth: false });

route('POST', ['/api/auth/login', '/api/users/login'], async ({ req, res }) => {
  limit(req, 'login', 10, 15 * 60000);
  const body = await readBody(req);
  const email = normalizeEmail(body.email);
  const user = verifyUser(email, body.password);
  if (!user) throw new HttpError(401, 'Incorrect email or password.');
  const { token, maxAge } = createSession(email);
  json(res, 200, { signedIn: true, email, user: publicUser(user) }, { 'Set-Cookie': sessionCookie(req, token, maxAge) });
}, { auth: false });

route('POST', '/api/auth/demo', async ({ req, res }) => {
  limit(req, 'demo', 30, 15 * 60000);
  await readBody(req);
  const { token, maxAge } = createSession('demo@owli.local', { demo: true });
  json(res, 200, { signedIn: true, email: 'demo@owli.local', user: { id: 'demo', email: 'demo@owli.local', name: 'Demo Trader', demo: true } }, { 'Set-Cookie': sessionCookie(req, token, maxAge) });
}, { auth: false });

route('POST', '/api/auth/logout', async ({ req, res }) => {
  deleteSession(readCookie(req, COOKIE));
  json(res, 200, { signedIn: false }, { 'Set-Cookie': clearCookie(req) });
}, { auth: false });

route('POST', '/api/auth/forgot', async ({ req }) => {
  limit(req, 'forgot', 5, 15 * 60000);
  const body = await readBody(req);
  const email = normalizeEmail(body.email);
  if (!validEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  const token = createResetToken(email);
  if (token) {
    // No email service is configured: the reset link is written to the server log.
    const origin = process.env.PUBLIC_URL || `http://${req.headers.host || 'localhost:3000'}`;
    console.log(`[owli] Password reset link for ${email}: ${origin}/reset-password?token=${token}`);
  }
  // Same response whether or not the account exists.
  return { ok: true, message: 'If an account exists for that email, a reset link has been sent.' };
}, { auth: false });

route('POST', '/api/auth/reset', async ({ req }) => {
  limit(req, 'reset', 10, 15 * 60000);
  const body = await readBody(req);
  if (!validPassword(body.password)) throw new HttpError(400, 'Password must be 8–128 characters.');
  const user = consumeResetToken(body.token, body.password);
  if (!user) throw new HttpError(400, 'This reset link is invalid or has expired.');
  return { ok: true, message: 'Password updated. Sign in with your new password.' };
}, { auth: false });

route('POST', '/api/auth/change-password', async ({ req, auth }) => {
  if (auth.demo) throw new HttpError(403, 'The demo account has no password.');
  limit(req, 'change', 10, 15 * 60000);
  const body = await readBody(req);
  if (!validPassword(body.newPassword)) throw new HttpError(400, 'New password must be 8–128 characters.');
  if (!changePassword(auth.user.email, body.currentPassword, body.newPassword)) throw new HttpError(401, 'Current password is incorrect.');
  return { ok: true };
});

route('POST', '/api/users/google', async () => {
  throw new HttpError(501, 'Google sign-in is not configured. Add GOOGLE_CLIENT_ID/SECRET and an OAuth callback to enable it.');
}, { auth: false });

// ---- contracts

route('GET', '/api/symbols', async () => ({ symbols: SYMBOLS }));

route('GET', '/api/contracts/symbols', async () => SYMBOLS.map(symbol => {
  const cfg = INSTRUMENTS[symbol];
  return { symbol, name: cfg.name, type: cfg.type, sector: cfg.sector || 'Index', lotSize: cfg.lot, strikeStep: cfg.step, weekly: cfg.weekly };
}));

route('GET', ['/api/contracts/expiries', '/api/greeks/expiries'], async ({ url }) => getProvider().expiries(symbolParam(url)));

// ---- market

route('GET', '/api/market', async ({ url }) => {
  const [market, uni] = await Promise.all([marketFor(url), universe()]);
  return {
    ...market,
    ranked: sortUniverse(uni.rows.filter(r => instrument(r.symbol).type === 'stock'), 'change', 100),
    positioning: uni.positioning,
    breadth: uni.breadth,
    tickers: uni.rows.map(r => ({ symbol: r.symbol, price: r.price, changePct: r.changePct })),
  };
});

route('GET', ['/api/market/summary', '/api/market/nifty-summary'], async ({ url }) => {
  const m = await marketFor(url);
  return { ...meta(m), ...m.quote, futures: m.futures, atm: m.atm, lotSize: m.lotSize };
});

route('GET', '/api/market/top-movers', async ({ url }) => {
  const uni = await universe();
  const top = intParam(url, 'topN', 5, 1, 50);
  const stocks = uni.rows.filter(r => instrument(r.symbol).type === 'stock');
  return {
    source: uni.source, asOf: uni.asOf,
    gainers: sortUniverse(stocks.filter(r => r.changePct > 0), 'change', top),
    losers: sortUniverse(stocks.filter(r => r.changePct < 0), 'change', top, 'asc'),
    mostActive: sortUniverse(stocks, 'turnover', top),
    oiGainers: sortUniverse(stocks, 'oichange', top),
    breadth: uni.breadth,
  };
});

route('GET', '/api/market/volume-profile', async ({ url }) => {
  const m = await marketFor(url);
  return { ...meta(m), ...m.volumeProfile, summary: m.volumeProfile && { state: m.volumeProfile.state, lean: m.volumeProfile.lean, pointOfControl: m.volumeProfile.pointOfControl } };
});

// ---- option chain

route('GET', '/api/optionchain', async ({ url }) => {
  const m = await marketFor(url);
  return around(m.rows, m.atm, intParam(url, 'strikesCount', 10, 1, 30));
});

route('GET', '/api/optionchain/full', async ({ url }) => {
  const m = await marketFor(url);
  return { ...meta(m), spot: m.spot, atm: m.atm, lotSize: m.lotSize, totals: m.totals, iv: m.iv, rows: around(m.rows, m.atm, intParam(url, 'strikesCount', 15, 1, 30)) };
});

route('GET', '/api/optionchain/futures-price-series', async ({ url }) => (await marketFor(url)).priceSeries);

route('GET', '/api/optionchain/minute-totals', async ({ url }) => {
  const m = await marketFor(url);
  const interval = intParam(url, 'interval', 3, 3, 60);
  return aggregateOiSeries(m.oiSeries, interval).map(p => ({
    snapshotMinute: p.time, ce_MinDiff: p.ceDiff, pe_MinDiff: p.peDiff, totalCE_OI: p.totalCE, totalPE_OI: p.totalPE, pcr: p.pcr,
  }));
});

route('GET', '/api/optionchain/most-active-strikes', async ({ url }) => {
  const m = await marketFor(url);
  const by = url.searchParams.get('by') || 'oiChange';
  const score = by === 'volume' ? r => r.ceVolume + r.peVolume : r => Math.abs(r.ceChange) + Math.abs(r.peChange);
  return [...m.rows].sort((a, b) => score(b) - score(a)).slice(0, intParam(url, 'topN', 5, 1, 30));
});

route('GET', '/api/optionchain/maxpain', async ({ url }) => {
  const m = await marketFor(url);
  return { ...meta(m), spot: m.spot, maxPainStrike: m.maxPain.strike, distance: m.maxPain.distance, painByStrike: m.pains };
});

route('GET', '/api/maxpain/tracker', async ({ url }) => {
  const m = await marketFor(url);
  const series = m.maxPainHistory.slice(-intParam(url, 'days', 10, 1, 30));
  return {
    ...meta(m),
    series,
    drift: series.map((p, i) => ({ date: p.date, points: i ? p.maxPain - series[i - 1].maxPain : 0 })),
    netDriftPts: series.length ? series.at(-1).maxPain - series[0].maxPain : 0,
  };
});

// ---- open interest

route('GET', '/api/oi/activity', async ({ url }) => {
  const m = await marketFor(url);
  const interval = intParam(url, 'interval', 15, 3, 60);
  return { ...meta(m), interval, series: aggregateOiSeries(m.oiSeries, interval), totals: m.totals, breath: m.breath };
});

route('GET', '/api/oi/ladder', async ({ url }) => {
  const m = await marketFor(url);
  return { ...meta(m), spot: m.spot, atm: m.atm, totals: m.totals, levels: m.levels, rows: around(m.rows, m.atm, intParam(url, 'strikesCount', 10, 1, 30)) };
});

route('POST', '/api/oi/atm-strike', async ({ req }) => {
  const body = await readBody(req);
  const url = new URL(`http://x/?symbol=${encodeURIComponent(body.Symbol || body.symbol || 'NIFTY')}&expiry=${encodeURIComponent(body.ExpiryDate || body.expiry || '')}`);
  const m = await marketFor(url);
  return { refPrice: m.spot, atmStrike: m.atm, source: m.source, expiry: m.expiry };
});

route('POST', '/api/oi/compare', async ({ req }) => {
  const body = await readBody(req);
  const uni = await universe();
  const wanted = Array.isArray(body.symbols) && body.symbols.length ? new Set(body.symbols.map(s => String(s).toUpperCase())) : null;
  return uni.rows.filter(r => !wanted || wanted.has(r.symbol)).map(r => ({ ...r, signal: r.buildup, source: uni.source }));
});

// ---- greeks & gamma

route('GET', '/api/greeks/latest', async ({ url }) => {
  const m = await marketFor(url);
  return {
    ...meta(m), spot: m.spot, atm: m.atm, iv: m.iv,
    rows: around(m.rows, m.atm, intParam(url, 'strikesCount', 10, 1, 30)).map(r => ({
      strike: r.strike, callDelta: r.ceDelta, putDelta: r.peDelta, callGamma: r.ceGamma, putGamma: r.peGamma,
      callTheta: r.ceTheta, putTheta: r.peTheta, callVega: r.ceVega, putVega: r.peVega, callIV: r.ceIV, putIV: r.peIV, iv: r.ceIV,
    })),
  };
});

route('GET', '/api/greeks/netgex', async ({ url }) => {
  const m = await marketFor(url);
  const { profile, ...gamma } = m.gamma;
  return { ...meta(m), spot: m.spot, netGex: gamma.net, gammaFlip: gamma.flip, ...gamma, strikes: around(gamma.strikes.map(s => ({ ...s })), m.atm, intParam(url, 'strikesCount', 15, 1, 30)) };
});

route('GET', '/api/greeks/staircase', async ({ url }) => {
  const m = await marketFor(url);
  return { ...meta(m), spot: m.spot, flip: m.gamma.flip, profile: m.gamma.profile, buckets: m.gamma.strikes };
});

route('GET', '/api/greeks/intraday', async ({ url }) => {
  const m = await marketFor(url);
  const T = m.daysToExpiry / 365;
  const r = 0.065;
  const ivByStrike = new Map(m.rows.map(row => [String(row.strike), row]));
  const priceAt = new Map(m.priceSeries.map(p => [p.time, p.price]));
  return aggregateOiSeries(m.oiSeries, 15).map(point => {
    const spot = priceAt.get(point.time) ?? m.spot;
    let total = 0;
    for (const [strike, [ce, pe]] of Object.entries(point.strikes || {})) {
      const row = ivByStrike.get(strike);
      if (!row) continue;
      if (row.ceIV) total += bsm('CE', spot, +strike, T, r, row.ceIV / 100).gamma * ce;
      if (row.peIV) total -= bsm('PE', spot, +strike, T, r, row.peIV / 100).gamma * pe;
    }
    return { minute: point.time, time: point.time, price: spot, netGex: +((total * spot * spot * 0.01) / 1e7).toFixed(2) };
  });
});

// ---- signals

route('GET', '/api/signals/stream', async ({ url }) => {
  const m = await marketFor(url);
  return [{
    ...meta(m), pcr: m.totals.pcr, category: m.read.positioning, flow: m.read.flow, regime: m.read.regime,
    description: m.read.reasons.join(' '), reasons: m.read.reasons, breath: m.breath, levels: m.levels,
    volumeProfile: m.volumeProfile && { state: m.volumeProfile.state, lean: m.volumeProfile.lean, pointOfControl: m.volumeProfile.pointOfControl },
  }];
});

route('GET', '/api/signals/volume-profile-events', async ({ url }) => {
  const m = await marketFor(url);
  const vp = m.volumeProfile;
  if (!vp) return [];
  const description = vp.state === 'Balanced'
    ? `Price is inside the value area (${vp.valueAreaLow.toLocaleString('en-IN')}–${vp.valueAreaHigh.toLocaleString('en-IN')}), ${vp.lean.toLowerCase()}.`
    : `Price is ${vp.state === 'Breaking Out' ? 'above' : 'below'} the value area (${vp.valueAreaLow.toLocaleString('en-IN')}–${vp.valueAreaHigh.toLocaleString('en-IN')}).`;
  return [{ ...meta(m), type: vp.state, description, pointOfControl: vp.pointOfControl }];
});

// ---- stocks

route('GET', '/api/stocks/ranked', async ({ url }) => {
  const uni = await universe();
  let rows = uni.rows.filter(r => instrument(r.symbol).type === 'stock');
  const sector = url.searchParams.get('sector');
  const buildup = url.searchParams.get('buildup');
  const search = url.searchParams.get('search')?.toUpperCase();
  if (sector) rows = rows.filter(r => r.sector === sector);
  if (buildup) rows = rows.filter(r => r.buildup === buildup);
  if (search) rows = rows.filter(r => r.symbol.includes(search) || r.name.toUpperCase().includes(search));
  return sortUniverse(rows, url.searchParams.get('sortBy') || 'change', url.searchParams.get('top') || 100, url.searchParams.get('dir') === 'asc' ? 'asc' : 'desc');
});

route('GET', '/api/stocks/history', async ({ url }) => {
  const symbol = symbolParam(url);
  const range = String(url.searchParams.get('range') || '3M').toUpperCase();
  const days = RANGE_DAYS[range];
  if (!days) throw new HttpError(400, `Range must be one of ${Object.keys(RANGE_DAYS).join(', ')}.`);
  const provider = getProvider();
  const rows = await provider.history(symbol, days + 1);
  const withChange = rows.map((row, i) => ({
    ...row,
    change: i ? +(row.close - rows[i - 1].close).toFixed(2) : null,
    changePct: i ? +(((row.close - rows[i - 1].close) / rows[i - 1].close) * 100).toFixed(2) : null,
    oiChange: i && row.futOI !== null && rows[i - 1].futOI !== null ? row.futOI - rows[i - 1].futOI : null,
    buildup: i && row.futOI !== null && rows[i - 1].futOI !== null ? classifyBuildup(row.close - rows[i - 1].close, row.futOI - rows[i - 1].futOI) : null,
  })).slice(1);
  const closes = withChange.map(r => r.close);
  const first = withChange[0];
  const last = withChange.at(-1);
  return {
    source: provider.live ? 'live' : 'simulated', symbol, range, rows: withChange,
    stats: last ? {
      high: Math.max(...withChange.map(r => r.high)), low: Math.min(...withChange.map(r => r.low)),
      returnPct: +(((last.close - first.open) / first.open) * 100).toFixed(2),
      avgVolume: Math.round(withChange.reduce((s, r) => s + (r.volume || 0), 0) / withChange.length),
      volatilityPct: closes.length > 2 ? +(Math.sqrt(252) * std(closes.slice(1).map((c, i) => Math.log(c / closes[i]))) * 100).toFixed(2) : null,
    } : null,
  };
});

function std(values) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, values.length - 1));
}

route('GET', '/api/strategic-positioning', async ({ url }) => {
  const period = String(url.searchParams.get('period') || '1D').toUpperCase();
  const uni = await universe();
  if (period === '1D') return { source: uni.source, period, asOf: uni.asOf, groups: uni.positioning, breadth: uni.breadth };
  const days = { '1W': 5, '2W': 10, '1M': 22 }[period];
  if (!days) throw new HttpError(400, 'Period must be 1D, 1W, 2W or 1M.');
  const provider = getProvider();
  const rows = await Promise.all(uni.rows.filter(r => instrument(r.symbol).type === 'stock').map(async r => {
    const hist = await provider.history(r.symbol, days + 1);
    const a = hist[0];
    const b = hist.at(-1);
    const oiChange = a?.futOI !== null && b?.futOI !== null ? b.futOI - a.futOI : null;
    return {
      ...r,
      changePct: +(((b.close - a.close) / a.close) * 100).toFixed(2),
      oiChangePct: oiChange !== null && a.futOI ? +((oiChange / a.futOI) * 100).toFixed(2) : null,
      oiChange,
      buildup: classifyBuildup(b.close - a.close, oiChange),
    };
  }));
  const groups = ['Long Buildup', 'Short Buildup', 'Short Covering', 'Long Unwinding'].map(label => {
    const members = rows.filter(r => r.buildup === label).sort((x, y) => Math.abs(y.oiChangePct || 0) - Math.abs(x.oiChangePct || 0));
    return { label, count: members.length, symbols: members.map(m => m.symbol), rows: members };
  });
  return { source: uni.source, period, asOf: uni.asOf, groups };
});

// ---------------------------------------------------------------- dispatcher

export async function handleApi(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/api/')) return false;
  const pathname = url.pathname.replace(/\/+$/, '');
  try {
    const match = routes.find(r => r.path === pathname && r.method === req.method);
    if (!match) {
      const exists = routes.some(r => r.path === pathname);
      throw new HttpError(exists ? 405 : 404, exists ? 'Method not allowed' : 'API route not found');
    }
    const auth = getSession(readCookie(req, COOKIE));
    if (match.auth && !auth) throw new HttpError(401, 'Sign in required');
    const result = await match.handler({ req, res, url, auth });
    if (!res.writableEnded) json(res, 200, result);
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500 && status !== 503) console.error('[owli api]', error);
    // Errors that carry an explicit status (HttpError, provider errors) have messages written
    // for users; anything else is an unexpected failure and stays generic.
    const safe = error instanceof HttpError || Boolean(error.status);
    if (!res.headersSent) {
      json(res, status, { error: safe ? error.message : 'Request failed' },
        error.retryAfter ? { 'Retry-After': String(error.retryAfter) } : {});
    }
  }
  return true;
}
