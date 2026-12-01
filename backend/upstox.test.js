import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { nextTokenExpiry } from './providers/upstox.js';

// A tiny stand-in for the Upstox API, using the response shapes from the official docs.
function mockUpstox({ rejectAuth = false } = {}) {
  const spot = 26000;
  const calls = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    calls.push(url.pathname + url.search);
    const send = (body, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (url.pathname === '/instruments.json.gz') {
      const rows = [
        { segment: 'NSE_FO', instrument_type: 'FUT', underlying_symbol: 'NIFTY', instrument_key: 'NSE_FO|9001', expiry: Date.now() + 20 * 86400000, lot_size: 75 },
        { segment: 'NSE_FO', instrument_type: 'FUT', underlying_symbol: 'NIFTY', instrument_key: 'NSE_FO|9002', expiry: Date.now() + 50 * 86400000, lot_size: 75 },
        { segment: 'NSE_FO', instrument_type: 'FUT', underlying_symbol: 'RELIANCE', instrument_key: 'NSE_FO|9003', expiry: Date.now() + 20 * 86400000, lot_size: 500 },
        { segment: 'NSE_EQ', instrument_type: 'EQ', underlying_symbol: 'RELIANCE', instrument_key: 'NSE_EQ|INE002A01018', expiry: 0 },
      ];
      res.writeHead(200, { 'Content-Type': 'application/gzip' });
      return res.end(gzipSync(JSON.stringify(rows)));
    }
    if (url.pathname === '/v2/login/authorization/token' && req.method === 'POST') {
      let body = '';
      req.on('data', c => { body += c; });
      return req.on('end', () => {
        const form = new URLSearchParams(body);
        const ok = form.get('code') === 'good-code' && form.get('client_secret') === 's' && form.get('grant_type') === 'authorization_code';
        send(ok ? { access_token: 'test-token', user_name: 'Tester', email: 'x' } : { errors: [] }, ok ? 200 : 400);
      });
    }
    if (rejectAuth || req.headers.authorization !== 'Bearer test-token') return send({ status: 'error' }, 401);
    if (url.pathname === '/v2/option/contract') {
      const expiry = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
      return send({ status: 'success', data: [{ expiry, lot_size: 75, instrument_type: 'CE' }, { expiry, lot_size: 75, instrument_type: 'PE' }] });
    }
    if (url.pathname === '/v2/option/chain') {
      const rows = [];
      for (let strike = 25000; strike <= 27000; strike += 50) {
        const dist = Math.abs(strike - spot);
        const oi = Math.max(1000, 2000000 - dist * 1800);
        rows.push({
          expiry: url.searchParams.get('expiry_date'), pcr: 1, strike_price: strike, underlying_key: 'NSE_INDEX|Nifty 50', underlying_spot_price: spot,
          call_options: { instrument_key: `NSE_FO|c${strike}`, market_data: { ltp: Math.max(1, spot - strike + 90), volume: 5000, oi, close_price: Math.max(1, spot - 100 - strike + 90), prev_oi: oi * 0.9 }, option_greeks: { iv: 99999 } },
          put_options: { instrument_key: `NSE_FO|p${strike}`, market_data: { ltp: Math.max(1, strike - spot + 90), volume: 4000, oi: oi * 1.1, close_price: Math.max(1, strike - spot + 100 + 90), prev_oi: oi }, option_greeks: { iv: 99999 } },
        });
      }
      return send({ status: 'success', data: rows });
    }
    if (url.pathname === '/v2/market-quote/quotes') {
      const data = {};
      for (const key of url.searchParams.get('instrument_key').split(',')) {
        const fut = key.startsWith('NSE_FO');
        data[key.replace('|', ':')] = { instrument_token: key, last_price: fut ? spot + 120 : spot, net_change: 100, ohlc: { open: 25950, high: 26050, low: 25900, close: 25900 }, volume: 123456, oi: fut ? 7000000 : undefined };
      }
      return send({ status: 'success', data });
    }
    if (url.pathname.startsWith('/v2/historical-candle/intraday/')) {
      // newest first, as the docs' examples show — the adapter must not depend on order
      const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
      const candles = [];
      for (let m = 375; m >= 0; m -= 5) {
        const total = 9 * 60 + 15 + m;
        const t = `${today}T${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}:00+05:30`;
        candles.push([t, spot - 20 + m / 10, spot + 10, spot - 30, spot - 20 + m / 10, 1000, 0]);
      }
      return send({ status: 'success', data: { candles } });
    }
    if (url.pathname.startsWith('/v2/historical-candle/')) {
      const candles = [];
      for (let d = 0; d < 30; d += 1) {
        const date = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
        candles.push([`${date}T00:00:00+05:30`, spot - d * 3, spot - d * 3 + 20, spot - d * 3 - 20, spot - d * 3 + 5, 100000 + d, 5000000 + d * 1000]);
      }
      return send({ status: 'success', data: { candles } });
    }
    return send({ status: 'error' }, 404);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, calls, port: server.address().port })));
}

