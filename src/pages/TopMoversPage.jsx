import React from 'react';
import { money } from '../constants.js';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function TopMoversPage({ market, onSelectSymbol }) {
  if (!market) return <div className="loading-state">Loading Top Movers...</div>;

  const rows = market.ranked || [];
  const gainers = rows.filter(r => r.change > 0);
  const losers = rows.filter(r => r.change < 0);

  const renderMiniMovers = list => (
    <div className="mover-list">
      {list.map(r => (
        <button key={r.symbol} onClick={() => onSelectSymbol(r.symbol)}>
          <strong>{r.symbol}</strong>
          <span>₹{money(r.price)}</span>
          <b className={r.change >= 0 ? 'up' : 'down'}>
            {r.change >= 0 ? '+' : ''}
            {r.change}%
          </b>
        </button>
      ))}
    </div>
  );

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          <TypewriterText text="Near-month futures movers" />
        </h2>
      </div>
      <p className="panel-sub">Ranked change in this illustrative market session.</p>
      <div className="two-col">
        <div>
          <h3 className="table-title up">▲ Top Gainers</h3>
          {renderMiniMovers(gainers)}
        </div>
        <div>
          <h3 className="table-title down">▼ Top Losers</h3>
          {renderMiniMovers(losers)}
        </div>
      </div>
    </section>
  );
}
