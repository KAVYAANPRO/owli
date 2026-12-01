import React from 'react';
import { money } from '../constants.js';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { MarketFilters } from '../components/MarketFilters.jsx';
import { around, compact, perLot, toneClass } from '../lib.js';

export function OiLadderPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading OI Ladder...</div>;

  const rows = around(perLot(market.rows, market.lotSize, state.perLot), market.atm, Math.max(8, state.strikes));
  const max = Math.max(...rows.map(r => Math.max(r.ceOI, r.peOI)), 1);
  const { levels, totals } = market;

  return (
    <>
      <MarketFilters market={market} state={state} onUpdateState={onUpdateState}>
        <label className="lot-toggle">
          <input type="checkbox" checked={state.perLot} onChange={e => onUpdateState({ perLot: e.target.checked })} /> Per Lot
        </label>
      </MarketFilters>

      <div className="metrics">
        <article className="metric">
          <span>RESISTANCE (MAX CALL OI)</span>
          <strong><AnimatedNumber value={levels.resistance} format="money" prefix="₹" /></strong>
          <small className="down">Next: {money(levels.resistance2)}</small>
        </article>
        <article className="metric">
          <span>SUPPORT (MAX PUT OI)</span>
          <strong><AnimatedNumber value={levels.support} format="money" prefix="₹" /></strong>
          <small className="up">Next: {money(levels.support2)}</small>
        </article>
        <article className="metric">
          <span>PCR</span>
          <strong><AnimatedNumber value={totals.pcr ?? 0} format="decimal" /></strong>
          <small className={toneClass(totals.peChange - totals.ceChange)}>Change PCR {totals.pcrChange ?? '—'}</small>
        </article>
        <article className="metric">
          <span>SPOT · ATM</span>
          <strong><AnimatedNumber value={market.spot} format="money" prefix="₹" /></strong>
          <small>ATM {money(market.atm)}</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Strike-level open interest" /></h2>
        </div>
        <p className="panel-sub">
          Call and put open interest by strike{state.perLot ? ` in lots of ${market.lotSize}` : ''}. Bars are scaled to the largest strike shown; the change since the previous close is beside each value.
        </p>
        <div className="ladder">
          <div className="ladder-head">
            <span>CALL OI</span>
            <span>STRIKE</span>
            <span>PUT OI</span>
          </div>
          {rows.map((r, i) => (
            <div
              key={r.strike}
              className={`ladder-row ${r.strike === market.atm ? 'atm' : ''} ${r.strike === levels.resistance ? 'wall-call' : ''} ${r.strike === levels.support ? 'wall-put' : ''}`}
              style={{ '--row-index': i }}
            >
              <div>
                <span>
                  {compact(r.ceOI)} <small className={toneClass(r.ceChange)}>{compact(r.ceChange, { sign: true })}</small>
                </span>
                <i style={{ width: `${(r.ceOI / max) * 100}%` }} />
              </div>
              <strong>{money(r.strike)}</strong>
              <div>
                <i style={{ width: `${(r.peOI / max) * 100}%` }} />
                <span>
                  {compact(r.peOI)} <small className={toneClass(r.peChange)}>{compact(r.peChange, { sign: true })}</small>
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
