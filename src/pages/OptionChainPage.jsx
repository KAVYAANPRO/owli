import React from 'react';
import { SYMBOLS, money } from '../constants.js';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function OptionChainPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading Option Chain...</div>;

  const totalCe = market.rows.reduce((a, r) => a + r.ceOI, 0);
  const totalPe = market.rows.reduce((a, r) => a + r.peOI, 0);
  const pcr = totalCe > 0 ? (totalPe / totalCe).toFixed(2) : '1.00';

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
          <span>UNDERLYING</span>
          <strong>{state.symbol}</strong>
          <small className="up">Selected symbol</small>
        </article>
        <article className="metric">
          <span>SPOT</span>
          <strong>
            <AnimatedNumber value={market.base} format="money" prefix="₹" />
          </strong>
          <small className="up">▲ 0.82%</small>
        </article>
        <article className="metric">
          <span>ATM STRIKE</span>
          <strong>
            <AnimatedNumber value={market.atm} format="money" prefix="₹" />
          </strong>
          <small className="up">Nearest strike</small>
        </article>
        <article className="metric">
          <span>PCR</span>
          <strong>
            <AnimatedNumber value={parseFloat(pcr)} />
          </strong>
          <small className="up">OI based</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <TypewriterText text="Option Chain" />
          </h2>
        </div>
        <div className="table-toolbar">
          <div className="segmented">
            <button
              className={state.mode === 'oi' ? 'selected' : ''}
              onClick={() => onUpdateState({ mode: 'oi' })}
            >
              Open Interest
            </button>
            <button
              className={state.mode === 'greeks' ? 'selected' : ''}
              onClick={() => onUpdateState({ mode: 'greeks' })}
            >
              Greeks
            </button>
          </div>
          <span>
            CALLS <b className="orange-text">●</b> &nbsp; PUTS <b className="blue-text">●</b>
          </span>
        </div>

        {state.mode === 'oi' ? (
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
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>CALL DELTA</th>
                  <th>CALL IV</th>
                  <th>CALL LTP</th>
                  <th>STRIKE</th>
                  <th>PUT LTP</th>
                  <th>PUT IV</th>
                  <th>PUT DELTA</th>
                </tr>
              </thead>
              <tbody>
                {market.rows.map((r, i) => (
                  <tr
                    key={r.strike}
                    className={r.strike === market.atm ? 'atm-row' : ''}
                    style={{ '--r-idx': i }}
                  >
                    <td>{r.delta.toFixed(2)}</td>
                    <td>{r.iv}%</td>
                    <td>{r.ceLtp.toFixed(1)}</td>
                    <th>{money(r.strike)}</th>
                    <td>{r.peLtp.toFixed(1)}</td>
                    <td>{r.iv + 2}%</td>
                    <td>{(r.delta - 1).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
