import React from 'react';
import { money } from '../constants.js';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function StocksRankedPage({ market, state, onUpdateState, onSelectSymbol }) {
  if (!market) return <div className="loading-state">Loading Stocks Ranked...</div>;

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
    <section className="panel">
      <div className="panel-head">
        <h2>
          <TypewriterText text="Market rankings" />
        </h2>
      </div>
      <div className="table-toolbar">
        <input
          id="stock-search"
          type="search"
          placeholder="Search symbols..."
          value={state.search}
          onChange={e => onUpdateState({ search: e.target.value })}
        />
        <div className="segmented">
          <button
            className={state.sort === 'change' ? 'selected' : ''}
            onClick={() => onUpdateState({ sort: 'change' })}
          >
            Change
          </button>
          <button
            className={state.sort === 'volume' ? 'selected' : ''}
            onClick={() => onUpdateState({ sort: 'volume' })}
          >
            Volume
          </button>
        </div>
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
  );
}
