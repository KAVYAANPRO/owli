import React from 'react';
import { SYMBOLS, money } from '../constants.js';
import { BarChart } from '../components/BarChart.jsx';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function OiActivityPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading OI Activity...</div>;

  const totalCeChange = market.rows.reduce((a, r) => a + r.ceChange, 0);
  const totalPeChange = market.rows.reduce((a, r) => a + r.peChange, 0);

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
        <label>
          INTERVAL
          <select
            id="interval"
            value={state.interval}
            onChange={e => onUpdateState({ interval: e.target.value })}
          >
            {['5', '15', '30', '60'].map(x => (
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
          <span>CALL OI CHANGE</span>
          <strong>
            <AnimatedNumber value={totalCeChange} format="money" />
          </strong>
          <small className="up">Session change</small>
        </article>
        <article className="metric">
          <span>PUT OI CHANGE</span>
          <strong>
            <AnimatedNumber value={totalPeChange} format="money" />
          </strong>
          <small className="up">Session change</small>
        </article>
        <article className="metric">
          <span>ACTIVE STRIKES</span>
          <strong>17</strong>
          <small className="up">Around ATM</small>
        </article>
        <article className="metric">
          <span>INTERVAL</span>
          <strong>{state.interval} min</strong>
          <small className="up">Selected window</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Open interest activity" />
          </h2>
        </div>
        <BarChart rows={market.rows} field="peChange" color="#00e5ff" />
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Strike detail" />
          </h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>CALL OI</th>
                <th>CHG OI</th>
                <th>LTP</th>
                <th>STRIKE</th>
                <th>PUT LTP</th>
                <th>CHG OI</th>
                <th>PUT OI</th>
              </tr>
            </thead>
            <tbody>
              {market.rows.map((r, i) => (
                <tr
                  key={r.strike}
                  className={r.strike === market.atm ? 'atm-row' : ''}
                  style={{ '--r-idx': i }}
                >
                  <td>{money(r.ceOI)}</td>
                  <td className={r.ceChange >= 0 ? 'up' : 'down'}>
                    {r.ceChange >= 0 ? '+' : ''}
                    {money(r.ceChange)}
                  </td>
                  <td>{r.ceLtp.toFixed(1)}</td>
                  <th>{money(r.strike)}</th>
                  <td>{r.peLtp.toFixed(1)}</td>
                  <td className={r.peChange >= 0 ? 'up' : 'down'}>
                    {r.peChange >= 0 ? '+' : ''}
                    {money(r.peChange)}
                  </td>
                  <td>{money(r.peOI)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
