import React from 'react';
import { SYMBOLS, TICKER_DATA } from '../constants.js';

export function ScripBar({ currentSymbol, onSelectSymbol, onOpenCmd, onSignOut }) {
  return (
    <div className="scrip-bar" aria-label="Underlying instruments and quick search">
      <div className="scrip-chips-wrap" role="toolbar" aria-label="Select underlying instrument">
        {SYMBOLS.map(sym => {
          const item = TICKER_DATA.find(t => t.symbol === sym) || { change: 0.1, up: true };
          const isActive = currentSymbol === sym;
          return (
            <button
              key={sym}
              className={`scrip-chip ${isActive ? 'active' : ''}`}
              onClick={() => onSelectSymbol?.(sym)}
              title={`Switch active instrument to ${sym}`}
            >
              {sym}
              <small className={item.up ? 'up' : 'down'}>
                {item.up ? '+' : ''}
                {item.change}%
              </small>
            </button>
          );
        })}
      </div>

      <div className="scrip-bar-actions">
        <button
          className="cmd-trigger-btn"
          onClick={onOpenCmd}
          aria-label="Quick Search"
          title="Search pages and instruments (Ctrl + K)"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" fill="none" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span>Search</span> <kbd>Ctrl K</kbd>
        </button>

        <button
          className="avatar"
          onClick={onSignOut}
          title="Profile: Demo Trader · Click to sign out"
          aria-label="User Profile / Sign out"
        >
          O
        </button>
      </div>
    </div>
  );
}
