import React from 'react';
import { money } from '../constants.js';
import { BarChart } from '../components/BarChart.jsx';
import { LineChart } from '../components/LineChart.jsx';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { MarketFilters } from '../components/MarketFilters.jsx';
import { around, compact, price, toneClass, useApi } from '../lib.js';

export function OiActivityPage({ market, state, onUpdateState, refreshKey }) {
  const path = market ? `/api/oi/activity?symbol=${market.symbol}&expiry=${market.expiry}&interval=${state.interval}` : null;
  const { data } = useApi(path, refreshKey);
  if (!market) return <div className="loading-state">Loading OI Activity...</div>;

  const series = data?.series || [];
  const rows = around(market.rows, market.atm, 10);
  const { totals } = market;
  const active = rows.filter(r => Math.abs(r.ceChange) + Math.abs(r.peChange) > 0).length;
  const intervals = series.slice(1).map(p => ({ time: p.time, net: p.peDiff - p.ceDiff, ce: p.ceDiff, pe: p.peDiff })).reverse();
  const strikeNet = rows.map(r => ({ strike: r.strike, net: r.peChange - r.ceChange }));

  return (
    <>
      <MarketFilters market={market} state={state} onUpdateState={onUpdateState}>
        <label>
          INTERVAL
          <select id="interval" value={state.interval} onChange={e => onUpdateState({ interval: e.target.value })}>
            {['3', '5', '15', '30', '60'].map(x => <option key={x} value={x}>{x} min</option>)}
          </select>
        </label>
      </MarketFilters>

      <div className="metrics">
        <article className="metric">
          <span>CALL OI CHANGE</span>
          <strong className={toneClass(totals.ceChange)}>{compact(totals.ceChange, { sign: true })}</strong>
          <small>vs previous close</small>
        </article>
        <article className="metric">
          <span>PUT OI CHANGE</span>
          <strong className={toneClass(totals.peChange)}>{compact(totals.peChange, { sign: true })}</strong>
          <small>vs previous close</small>
        </article>
        <article className="metric">
          <span>ACTIVE STRIKES</span>
          <strong><AnimatedNumber value={active} /></strong>
          <small>Of {rows.length} around ATM</small>
        </article>
        <article className="metric">
          <span>NET PUT WRITING</span>
          <strong className={toneClass(market.breath.npw)}>{compact(market.breath.npw, { sign: true })}</strong>
          <small>{market.breath.npwLabel} · ATM ±5</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Call vs put open interest through the day" /></h2>
          <span className="tag">{state.interval} MIN</span>
        </div>
        <div className="two-col">
          <div>
            <h3 className="table-title down">Total call OI</h3>
            <LineChart values={series.map(p => p.totalCE)} labels={series.map(p => p.time)} color="#FF4800" prefix="" format={compact} height={160} />
          </div>
          <div>
            <h3 className="table-title up">Total put OI</h3>
            <LineChart values={series.map(p => p.totalPE)} labels={series.map(p => p.time)} color="#5EC7E1" prefix="" format={compact} height={160} />
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Net put − call OI change by strike" /></h2>
        </div>
        <p className="panel-sub">Positive bars: more put writing than call writing at that strike since the previous close.</p>
        <BarChart rows={strikeNet} field="net" color="#5EC7E1" negColor="#FF4800" format={v => compact(v, { sign: true })} highlight={market.atm} />
      </section>

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <h2><TypewriterText text="Interval activity" /></h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>TIME</th><th>CALL Δ</th><th>PUT Δ</th><th>NET</th><th>PCR</th></tr>
              </thead>
              <tbody>
                {intervals.map((p, i) => (
                  <tr key={p.time} style={{ '--r-idx': i }}>
                    <th>{p.time}</th>
                    <td className={toneClass(p.ce)}>{compact(p.ce, { sign: true })}</td>
                    <td className={toneClass(p.pe)}>{compact(p.pe, { sign: true })}</td>
                    <td className={toneClass(p.net)}>{compact(p.net, { sign: true })}</td>
                    <td>{series.find(s => s.time === p.time)?.pcr ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2><TypewriterText text="Strike detail" /></h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>CALL OI</th><th>CHG</th><th>LTP</th><th>STRIKE</th><th>LTP</th><th>CHG</th><th>PUT OI</th></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.strike} className={r.strike === market.atm ? 'atm-row' : ''} style={{ '--r-idx': i }}>
                    <td>{compact(r.ceOI)}</td>
                    <td className={toneClass(r.ceChange)} title={r.ceBuildup || ''}>{compact(r.ceChange, { sign: true })}</td>
                    <td>{price(r.ceLtp)}</td>
                    <th>{money(r.strike)}</th>
                    <td>{price(r.peLtp)}</td>
                    <td className={toneClass(r.peChange)} title={r.peBuildup || ''}>{compact(r.peChange, { sign: true })}</td>
                    <td>{compact(r.peOI)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
