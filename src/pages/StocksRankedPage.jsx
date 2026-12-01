import React from 'react';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { BUILDUP_TONE, compact, pct, price, toneClass } from '../lib.js';

const SORTS = {
  symbol: (a, b) => a.symbol.localeCompare(b.symbol),
  price: (a, b) => b.price - a.price,
  change: (a, b) => b.changePct - a.changePct,
  volume: (a, b) => (b.volume ?? 0) - (a.volume ?? 0),
  turnover: (a, b) => (b.turnoverCr ?? 0) - (a.turnoverCr ?? 0),
  oi: (a, b) => (b.oiChangePct ?? 0) - (a.oiChangePct ?? 0),
  iv: (a, b) => (b.atmIv ?? 0) - (a.atmIv ?? 0),
};

export function StocksRankedPage({ market, state, onUpdateState, onSelectSymbol }) {
  if (!market) return <div className="loading-state">Loading Stocks Ranked...</div>;

  const sectors = [...new Set((market.ranked || []).map(r => r.sector))].sort();
  let rows = (market.ranked || []).filter(r =>
    (r.symbol + r.name).toLowerCase().includes(state.search.toLowerCase()) && (!state.sector || r.sector === state.sector));
  rows = [...rows].sort(SORTS[state.sort] || SORTS.change);
  if (state.reverse) rows.reverse();
  const sortBy = key => onUpdateState({ sort: key, reverse: state.sort === key ? !state.reverse : false });
  const b = market.breadth;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2><TypewriterText text="Market rankings" /></h2>
        {b && <span className="tag">▲ {b.advancers} · ▼ {b.decliners} · A/D {b.ratio ?? '—'}</span>}
      </div>
      <div className="table-toolbar">
        <input id="stock-search" type="search" placeholder="Search symbols..." value={state.search} onChange={e => onUpdateState({ search: e.target.value })} />
        <select value={state.sector || ''} onChange={e => onUpdateState({ sector: e.target.value })} aria-label="Sector">
          <option value="">All sectors</option>
          {sectors.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <div className="segmented">
          {[['change', 'Change'], ['turnover', 'Turnover'], ['oi', 'OI Change'], ['iv', 'IV']].map(([key, label]) => (
            <button key={key} className={state.sort === key ? 'selected' : ''} onClick={() => onUpdateState({ sort: key, reverse: false })}>{label}</button>
          ))}
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th><button onClick={() => sortBy('symbol')}>SYMBOL ↕</button></th>
              <th><button onClick={() => sortBy('price')}>PRICE ↕</button></th>
              <th><button onClick={() => sortBy('change')}>CHANGE ↕</button></th>
              <th><button onClick={() => sortBy('volume')}>VOLUME ↕</button></th>
              <th><button onClick={() => sortBy('turnover')}>TURNOVER ↕</button></th>
              <th><button onClick={() => sortBy('oi')}>FUT OI CHG ↕</button></th>
              <th><button onClick={() => sortBy('iv')}>ATM IV ↕</button></th>
              <th>BUILD-UP</th>
              <th>ACTION</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.symbol} style={{ '--r-idx': i }}>
                <td>{i + 1}</td>
                <th title={`${r.name} · ${r.sector}`}>{r.symbol}</th>
                <td>₹{price(r.price)}</td>
                <td className={toneClass(r.changePct)}>{pct(r.changePct)}</td>
                <td>{compact(r.volume)}</td>
                <td>{r.turnoverCr === null ? '—' : `₹${r.turnoverCr.toLocaleString('en-IN')} Cr`}</td>
                <td className={toneClass(r.oiChangePct)}>{pct(r.oiChangePct)}</td>
                <td>{r.atmIv ?? '—'}%{r.ivChange !== null && <small className={toneClass(r.ivChange)}> {r.ivChange >= 0 ? '+' : ''}{r.ivChange}</small>}</td>
                <td className={BUILDUP_TONE[r.buildup]}>{r.buildup || '—'}</td>
                <td><button className="row-link" onClick={() => onSelectSymbol(r.symbol)}>Open dashboard</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
