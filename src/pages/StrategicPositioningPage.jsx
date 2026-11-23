import React from 'react';
import { SYMBOLS, money } from '../constants.js';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function StrategicPositioningPage({ market, state, onUpdateState, onSelectSymbol }) {
  if (!market) return <div className="loading-state">Loading Strategic Positioning...</div>;

  const labels = ['Long Buildup', 'Short Buildup', 'Short Covering', 'Long Unwinding'];
  let rows = [...(market.ranked || [])].filter(r =>
    r.symbol.toLowerCase().includes(state.search.toLowerCase())
  );

  rows.sort((a, b) => {
    if (state.sort === 'symbol') return a.symbol.localeCompare(b.symbol);
    if (state.sort === 'volume') return b.volume - a.volume;
    if (state.sort === 'price') return b.price - a.price;
    return b.change - a.change;
  });
  if (state.reverse) rows.reverse();

  return (
    <>
      <div className="filters">
        <label>
          SYMBOL
          <select
            id="symbol"
            value={state.symbol}
            onChange={e => onUpdateState({ symbol: e.target.value })}
          >
            {SYMBOLS.map(s => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          PERIOD
          <select
            id="interval"
            value={state.interval}
            onChange={e => onUpdateState({ interval: e.target.value })}
          >
            <option value="15">15</option>
            <option value="30">30</option>
            <option value="60">60</option>
          </select>
        </label>
        <span className="filters-note">Showing simulated market data · Instant switch</span>
      </div>

      <div className="metrics">
        {labels.map((x, i) => (
          <article key={x} className="metric">
            <span>{x.toUpperCase()}</span>
            <strong>
              <AnimatedNumber value={12 + i * 3} suffix=" stocks" />
            </strong>
            <small className={i % 2 === 0 ? 'up' : 'down'}>
              {i < 2 ? 'Positions added' : 'Positions reduced'}
            </small>
          </article>
        ))}
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Positioning matrix" />
          </h2>
        </div>
        <div className="position-grid">
          {labels.map((label, i) => (
            <article key={label} className="position-card" style={{ '--tile-idx': i }}>
              <span className={`position-dot ${i % 2 ? 'blue' : 'orange-bg'}`} />
              <h3>{label}</h3>
              <p>{['RELIANCE', 'TCS', 'SBIN', 'INFY', 'HDFCBANK'].slice(i, i + 3).join(' · ')}</p>
              <strong>
                <AnimatedNumber value={12 + i * 3} />
              </strong>
              <small>instruments</small>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Activity by symbol" />
          </h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>
                  <button onClick={() => onUpdateState({ sort: 'symbol', reverse: !state.reverse })}>
                    SYMBOL ↕
                  </button>
                </th>
                <th>
                  <button onClick={() => onUpdateState({ sort: 'price', reverse: !state.reverse })}>
                    PRICE ↕
                  </button>
                </th>
                <th>
                  <button onClick={() => onUpdateState({ sort: 'change', reverse: !state.reverse })}>
                    CHANGE ↕
                  </button>
                </th>
                <th>
                  <button onClick={() => onUpdateState({ sort: 'volume', reverse: !state.reverse })}>
                    VOLUME ↕
                  </button>
                </th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.symbol} style={{ '--r-idx': i }}>
                  <th>{r.symbol}</th>
                  <td>₹{money(r.price)}</td>
                  <td className={r.change >= 0 ? 'up' : 'down'}>
                    {r.change >= 0 ? '+' : ''}
                    {r.change}%
                  </td>
                  <td>{money(r.volume)}</td>
                  <td>
                    <button className="row-link" onClick={() => onSelectSymbol(r.symbol)}>
                      Open dashboard
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
