import React, { useState, useEffect } from 'react';

const MOCK_SCRIPS = {
  NIFTY: {
    symbol: 'NIFTY 50',
    price: 26124.50,
    change: +0.28,
    pcr: 1.18,
    pcrSentiment: 'Bullish',
    callWall: '26,300',
    putWall: '26,000',
    atm: 26100,
    strikes: [
      { strike: 26000, callOI: 28, putOI: 85, bias: 'put' },
      { strike: 26050, callOI: 34, putOI: 72, bias: 'put' },
      { strike: 26100, callOI: 62, putOI: 58, bias: 'atm' },
      { strike: 26150, callOI: 78, putOI: 41, bias: 'call' },
      { strike: 26200, callOI: 92, putOI: 24, bias: 'call' },
    ],
    points: [18, 25, 22, 38, 30, 48, 42, 60, 55, 75, 68, 88],
  },
  BANKNIFTY: {
    symbol: 'BANKNIFTY',
    price: 54318.20,
    change: +0.45,
    pcr: 1.26,
    pcrSentiment: 'Strong Bullish',
    callWall: '54,800',
    putWall: '54,000',
    atm: 54300,
    strikes: [
      { strike: 54100, callOI: 22, putOI: 88, bias: 'put' },
      { strike: 54200, callOI: 38, putOI: 76, bias: 'put' },
      { strike: 54300, callOI: 58, putOI: 62, bias: 'atm' },
      { strike: 54400, callOI: 84, putOI: 36, bias: 'call' },
      { strike: 54500, callOI: 96, putOI: 20, bias: 'call' },
    ],
    points: [24, 30, 28, 45, 40, 58, 52, 70, 66, 82, 76, 94],
  },
  RELIANCE: {
    symbol: 'RELIANCE',
    price: 2984.75,
    change: -0.22,
    pcr: 0.84,
    pcrSentiment: 'Mild Bearish',
    callWall: '3,050',
    putWall: '2,950',
    atm: 2980,
    strikes: [
      { strike: 2940, callOI: 18, putOI: 65, bias: 'put' },
      { strike: 2960, callOI: 30, putOI: 58, bias: 'put' },
      { strike: 2980, callOI: 64, putOI: 52, bias: 'atm' },
      { strike: 3000, callOI: 88, putOI: 32, bias: 'call' },
      { strike: 3020, callOI: 95, putOI: 19, bias: 'call' },
    ],
    points: [70, 65, 68, 55, 58, 48, 52, 40, 44, 32, 36, 28],
  },
};

