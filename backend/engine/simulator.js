// Simulated NSE-style market feed.
//
// Prices follow a mean-reverting log random walk with a common market factor,
// intraday paths are Brownian bridges between each session's open and close,
// option prices come from Black-Scholes with a volatility smile, and open
// interest is distributed around spot the way index option writers typically
// position (calls stacked above spot, puts below, extra interest at round
// strikes) and builds up during the day as price moves.
//
// Everything is deterministic for a given symbol/date/minute, so values are
// stable across refreshes and tests, and the feed advances with the real IST
// clock while the market is open. It is always labelled `simulated`.

import { rng, clamp } from './rng.js';
import { instrument, RISK_FREE_RATE } from './instruments.js';
import { bsm } from './blackscholes.js';
import {
  SESSION_LENGTH, addDays, isTradingDay, previousTradingDay, tradingDaysBetween,
  expiriesFor, yearsToExpiry, minuteLabel, sessionTimestamp,
} from './calendar.js';

const ANCHOR = '2025-01-01';
const OI_BUCKET = 3; // NSE publishes OI roughly every 3 minutes
const STRIKES_EACH_SIDE = 30;

const dailyCache = new Map();
const pathCache = new Map();

function roundTick(value, tick = 0.05) {
  return Math.max(tick, Math.round(value / tick) * tick);
}

function roundLot(value, lot) {
  return Math.max(0, Math.round(value / lot) * lot);
}

function bridgePath(symbol, date, open, close, dailyVol) {
  const key = `${symbol}|${date}`;
  if (pathCache.has(key)) return pathCache.get(key);
  const r = rng(`${symbol}|path|${date}`);
  const n = SESSION_LENGTH;
  const stepVol = dailyVol / Math.sqrt(n);
  const w = new Float64Array(n + 1);
  for (let i = 1; i <= n; i += 1) w[i] = w[i - 1] + stepVol * r.normal();
  const lo = Math.log(open);
  const lc = Math.log(close);
  const prices = new Float64Array(n + 1);
  const weights = new Float64Array(n + 1);
  let weightSum = 0;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    prices[i] = Math.exp(lo + (lc - lo) * t + w[i] - t * w[n]);
    const move = i ? Math.abs(Math.log(prices[i] / prices[i - 1])) / stepVol : 1;
    weights[i] = (1 + 1.6 * Math.exp(-i / 25) + 1.1 * Math.exp(-(n - i) / 20)) * (0.6 + 0.4 * Math.min(3, move)) * (0.8 + 0.4 * r());
    weightSum += weights[i];
  }
  const result = { prices, weights, weightSum };
  if (pathCache.size > 400) pathCache.delete(pathCache.keys().next().value);
  pathCache.set(key, result);
  return result;
}

function dailySeries(symbol, untilDate) {
  const cfg = instrument(symbol);
  let entry = dailyCache.get(symbol);
  if (!entry) {
    entry = { bars: [], index: new Map() };
    dailyCache.set(symbol, entry);
  }
  const dailyVol = cfg.vol / Math.sqrt(252);
  let last = entry.bars.at(-1);
  let date = last ? last.date : addDays(ANCHOR, -1);
  while (!last || last.date < untilDate) {
    date = addDays(date, 1);
    if (!isTradingDay(date)) continue;
    const r = rng(`${symbol}|day|${date}`);
    const market = rng(`MARKET|day|${date}`).normal();
    const beta = cfg.type === 'index' ? 1 : 0.55;
    const z = beta * market + Math.sqrt(1 - beta * beta) * r.normal();
    const prevClose = last ? last.close : cfg.ref;
    const prevIv = last ? last.iv : cfg.vol;
    const prevFutOi = last ? last.futOI : cfg.oiScale * 6;
    const reversion = -0.03 * Math.log(prevClose / cfg.ref);
    const ret = reversion + dailyVol * (prevIv / cfg.vol) * z;
    const open = prevClose * Math.exp(0.22 * dailyVol * r.normal() + 0.25 * ret);
    const close = prevClose * Math.exp(ret);
    const iv = clamp(prevIv + 0.12 * (cfg.vol - prevIv) - 0.7 * ret + 0.004 * r.normal(), cfg.vol * 0.55, cfg.vol * 2.4);
    const oiSign = r() < 0.5 ? 1 : -1;
    const futOI = prevFutOi * Math.exp(0.06 * (0.7 * oiSign * Math.abs(z) + 0.5 * r.normal()) - 0.04 * Math.log(prevFutOi / (cfg.oiScale * 6)));
    const path = bridgePath(symbol, date, open, close, dailyVol * (iv / cfg.vol));
    let high = -Infinity;
    let low = Infinity;
    for (const p of path.prices) { if (p > high) high = p; if (p < low) low = p; }
    const volume = cfg.type === 'index' ? 0 : Math.round(cfg.oiScale * 1.6 * (0.7 + 0.6 * r()) * (1 + 0.35 * Math.abs(z)));
    last = { date, open, high, low, close, volume, futOI, iv, ret };
    entry.bars.push(last);
    entry.index.set(date, entry.bars.length - 1);
  }
  return entry;
}

