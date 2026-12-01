// Realism diagnostics for the simulated market feed.
// Usage (from the repo root):  node scripts/diagnose-sim.mjs
// Compares the simulator against rough real-NSE benchmarks (printed in each header).
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(process.argv[2] || process.cwd());
const imp = p => import(pathToFileURL(resolve(root, p)).href);
const { simulatedSnapshot, expiriesForSymbol, quoteAt, simulatedQuotes } = await imp('backend/engine/simulator.js');
const { analyze } = await imp('backend/engine/analytics.js');
const { STOCK_SYMBOLS } = await imp('backend/engine/instruments.js');
const clock = { date: '2026-11-24', minute: 375, status: 'Market Closed', live: false };
const f = n => (n / 1e5).toFixed(1) + 'L';

const sessions = sym => {
  let d = '2026-06-01';
  const out = [];
  for (let i = 0; i < 160; i += 1) {
    d = new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10);
    const dow = new Date(d).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    out.push(quoteAt(sym, d, 375));
  }
  return out;
};
const stats = sym => {
  const qs = sessions(sym);
  const rets = qs.map(q => q.changePct);
  const m = rets.reduce((a, b) => a + b, 0) / rets.length;
  const sd = Math.sqrt(rets.reduce((a, b) => a + (b - m) ** 2, 0) / rets.length);
  const kurt = rets.reduce((a, b) => a + ((b - m) / sd) ** 4, 0) / rets.length;
  const range = qs.map(q => ((q.high - q.low) / q.prevClose) * 100);
  return { sd: +sd.toFixed(2), maxAbs: +Math.max(...rets.map(Math.abs)).toFixed(2), kurt: +kurt.toFixed(2), avgRange: +(range.reduce((a, b) => a + b, 0) / range.length).toFixed(2) };
};
const corr = (a, b) => {
  const n = a.length; const ma = a.reduce((x, y) => x + y) / n; const mb = b.reduce((x, y) => x + y) / n;
  let c = 0; let va = 0; let vb = 0;
  for (let i = 0; i < n; i += 1) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; }
  return +(c / Math.sqrt(va * vb)).toFixed(2);
};
const rs = sym => sessions(sym).map(q => q.changePct);

console.log('1) daily return stats  (real NIFTY: sd~0.7, kurt 4-6, avgRange~1.0; stocks sd 1.2-1.8, range 1.6-2.4)');
for (const s of ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'TATAMOTORS', 'TCS']) console.log(' ', s, stats(s));

console.log('2) correlations  (real: HDFCBANK~ICICIBANK ~0.7, HDFCBANK~TCS ~0.25-0.4, NIFTY~HDFCBANK ~0.8)');
console.log('  HDFCBANK~ICICIBANK', corr(rs('HDFCBANK'), rs('ICICIBANK')), '| HDFCBANK~TCS', corr(rs('HDFCBANK'), rs('TCS')), '| NIFTY~HDFCBANK', corr(rs('NIFTY'), rs('HDFCBANK')));

const expiry = expiriesForSymbol('NIFTY', clock.date)[1];
const a = analyze(simulatedSnapshot('NIFTY', expiry, clock));
const tape = a.oiSeries.filter((_, i) => i % 5 === 0);
console.log(`3) NIFTY ${expiry} total OI tape every 15 min  (real: lumpy, not monotone, mostly rises on non-expiry days)`);
tape.forEach((p, i) => console.log(' ', p.time, 'CE', f(p.totalCE), 'PE', f(p.totalPE), i ? `dCE ${f(p.totalCE - tape[i - 1].totalCE)} dPE ${f(p.totalPE - tape[i - 1].totalPE)}` : ''));
const diffs = a.oiSeries.slice(1).map((p, i) => p.totalCE - a.oiSeries[i].totalCE);
console.log('  share of negative 3-min call-OI changes:', (diffs.filter(x => x < 0).length / diffs.length).toFixed(2), '(real ~0.30-0.45)');
console.log('  totals CE/PE', f(a.totals.ce), f(a.totals.pe), 'PCR', a.totals.pcr, '| peak per-strike CE OI', f(Math.max(...a.rows.map(r => r.ceOI))), '(real weekly peak ~100-150L)');

const q = simulatedQuotes(STOCK_SYMBOLS, clock);
const turnover = s => (q.find(x => x.symbol === s).volume * q.find(x => x.symbol === s).price / 1e7).toFixed(0);
console.log('4) turnover ₹ Cr  (real: RELIANCE ~1800, HDFCBANK ~2200, WIPRO ~300)');
console.log('  RELIANCE', turnover('RELIANCE'), '| HDFCBANK', turnover('HDFCBANK'), '| WIPRO', turnover('WIPRO'));
console.log('5) breadth: advancers', q.filter(x => x.changePct > 0).length, 'decliners', q.filter(x => x.changePct < 0).length);
