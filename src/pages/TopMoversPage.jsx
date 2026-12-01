import React from 'react';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { compact, pct, price, toneClass, useApi } from '../lib.js';

export function TopMoversPage({ onSelectSymbol, refreshKey }) {
  const { data, error } = useApi('/api/market/top-movers?topN=8', refreshKey);
  if (error) return <div className="loading-state">Could not load movers: {error.message}</div>;
  if (!data) return <div className="loading-state">Loading Top Movers...</div>;

  const list = (rows, metric) => (
    <div className="mover-list">
      {rows.map(r => (
        <button key={r.symbol} onClick={() => onSelectSymbol(r.symbol)} title={r.name}>
          <strong>{r.symbol}</strong>
          <span>₹{price(r.price)}</span>
          {metric(r)}
        </button>
      ))}
    </div>
  );
  const change = r => <b className={toneClass(r.changePct)}>{pct(r.changePct)}</b>;

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Near-month futures movers" /></h2>
          <span className="tag">▲ {data.breadth.advancers} · ▼ {data.breadth.decliners}</span>
        </div>
        <p className="panel-sub">Percentage change from the previous close across the F&amp;O stock universe.</p>
        <div className="two-col">
          <div>
            <h3 className="table-title up">▲ Top Gainers</h3>
            {data.gainers.length ? list(data.gainers, change) : <p className="panel-sub">No advancing stocks.</p>}
          </div>
          <div>
            <h3 className="table-title down">▼ Top Losers</h3>
            {data.losers.length ? list(data.losers, change) : <p className="panel-sub">No declining stocks.</p>}
          </div>
        </div>
      </section>

      <div className="two-col">
        <section className="panel">
          <div className="panel-head"><h2><TypewriterText text="Most active by turnover" /></h2></div>
          {list(data.mostActive, r => <b>₹{(r.turnoverCr ?? 0).toLocaleString('en-IN')} Cr</b>)}
        </section>
        <section className="panel">
          <div className="panel-head"><h2><TypewriterText text="Biggest futures OI additions" /></h2></div>
          {list(data.oiGainers, r => <b className={toneClass(r.oiChangePct)}>{pct(r.oiChangePct)} · {compact(r.oiChange, { sign: true })}</b>)}
        </section>
      </div>
    </>
  );
}