function barAt(symbol, date) {
  const entry = dailySeries(symbol, date);
  const index = entry.index.get(date);
  return index === undefined ? null : { bar: entry.bars[index], prev: entry.bars[index - 1] || null, index, entry };
}

function progress(minute) {
  return Math.pow(clamp(minute / SESSION_LENGTH, 0, 1), 0.85);
}

/** Quote for a symbol at a session minute (cheap; used for rankings). */
export function quoteAt(symbol, sessionDate, minute) {
  const cfg = instrument(symbol);
  const found = barAt(symbol, sessionDate);
  const { bar, prev } = found;
  const dailyVol = (cfg.vol / Math.sqrt(252)) * (bar.iv / cfg.vol);
  const path = bridgePath(symbol, sessionDate, bar.open, bar.close, dailyVol);
  let high = -Infinity;
  let low = Infinity;
  let cumWeight = 0;
  for (let i = 0; i <= minute; i += 1) {
    const p = path.prices[i];
    if (p > high) high = p;
    if (p < low) low = p;
    cumWeight += path.weights[i];
  }
  const spot = path.prices[minute];
  const prevClose = prev ? prev.close : bar.open;
  const p = progress(minute);
  const futOI = roundLot((prev ? prev.futOI : bar.futOI) + (bar.futOI - (prev ? prev.futOI : bar.futOI)) * p, cfg.lot);
  const prevFutOI = roundLot(prev ? prev.futOI : bar.futOI, cfg.lot);
  const monthly = expiriesFor(false, sessionDate, { monthlyCount: 1 })[0];
  const futT = yearsToExpiry(monthly, sessionDate, minute);
  const prevFutT = yearsToExpiry(monthly, prev ? prev.date : sessionDate, SESSION_LENGTH);
  return {
    symbol,
    name: cfg.name,
    sector: cfg.sector || 'Index',
    spot,
    open: bar.open,
    high,
    low,
    prevClose,
    change: spot - prevClose,
    changePct: ((spot - prevClose) / prevClose) * 100,
    volume: Math.round(bar.volume * (cumWeight / path.weightSum)),
    futures: {
      expiry: monthly,
      price: roundTick(spot * Math.exp(RISK_FREE_RATE * futT)),
      prevClose: roundTick(prevClose * Math.exp(RISK_FREE_RATE * prevFutT)),
      oi: futOI,
      prevOi: prevFutOI,
    },
    atmIv: bar.iv,
    prevAtmIv: prev ? prev.iv : bar.iv,
    path,
    bar,
    prev,
  };
}

function smileIv(atmIv, strike, forward, T) {
  const k = clamp(Math.log(strike / forward) / (atmIv * Math.sqrt(T)), -4, 4);
  return clamp(atmIv * (1 - 0.07 * k + 0.035 * k * k), atmIv * 0.6, atmIv * 2.5);
}

