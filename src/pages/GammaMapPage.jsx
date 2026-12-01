import React from 'react';
import { money } from '../constants.js';
import { AnimatedNumber } from '../components/AnimatedNumber.jsx';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { LineChart } from '../components/LineChart.jsx';
import { MarketFilters } from '../components/MarketFilters.jsx';
import { around, toneClass, useApi } from '../lib.js';

const cr = v => `${v >= 0 ? '+' : '−'}₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 1 })} Cr`;

export function GammaMapPage({ market, state, onUpdateState, refreshKey }) {
  const path = market ? `/api/greeks/intraday?symbol=${market.symbol}&expiry=${market.expiry}` : null;
  const { data: intraday } = useApi(path, refreshKey);
  if (!market) return <div className="loading-state">Loading Gamma Map...</div>;

  const g = market.gamma;
  const strikes = around(g.strikes, market.atm, 12);
  const maxAbs = Math.max(...strikes.map(s => Math.max(Math.abs(s.callGex), Math.abs(s.putGex))), 1e-9);
  const flipDist = g.flip === null ? null : g.flip - market.spot;

  return (
    <>
      <MarketFilters market={market} state={state} onUpdateState={onUpdateState} />

      <div className="metrics">
        <article className="metric">
          <span>NET GEX</span>
          <strong className={toneClass(g.net)}>{cr(g.net)}</strong>
          <small className={toneClass(g.net)}>{g.regime} · per 1% move</small>
        </article>
        <article className="metric">
          <span>GAMMA FLIP</span>
          <strong>{g.flip === null ? 'None nearby' : <AnimatedNumber value={g.flip} format="money" prefix="₹" />}</strong>
          <small>{flipDist === null ? 'Net gamma keeps one sign in range' : `${flipDist >= 0 ? '+' : ''}${money(flipDist)} pts from spot`}</small>
        </article>
        <article className="metric">
          <span>CALL WALL</span>
          <strong><AnimatedNumber value={g.callWall} format="money" prefix="₹" /></strong>
          <small className="down">Largest call gamma</small>
        </article>
        <article className="metric">
          <span>PUT WALL</span>
          <strong><AnimatedNumber value={g.putWall} format="money" prefix="₹" /></strong>
          <small className="up">Largest put gamma</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2><TypewriterText text="Gamma exposure by strike" /></h2>
          <span className="tag">₹ CR / 1%</span>
        </div>
        <div className="gamma-chart">
          {strikes.map((s, i) => {
            const dominant = Math.abs(s.callGex) >= Math.abs(s.putGex) ? s.callGex : s.putGex;
            return (
              <div key={s.strike} style={{ '--row-index': i }} className={s.strike === market.atm ? 'atm' : ''} title={`Calls ${cr(s.callGex)} · Puts ${cr(s.putGex)} · Net ${cr(s.netGex)}`}>
                <span>{money(s.strike)}{s.strike === market.atm ? ' ◂' : ''}</span>
                <i style={{ width: `${Math.max(2, (Math.abs(dominant) / maxAbs) * 100)}%`, background: s.netGex >= 0 ? '#FF4800' : '#5EC7E1' }} />
                <small className={toneClass(s.netGex)}>{cr(s.netGex)}</small>
              </div>
            );
          })}
        </div>
        <p className="method-note">{g.regimeNote} Convention: dealers long calls, short puts. GEX = Γ × OI × S² × 1%, with time to expiry floored at half a day so expiry-day gamma does not swamp the map.</p>
      </section>

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <h2><TypewriterText text="Net GEX if spot moves" /></h2>
          </div>
          <LineChart
            values={g.profile.map(p => p.gex)}
            labels={g.profile.map(p => `Spot ${money(p.spot)}`)}
            color="#b388ff"
            prefix=""
            format={cr}
            height={180}
            markers={[{ label: 'Zero', value: 0, color: '#888' }]}
          />
          <p className="method-note">Total GEX recomputed at hypothetical spot levels with today's OI and IV. The gamma flip is where it crosses zero.</p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2><TypewriterText text="Net GEX through the day" /></h2>
            <span className="tag">15 MIN</span>
          </div>
          {intraday?.length > 1 ? (
            <LineChart values={intraday.map(p => p.netGex)} labels={intraday.map(p => p.time)} color="#FF4800" prefix="" format={cr} height={180} />
          ) : (
            <p className="panel-sub">Builds up through the session.</p>
          )}
        </section>
      </div>
    </>
  );
}
