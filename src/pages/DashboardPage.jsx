import React from 'react';
import { SYMBOLS, money } from '../constants.js';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { LineChart } from '../components/LineChart.jsx';
import { BarChart } from '../components/BarChart.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { around, compact, istTime, perLot, price, toneClass } from '../lib.js';

function every(series, minutes) {
  return series.filter((p, i) => p.minute % minutes === 0 || i === series.length - 1);
}

export function DashboardPage({ market, state, onUpdateState, onSelectSymbol }) {
  if (!market) return <div className="loading-state">Loading market analytics...</div>;

  const lot = state.perLot ? market.lotSize : 1;
  const unit = state.perLot ? ' lots' : '';
  const scale = n => (n === null || n === undefined ? n : n / lot);
  const rows = perLot(market.rows, market.lotSize, state.perLot);
  const shown = around(rows, market.atm, state.strikes);
  const atmRow = rows.find(r => r.strike === market.atm) || {};

  const fut = market.futures;
  const headline = fut ? fut.price : market.spot;
  const change = fut ? fut.change : market.quote.change;
  const changePct = fut ? fut.changePct : market.quote.changePct;
  const { low, high } = market.quote;
  const position = high > low ? Math.max(3, Math.min(97, ((market.spot - low) / (high - low)) * 100)) : 50;

  // Intraday OI tape at 15-minute marks, latest first.
  const tape = every(market.oiSeries, 15);
  const tapeRows = tape.slice(-15).reverse();
  const pulse = tape.slice(1).map((p, i) => ({ time: p.time, ce: p.totalCE - tape[i].totalCE, pe: p.totalPE - tape[i].totalPE })).slice(-3).reverse();

  const topChange = [...rows].sort((a, b) => Math.abs(b.ceChange) + Math.abs(b.peChange) - Math.abs(a.ceChange) - Math.abs(a.peChange)).slice(0, 4);
  const { breath, read, levels, totals, iv, volumeProfile: vp } = market;

  const priceValues = market.priceSeries.map(p => p.price);
  const priceLabels = market.priceSeries.map(p => p.time);
  const dayLow = Math.min(...priceValues);
  const dayHigh = Math.max(...priceValues);
  const inRange = v => v >= dayLow - (dayHigh - dayLow) * 0.15 && v <= dayHigh + (dayHigh - dayLow) * 0.15;
  const markers = [
    { label: `Max pain ${money(market.maxPain.strike)}`, value: market.maxPain.strike, color: '#5EC7E1' },
    { label: `Gamma flip ${market.gamma.flip ? money(market.gamma.flip) : ''}`, value: market.gamma.flip, color: '#b388ff' },
  ].filter(m => Number.isFinite(m.value) && inRange(m.value));

  return (
    <>
      <section className="futures-strip" aria-label="Futures summary">
        <div className="futures-main">
          <h1>
            <TypewriterText text={`${state.symbol} ${fut ? 'Futures' : 'Spot'}`} />
          </h1>
          <div className="futures-price">
            <span>
              <AnimatedNumber value={headline} format="money" prefix="₹" />
            </span>
            <span className={toneClass(change)}>
              {change >= 0 ? '↑ +' : '↓ '}
              {price(change)} ({changePct >= 0 ? '+' : ''}{changePct.toFixed(2)}%)
            </span>
          </div>
          <div className="futures-range">
            <div className="range-track">
              <i style={{ '--target-pos': `${position.toFixed(1)}%`, left: `${position.toFixed(1)}%` }} />
            </div>
            <div className="range-labels">
              <span>L: <AnimatedNumber value={low} format="money" prefix="₹" /></span>
              <span>H: <AnimatedNumber value={high} format="money" prefix="₹" /></span>
            </div>
          </div>
        </div>
        <div className="futures-status">
          <span>Last Updated</span>
          <strong>{istTime(market.asOf)} IST</strong>
          <small>
            {market.session?.status} · {market.source === 'live' ? 'Live data' : 'Simulated data'}
            {fut ? ` · Spot ₹${price(market.spot)} · Basis ${fut.basis >= 0 ? '+' : ''}${price(fut.basis)}` : ''}
          </small>
        </div>
      </section>

      <div className="dashboard-controls">
        <label>
          <span className="sr-only">Search scrip</span>
          <input
            id="symbol-input"
            list="symbols"
            defaultValue={state.symbol}
            key={state.symbol}
            onChange={e => SYMBOLS.includes(e.target.value.toUpperCase()) && onSelectSymbol(e.target.value)}
            placeholder="Search scrip..."
            aria-label="Search scrip"
          />
        </label>
        <datalist id="symbols">
          {SYMBOLS.map(s => <option key={s} value={s} />)}
        </datalist>

        <label className="lot-toggle" title={`Lot size ${market.lotSize}`}>
          <input id="per-lot" type="checkbox" checked={state.perLot} onChange={e => onUpdateState({ perLot: e.target.checked })} />{' '}
          Per Lot ({market.lotSize})
        </label>

        <div className="control-spacer" />

        <label>
          <span className="sr-only">Strikes</span>
          <select id="strikes" value={state.strikes} onChange={e => onUpdateState({ strikes: parseInt(e.target.value, 10) })}>
            {[4, 6, 8, 10, 15].map(n => <option key={n} value={n}>{n} Strikes</option>)}
          </select>
        </label>

        <label>
          <span className="sr-only">Expiry</span>
          <select id="expiry" value={market.expiry} onChange={e => onUpdateState({ expiry: e.target.value })}>
            {market.expiries.map(e => (
              <option key={e} value={e}>
                {new Date(`${e}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="dashboard-grid">
        {/* Column 1: Intraday OI Activity */}
        <div>
          <h2><TypewriterText text="Intraday OI Activity" /></h2>
          <div className="dash-table">
            <div className="dash-row head">
              <span>Time</span>
              <span>Call OI</span>
              <span>Put OI</span>
            </div>
            {tapeRows.map((p, i) => (
              <div key={p.time} className="dash-row" style={{ '--r-idx': i }} title={`PCR ${p.pcr}`}>
                <span>{p.time}</span>
                <span>
                  {compact(scale(p.totalCE))}
                  <small className={toneClass(p.ceFromOpen)}> {compact(scale(p.ceFromOpen), { sign: true })}</small>
                </span>
                <span>
                  {compact(scale(p.totalPE))}
                  <small className={toneClass(p.peFromOpen)}> {compact(scale(p.peFromOpen), { sign: true })}</small>
                </span>
              </div>
            ))}
          </div>

          <h2 className="lower-title"><TypewriterText text="OI Pulse" /></h2>
          <div className="dash-table">
            <div className="dash-row head">
              <span>Window</span>
              <span>Calls</span>
              <span>Puts</span>
            </div>
            {pulse.length ? pulse.map((p, i) => (
              <div key={p.time} className="dash-row" style={{ '--r-idx': i }}>
                <span>→ {p.time}</span>
                <span className={toneClass(p.ce)}>{compact(scale(p.ce), { sign: true })}</span>
                <span className={toneClass(p.pe)}>{compact(scale(p.pe), { sign: true })}</span>
              </div>
            )) : <div className="dash-row"><span>Waiting for the first 15 minutes of data</span></div>}
          </div>
        </div>

        {/* Column 2: Open Interest Ladder & PCR */}
        <div>
          <h2>
            <TypewriterText text="Open Interest Ladder " />
            <small>PCR: <AnimatedNumber value={totals.pcr ?? 0} format="decimal" /></small>
          </h2>
          <div className="dash-table">
            <div className="dash-row head four">
              <span>Total OI</span>
              <span>Strike</span>
              <span>Build Up</span>
              <span>PCR</span>
            </div>
            {shown.map((r, i) => {
              const net = r.peChange - r.ceChange;
              const label = Math.abs(net) < (r.ceOI + r.peOI) * 0.005 ? 'Flat' : net > 0 ? 'Put' : 'Call';
              return (
                <div
                  key={r.strike}
                  className={`dash-row four ${r.strike === market.atm ? 'atm-row' : ''}`}
                  style={{ '--r-idx': i }}
                  title={`Calls ${compact(r.ceChange, { sign: true })}${unit} · Puts ${compact(r.peChange, { sign: true })}${unit}`}
                >
                  <span>{compact(r.ceOI + r.peOI)}</span>
                  <span>{money(r.strike)}</span>
                  <span className={label === 'Put' ? 'up' : label === 'Call' ? 'down' : ''}>{label}</span>
                  <span>{r.pcr ?? '—'}</span>
                </div>
              );
            })}
          </div>

          <h2 className="lower-title"><TypewriterText text="Top OI Change" /></h2>
          <div className="dash-table">
            <div className="dash-row head">
              <span>Strike</span>
              <span>Calls</span>
              <span>Puts</span>
            </div>
            {topChange.map((r, i) => (
              <div key={r.strike} className="dash-row" style={{ '--r-idx': i }}>
                <span>{money(r.strike)}</span>
                <span className={toneClass(r.ceChange)}>{compact(r.ceChange, { sign: true })}</span>
                <span className={toneClass(r.peChange)}>{compact(r.peChange, { sign: true })}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Column 3: Market Breath */}
        <div>
          <h2><TypewriterText text="Market Breath" /></h2>
          <div className="breath-panel">
            <div className="breath-title">
              Market Breath <span>{read.positioning}</span>
            </div>
            <div className="breath-tiles">
              <div style={{ '--tile-idx': 0 }}>
                <strong>NPW</strong>
                <b className={breath.npwLabel === 'Put Writing' ? 'up' : breath.npwLabel === 'Call Writing' ? 'down' : ''}>{breath.npwLabel}</b>
                <small>{compact(scale(breath.npw), { sign: true })}{unit}</small>
              </div>
              <div style={{ '--tile-idx': 1 }}>
                <strong>Writing Flow</strong>
                <p>{breath.writingFlow}</p>
              </div>
              <div className="full" style={{ '--tile-idx': 2 }}>
                <strong>OI Walls</strong>
                <p>
                  Resistance {money(levels.resistance)} · Support {money(levels.support)} · Max pain {money(market.maxPain.strike)}
                </p>
              </div>
              <div style={{ '--tile-idx': 3 }}>
                <strong>PCR (T)</strong>
                <b><AnimatedNumber value={totals.pcr ?? 0} format="decimal" /></b>
              </div>
              <div style={{ '--tile-idx': 4 }}>
                <strong>CALL OI</strong>
                <b>{compact(scale(totals.ce))}</b>
              </div>
              <div style={{ '--tile-idx': 5 }}>
                <strong>PUT OI</strong>
                <b>{compact(scale(totals.pe))}</b>
              </div>
              <div style={{ '--tile-idx': 6 }}>
                <strong>ATM IV</strong>
                <b>{iv.atm !== null ? <AnimatedNumber value={iv.atm} suffix="%" /> : '—'}</b>
              </div>
              <div style={{ '--tile-idx': 7 }}>
                <strong>CALL WRITING</strong>
                <b className={toneClass(-breath.callWriting)}>{compact(scale(breath.callWriting), { sign: true })}</b>
              </div>
              <div style={{ '--tile-idx': 8 }}>
                <strong>PUT WRITING</strong>
                <b className={toneClass(breath.putWriting)}>{compact(scale(breath.putWriting), { sign: true })}</b>
              </div>
            </div>
          </div>

          <h2 className="lower-title">
            <TypewriterText text="Volume Profile" />
            {vp && <small> {vp.state} · POC {money(vp.pointOfControl)}</small>}
          </h2>
          {vp && <BarChart rows={vp.buckets} field="volume" labelKey="price" labelPrefix="Price" color="#5EC7E1" format={v => (vp.basis === 'volume' ? compact(v) : `${v} min`)} />}

          <h2 className="lower-title"><TypewriterText text="Market Read" /></h2>
          <p className="market-read">
            Positioning <b>{read.positioning}</b> · Flow <b>{read.flow}</b> · <b>{read.regime}</b>
          </p>
          <ul className="read-reasons">
            {read.reasons.map(r => <li key={r}>{r}</li>)}
          </ul>
        </div>
      </div>

      <div className="dashboard-bottom">
        <section className="panel">
          <div className="panel-head">
            <h2><TypewriterText text={`${state.symbol} Price Movement`} /></h2>
            <span className="tag">1 DAY · 1 MIN</span>
          </div>
          <LineChart values={priceValues} labels={priceLabels} color="#FF4800" markers={markers} format={price} />
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2><TypewriterText text="At-the-money Snapshot" /></h2>
          </div>
          <div className="snapshot">
            <div>
              <span>ATM STRIKE</span>
              <strong><AnimatedNumber value={market.atm} format="money" prefix="₹" /></strong>
              <small>Straddle ₹{price((market.rows.find(r => r.strike === market.atm)?.ceLtp || 0) + (market.rows.find(r => r.strike === market.atm)?.peLtp || 0))}</small>
            </div>
            <div>
              <span>CALL OI</span>
              <strong>{compact(atmRow.ceOI)}{unit}</strong>
              <small className={toneClass(atmRow.ceChange)}>{compact(atmRow.ceChange, { sign: true })}</small>
            </div>
            <div>
              <span>PUT OI</span>
              <strong>{compact(atmRow.peOI)}{unit}</strong>
              <small className={toneClass(atmRow.peChange)}>{compact(atmRow.peChange, { sign: true })}</small>
            </div>
            <div>
              <span>NET CHANGE</span>
              <strong className={toneClass((atmRow.peChange || 0) - (atmRow.ceChange || 0))}>
                {compact((atmRow.peChange || 0) - (atmRow.ceChange || 0), { sign: true })}
              </strong>
              <small>Puts − calls at ATM</small>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
