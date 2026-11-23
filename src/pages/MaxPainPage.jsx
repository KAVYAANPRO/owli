import React from 'react';
import { SYMBOLS, money } from '../constants.js';
import { BarChart } from '../components/BarChart.jsx';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function MaxPainPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading Max Pain...</div>;

  const min = market.maxPain;
  const dist = Math.abs(market.base - min.strike).toFixed(0);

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
          EXPIRY
          <input
            id="expiry"
            type="date"
            value={state.expiry}
            onChange={e => onUpdateState({ expiry: e.target.value })}
          />
        </label>
        <span className="filters-note">Showing simulated market data · Instant switch</span>
      </div>

      <div className="metrics">
        <article className="metric">
          <span>MAX PAIN STRIKE</span>
          <strong>
            <AnimatedNumber value={min.strike} format="money" prefix="₹" />
          </strong>
          <small className="up">Lowest aggregate pain</small>
        </article>
        <article className="metric">
          <span>SPOT</span>
          <strong>
            <AnimatedNumber value={market.base} format="money" prefix="₹" />
          </strong>
          <small className="up">Current reference</small>
        </article>
        <article className="metric">
          <span>DISTANCE</span>
          <strong>
            <AnimatedNumber value={parseFloat(dist)} suffix=" pts" />
          </strong>
          <small className="up">From spot</small>
        </article>
        <article className="metric">
          <span>EXPIRY</span>
          <strong>{state.expiry}</strong>
          <small className="up">Selected series</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Max pain by strike" />
          </h2>
        </div>
        <BarChart rows={market.pains} field="pain" color="#00e5ff" />
        <p className="method-note">
          Max pain is calculated from the illustrative open interest above. It is not a forecast or
          recommendation.
        </p>
      </section>
    </>
  );
}
