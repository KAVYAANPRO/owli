// Provider-independent analytics. Every figure here is derived from the
// normalized snapshot (spot, chain LTP/OI, intraday series), so the same
// formulas run on simulated data and on a live feed.
//
// Conventions (documented so readings are reproducible):
// - OI and volume are in units (shares/index units). Divide by lotSize for lots.
// - Greeks use Black-Scholes-Merton on spot with r = snapshot.r, q = 0. IV is
//   backed out of each LTP unless the provider supplies it.
// - Gamma exposure (GEX) assumes dealers are long calls and short puts:
//   GEX_K = (Γ_call·OI_call − Γ_put·OI_put) · S² · 1%, reported in ₹ crore per
//   1% move. Gamma flip is the spot level where total GEX changes sign.
// - Max pain is the settlement strike that minimizes the total intrinsic
//   value paid to option holders.
// - Build-up: price↑ OI↑ long build-up; price↓ OI↑ short build-up;
//   price↑ OI↓ short covering; price↓ OI↓ long unwinding.

import { bsm, impliedVol } from './blackscholes.js';

const CRORE = 1e7;

export function classifyBuildup(priceChange, oiChange) {
  if (priceChange === null || priceChange === undefined || !oiChange) return null;
  if (oiChange > 0) return priceChange >= 0 ? 'Long Buildup' : 'Short Buildup';
  return priceChange >= 0 ? 'Short Covering' : 'Long Unwinding';
}

export function maxPain(chain) {
  const pains = chain.map(candidate => ({
    strike: candidate.strike,
    pain: chain.reduce((total, row) => total
      + row.ceOI * Math.max(0, candidate.strike - row.strike)
      + row.peOI * Math.max(0, row.strike - candidate.strike), 0),
  }));
  const best = pains.reduce((a, b) => (b.pain < a.pain ? b : a), pains[0]);
  return { strike: best.strike, pain: best.pain, pains };
}

function totalGexAt(rows, S, T, r) {
  let total = 0;
  for (const row of rows) {
    if (row.ceOI && row.ceIV) total += bsm('CE', S, row.strike, T, r, row.ceIV / 100).gamma * row.ceOI;
    if (row.peOI && row.peIV) total -= bsm('PE', S, row.strike, T, r, row.peIV / 100).gamma * row.peOI;
  }
  return (total * S * S * 0.01) / CRORE;
}

// Gamma explodes at the money in the final hours before expiry, which would
// hide every other strike; the gamma map floors time to expiry at half a day.
const MIN_GEX_T = 0.5 / 365;

function gammaLevels(rows, spot, rawT, r, expectedMove) {
  const T = Math.max(rawT, MIN_GEX_T);
  const gammaOf = (type, row) => {
    const iv = type === 'CE' ? row.ceIV : row.peIV;
    return iv ? bsm(type, spot, row.strike, T, r, iv / 100).gamma : 0;
  };
  const strikes = rows.map(row => {
    const callGex = (gammaOf('CE', row) * row.ceOI * spot * spot * 0.01) / CRORE;
    const putGex = (-gammaOf('PE', row) * row.peOI * spot * spot * 0.01) / CRORE;
    return { strike: row.strike, callGex: +callGex.toFixed(2), putGex: +putGex.toFixed(2), netGex: +(callGex + putGex).toFixed(2) };
  });
  const net = strikes.reduce((sum, row) => sum + row.netGex, 0);
  // Walls: largest call gamma at/above spot, largest put gamma at/below spot.
  const above = strikes.filter(s => s.strike >= spot);
  const below = strikes.filter(s => s.strike <= spot);
  const callWall = (above.length ? above : strikes).reduce((a, b) => (b.callGex > a.callGex ? b : a)).strike;
  const putWall = (below.length ? below : strikes).reduce((a, b) => (b.putGex < a.putGex ? b : a)).strike;

  const span = Math.max(spot * 0.02, expectedMove * 3);
  const points = 161;
  const profile = [];
  for (let i = 0; i < points; i += 1) {
    const S = spot - span + (2 * span * i) / (points - 1);
    profile.push({ spot: +S.toFixed(2), gex: +totalGexAt(rows, S, T, r).toFixed(2) });
  }
  let flip = null;
  for (let i = 1; i < profile.length; i += 1) {
    const a = profile[i - 1];
    const b = profile[i];
    if ((a.gex <= 0 && b.gex > 0) || (a.gex >= 0 && b.gex < 0)) {
      const level = a.spot + ((b.spot - a.spot) * (0 - a.gex)) / (b.gex - a.gex);
      if (flip === null || Math.abs(level - spot) < Math.abs(flip - spot)) flip = level;
    }
  }
  return {
    unit: '₹ Cr per 1% move',
    net: +net.toFixed(2),
    flip: flip === null ? null : +flip.toFixed(2),
    callWall,
    putWall,
    regime: net >= 0 ? 'Positive gamma' : 'Negative gamma',
    regimeNote: net >= 0
      ? 'Dealer hedging tends to dampen moves (buy dips, sell rallies).'
      : 'Dealer hedging tends to amplify moves in the direction of the trend.',
    strikes,
    profile,
  };
}

