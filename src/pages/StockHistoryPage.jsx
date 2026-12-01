import React from 'react';
import { SYMBOLS } from '../constants.js';
import { LineChart } from '../components/LineChart.jsx';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { BUILDUP_TONE, compact, pct, price, toneClass, useApi } from '../lib.js';

const RANGES = ['1W', '1M', '3M', '6M', '1Y'];

export function StockHistoryPage({ state, onUpdateState, refreshKey }) {
  const range = RANGES.includes(state.range) ? state.range : '3M';
  const { data, error, loading } = useApi(`/api/stocks/history?symbol=${state.symbol}&range=${range}`, refreshKey);

  const rows = data?.rows || [];
  const stats = data?.stats;
  const latest = rows.at(-1);
  const fmtDate = d => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit', timeZone: 'UTC' });

  return (
    <>
      <div className="filters">
        <label>
          SYMBOL
          <select value={state.symbol} onChange={e => onUpdateState({ symbol: e.target.value })}>
            {SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label>
          RANGE
          <select id="range" value={range} onChange={e => onUpdateState({ range: e.target.value })}>
            {RANGES.map(x => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <span className="filters-note">{data ? `${data.source === 'live' ? 'Live' : 'Simulated'} daily data` : loading ? 'Loading…' : ''}</span>
      </div>

      {error && <div className="auth-error">{error.message}</div>}

      <div className="metrics">
        <article className="metric">
          <span>LATEST CLOSE</span>
          <strong>{latest ? <AnimatedNumber value={latest.close} format="money" prefix="₹" /> : '—'}</strong>
          <small className={toneClass(latest?.changePct)}>{latest ? `${pct(latest.changePct)} ${latest.partial ? '(live)' : ''}` : ''}</small>
        </article>
        <article className="metric">
          <span>{range} RETURN</span>
          <strong className={toneClass(stats?.returnPct)}>{stats ? pct(stats.returnPct) : '—'}</strong>
          <small>Realised vol {stats?.volatilityPct ?? '—'}%</small>
        </article>
        <article className="metric">
          <span>HIGH</span>
          <strong>{stats ? <AnimatedNumber value={stats.high} format="money" prefix="₹" /> : '—'}</strong>
          <small>Selected period</small>
        </article>
        <article className="metric">
          <span>LOW</span>
          <strong>{stats ? <AnimatedNumber value={stats.low} format="money" prefix="₹" /> : '—'}</strong>
          <small>Avg volume {compact(stats?.avgVolume)}</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text={`${state.symbol} historical trend`} /></h2>
          <span className="tag">{range} · DAILY</span>
        </div>
        <LineChart values={rows.map(r => r.close)} labels={rows.map(r => fmtDate(r.date))} color="#5EC7E1" format={price} />
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Historical observations" /></h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>DATE</th><th>OPEN</th><th>HIGH</th><th>LOW</th><th>CLOSE</th><th>CHANGE</th><th>VOLUME</th><th>FUT OI</th><th>BUILD-UP</th></tr>
            </thead>
            <tbody>
              {[...rows].reverse().slice(0, 30).map((r, i) => (
                <tr key={r.date} style={{ '--r-idx': i }}>
                  <th>{fmtDate(r.date)}{r.partial ? ' •' : ''}</th>
                  <td>{price(r.open)}</td>
                  <td>{price(r.high)}</td>
                  <td>{price(r.low)}</td>
                  <td>{price(r.close)}</td>
                  <td className={toneClass(r.changePct)}>{pct(r.changePct)}</td>
                  <td>{r.volume ? compact(r.volume) : '—'}</td>
                  <td>{r.futOI === null ? '—' : <>{compact(r.futOI)} <small className={toneClass(r.oiChange)}>{compact(r.oiChange, { sign: true })}</small></>}</td>
                  <td className={BUILDUP_TONE[r.buildup]}>{r.buildup || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
