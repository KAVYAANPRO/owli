import React from 'react';
import { SYMBOLS, money } from '../constants.js';
import { LineChart } from '../components/LineChart.jsx';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function StockHistoryPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading Stock History...</div>;

  const count = { '1D': 22, '1W': 35, '1M': 60, '3M': 90 }[state.range] || 22;
  const vals = (market.history || []).slice(-count).map(row => row.close);
  const latest = vals.at(-1) || market.base;
  const high = Math.max(...vals, latest);
  const low = Math.min(...vals, latest);

  return (
    <>
      <div className="filters">
        <label>
          RANGE
          <select
            id="range"
            value={state.range}
            onChange={e => onUpdateState({ range: e.target.value })}
          >
            {['1D', '1W', '1M', '3M'].map(x => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <span className="filters-note">Showing simulated market data · Instant switch</span>
      </div>

      <div className="metrics">
        <article className="metric">
          <span>SYMBOL</span>
          <strong>{state.symbol}</strong>
          <small className="up">Selected</small>
        </article>
        <article className="metric">
          <span>LATEST</span>
          <strong>
            <AnimatedNumber value={latest} format="money" prefix="₹" />
          </strong>
          <small className="up">▲ 1.24%</small>
        </article>
        <article className="metric">
          <span>HIGH</span>
          <strong>
            <AnimatedNumber value={high} format="money" prefix="₹" />
          </strong>
          <small className="up">Selected period</small>
        </article>
        <article className="metric">
          <span>LOW</span>
          <strong>
            <AnimatedNumber value={low} format="money" prefix="₹" />
          </strong>
          <small className="up">Selected period</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text={`${state.symbol} historical trend`} />
          </h2>
        </div>
        <LineChart values={vals} color="#00e5ff" />
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Historical observations" />
          </h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>DATE</th>
                <th>OPEN</th>
                <th>HIGH</th>
                <th>LOW</th>
                <th>CLOSE</th>
                <th>CHANGE</th>
              </tr>
            </thead>
            <tbody>
              {vals
                .slice(-10)
                .reverse()
                .map((v, i) => {
                  const histItem = market.history?.at(-1 - i);
                  const dateStr = histItem
                    ? new Date(histItem.date + 'T00:00:00Z').toLocaleDateString('en-IN')
                    : 'Recent';
                  const isUp = i % 2 === 0;
                  return (
                    <tr key={i} style={{ '--r-idx': i }}>
                      <th>{dateStr}</th>
                      <td>{money(v - 8)}</td>
                      <td>{money(v + 12)}</td>
                      <td>{money(v - 16)}</td>
                      <td>{money(v)}</td>
                      <td className={isUp ? 'up' : 'down'}>
                        {isUp ? '+' : '-'}
                        {(i * 0.2 + 0.5).toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
