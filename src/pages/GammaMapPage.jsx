import React from 'react';
import { SYMBOLS, money, seed } from '../constants.js';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function GammaMapPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading Gamma Map...</div>;

  const sVal = seed(state.symbol);
  const netGex = ((sVal % 60) - 24).toFixed(1);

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
          <span>NET GEX</span>
          <strong>
            <AnimatedNumber value={parseFloat(netGex)} suffix=" B" />
          </strong>
          <small className="up">Illustrative exposure</small>
        </article>
        <article className="metric">
          <span>GAMMA FLIP</span>
          <strong>
            <AnimatedNumber value={market.atm - market.step} format="money" prefix="₹" />
          </strong>
          <small className="up">Reference level</small>
        </article>
        <article className="metric">
          <span>CALL WALL</span>
          <strong>
            <AnimatedNumber value={market.atm + 3 * market.step} format="money" prefix="₹" />
          </strong>
          <small className="up">High call gamma</small>
        </article>
        <article className="metric">
          <span>PUT WALL</span>
          <strong>
            <AnimatedNumber value={market.atm - 2 * market.step} format="money" prefix="₹" />
          </strong>
          <small className="up">High put gamma</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Gamma exposure by strike" />
          </h2>
        </div>
        <div className="gamma-chart">
          {market.rows.map((r, i) => {
            const widthPct = 25 + ((i * 17 + sVal) % 70);
            const isCall = i >= 8;
            const expVal = (((i * 17 + sVal) % 75) + 12).toFixed(1);
            return (
              <div key={r.strike} style={{ '--row-index': i }}>
                <span>{money(r.strike)}</span>
                <i
                  style={{
                    width: `${widthPct}%`,
                    background: isCall ? '#ff5500' : '#00e5ff',
                  }}
                />
                <small>
                  {isCall ? '+' : '-'}
                  {expVal}
                </small>
              </div>
            );
          })}
        </div>
        <p className="method-note">Exposure is simulated for interface demonstration.</p>
      </section>
    </>
  );
}