export function HeroTerminal({ onNavigate }) {
  const [activeTab, setActiveTab] = useState('NIFTY');
  const [tick, setTick] = useState(0);

  const data = MOCK_SCRIPS[activeTab] || MOCK_SCRIPS.NIFTY;

  // Gentle live fluctuation to bring the terminal to life
  useEffect(() => {
    const timer = setInterval(() => {
      setTick(t => t + 1);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  const displayPrice = (data.price + (Math.sin(tick) * 1.5)).toFixed(2);

  // Generate SVG path for sparkline
  const width = 340;
  const height = 110;
  const maxVal = 100;
  const step = width / (data.points.length - 1);
  const pathD = data.points
    .map((p, i) => {
      const x = i * step;
      const y = height - (p / maxVal) * (height - 20) - 10;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const areaD = `${pathD} L ${width} ${height} L 0 ${height} Z`;

  return (
    <div className="hero-terminal-container">
      <div className="terminal-crosshair top-left">+</div>
      <div className="terminal-crosshair top-right">+</div>
      <div className="terminal-crosshair bottom-left">+</div>
      <div className="terminal-crosshair bottom-right">+</div>

      <div className="hero-terminal-frame">
        {/* Terminal Header Bar */}
        <div className="terminal-header">
          <div className="terminal-dots">
            <span className="dot red" />
            <span className="dot yellow" />
            <span className="dot green" />
          </div>

          <div className="terminal-tabs">
            {Object.keys(MOCK_SCRIPS).map(scrip => (
              <button
                key={scrip}
                className={`terminal-tab ${activeTab === scrip ? 'active' : ''}`}
                onClick={() => setActiveTab(scrip)}
              >
                {scrip}
              </button>
            ))}
          </div>

          <div className="terminal-meta">
            <span className="terminal-status-dot" />
            <span className="terminal-status-text">LIVE DERIVATIVES ENGINE</span>
            <span className="terminal-latency">14ms</span>
          </div>
        </div>

        {/* Terminal Main Grid */}
        <div className="terminal-body">
          {/* Left Column: Intraday Price & Volume Sparkline */}
          <div className="terminal-col left">
            <div className="terminal-stat-row">
              <div>
                <span className="terminal-sub">ACTIVE INSTRUMENT</span>
                <div className="terminal-ticker">{data.symbol}</div>
              </div>
              <div className="text-right">
                <span className="terminal-sub">INDEX SPOT</span>
                <div className="terminal-price">
                  ₹{Number(displayPrice).toLocaleString('en-IN')}
                  <span className={`terminal-badge ${data.change >= 0 ? 'up' : 'down'}`}>
                    {data.change >= 0 ? '▲ +' : '▼ '}
                    {data.change}%
                  </span>
                </div>
              </div>
            </div>

            {/* Sparkline Canvas / SVG */}
            <div className="terminal-chart-box">
              <div className="chart-grid-lines">
                <div className="h-line" />
                <div className="h-line" />
                <div className="h-line" />
              </div>
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="terminal-svg"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--neon-orange)" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="var(--neon-orange)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path d={areaD} fill="url(#chartGradient)" />
                <path
                  d={pathD}
                  fill="none"
                  stroke="var(--neon-orange)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="sparkline-path"
                />
              </svg>
              <div className="chart-marker" />
            </div>

            <div className="terminal-metrics-mini">
              <div>
                <small>CALL WALL</small>
                <b>{data.callWall}</b>
              </div>
              <div>
                <small>PUT WALL</small>
                <b>{data.putWall}</b>
              </div>
              <div>
                <small>PCR RATIO</small>
                <b className={data.pcr >= 1 ? 'color-green' : 'color-red'}>
                  {data.pcr} ({data.pcrSentiment})
                </b>
              </div>
            </div>
          </div>

          {/* Right Column: Strike Build-up Radar */}
          <div className="terminal-col right">
            <div className="terminal-radar-head">
              <span>CALL OI (RESISTANCE)</span>
              <span>STRIKE</span>
              <span>PUT OI (SUPPORT)</span>
            </div>

            <div className="terminal-strikes-list">
              {data.strikes.map(item => {
                const isAtm = item.bias === 'atm';
                return (
                  <div
                    key={item.strike}
                    className={`terminal-strike-row ${isAtm ? 'atm-highlight' : ''}`}
                  >
                    <div className="strike-bar-side call">
                      <div
                        className="bar-fill call-fill"
                        style={{ width: `${item.callOI}%` }}
                      />
                      <span className="bar-val">{item.callOI}L</span>
                    </div>

                    <div className="strike-center-tag">
                      <strong>{item.strike}</strong>
                      {isAtm && <span className="atm-pill">ATM</span>}
                    </div>

                    <div className="strike-bar-side put">
                      <div
                        className="bar-fill put-fill"
                        style={{ width: `${item.putOI}%` }}
                      />
                      <span className="bar-val">{item.putOI}L</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="terminal-cta-strip">
              <span className="terminal-cta-tag">ORDERFLOW RADAR ACTIVE</span>
              <button
                className="terminal-enter-btn"
                onClick={() => onNavigate?.('/dashboard')}
              >
                Launch Live Terminal →
              </button>
            </div>
          </div>
        </div>

        {/* Terminal Bottom Console Ticker */}
        <div className="terminal-console">
          <span className="console-prompt">$</span>
          <span className="console-text">
            SYSTEM: STREAM CONNECTED · 0.00% AI NOISE · PURE EXCHANGE MATHEMATICS · CTRL+K TO QUERY
          </span>
          <span className="console-cursor">_</span>
        </div>
      </div>
    </div>
  );
}