async function withApi(env, run) {
  const directory = mkdtempSync(join(tmpdir(), 'owli-upstox-test-'));
  const saved = { ...process.env };
  Object.assign(process.env, { OWLI_DATA_FILE: join(directory, 'db.json'), MARKET_DATA_PROVIDER: 'upstox', ...env });
  const { handleApi } = await import('./api.js');
  const server = createServer((req, res) => { Promise.resolve(handleApi(req, res)).then(h => { if (!h) { res.writeHead(404); res.end(); } }); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (path, init = {}) => {
    const r = await fetch(origin + path, { ...init, redirect: 'manual', headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) } });
    const text = await r.text();
    return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) : null };
  };
  try {
    const demo = await call('/api/auth/demo', { method: 'POST', body: '{}' });
    cookie = demo.headers.get('set-cookie').split(';')[0];
    await run(call, () => cookie, v => { cookie = v; });
  } finally {
    await new Promise(resolve => server.close(resolve));
    rmSync(directory, { recursive: true, force: true });
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
  }
}

test('token expiry is the next 03:30 IST', () => {
  // 2026-12-01 20:00 IST → expires 2026-12-02 03:30 IST
  assert.equal(new Date(nextTokenExpiry(new Date('2026-12-01T14:30:00Z'))).toISOString(), '2026-12-01T22:00:00.000Z');
  // 2026-12-02 01:00 IST (before 03:30) → same day 03:30 IST
  assert.equal(new Date(nextTokenExpiry(new Date('2026-12-01T19:30:00Z'))).toISOString(), '2026-12-01T22:00:00.000Z');
});

test('live provider parses Upstox responses into the analytics snapshot', async () => {
  const mock = await mockUpstox();
  try {
    await withApi({ UPSTOX_BASE_URL: `http://127.0.0.1:${mock.port}/v2`, UPSTOX_INSTRUMENTS_URL: `http://127.0.0.1:${mock.port}/instruments.json.gz`, UPSTOX_ACCESS_TOKEN: 'test-token' }, async call => {
      const status = await call('/api/provider/status');
      assert.equal(status.body.connected, true);
      assert.equal(status.body.tokenSource, 'env');
      assert.ok(!JSON.stringify(status.body).includes('test-token'), 'token never leaves the server');

      const { status: code, body: m } = await call('/api/market?symbol=NIFTY');
      assert.equal(code, 200);
      assert.equal(m.source, 'live');
      assert.equal(m.provider.name, 'upstox');
      assert.equal(m.lotSize, 75);
      assert.equal(m.spot, 26000);
      assert.equal(m.atm, 26000);
      assert.equal(m.rows.length, 41);
      // prev close = last_price − net_change
      assert.equal(m.quote.prevClose, 25900);
      // IV is computed from prices, not taken from Upstox (which sent 99999)
      const atm = m.rows.find(r => r.strike === 26000);
      assert.ok(atm.ceIV > 1 && atm.ceIV < 400, `computed IV ${atm.ceIV}`);
      assert.ok(atm.ceChange > 0, 'OI change = oi − prev_oi');
      // nearest-expiry future was found in the instrument master and quoted
      assert.equal(m.futures.price, 26120);
      assert.equal(m.futures.oi, 7000000);
      assert.ok(m.futures.prevOi > 0);
      // candles arrive newest-first from the mock but the series is chronological
      const times = m.priceSeries.map(p => p.time);
      assert.deepEqual(times, [...times].sort());
      assert.ok(m.history.length >= 20 && m.history[0].date < m.history.at(-1).date);
      assert.ok(m.maxPain.strike >= 25000 && m.maxPain.strike <= 27000);
      assert.equal(m.tickers.length > 0, true);
    });
    assert.ok(mock.calls.some(c => c.startsWith('/v2/option/chain?instrument_key=NSE_INDEX%7CNifty%2050&expiry_date=')));
    assert.ok(mock.calls.some(c => c.includes('/v2/market-quote/quotes?instrument_key=NSE_FO%7C9001')), 'uses the nearest-expiry future');
  } finally {
    await new Promise(resolve => mock.server.close(resolve));
  }
});

