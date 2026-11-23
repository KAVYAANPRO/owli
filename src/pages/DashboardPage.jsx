import React from 'react';
import { SYMBOLS, money } from '../constants.js';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { LineChart } from '../components/LineChart.jsx';
import { BarChart } from '../components/BarChart.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function DashboardPage({
  market,
  state,
  onUpdateState,
  onSelectSymbol,
}) {
  if (!market) {
    return <div className="loading-state">Loading market analytics...</div>;
  }

  const raw = market;
  const m = state.perLot
    ? {
        ...raw,
        rows: raw.rows.map(r => ({
          ...r,
          ceOI: r.ceOI / 50,
          peOI: r.peOI / 50,
          ceChange: r.ceChange / 50,
          peChange: r.peChange / 50,
        })),
      }
    : raw;

  const ce = m.rows.reduce((a, r) => a + r.ceOI, 0);
  const pe = m.rows.reduce((a, r) => a + r.peOI, 0);
  const pcr = ce > 0 ? (pe / ce).toFixed(2) : '1.00';
  const shown = m.rows.slice(8 - state.strikes, 9 + state.strikes);
  const chartValues = m.priceSeries?.map(p => p.price) || [];

  const change = state.symbol === 'NIFTY' ? 34.6 : Math.round(m.base * 0.0013 * 10) / 10;
  const low = m.base - Math.max(42, Math.round(m.base * 0.003));
  const high = m.base + Math.max(42, Math.round(m.base * 0.003));
  const position = Math.max(5, Math.min(95, ((m.base - low) / (high - low)) * 100));

  return (
    <>
      <section className="futures-strip" aria-label="Illustrative futures summary">
        <div className="futures-main">
          <h1>
            <TypewriterText text={`${state.symbol} Futures`} />
          </h1>
          <div className="futures-price">
            <span>
              <AnimatedNumber value={m.base} format="money" prefix="₹" />
            </span>
            <span>
              ↑ +{change.toFixed(1)} ({((change / m.base) * 100).toFixed(2)}%)
            </span>
          </div>
          <div className="futures-range">
            <div className="range-track">
              <i
                style={{
                  '--target-pos': `${position.toFixed(1)}%`,
                  left: `${position.toFixed(1)}%`,
                }}
              />
            </div>
            <div className="range-labels">
              <span>
                L: <AnimatedNumber value={low} format="money" prefix="₹" />
              </span>
              <span>
                H: <AnimatedNumber value={high} format="money" prefix="₹" />
              </span>
            </div>
          </div>
        </div>
        <div className="futures-status">
          <span>Last Updated</span>
          <strong>Demo snapshot</strong>
          <small>Market Closed · Illustrative data</small>
        </div>
      </section>

      <div className="dashboard-controls">
        <label>
          <span className="sr-only">Search scrip</span>
          <input
            id="symbol-input"
            list="symbols"
            value={state.symbol}
            onChange={e => onSelectSymbol(e.target.value)}
            placeholder="Search scrip..."
            aria-label="Search scrip"
          />
        </label>
        <datalist id="symbols">
          {SYMBOLS.map(s => (
            <option key={s} value={s} />
          ))}
        </datalist>

        <label className="lot-toggle">
          <input
            id="per-lot"
            type="checkbox"
            checked={state.perLot}
            onChange={e => onUpdateState({ perLot: e.target.checked })}
          />{' '}
          Per Lot
        </label>

        <div className="control-spacer" />

        <label>
          <span className="sr-only">Strikes</span>
          <select
            id="strikes"
            value={state.strikes}
            onChange={e => onUpdateState({ strikes: parseInt(e.target.value, 10) })}
          >
            {[4, 6, 8].map(n => (
              <option key={n} value={n}>
                {n} Strikes
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="sr-only">Expiry</span>
          <input
            id="expiry"
            type="date"
            value={state.expiry}
            onChange={e => onUpdateState({ expiry: e.target.value })}
          />
        </label>
      </div>

      <div className="dashboard-grid">
        {/* Column 1: Intraday OI Activity */}
        <div>
          <h2>
            <TypewriterText text="Intraday OI Activity" />
          </h2>
          <div className="dash-table">
            <div className="dash-row head">
              <span>Time</span>
              <span>Call OI</span>
              <span>Put OI</span>
            </div>
            {[...Array(15)].map((_, i) => {
              const callOI = (ce / 1e6 + i * 0.07).toFixed(2);
              const putOI = (pe / 1e6 + i * 0.06).toFixed(2);
              const hour = String(9 + Math.floor(i / 4)).padStart(2, '0');
              const minStr = String((i % 4) * 15).padStart(2, '0');
              return (
                <div key={i} className="dash-row" style={{ '--r-idx': i }}>
                  <span>
                    {hour}:{minStr}
                  </span>
                  <span>
                    <AnimatedNumber value={parseFloat(callOI)} suffix=" M" />
                  </span>
                  <span>
                    <AnimatedNumber value={parseFloat(putOI)} suffix=" M" />
                  </span>
                </div>
              );
            })}
          </div>

          <h2 className="lower-title">
            <TypewriterText text="OI Pulse" />
          </h2>
          <div className="dash-table">
            <div className="dash-row head">
              <span>Time</span>
              <span>Calls</span>
              <span>Puts</span>
            </div>
            {[1, 2, 3].map((v, i) => (
              <div key={i} className="dash-row" style={{ '--r-idx': i }}>
                <span>{11 + i}:00</span>
                <span>
                  <AnimatedNumber value={m.rows[i + 7]?.ceChange || 0} format="money" />
                </span>
                <span>
                  <AnimatedNumber value={m.rows[i + 7]?.peChange || 0} format="money" />
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Column 2: Open Interest Ladder & PCR */}
        <div>
          <h2>
            <TypewriterText text="Open Interest Ladder " />
            <small>
              PCR: <AnimatedNumber value={parseFloat(pcr)} />
            </small>
          </h2>
          <div className="dash-table">
            <div className="dash-row head four">
              <span>Total OI</span>
              <span>Strike</span>
              <span>Build Up</span>
              <span>PCR</span>
            </div>
            {shown.map((r, i) => {
              const rowPcr = r.ceOI > 0 ? (r.peOI / r.ceOI).toFixed(2) : '1.00';
              const isUp = r.peChange - r.ceChange > 0;
              return (
                <div
                  key={r.strike}
                  className={`dash-row four ${r.strike === m.atm ? 'atm-row' : ''}`}
                  style={{ '--r-idx': i }}
                >
                  <span>{((r.ceOI + r.peOI) / 1e6).toFixed(2)} M</span>
                  <span>{money(r.strike)}</span>
                  <span className={isUp ? 'up' : 'down'}>{isUp ? 'Put' : 'Call'}</span>
                  <span>{rowPcr}</span>
                </div>
              );
            })}
          </div>

          <h2 className="lower-title">
            <TypewriterText text="Top OI Change" />
          </h2>
          <div className="dash-table">
            <div className="dash-row head">
              <span>Strike</span>
              <span>Calls</span>
              <span>Puts</span>
            </div>
            {m.rows.slice(6, 10).map((r, i) => (
              <div key={r.strike} className="dash-row" style={{ '--r-idx': i }}>
                <span>{money(r.strike)}</span>
                <span>
                  <AnimatedNumber value={r.ceChange} format="money" />
                </span>
                <span>
                  <AnimatedNumber value={r.peChange} format="money" />
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Column 3: Market Breath */}
        <div>
          <h2>
            <TypewriterText text="Market Breath" />
          </h2>
          <div className="breath-panel">
            <div className="breath-title">
              Market Breath <span>Neutral</span>
            </div>
            <div className="breath-tiles">
              <div style={{ '--tile-idx': 0 }}>
                <strong>NPW</strong>
                <b>Flat</b>
              </div>
              <div style={{ '--tile-idx': 1 }}>
                <strong>Writing Flow</strong>
                <p>Balanced writing around the current strike</p>
              </div>
              <div className="full" style={{ '--tile-idx': 2 }}>
                <strong>OI Walls</strong>
                <p>
                  Call wall {money(m.atm + 3 * m.step)} · Put wall {money(m.atm - 2 * m.step)}
                </p>
              </div>
              <div style={{ '--tile-idx': 3 }}>
                <strong>PCR (T)</strong>
                <b>
                  <AnimatedNumber value={parseFloat(pcr)} />
                </b>
              </div>
              <div style={{ '--tile-idx': 4 }}>
                <strong>CALL OI</strong>
                <b>
                  <AnimatedNumber value={parseFloat((ce / 1e6).toFixed(2))} suffix=" M" />
                </b>
              </div>
              <div style={{ '--tile-idx': 5 }}>
                <strong>PUT OI</strong>
                <b>
                  <AnimatedNumber value={parseFloat((pe / 1e6).toFixed(2))} suffix=" M" />
                </b>
              </div>
              <div style={{ '--tile-idx': 6 }}>
                <strong>ATM IV</strong>
                <b>
                  <AnimatedNumber value={m.rows[8]?.iv || 14} suffix="%" />
                </b>
              </div>
              <div style={{ '--tile-idx': 7 }}>
                <strong>CALL WRITING</strong>
                <b>
                  <AnimatedNumber value={m.rows[8]?.ceChange || 0} format="money" />
                </b>
              </div>
              <div style={{ '--tile-idx': 8 }}>
                <strong>PUT WRITING</strong>
                <b>
                  <AnimatedNumber value={m.rows[8]?.peChange || 0} format="money" />
                </b>
              </div>
            </div>
          </div>

          <h2 className="lower-title">
            <TypewriterText text="Volume Profile" />
          </h2>
          <BarChart rows={m.rows} field="ceOI" color="#00e5ff" />

          <h2 className="lower-title">
            <TypewriterText text="Market Read" />
          </h2>
          <p className="market-read">
            Positioning <b>Neutral</b> · Flow <b>Neutral</b>
          </p>
        </div>
      </div>

      <div className="dashboard-bottom">
        <section className="panel">
          <div className="panel-head">
            <h2>
              <TypewriterText text={`${state.symbol} Price Movement`} />
            </h2>
            <span className="tag">1 DAY</span>
          </div>
          <LineChart values={chartValues} color="#ff5500" />
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>
              <TypewriterText text="At-the-money Snapshot" />
            </h2>
          </div>
          <div className="snapshot">
            <div>
              <span>ATM STRIKE</span>
              <strong>
                <AnimatedNumber value={m.atm} format="money" prefix="₹" />
              </strong>
            </div>
            <div>
              <span>CALL OI</span>
              <strong>
                <AnimatedNumber value={m.rows[8]?.ceOI || 0} format="money" />
              </strong>
            </div>
            <div>
              <span>PUT OI</span>
              <strong>
                <AnimatedNumber value={m.rows[8]?.peOI || 0} format="money" />
              </strong>
            </div>
            <div>
              <span>NET CHANGE</span>
              <strong>
                <AnimatedNumber
                  value={(m.rows[8]?.peChange || 0) - (m.rows[8]?.ceChange || 0)}
                  format="money"
                />
              </strong>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
