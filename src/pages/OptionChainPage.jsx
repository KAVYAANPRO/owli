import React from 'react';
import { money } from '../constants.js';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { MarketFilters } from '../components/MarketFilters.jsx';
import { around, compact, perLot, price, timeLeft, toneClass } from '../lib.js';

const fix = (n, d = 2) => (n === null || n === undefined ? '—' : Number(n).toFixed(d));

export function OptionChainPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading Option Chain...</div>;

  const rows = around(perLot(market.rows, market.lotSize, state.perLot), market.atm, Math.max(8, state.strikes));
  const { totals, iv } = market;
  const itmCall = strike => strike < market.spot;
  const itmPut = strike => strike > market.spot;

  return (
    <>
      <MarketFilters market={market} state={state} onUpdateState={onUpdateState}>
        <label>
          STRIKES
          <select value={state.strikes} onChange={e => onUpdateState({ strikes: parseInt(e.target.value, 10) })}>
            {[8, 10, 15, 20].map(n => <option key={n} value={n}>±{n}</option>)}
          </select>
        </label>
        <label className="lot-toggle">
          <input type="checkbox" checked={state.perLot} onChange={e => onUpdateState({ perLot: e.target.checked })} /> Per Lot
        </label>
      </MarketFilters>

      <div className="metrics">
        <article className="metric">
          <span>SPOT</span>
          <strong><AnimatedNumber value={market.spot} format="money" prefix="₹" /></strong>
          <small className={toneClass(market.quote.changePct)}>{market.quote.changePct >= 0 ? '▲' : '▼'} {Math.abs(market.quote.changePct).toFixed(2)}%</small>
        </article>
        <article className="metric">
          <span>ATM STRIKE · IV</span>
          <strong><AnimatedNumber value={market.atm} format="money" prefix="₹" /></strong>
          <small>ATM IV {iv.atm ?? '—'}% · skew {iv.skew ?? '—'}</small>
        </article>
        <article className="metric">
          <span>PCR</span>
          <strong><AnimatedNumber value={totals.pcr ?? 0} format="decimal" /></strong>
          <small>Volume PCR {totals.volumePcr ?? '—'}</small>
        </article>
        <article className="metric">
          <span>EXPECTED MOVE</span>
          <strong>±{price(iv.expectedMove)}</strong>
          <small>{money(iv.lower)} – {money(iv.upper)} · {timeLeft(market.daysToExpiry)} left</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Option Chain" /></h2>
        </div>
        <div className="table-toolbar">
          <div className="segmented">
            <button className={state.mode === 'oi' ? 'selected' : ''} onClick={() => onUpdateState({ mode: 'oi' })}>Open Interest</button>
            <button className={state.mode === 'greeks' ? 'selected' : ''} onClick={() => onUpdateState({ mode: 'greeks' })}>Greeks</button>
          </div>
          <span>
            CALLS <b className="orange-text">●</b> &nbsp; PUTS <b className="blue-text">●</b> &nbsp; Shaded = in the money
          </span>
        </div>

        {state.mode === 'oi' ? (
          <div className="table-wrap">
            <table className="chain-table">
              <thead>
                <tr>
                  <th>OI</th><th>CHG OI</th><th>VOLUME</th><th>IV</th><th>LTP</th><th>CHG</th>
                  <th>STRIKE</th>
                  <th>CHG</th><th>LTP</th><th>IV</th><th>VOLUME</th><th>CHG OI</th><th>OI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.strike} className={r.strike === market.atm ? 'atm-row' : ''} style={{ '--r-idx': i }}>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{compact(r.ceOI)}</td>
                    <td className={`${toneClass(r.ceChange)} ${itmCall(r.strike) ? 'itm' : ''}`} title={r.ceBuildup || ''}>{compact(r.ceChange, { sign: true })}</td>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{compact(r.ceVolume)}</td>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{fix(r.ceIV, 1)}</td>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{price(r.ceLtp)}</td>
                    <td className={`${toneClass(r.ceLtpChange)} ${itmCall(r.strike) ? 'itm' : ''}`}>{r.ceLtpChange === null ? '—' : `${r.ceLtpChange >= 0 ? '+' : ''}${price(r.ceLtpChange)}`}</td>
                    <th>{money(r.strike)}</th>
                    <td className={`${toneClass(r.peLtpChange)} ${itmPut(r.strike) ? 'itm' : ''}`}>{r.peLtpChange === null ? '—' : `${r.peLtpChange >= 0 ? '+' : ''}${price(r.peLtpChange)}`}</td>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{price(r.peLtp)}</td>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{fix(r.peIV, 1)}</td>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{compact(r.peVolume)}</td>
                    <td className={`${toneClass(r.peChange)} ${itmPut(r.strike) ? 'itm' : ''}`} title={r.peBuildup || ''}>{compact(r.peChange, { sign: true })}</td>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{compact(r.peOI)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="chain-table">
              <thead>
                <tr>
                  <th>VEGA</th><th>THETA</th><th>GAMMA</th><th>DELTA</th><th>IV</th>
                  <th>STRIKE</th>
                  <th>IV</th><th>DELTA</th><th>GAMMA</th><th>THETA</th><th>VEGA</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.strike} className={r.strike === market.atm ? 'atm-row' : ''} style={{ '--r-idx': i }}>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{fix(r.ceVega)}</td>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{fix(r.ceTheta)}</td>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{r.ceGamma ? r.ceGamma.toFixed(5) : '—'}</td>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{fix(r.ceDelta)}</td>
                    <td className={itmCall(r.strike) ? 'itm' : ''}>{fix(r.ceIV, 1)}%</td>
                    <th>{money(r.strike)}</th>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{fix(r.peIV, 1)}%</td>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{fix(r.peDelta)}</td>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{r.peGamma ? r.peGamma.toFixed(5) : '—'}</td>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{fix(r.peTheta)}</td>
                    <td className={itmPut(r.strike) ? 'itm' : ''}>{fix(r.peVega)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="method-note">
          Greeks: Black-Scholes on spot, r = 6.5%, IV implied from each LTP. Theta is per calendar day; vega is per 1 vol point.
        </p>
      </section>
    </>
  );
}