function listingDate(expiry, weeklyContract) {
  return addDays(expiry, weeklyContract ? -35 : -95);
}

function isMonthlyExpiry(expiry) {
  return expiriesFor(false, expiry.slice(0, 8) + '01', { monthlyCount: 1 })[0] === expiry;
}

/**
 * Open interest (in units) for every strike of one expiry, given a reference
 * spot. Used for both closing OI and the intraday target.
 */
function oiProfile(symbol, expiry, date, strikes, sref, atmIv, trend) {
  const cfg = instrument(symbol);
  const monthly = isMonthlyExpiry(expiry);
  const listed = tradingDaysBetween(listingDate(expiry, !monthly), date);
  if (listed <= 0 || date > expiry) return strikes.map(() => [0, 0]);
  const daysLeft = Math.max(0, tradingDaysBetween(date, expiry));
  const maturity = 1 - Math.exp(-listed / 9);
  const farFactor = Math.exp(-Math.max(0, daysLeft - 6) / 22);
  const scale = cfg.oiScale * maturity * farFactor * (monthly ? 1 : 0.9);
  const T = Math.max(1, (Date.parse(expiry) - Date.parse(date)) / 86400000 + 0.5);
  const sd = Math.max(3 * cfg.step, sref * atmIv * Math.sqrt(T / 365));
  const putBias = clamp(1 + 4 * trend, 0.65, 1.4);
  const callBias = clamp(1 - 4 * trend, 0.65, 1.4);
  const big = cfg.step * 10;
  const mid = cfg.step * 2;
  return strikes.map(strike => {
    const x = (strike - sref) / sd;
    const pop = rng(`${symbol}|${expiry}|${strike}|pop`);
    const daily = rng(`${symbol}|${expiry}|${strike}|${date}`);
    const round = Math.abs(strike % big) < 1e-6 ? 1.7 : Math.abs(strike % mid) < 1e-6 ? 1.2 : 0.85;
    const callShape = Math.exp(-((x - 0.7) ** 2) / 2) * (x < 0 ? Math.exp(1.3 * x) : 1) + 0.12 * Math.exp(-(x * x) / 18);
    const putShape = Math.exp(-((x + 0.7) ** 2) / 2) * (x > 0 ? Math.exp(-1.3 * x) : 1) + 0.12 * Math.exp(-(x * x) / 18);
    const ce = scale * callShape * round * callBias * Math.exp(0.22 * pop.normal() + 0.06 * daily.normal());
    const pe = scale * putShape * round * putBias * Math.exp(0.22 * pop.normal() + 0.06 * daily.normal());
    return [roundLot(ce, cfg.lot), roundLot(pe, cfg.lot)];
  });
}

function trendBefore(entry, index) {
  const start = Math.max(0, index - 5);
  const a = entry.bars[start];
  const b = entry.bars[index];
  return a && b ? Math.log(b.close / a.close) : 0;
}

export function expiriesForSymbol(symbol, sessionDate) {
  const cfg = instrument(symbol);
  return expiriesFor(cfg.weekly, sessionDate);
}

/**
 * Full normalized snapshot for one symbol/expiry at the given session clock.
 * Shape is the provider contract consumed by engine/analytics.js.
 */
