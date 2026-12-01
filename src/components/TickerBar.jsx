import React, { useState, useEffect } from 'react';
import { money } from '../constants.js';

export function getMarketStatus(date = new Date()) {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour12: false,
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    const getPart = type => parts.find(p => p.type === type)?.value;

    const weekday = getPart('weekday'); // 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'
    const hour = parseInt(getPart('hour'), 10);
    const minute = parseInt(getPart('minute'), 10);

    const isWeekend = weekday === 'Sat' || weekday === 'Sun';
    const totalMinutes = hour * 60 + minute;

    // Regular NSE/BSE continuous trading session: 09:15 to 15:30 IST
    const openMinutes = 9 * 60 + 15; // 555
    const closeMinutes = 15 * 60 + 30; // 930

    const isOpen = !isWeekend && totalMinutes >= openMinutes && totalMinutes < closeMinutes;

    return {
      isOpen,
      statusText: isOpen ? 'Market Open' : 'Market Closed',
      timeText: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} IST`,
    };
  } catch {
    const utc = date.getTime() + date.getTimezoneOffset() * 60000;
    const ist = new Date(utc + 3600000 * 5.5);
    const day = ist.getDay();
    const isWeekend = day === 0 || day === 6;
    const hour = ist.getHours();
    const minute = ist.getMinutes();
    const totalMinutes = hour * 60 + minute;
    const isOpen = !isWeekend && totalMinutes >= 555 && totalMinutes < 930;

    return {
      isOpen,
      statusText: isOpen ? 'Market Open' : 'Market Closed',
      timeText: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} IST`,
    };
  }
}

export function TickerBar({ onSelectSymbol, tickers = [] }) {
  const [paused, setPaused] = useState(false);
  const [status, setStatus] = useState(() => getMarketStatus());
  const quotes = tickers.map(t => ({ symbol: t.symbol, price: t.price, change: t.changePct, up: t.changePct >= 0 }));
  const items = [...quotes, ...quotes];

  useEffect(() => {
    const interval = setInterval(() => {
      setStatus(getMarketStatus());
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="ticker-wrap" aria-label="Market Ticker Ribbon">
      <div
        className={`ticker-label ${status.isOpen ? 'open' : 'closed'}`}
        title={`NSE/BSE Trading Hours: Mon-Fri 09:15 - 15:30 IST (Current: ${status.timeText})`}
      >
        <i className="ticker-pulse" aria-hidden="true" />
        <span>{status.statusText}</span>
      </div>
      <div className="ticker-track-container" id="ticker-track-container">
        <div className={`ticker-track ${paused ? 'paused' : ''}`} id="ticker-track">
          {items.map((t, idx) => (
            <div
              key={`${t.symbol}-${idx}`}
              className="ticker-item"
              onClick={() => onSelectSymbol?.(t.symbol)}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && onSelectSymbol?.(t.symbol)}
            >
              <strong>{t.symbol}</strong>
              <span className="ticker-val">₹{money(t.price)}</span>
              <span className={t.up ? 'up' : 'down'}>
                {t.up ? '▲ +' : '▼ -'}
                {Math.abs(t.change)}%
              </span>
            </div>
          ))}
        </div>
      </div>
      <button
        className="ticker-control"
        id="ticker-toggle-btn"
        aria-label={paused ? 'Play market ticker' : 'Pause market ticker'}
        title={paused ? 'Play market ticker' : 'Pause market ticker'}
        onClick={() => setPaused(!paused)}
      >
        {paused ? '▶ Play' : '❚❚ Pause'}
      </button>
    </div>
  );
}
