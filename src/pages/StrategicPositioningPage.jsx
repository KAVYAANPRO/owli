import React from 'react';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { BUILDUP_TONE, compact, pct, price, toneClass, useApi, sourceLabel } from '../lib.js';

const LABELS = ['Long Buildup', 'Short Buildup', 'Short Covering', 'Long Unwinding'];
const MEANING = {
  'Long Buildup': 'Price ↑ · OI ↑ — fresh longs',
  'Short Buildup': 'Price ↓ · OI ↑ — fresh shorts',
  'Short Covering': 'Price ↑ · OI ↓ — shorts exiting',
  'Long Unwinding': 'Price ↓ · OI ↓ — longs exiting',
};

export function StrategicPositioningPage({ market, state, onUpdateState, onSelectSymbol, refreshKey }) {
  const { data, loading, error } = useApi(`/api/strategic-positioning?period=${state.period}`, refreshKey);
  const groups = data?.groups || [];
  const byLabel = Object.fromEntries(groups.map(g => [g.label, g]));
  const all = groups.flatMap(g => g.rows);

  let rows = all.filter(r => r.symbol.toLowerCase().includes(state.search.toLowerCase()));
  const sorters = {
    symbol: (a, b) => a.symbol.localeCompare(b.symbol),
    price: (a, b) => b.price - a.price,
    oi: (a, b) => (b.oiChangePct ?? 0) - (a.oiChangePct ?? 0),
    change: (a, b) => b.changePct - a.changePct,
  };
  rows.sort(sorters[state.sort] || sorters.change);
  if (state.reverse) rows.reverse();
  const sortBy = key => onUpdateState({ sort: key, reverse: state.sort === key ? !state.reverse : false });

  return (
    <>
      <div className="filters">
        <label>
          PERIOD
          <select id="period" value={state.period} onChange={e => onUpdateState({ period: e.target.value })}>
            <option value="1D">Today</option>
            <option value="1W">1 Week</option>
            <option value="2W">2 Weeks</option>
            <option value="1M">1 Month</option>
          </select>
        </label>
        <label>
          SEARCH
          <input type="search" value={state.search} onChange={e => onUpdateState({ search: e.target.value })} placeholder="Symbol..." />
        </label>
        <span className="filters-note">{sourceLabel(market)} · Near-month futures price and OI</span>
      </div>

      {error && <div className="auth-error">{error.message}</div>}

      <div className="metrics">
        {LABELS.map(label => (
          <article key={label} className="metric">
            <span>{label.toUpperCase()}</span>
            <strong><AnimatedNumber value={byLabel[label]?.count ?? 0} suffix=" stocks" /></strong>
            <small className={BUILDUP_TONE[label]}>{MEANING[label]}</small>
          </article>
        ))}
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Positioning matrix" /></h2>
          {loading && <span className="tag">UPDATING</span>}
        </div>
        <div className="position-grid">
          {LABELS.map((label, i) => (
            <article key={label} className="position-card" style={{ '--tile-idx': i }}>
              <span className={`position-dot ${BUILDUP_TONE[label] === 'up' ? 'orange-bg' : 'blue'}`} />
              <h3>{label}</h3>
              <p>
                {(byLabel[label]?.symbols || []).slice(0, 6).map((s, j) => (
                  <React.Fragment key={s}>
                    {j ? ' · ' : ''}
                    <button className="row-link" onClick={() => onSelectSymbol(s)}>{s}</button>
                  </React.Fragment>
                ))}
                {!byLabel[label]?.count && 'None'}
              </p>
              <strong><AnimatedNumber value={byLabel[label]?.count ?? 0} /></strong>
              <small>instruments</small>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Activity by symbol" /></h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th><button onClick={() => sortBy('symbol')}>SYMBOL ↕</button></th>
                <th><button onClick={() => sortBy('price')}>PRICE ↕</button></th>
                <th><button onClick={() => sortBy('change')}>PRICE CHG ↕</button></th>
                <th><button onClick={() => sortBy('oi')}>OI CHG ↕</button></th>
                <th>FUT OI</th>
                <th>SIGNAL</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.symbol} style={{ '--r-idx': i }}>
                  <th>{r.symbol}</th>
                  <td>₹{price(r.price)}</td>
                  <td className={toneClass(r.changePct)}>{pct(r.changePct)}</td>
                  <td className={toneClass(r.oiChangePct)}>{pct(r.oiChangePct)}</td>
                  <td>{compact(r.oi)}</td>
                  <td className={BUILDUP_TONE[r.buildup]}>{r.buildup || '—'}</td>
                  <td><button className="row-link" onClick={() => onSelectSymbol(r.symbol)}>Open dashboard</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
