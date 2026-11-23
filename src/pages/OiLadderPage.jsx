import React from 'react';
import { SYMBOLS, money } from '../constants.js';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function OiLadderPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading OI Ladder...</div>;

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

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Strike-level open interest" />
          </h2>
        </div>
        <p className="panel-sub">
          Compare call and put positioning around the at-the-money strike.
        </p>
        <div className="ladder">
          <div className="ladder-head">
            <span>CALL OI</span>
            <span>STRIKE</span>
            <span>PUT OI</span>
          </div>
          {market.rows.map((r, i) => (
            <div
              key={r.strike}
              className={`ladder-row ${r.strike === market.atm ? 'atm' : ''}`}
              style={{ '--row-index': i }}
            >
              <div>
                <span>{money(r.ceOI)}</span>
                <i style={{ width: `${Math.min(100, (r.ceOI / 1e6) * 100)}%` }} />
              </div>
              <strong>{money(r.strike)}</strong>
              <div>
                <i style={{ width: `${Math.min(100, (r.peOI / 1e6) * 100)}%` }} />
                <span>{money(r.peOI)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