function volumeProfile(series, bins = 24) {
  if (!series.length) return null;
  const prices = series.map(p => p.price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const width = (high - low) / bins || 1;
  const hasVolume = series.some(p => p.volume);
  const buckets = Array.from({ length: bins }, (_, i) => ({ priceLow: low + i * width, priceHigh: low + (i + 1) * width, volume: 0 }));
  series.forEach(p => {
    const idx = Math.min(bins - 1, Math.floor((p.price - low) / width));
    buckets[idx].volume += hasVolume ? p.volume || 0 : 1;
  });
  const total = buckets.reduce((s, b) => s + b.volume, 0);
  const pocIdx = buckets.reduce((best, b, i) => (b.volume > buckets[best].volume ? i : best), 0);
  // Value area: expand from POC until 70% of activity is covered.
  let lo = pocIdx;
  let hi = pocIdx;
  let covered = buckets[pocIdx].volume;
  while (covered < total * 0.7 && (lo > 0 || hi < bins - 1)) {
    const below = lo > 0 ? buckets[lo - 1].volume : -1;
    const above = hi < bins - 1 ? buckets[hi + 1].volume : -1;
    if (above >= below) { hi += 1; covered += above; } else { lo -= 1; covered += below; }
  }
  const mid = b => (b.priceLow + b.priceHigh) / 2;
  const last = prices.at(-1);
  const poc = mid(buckets[pocIdx]);
  const vah = buckets[hi].priceHigh;
  const val = buckets[lo].priceLow;
  const state = last > vah ? 'Breaking Out' : last < val ? 'Breaking Down' : 'Balanced';
  const lean = last > poc * 1.0005 ? 'Above POC' : last < poc * 0.9995 ? 'Below POC' : 'At POC';
  return {
    basis: hasVolume ? 'volume' : 'time-at-price',
    buckets: buckets.map(b => ({ price: +mid(b).toFixed(2), volume: b.volume })),
    pointOfControl: +poc.toFixed(2),
    valueAreaHigh: +vah.toFixed(2),
    valueAreaLow: +val.toFixed(2),
    state,
    lean,
  };
}

function fmtUnits(n) {
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '+';
  if (abs >= 1e7) return `${sign}${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}${(abs / 1e5).toFixed(1)} L`;
  return `${sign}${Math.round(abs).toLocaleString('en-IN')}`;
}

export function aggregateOiSeries(series, interval = 3) {
  const step = Math.max(3, Math.round(interval / 3) * 3);
  const picked = series.filter((p, i) => p.minute % step === 0 || i === series.length - 1);
  const first = series[0];
  return picked.map((p, i) => {
    const prev = picked[i - 1];
    return {
      time: p.time,
      minute: p.minute,
      totalCE: p.totalCE,
      totalPE: p.totalPE,
      ceDiff: prev ? p.totalCE - prev.totalCE : 0,
      peDiff: prev ? p.totalPE - prev.totalPE : 0,
      ceFromOpen: first ? p.totalCE - first.totalCE : 0,
      peFromOpen: first ? p.totalPE - first.totalPE : 0,
      pcr: p.totalCE ? +(p.totalPE / p.totalCE).toFixed(3) : null,
      strikes: p.strikes,
    };
  });
}

export function analyze(raw) {
  const { chain, quote, T, r, step, lotSize } = raw;
  const spot = quote.spot;

  const rows = chain.map(row => {
    const side = (type, data) => {
      const iv = data.iv ?? (data.ltp > 0 ? impliedVol(type, data.ltp, spot, row.strike, T, r) : null);
      const g = iv ? bsm(type, spot, row.strike, T, r, iv) : null;
      const ltpChange = data.prevLtp === null || data.prevLtp === undefined ? null : +(data.ltp - data.prevLtp).toFixed(2);
      const oiChange = data.prevOi === null || data.prevOi === undefined ? 0 : data.oi - data.prevOi;
      return {
        ltp: data.ltp,
        ltpChange,
        oi: data.oi,
        oiChange,
        volume: data.volume ?? 0,
        iv: iv ? +(iv * 100).toFixed(2) : null,
        delta: g ? +g.delta.toFixed(4) : null,
        gamma: g ? g.gamma : 0,
        theta: g ? +g.theta.toFixed(3) : null,
        vega: g ? +g.vega.toFixed(3) : null,
        buildup: classifyBuildup(ltpChange, oiChange),
      };
    };
    const ce = side('CE', row.ce);
    const pe = side('PE', row.pe);
    return {
      strike: row.strike,
      ceOI: ce.oi, peOI: pe.oi, ceChange: ce.oiChange, peChange: pe.oiChange,
      ceLtp: ce.ltp, peLtp: pe.ltp, ceLtpChange: ce.ltpChange, peLtpChange: pe.ltpChange,
      ceVolume: ce.volume, peVolume: pe.volume,
      ceIV: ce.iv, peIV: pe.iv,
      ceDelta: ce.delta, peDelta: pe.delta,
      ceGamma: ce.gamma, peGamma: pe.gamma,
      ceTheta: ce.theta, peTheta: pe.theta,
      ceVega: ce.vega, peVega: pe.vega,
      ceBuildup: ce.buildup, peBuildup: pe.buildup,
      pcr: ce.oi ? +(pe.oi / ce.oi).toFixed(2) : null,
      // Backwards-compatible aliases (call side)
      iv: ce.iv, delta: ce.delta,
    };
  });

  const atmRow = rows.reduce((a, b) => (Math.abs(b.strike - spot) < Math.abs(a.strike - spot) ? b : a), rows[0]);
  const atm = atmRow.strike;
  const atmIndex = rows.indexOf(atmRow);

  const sum = key => rows.reduce((s, row) => s + (row[key] || 0), 0);
  const totals = {
    ce: sum('ceOI'), pe: sum('peOI'),
    ceChange: sum('ceChange'), peChange: sum('peChange'),
    ceVolume: sum('ceVolume'), peVolume: sum('peVolume'),
  };
  totals.pcr = totals.ce ? +(totals.pe / totals.ce).toFixed(2) : null;
  totals.pcrChange = totals.ceChange ? +(totals.peChange / totals.ceChange).toFixed(2) : null;
  totals.volumePcr = totals.ceVolume ? +(totals.peVolume / totals.ceVolume).toFixed(2) : null;

  const mp = maxPain(rows);
  const byOi = key => [...rows].sort((a, b) => b[key] - a[key]);
  const resistanceRows = byOi('ceOI');
  const supportRows = byOi('peOI');

  const atmIvRaw = [atmRow.ceIV, atmRow.peIV].filter(Boolean);
  const atmIv = atmIvRaw.length ? atmIvRaw.reduce((a, b) => a + b, 0) / atmIvRaw.length : null;
  const expectedMove = atmIv ? spot * (atmIv / 100) * Math.sqrt(T) : 0;
  const ivAt = (target, key) => {
    const row = rows.reduce((a, b) => (Math.abs(b.strike - target) < Math.abs(a.strike - target) ? b : a), rows[0]);
    return row[key];
  };
  const skew = expectedMove
    ? +((ivAt(spot - expectedMove, 'peIV') || 0) - (ivAt(spot + expectedMove, 'ceIV') || 0)).toFixed(2)
    : null;

  const gamma = gammaLevels(rows, spot, T, r, expectedMove || spot * 0.01);

  // Market breath: writing around ATM (±5 strikes).
  const window = rows.slice(Math.max(0, atmIndex - 5), atmIndex + 6);
  const winCe = window.reduce((s, row) => s + row.ceChange, 0);
  const winPe = window.reduce((s, row) => s + row.peChange, 0);
  const winOi = window.reduce((s, row) => s + row.ceOI + row.peOI, 0) || 1;
  const npw = winPe - winCe;
  const npwRatio = npw / winOi;
  const npwLabel = npwRatio > 0.04 ? 'Put Writing' : npwRatio < -0.04 ? 'Call Writing' : 'Flat';
  const topCe = [...rows].sort((a, b) => b.ceChange - a.ceChange)[0];
  const topPe = [...rows].sort((a, b) => b.peChange - a.peChange)[0];
  const writingFlow = `Calls ${fmtUnits(topCe.ceChange)} at ${topCe.strike.toLocaleString('en-IN')} · Puts ${fmtUnits(topPe.peChange)} at ${topPe.strike.toLocaleString('en-IN')}`;

  const prevClose = quote.prevClose;
  const change = spot - prevClose;
  const futures = raw.futures ? {
    ...raw.futures,
    change: +(raw.futures.price - raw.futures.prevClose).toFixed(2),
    changePct: +(((raw.futures.price - raw.futures.prevClose) / raw.futures.prevClose) * 100).toFixed(2),
    oiChange: raw.futures.oi - raw.futures.prevOi,
    basis: +(raw.futures.price - spot).toFixed(2),
    buildup: classifyBuildup(raw.futures.price - raw.futures.prevClose, raw.futures.oi - raw.futures.prevOi),
  } : null;

  // Market read: transparent scoring with the reasons that produced it.
  const reasons = [];
  let score = 0;
  if (totals.pcr !== null) {
    if (totals.pcr >= 1.2) { score += 1; reasons.push(`PCR ${totals.pcr} — puts outweigh calls (supportive).`); }
    else if (totals.pcr <= 0.8) { score -= 1; reasons.push(`PCR ${totals.pcr} — calls outweigh puts (capping).`); }
    else reasons.push(`PCR ${totals.pcr} — balanced positioning.`);
  }
  if (npwLabel === 'Put Writing') { score += 1; reasons.push(`Net put writing ${fmtUnits(npw)} near ATM.`); }
  else if (npwLabel === 'Call Writing') { score -= 1; reasons.push(`Net call writing ${fmtUnits(-npw)} near ATM.`); }
  else reasons.push('Writing near ATM is evenly split.');
  if (futures?.buildup) {
    const map = { 'Long Buildup': 1, 'Short Covering': 0.5, 'Long Unwinding': -0.5, 'Short Buildup': -1 };
    score += map[futures.buildup];
    reasons.push(`Futures: ${futures.buildup} (${futures.changePct >= 0 ? '+' : ''}${futures.changePct}% price, ${fmtUnits(futures.oiChange)} OI).`);
  }
  const pullPts = mp.strike - spot;
  reasons.push(`Max pain ${mp.strike.toLocaleString('en-IN')} is ${Math.abs(pullPts).toFixed(0)} pts ${pullPts >= 0 ? 'above' : 'below'} spot.`);
  reasons.push(`${gamma.regime}: ${gamma.regimeNote}`);
  const positioning = score >= 1.5 ? 'Bullish' : score <= -1.5 ? 'Bearish' : score > 0.4 ? 'Mildly Bullish' : score < -0.4 ? 'Mildly Bearish' : 'Neutral';
  const flow = npwLabel === 'Put Writing' ? 'Bullish' : npwLabel === 'Call Writing' ? 'Bearish' : 'Neutral';

  const oiSeries = aggregateOiSeries(raw.intraday?.oi || [], 3);
  const priceSeries = (raw.intraday?.price || []).map(p => ({ minute: p.time, time: p.time, price: p.price, volume: p.volume }));

  const maxPainHistory = (raw.oiHistory || []).map(day => ({
    date: day.date,
    close: +day.close.toFixed(2),
    maxPain: maxPain(day.chain).strike,
  }));

  return {
    source: raw.source,
    symbol: raw.symbol,
    name: raw.name,
    type: raw.type,
    expiry: raw.expiry,
    expiries: raw.expiries,
    lotSize,
    step,
    asOf: raw.asOf,
    session: raw.session,
    base: spot,
    spot,
    atm,
    daysToExpiry: +(T * 365).toFixed(2),
    quote: {
      symbol: raw.symbol,
      price: spot,
      change: +change.toFixed(2),
      changePct: +((change / prevClose) * 100).toFixed(2),
      open: quote.open,
      high: quote.high,
      low: quote.low,
      prevClose,
      volume: quote.volume,
      status: raw.session?.status,
      lastUpdated: raw.asOf,
    },
    futures,
    rows,
    totals,
    maxPain: { strike: mp.strike, pain: mp.pain, distance: +(mp.strike - spot).toFixed(2) },
    pains: mp.pains,
    maxPainHistory,
    levels: {
      resistance: resistanceRows[0].strike,
      resistance2: resistanceRows[1]?.strike ?? null,
      support: supportRows[0].strike,
      support2: supportRows[1]?.strike ?? null,
    },
    iv: {
      atm: atmIv === null ? null : +atmIv.toFixed(2),
      skew,
      expectedMove: +expectedMove.toFixed(2),
      expectedMovePct: +((expectedMove / spot) * 100).toFixed(2),
      upper: +(spot + expectedMove).toFixed(2),
      lower: +(spot - expectedMove).toFixed(2),
    },
    gamma,
    breath: {
      npw,
      npwLabel,
      writingFlow,
      callWriting: winCe,
      putWriting: winPe,
      topCallStrike: topCe.strike,
      topPutStrike: topPe.strike,
    },
    read: { positioning, flow, regime: gamma.regime, score: +score.toFixed(2), reasons },
    priceSeries,
    oiSeries,
    minuteTotals: oiSeries.map(p => ({
      snapshotMinute: p.time, ce_MinDiff: p.ceDiff, pe_MinDiff: p.peDiff, totalCE_OI: p.totalCE, totalPE_OI: p.totalPE,
    })),
    volumeProfile: volumeProfile(raw.intraday?.price || []),
    history: raw.history || [],
  };
}

/** Rankings, movers and positioning across the F&O universe. */
export function universeAnalytics(quotes) {
  const rows = quotes.map(q => {
    const oiChange = q.futures ? q.futures.oi - q.futures.prevOi : null;
    const futChange = q.futures ? q.futures.price - q.futures.prevClose : q.change;
    return {
      symbol: q.symbol,
      name: q.name,
      sector: q.sector,
      price: q.price,
      change: q.change,
      changePct: q.changePct,
      open: q.open,
      high: q.high,
      low: q.low,
      prevClose: q.prevClose,
      volume: q.volume,
      turnoverCr: q.volume ? +((q.volume * q.price) / CRORE).toFixed(2) : null,
      oi: q.futures?.oi ?? null,
      oiChange,
      oiChangePct: q.futures?.prevOi ? +((oiChange / q.futures.prevOi) * 100).toFixed(2) : null,
      buildup: classifyBuildup(futChange, oiChange),
      atmIv: q.atmIv ?? null,
      ivChange: q.atmIv !== undefined && q.prevAtmIv !== undefined ? +(q.atmIv - q.prevAtmIv).toFixed(2) : null,
      rangePct: q.high && q.low ? +(((q.high - q.low) / q.prevClose) * 100).toFixed(2) : null,
    };
  });
  const groups = ['Long Buildup', 'Short Buildup', 'Short Covering', 'Long Unwinding'].map(label => {
    const members = rows.filter(row => row.buildup === label).sort((a, b) => Math.abs(b.oiChangePct || 0) - Math.abs(a.oiChangePct || 0));
    return { label, count: members.length, symbols: members.map(m => m.symbol), rows: members };
  });
  const advancers = rows.filter(row => row.changePct > 0).length;
  return {
    rows,
    positioning: groups,
    breadth: { advancers, decliners: rows.length - advancers, ratio: rows.length - advancers ? +(advancers / (rows.length - advancers)).toFixed(2) : null },
  };
}

export function sortUniverse(rows, sortBy = 'change', top = 100, direction = 'desc') {
  const key = String(sortBy).toLowerCase();
  const accessor = {
    change: r => r.changePct,
    changepct: r => r.changePct,
    price: r => r.price,
    volume: r => r.volume,
    turnover: r => r.turnoverCr,
    oi: r => r.oi,
    oichange: r => r.oiChangePct,
    iv: r => r.atmIv,
    range: r => r.rangePct,
    symbol: r => r.symbol,
  }[key] || (r => r.changePct);
  const sorted = [...rows].sort((a, b) => {
    const x = accessor(a);
    const y = accessor(b);
    if (typeof x === 'string') return x.localeCompare(y);
    return (y ?? -Infinity) - (x ?? -Infinity);
  });
  if (direction === 'asc') sorted.reverse();
  return sorted.slice(0, Math.max(1, Math.min(200, Number(top) || 100)));
}
