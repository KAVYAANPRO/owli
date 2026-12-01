import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bsm, impliedVol, normCdf } from './engine/blackscholes.js';
import { classifyBuildup, maxPain } from './engine/analytics.js';
import { expiriesFor, sessionClock } from './engine/calendar.js';

test('Black-Scholes matches reference values and put-call parity', () => {
  assert.ok(Math.abs(normCdf(0) - 0.5) < 1e-7);
  assert.ok(Math.abs(normCdf(1.96) - 0.9750021) < 1e-6);
  // Hull, Options Futures & Other Derivatives: S=42 K=40 r=10% σ=20% T=0.5 → C=4.76, P=0.81
  const call = bsm('CE', 42, 40, 0.5, 0.1, 0.2);
  const put = bsm('PE', 42, 40, 0.5, 0.1, 0.2);
  assert.ok(Math.abs(call.price - 4.76) < 0.01);
  assert.ok(Math.abs(put.price - 0.81) < 0.01);
  assert.ok(Math.abs(call.price - put.price - (42 - 40 * Math.exp(-0.05))) < 1e-9);
  assert.ok(Math.abs(call.delta - put.delta - 1) < 1e-9);
  assert.ok(Math.abs(call.gamma - put.gamma) < 1e-12);
  const iv = impliedVol('CE', call.price, 42, 40, 0.5, 0.1);
  assert.ok(Math.abs(iv - 0.2) < 1e-5);
  assert.equal(impliedVol('CE', 1, 42, 40, 0.5, 0.1), null, 'below intrinsic has no IV');
});

test('max pain and build-up classification', () => {
  const chain = [
    { strike: 100, ceOI: 10, peOI: 100 },
    { strike: 110, ceOI: 50, peOI: 50 },
    { strike: 120, ceOI: 100, peOI: 10 },
  ];
  assert.equal(maxPain(chain).strike, 110);
  assert.equal(classifyBuildup(1, 5), 'Long Buildup');
  assert.equal(classifyBuildup(-1, 5), 'Short Buildup');
  assert.equal(classifyBuildup(1, -5), 'Short Covering');
  assert.equal(classifyBuildup(-1, -5), 'Long Unwinding');
});

test('NSE calendar: sessions and expiries', () => {
  assert.equal(sessionClock(new Date('2026-11-25T08:00:00Z')).status, 'Market Open'); // Wed 13:30 IST
  const sat = sessionClock(new Date('2026-11-28T08:00:00Z'));
  assert.equal(sat.date, '2026-11-27');
  assert.equal(sat.status, 'Market Closed');
  const nifty = expiriesFor(true, '2026-11-25');
  assert.equal(nifty[0], '2026-12-01');
  assert.ok(nifty.every(d => new Date(`${d}T00:00:00Z`).getUTCDay() === 2));
  assert.deepEqual(expiriesFor(false, '2026-11-25'), ['2026-12-29', '2027-01-26', '2027-02-23']);
});

