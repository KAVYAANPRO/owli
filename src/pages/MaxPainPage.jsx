import React from 'react';
import { money } from '../constants.js';
import { BarChart } from '../components/BarChart.jsx';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { MarketFilters } from '../components/MarketFilters.jsx';
import { around, compact, price, timeLeft, toneClass } from '../lib.js';

export function MaxPainPage({ market, state, onUpdateState }) {
  if (!market) return <div className="loading-state">Loading Max Pain...</div>;

  const mp = market.maxPain;
  // Pain in ₹ crore = units × intrinsic value.
  const pains = around(market.pains, mp.strike, 12).map(p => ({ strike: p.strike, painCr: p.pain / 1e7 }));
  const history = market.maxPainHistory || [];
  const drift = history.length > 1 ? history.at(-1).maxPain - history[0].maxPain : 0;

  return (
    <>
      <MarketFilters market={market} state={state} onUpdateState={onUpdateState} />

      <div className="metrics">
        <article className="metric">
          <span>MAX PAIN STRIKE</span>
          <strong><AnimatedNumber value={mp.strike} format="money" prefix="₹" /></strong>
          <small>Lowest payout to option buyers</small>
        </article>
        <article className="metric">
          <span>SPOT</span>
          <strong><AnimatedNumber value={market.spot} format="money" prefix="₹" /></strong>
          <small className={toneClass(market.quote.changePct)}>{market.quote.changePct >= 0 ? '+' : ''}{market.quote.changePct}% today</small>
        </article>
        <article className="metric">
          <span>DISTANCE</span>
          <strong className={toneClass(mp.distance)}>{mp.distance >= 0 ? '+' : ''}{price(mp.distance)} pts</strong>
          <small>Max pain {mp.distance >= 0 ? 'above' : 'below'} spot ({((mp.distance / market.spot) * 100).toFixed(2)}%)</small>
        </article>
        <article className="metric">
          <span>DRIFT ({history.length} SESSIONS)</span>
          <strong className={toneClass(drift)}>{drift >= 0 ? '+' : ''}{money(drift)} pts</strong>
          <small>Expiry {market.expiry} · {timeLeft(market.daysToExpiry)} left</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Total option-holder payout by settlement strike" /></h2>
          <span className="tag">₹ CRORE</span>
        </div>
        <BarChart rows={pains} field="painCr" color="#5EC7E1" highlight={mp.strike} format={v => `₹${v.toFixed(1)} Cr`} labelPrefix="Settle at" />
        <p className="method-note">
          For each candidate settlement price the chart sums what call and put holders would receive at expiry
          (open interest × intrinsic value). Max pain is the lowest bar. It describes current positioning, not a forecast.
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Max pain tracker" /></h2>
        </div>
        {history.length > 1 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>DATE</th><th>MAX PAIN</th><th>DRIFT</th><th>CLOSE</th><th>SPOT − MAX PAIN</th></tr>
              </thead>
              <tbody>
                {[...history].reverse().map((h, i, arr) => {
                  const prev = arr[i + 1];
                  const d = prev ? h.maxPain - prev.maxPain : 0;
                  return (
                    <tr key={h.date} style={{ '--r-idx': i }}>
                      <th>{new Date(`${h.date}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' })}{i === 0 ? ' (now)' : ''}</th>
                      <td>{money(h.maxPain)}</td>
                      <td className={toneClass(d)}>{prev ? `${d >= 0 ? '+' : ''}${money(d)}` : '—'}</td>
                      <td>{price(h.close)}</td>
                      <td className={toneClass(h.close - h.maxPain)}>{compact(h.close - h.maxPain, { sign: true })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="panel-sub">History builds up as sessions are recorded for this expiry.</p>
        )}
      </section>
    </>
  );
}