export function simulatedSnapshot(symbol, expiry, clock) {
  const cfg = instrument(symbol);
  const { date, minute } = clock;
  const quote = quoteAt(symbol, date, minute);
  const { bar, prev, path } = quote;
  const found = barAt(symbol, date);
  const prevDate = prev ? prev.date : previousTradingDay(date);

  const center = Math.round(quote.prevClose / cfg.step) * cfg.step;
  const strikes = [];
  for (let i = -STRIKES_EACH_SIDE; i <= STRIKES_EACH_SIDE; i += 1) {
    const strike = +(center + i * cfg.step).toFixed(2);
    if (strike > 0) strikes.push(strike);
  }

  const ivNow = (prev ? prev.iv : bar.iv) + (bar.iv - (prev ? prev.iv : bar.iv)) * (minute / SESSION_LENGTH);
  const ivPrev = prev ? prev.iv : bar.iv;
  const trendPrev = trendBefore(found.entry, Math.max(0, found.index - 1));
  const T = yearsToExpiry(expiry, date, minute);
  const Tprev = yearsToExpiry(expiry, prevDate, SESSION_LENGTH);
  const r = RISK_FREE_RATE;

  const prevOi = oiProfile(symbol, expiry, prevDate, strikes, quote.prevClose, ivPrev, trendPrev);

  const oiAt = m => {
    const bucket = Math.floor(m / OI_BUCKET) * OI_BUCKET;
    const spotAt = path.prices[bucket];
    const trendNow = trendPrev + Math.log(spotAt / quote.prevClose);
    const target = oiProfile(symbol, expiry, date, strikes, spotAt, ivNow, trendNow);
    const p = progress(bucket);
    return target.map((pair, i) => {
      const jitter = rng(`${symbol}|${expiry}|${strikes[i]}|${date}|${bucket}`);
      return pair.map((value, side) => {
        const base = prevOi[i][side];
        const raw = base + (value - base) * p * (1 + 0.05 * jitter.normal());
        return roundLot(raw, cfg.lot);
      });
    });
  };

  const nowOi = oiAt(minute);
  const forward = quote.spot * Math.exp(r * T);
  const prevForward = quote.prevClose * Math.exp(r * Tprev);
  const listedYesterday = prevOi.some(pair => pair[0] + pair[1] > 0);
  const volumeFrac = progress(minute);

  const chain = strikes.map((strike, i) => {
    const side = type => {
      const idx = type === 'CE' ? 0 : 1;
      const iv = smileIv(ivNow, strike, forward, T);
      const ivY = smileIv(ivPrev, strike, prevForward, Tprev);
      const ltp = roundTick(bsm(type, quote.spot, strike, T, r, iv).price);
      const prevLtp = listedYesterday ? roundTick(bsm(type, quote.prevClose, strike, Tprev, r, ivY).price) : null;
      const x = (strike - quote.spot) / Math.max(cfg.step * 3, quote.spot * ivNow * Math.sqrt(T));
      const churn = 1.6 * nowOi[i][idx] * Math.exp(-(x * x) / 1.4) + 1.4 * Math.abs(nowOi[i][idx] - prevOi[i][idx]);
      const volume = roundLot(churn * volumeFrac * (0.85 + 0.3 * rng(`${symbol}|${expiry}|${strike}|${date}|vol${idx}`)()), cfg.lot);
      return { ltp, prevLtp, oi: nowOi[i][idx], prevOi: prevOi[i][idx], volume };
    };
    return { strike, ce: side('CE'), pe: side('PE') };
  });

  // Intraday price (1-minute) and OI totals/per-strike (3-minute) series.
  const intradayPrice = [];
  let cumWeight = 0;
  for (let i = 0; i <= minute; i += 1) {
    cumWeight += path.weights[i];
    intradayPrice.push({
      minute: i,
      time: minuteLabel(i),
      price: +path.prices[i].toFixed(2),
      volume: cfg.type === 'index' ? null : Math.round(bar.volume * (path.weights[i] / path.weightSum)),
    });
  }
  const atmIndexNow = strikes.reduce((best, s, i) => Math.abs(s - quote.spot) < Math.abs(strikes[best] - quote.spot) ? i : best, 0);
  const trackLow = Math.max(0, atmIndexNow - 12);
  const trackHigh = Math.min(strikes.length - 1, atmIndexNow + 12);
  const intradayOi = [];
  for (let m = 0; m <= minute; m += OI_BUCKET) {
    const snapshot = m === Math.floor(minute / OI_BUCKET) * OI_BUCKET ? nowOi : oiAt(m);
    let totalCE = 0;
    let totalPE = 0;
    const byStrike = {};
    snapshot.forEach((pair, i) => {
      totalCE += pair[0];
      totalPE += pair[1];
      if (i >= trackLow && i <= trackHigh) byStrike[strikes[i]] = pair;
    });
    intradayOi.push({ minute: m, time: minuteLabel(m), totalCE, totalPE, strikes: byStrike });
  }

  // Closing OI for the previous sessions of this expiry (max pain tracker).
  const oiHistory = [];
  let d = date;
  for (let k = 0; k < 10; k += 1) {
    d = previousTradingDay(d);
    const at = barAt(symbol, d);
    if (!at) break;
    const profile = oiProfile(symbol, expiry, d, strikes, at.bar.close, at.bar.iv, trendBefore(at.entry, at.index));
    if (!profile.some(pair => pair[0] + pair[1] > 0)) break;
    oiHistory.unshift({ date: d, close: at.bar.close, chain: strikes.map((strike, i) => ({ strike, ceOI: profile[i][0], peOI: profile[i][1] })) });
  }
  oiHistory.push({ date, close: quote.spot, chain: strikes.map((strike, i) => ({ strike, ceOI: nowOi[i][0], peOI: nowOi[i][1] })) });

  const entry = found.entry;
  const history = entry.bars.slice(Math.max(0, found.index - 260), found.index).map(b => ({
    date: b.date, open: +b.open.toFixed(2), high: +b.high.toFixed(2), low: +b.low.toFixed(2), close: +b.close.toFixed(2),
    volume: b.volume, futOI: roundLot(b.futOI, cfg.lot),
  }));
  history.push({
    date, open: +bar.open.toFixed(2), high: +quote.high.toFixed(2), low: +quote.low.toFixed(2), close: +quote.spot.toFixed(2),
    volume: quote.volume, futOI: quote.futures.oi, partial: minute < SESSION_LENGTH,
  });

  return {
    source: 'simulated',
    symbol,
    name: cfg.name,
    type: cfg.type,
    lotSize: cfg.lot,
    step: cfg.step,
    asOf: sessionTimestamp(date, minute),
    session: { date, minute, time: minuteLabel(minute), status: clock.status, live: clock.live },
    quote: {
      spot: +quote.spot.toFixed(2), open: +bar.open.toFixed(2), high: +quote.high.toFixed(2), low: +quote.low.toFixed(2),
      prevClose: +quote.prevClose.toFixed(2), volume: quote.volume,
    },
    futures: quote.futures,
    expiry,
    expiries: expiriesForSymbol(symbol, date),
    T,
    r,
    chain,
    intraday: { price: intradayPrice, oi: intradayOi },
    history,
    oiHistory,
  };
}