test('market API, auth flow and protection', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'owli-api-test-'));
  process.env.OWLI_DATA_FILE = join(directory, 'db.json');
  process.env.OWLI_SIM_NOW = '2026-11-25T08:00:00Z';
  const { handleApi } = await import('./api.js');
  const server = createServer((req, res) => {
    Promise.resolve(handleApi(req, res)).then(handled => {
      if (!handled) { res.writeHead(404); res.end(); }
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (path, { method = 'GET', body } = {}) => {
    const response = await fetch(origin + path, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
  };
  try {
    assert.equal((await call('/api/health')).status, 200);
    assert.equal((await call('/api/market?symbol=NIFTY')).status, 401, 'market data requires sign-in');

    // Register, session, wrong password, logout
    const email = 'trader@example.test';
    assert.equal((await call('/api/auth/register', { method: 'POST', body: { email, password: 'short' } })).status, 400);
    const register = await call('/api/auth/register', { method: 'POST', body: { email, password: 'samplePassword123' } });
    assert.equal(register.status, 201);
    cookie = register.headers.get('set-cookie').split(';')[0];
    assert.equal((await call('/api/auth/session')).body.email, email);
    assert.equal((await call('/api/auth/register', { method: 'POST', body: { email, password: 'samplePassword123' } })).status, 409);
    const savedCookie = cookie;
    cookie = '';
    assert.equal((await call('/api/auth/login', { method: 'POST', body: { email, password: 'incorrect1' } })).status, 401);
    cookie = savedCookie;

    // Market snapshot
    const { status, body: m } = await call('/api/market?symbol=NIFTY');
    assert.equal(status, 200);
    assert.equal(m.source, 'simulated');
    assert.equal(m.expiry, '2026-12-01');
    assert.ok(m.rows.length > 40);
    assert.ok(m.rows.some(r => r.strike === m.atm));
    assert.ok(m.rows.some(r => r.strike === m.maxPain.strike));
    assert.equal(maxPain(m.rows).strike, m.maxPain.strike);
    const atmRow = m.rows.find(r => r.strike === m.atm);
    assert.ok(atmRow.ceIV > 3 && atmRow.ceIV < 60, 'ATM IV is sensible');
    assert.ok(atmRow.ceDelta > 0.2 && atmRow.ceDelta < 0.8);
    assert.ok(Math.abs(atmRow.ceDelta - atmRow.peDelta - 1) < 1e-3);
    assert.equal(m.totals.pcr, +(m.totals.pe / m.totals.ce).toFixed(2));
    assert.ok(m.gamma.strikes.length === m.rows.length);
    assert.ok(m.priceSeries.length > 100 && m.oiSeries.length > 30);
    assert.ok(m.ranked.length >= 20 && m.positioning.length === 4);
    assert.ok(['Bullish', 'Mildly Bullish', 'Neutral', 'Mildly Bearish', 'Bearish'].includes(m.read.positioning));

    // Stable for the same clock
    assert.equal((await call('/api/market?symbol=NIFTY')).body.spot, m.spot);
    // Expiry snapping and validation
    assert.equal((await call('/api/market?symbol=BANKNIFTY&expiry=2026-11-26')).body.expiry, '2026-12-29');
    assert.equal((await call('/api/market?symbol=NOPE')).status, 400);
    assert.equal((await call('/api/market?symbol=NIFTY&expiry=junk')).status, 400);

    const chain = await call('/api/optionchain?symbol=NIFTY&strikesCount=4');
    assert.equal(chain.body.length, 9);
    const gex = await call('/api/greeks/netgex?symbol=NIFTY');
    assert.equal(typeof gex.body.netGex, 'number');
    assert.equal((await call('/api/oi/activity?symbol=NIFTY&interval=15')).status, 200);
    assert.ok((await call('/api/maxpain/tracker?symbol=NIFTY')).body.series.length >= 2);
    const ranked = await call('/api/stocks/ranked?sortBy=volume&top=5');
    assert.equal(ranked.body.length, 5);
    assert.ok(ranked.body[0].volume >= ranked.body[4].volume);
    const hist = await call('/api/stocks/history?symbol=RELIANCE&range=1M');
    assert.equal(hist.body.rows.length, 22);
    assert.equal(hist.body.rows.at(-1).date, '2026-11-25');
    assert.equal((await call('/api/strategic-positioning?period=1W')).body.groups.length, 4);
    assert.equal((await call('/api/market/top-movers')).status, 200);

    // POST requires JSON content type
    const form = await fetch(origin + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'email=a' });
    assert.equal(form.status, 415);

    // Password reset flow (token captured from the server log)
    const logs = [];
    const original = console.log;
    console.log = (...args) => logs.push(args.join(' '));
    assert.equal((await call('/api/auth/forgot', { method: 'POST', body: { email } })).status, 200);
    console.log = original;
    const token = logs.join('\n').match(/token=([\w-]+)/)?.[1];
    assert.ok(token, 'reset link logged');
    assert.equal((await call('/api/auth/reset', { method: 'POST', body: { token, password: 'newPassword456' } })).status, 200);
    assert.equal((await call('/api/auth/session')).body.signedIn, false, 'reset revokes sessions');
    assert.equal((await call('/api/auth/reset', { method: 'POST', body: { token, password: 'otherPassword789' } })).status, 400, 'token is single-use');
    const login = await call('/api/auth/login', { method: 'POST', body: { email, password: 'newPassword456' } });
    assert.equal(login.status, 200);
    cookie = login.headers.get('set-cookie').split(';')[0];

    assert.equal((await call('/api/auth/logout', { method: 'POST', body: {} })).status, 200);
    assert.equal((await call('/api/auth/session')).body.signedIn, false);

    // Demo session
    const demo = await call('/api/auth/demo', { method: 'POST', body: {} });
    cookie = demo.headers.get('set-cookie').split(';')[0];
    assert.equal((await call('/api/market?symbol=TCS')).status, 200);
  } finally {
    await new Promise(resolve => server.close(resolve));
    rmSync(directory, { recursive: true, force: true });
    delete process.env.OWLI_DATA_FILE;
    delete process.env.OWLI_SIM_NOW;
  }
});
