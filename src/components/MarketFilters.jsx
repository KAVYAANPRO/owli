import React from 'react';
import { SYMBOLS } from '../constants.js';
import { sourceLabel } from '../lib.js';

export function MarketFilters({ market, state, onUpdateState, children, showExpiry = true, showSymbol = true }) {
  const expiries = market?.expiries || [];
  return (
    <div className="filters">
      {showSymbol && (
        <label>
          SYMBOL
          <select id="symbol" value={state.symbol} onChange={e => onUpdateState({ symbol: e.target.value, expiry: '' })}>
            {SYMBOLS.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
      )}
      {showExpiry && (
        <label>
          EXPIRY
          <select id="expiry" value={market?.expiry || state.expiry} onChange={e => onUpdateState({ expiry: e.target.value })}>
            {expiries.map(e => (
              <option key={e} value={e}>
                {new Date(`${e}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })}
              </option>
            ))}
          </select>
        </label>
      )}
      {children}
      <span className={`filters-note ${market?.source === 'live' ? 'live' : ''}`}>{sourceLabel(market)}</span>
    </div>
  );
}