/** Lightweight quotes for the whole universe (rankings, movers, positioning). */
export function simulatedQuotes(symbols, clock) {
  return symbols.map(symbol => {
    const q = quoteAt(symbol, clock.date, clock.minute);
    return {
      symbol, name: q.name, sector: q.sector,
      price: +q.spot.toFixed(2), prevClose: +q.prevClose.toFixed(2), open: +q.open.toFixed(2),
      high: +q.high.toFixed(2), low: +q.low.toFixed(2), change: +q.change.toFixed(2), changePct: +q.changePct.toFixed(2),
      volume: q.volume, futures: q.futures, atmIv: +(q.atmIv * 100).toFixed(2), prevAtmIv: +(q.prevAtmIv * 100).toFixed(2),
    };
  });
}

/** Daily closes for a range ending at the session date (for stock history). */
export function simulatedHistory(symbol, clock, days) {
  const found = barAt(symbol, clock.date);
  const cfg = instrument(symbol);
  return found.entry.bars.slice(Math.max(0, found.index - days + 1), found.index + 1).map(b => ({
    date: b.date, open: +b.open.toFixed(2), high: +b.high.toFixed(2), low: +b.low.toFixed(2), close: +b.close.toFixed(2),
    volume: b.volume, futOI: roundLot(b.futOI, cfg.lot),
  }));
}