test('live provider reports missing and expired tokens without leaking details', async () => {
  const mock = await mockUpstox();
  try {
    const env = { UPSTOX_BASE_URL: `http://127.0.0.1:${mock.port}/v2`, UPSTOX_INSTRUMENTS_URL: `http://127.0.0.1:${mock.port}/instruments.json.gz` };
    await withApi({ ...env }, async call => {
      const missing = await call('/api/market?symbol=NIFTY');
      assert.equal(missing.status, 503);
      assert.match(missing.body.error, /not configured/i);
      assert.equal((await call('/api/provider/status')).body.connected, false);
    });
    await withApi({ ...env, UPSTOX_ACCESS_TOKEN: 'stale-token' }, async call => {
      const expired = await call('/api/market?symbol=NIFTY');
      assert.equal(expired.status, 503);
      assert.match(expired.body.error, /expired/i);
      assert.ok(!JSON.stringify(expired.body).includes('stale-token'));
    });
  } finally {
    await new Promise(resolve => mock.server.close(resolve));
  }
});

test('upstox login routes are admin-only', async () => {
  await withApi({ UPSTOX_API_KEY: 'k', UPSTOX_API_SECRET: 's', UPSTOX_REDIRECT_URI: 'http://localhost:3000/api/upstox/callback' }, async call => {
    assert.equal((await call('/api/upstox/login')).status, 403, 'demo user is not an admin');
    assert.equal((await call('/api/upstox/callback?code=x&state=y')).status, 403);
    assert.equal((await call('/api/upstox/disconnect', { method: 'POST', body: '{}' })).status, 403);
  });
  // A signed-in user who is not in ADMIN_EMAILS is also refused.
  await withApi({ ADMIN_EMAILS: 'boss@example.test', UPSTOX_API_KEY: 'k', UPSTOX_API_SECRET: 's', UPSTOX_REDIRECT_URI: 'http://localhost:3000/api/upstox/callback' }, async (call, _get, setCookie) => {
    const reg = await call('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: 'trader@example.test', password: 'samplePassword123' }) });
    setCookie(reg.headers.get('set-cookie').split(';')[0]);
    assert.equal((await call('/api/upstox/login')).status, 403);
  });
});

test('daily login flow: redirect, state check, code exchange, stored token', async () => {
  const mock = await mockUpstox();
  try {
    await withApi({
      ADMIN_EMAILS: 'boss@example.test',
      UPSTOX_BASE_URL: `http://127.0.0.1:${mock.port}/v2`,
      UPSTOX_INSTRUMENTS_URL: `http://127.0.0.1:${mock.port}/instruments.json.gz`,
      UPSTOX_API_KEY: 'key-1', UPSTOX_API_SECRET: 's', UPSTOX_REDIRECT_URI: 'http://localhost:3000/api/upstox/callback',
    }, async (call, _get, setCookie) => {
      const reg = await call('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: 'boss@example.test', password: 'samplePassword123' }) });
      setCookie(reg.headers.get('set-cookie').split(';')[0]);

      assert.equal((await call('/api/provider/status')).body.connected, false);
      assert.equal((await call('/api/provider/status')).body.canManage, true);

      const login = await call('/api/upstox/login');
      assert.equal(login.status, 302);
      const location = new URL(login.headers.get('location'));
      assert.equal(location.pathname, '/v2/login/authorization/dialog');
      assert.equal(location.searchParams.get('client_id'), 'key-1');
      assert.equal(location.searchParams.get('response_type'), 'code');
      const state = location.searchParams.get('state');
      assert.ok(state.length >= 16);

      assert.equal((await call('/api/upstox/callback?code=good-code&state=forged')).status, 400, 'unknown state is rejected');
      const done = await call(`/api/upstox/callback?code=good-code&state=${state}`);
      assert.equal(done.status, 302);
      assert.equal(done.headers.get('location'), '/dashboard?upstox=connected');

      const status = await call('/api/provider/status');
      assert.equal(status.body.connected, true);
      assert.equal(status.body.tokenSource, 'login');
      assert.ok(new Date(status.body.tokenExpiresAt) > new Date());
      assert.ok(!JSON.stringify(status.body).includes('test-token'));
      assert.equal((await call('/api/market?symbol=NIFTY')).status, 200, 'market data works with the stored token');

      assert.equal((await call('/api/upstox/disconnect', { method: 'POST', body: '{}' })).status, 200);
      assert.equal((await call('/api/provider/status')).body.connected, false);
    });
  } finally {
    await new Promise(resolve => mock.server.close(resolve));
  }
});
