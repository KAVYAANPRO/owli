import React, { useState } from 'react';
import { Logo } from '../components/Logo.jsx';
import { DISCLAIMER, LEGAL_ENTITY, PRIVACY_URL, TERMS_URL } from '../design/legal.js';

const GRID = (() => {
  // Faint 55px grid behind the hero (the source uses an SVG of 1E1E1E lines at 20% opacity).
  const lines = [];
  for (let x = 0.5; x <= 1431; x += 55) lines.push(`<line x1='${x}' y1='0' x2='${x}' y2='797' stroke='%231E1E1E' stroke-opacity='0.2'/>`);
  for (let y = 0.5; y <= 797; y += 56.9) lines.push(`<line x1='0' y1='${y.toFixed(1)}' x2='1431' y2='${y.toFixed(1)}' stroke='%231E1E1E' stroke-opacity='0.2'/>`);
  return `url("data:image/svg+xml,%3csvg width='1431' height='798' viewBox='0 0 1431 798' fill='none' xmlns='http://www.w3.org/2000/svg'%3e${lines.join('').replace(/</g, '%3c').replace(/>/g, '%3e')}%3c/svg%3e")`;
})();

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.33 8h9.34M8 3.33 12.67 8 8 12.67" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Dot = () => <i className="ow-dot" aria-hidden="true" />;

const ICONS = {
  walk: <path d="M4 5.5C4 5.2 4.2 5 4.5 5H9c1.1 0 2 .9 2 2v10c0-.8-.7-1.5-1.5-1.5H4.5a.5.5 0 0 1-.5-.5V5.5Zm16 0c0-.3-.2-.5-.5-.5H15c-1.1 0-2 .9-2 2v10c0-.8.7-1.5 1.5-1.5h5c.3 0 .5-.2.5-.5V5.5Z" />,
  edu: <path d="M3 12h4l2-6 4 12 2-6h6" />,
  live: <path d="M5 19V11m5 8V7m5 12v-5m5 5V9" />,
  own: <path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7" />,
  shield: <path d="M12 3 4.5 6v5.5c0 4.5 3 8 7.5 9.5 4.5-1.5 7.5-5 7.5-9.5V6L12 3Z" />,
  check: <path d="M20 12a8 8 0 1 1-4.5-7.2M8 11.5l3 3L20 6" />,
  chat: <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />,
  people: <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 8c0-3 2.7-5 6-5s6 2 6 5m2-8a2.5 2.5 0 1 0 0-5m1.5 8.2c2 .5 3.5 2 3.5 4.8" />,
};
const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

const CHAIN = [
  ['12L', '14.2', '23500', '13.8', '9L'],
  ['24L', '13.5', '23600', '12.9', '18L'],
  ['41L', '12.1', '23700', '11.8', '37L', true],
  ['15L', '13.2', '23800', '13.6', '11L'],
  ['8L', '14.8', '23900', '15.1', '6L'],
];

const FEATURES = [
  {
    title: 'Open Interest Activity',
    lead: 'See the build up behind every move.',
    foot: 'Live shifts in market positioning minute by minute',
    body: (
      <div className="ow-oi-mini">
        <div className="ow-oi-mini-top"><span>09:20:03 NSE</span><b><Dot /> LIVE</b></div>
        <small>OPEN INTEREST</small>
        <strong>84.2L</strong>
        <em>+ 12.7L</em>
      </div>
    ),
  },
  {
    title: 'Option Chain',
    lead: 'Everything in the option chain, across all strikes in one place',
    foot: 'The classic option chain redesigned for clarity.',
    body: (
      <table className="ow-chain-mini">
        <thead><tr><th>OI</th><th>IV</th><th>STRIKE</th><th>IV</th><th>OI</th></tr></thead>
        <tbody>
          {CHAIN.map(([a, b, c, d, e, hot]) => (
            <tr key={c} className={hot ? 'hot' : ''}><td>{a}</td><td>{b}</td><td>{c}</td><td>{d}</td><td>{e}</td></tr>
          ))}
        </tbody>
      </table>
    ),
  },
  {
    title: 'Greeks',
    lead: 'Move beyond raw values to see real impact.',
    foot: 'Proprietary market-reading tools built on delta, gamma, and sensitivity shifts.',
    body: (
      <div className="ow-greeks-mini">
        <div><b>ν</b><span>VEGA</span></div>
        <div><b>Γ</b><span>GAMMA</span></div>
        <div><b>δ</b><span>DELTA</span></div>
        <div><b>θ</b><span>THETA</span></div>
        <div className="wide"><span>STRIKE</span></div>
      </div>
    ),
  },
];

const LEARN = [
  ['walk', 'Platform Walkthrough', 'Step-by-step guides to get the most out of every feature.'],
  ['edu', 'Options Education', 'From basics to advanced Greeks, learn to read the market, not guess it.'],
  ['live', 'Live Market Sessions', 'Watch real market reads with Owli and understand how to interpret data as it moves'],
];

const VALUES = [
  ['own', 'Own It', 'We take responsibility for the product as owners. When we see something that can be improved, we step up and act.'],
  ['shield', 'Responsible Building', 'We build with care and real market experience. No fake promises just clarity to help traders understand the market better.'],
  ['check', 'Authenticity', 'We speak clearly about what we build and how it works. Trust comes from honesty and consistency.'],
  ['chat', 'Openness', 'We encourage direct communication without fear of judgment. Curiosity is valued, and good ideas are always welcome.'],
  ['people', 'Respect', 'We communicate with empathy, listen actively, and leave ego out of the room.'],
];

export function LandingPage({ onNavigate }) {
  const [active, setActive] = useState(1);
  const go = path => e => { e.preventDefault(); onNavigate(path); };
  const goFeatures = e => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); };
  const step = d => setActive(i => (i + d + FEATURES.length) % FEATURES.length);

  return (
    <div className="ow-page">
      {/* Hero */}
      <section className="ow-hero" style={{ backgroundImage: GRID }}>
        <p className="ow-badge">Currently In Beta Testing</p>
        <h1 className="ow-h1">
          <em>Discover</em> what really drives the <span>market</span>
        </h1>
        <p className="ow-hero-sub">
          <em>Owli</em> makes options data clear, honest, and understandable. Because <em>markets go where</em> options flow.
        </p>
        <div className="ow-hero-cta">
          <a className="ow-pill ow-pill-lg" href="/signin" onClick={go('/signin')}>Get Beta Access</a>
          <a className="ow-pill ow-pill-lg ow-pill-outline" href="#features" onClick={goFeatures}>See Features</a>
        </div>
        <a className="ow-scroll" href="#features" onClick={goFeatures} aria-label="Scroll to features">
          <span>SCROLL</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 3.33v9.34M12.67 8 8 12.67 3.33 8" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </section>

      {/* Features */}
      <section id="features" className="ow-features">
        <p className="ow-eyebrow">FEATURES</p>
        <h2 className="ow-h2">Built to <span>Read</span> the Market</h2>
        <p className="ow-lede">Focused tools for the retail trader. No clutter. Just the data that moves the needle.</p>

        <div className="ow-carousel">
          <button className="ow-arrow left" aria-label="Previous feature" onClick={() => step(-1)}>‹</button>
          <div className="ow-carousel-stage">
            {FEATURES.map((f, i) => {
              const offset = ((i - active + FEATURES.length + 1) % FEATURES.length) - 1; // -1, 0, 1
              return (
                <article
                  key={f.title}
                  className={`ow-feature ${offset === 0 ? 'is-active' : ''}`}
                  style={{ '--offset': offset }}
                  aria-hidden={offset !== 0}
                  onClick={() => offset !== 0 && setActive(i)}
                >
                  <h3>{f.title}</h3>
                  <p className="lead">{f.lead}</p>
                  <div className="ow-feature-body">{f.body}</div>
                  <p className="foot">{f.foot}</p>
                </article>
              );
            })}
          </div>
          <button className="ow-arrow right" aria-label="Next feature" onClick={() => step(1)}>‹</button>
        </div>
        <div className="ow-bars" role="tablist">
          {FEATURES.map((f, i) => (
            <button key={f.title} role="tab" aria-selected={active === i} aria-label={f.title} className={active === i ? 'on' : ''} onClick={() => setActive(i)} />
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="ow-pricing">
        <p className="ow-eyebrow">Pricing</p>
        <h2 className="ow-h2">Every move has a <span>smart</span> buildup</h2>
        <p className="ow-lede">Professional-grade market insights now accessible to retail traders.</p>
        <div className="ow-price-card">
          <h3>Beta Version</h3>
          <p>We're testing the product, not your wallet. Your feedback fuels this phase.</p>
          <hr />
          <ul>
            {['Strike-Level Buildup', 'Live OI Flow', 'Clean Option Chain', 'Open Interest Analysis'].map(t => (
              <li key={t}><Dot /> {t}</li>
            ))}
          </ul>
          <hr />
          <small>More features coming soon.</small>
          <a className="ow-pill ow-pill-md" href="/signin" onClick={go('/signin')}>Join The Beta Access</a>
        </div>
      </section>

      {/* Learning hub */}
      <section id="learn" className="ow-learn">
        <div className="ow-learn-grid">
          <div className="ow-learn-left">
            <p className="ow-kicker">Owli Learning Hub</p>
            <h2 className="ow-h2 left">
              We're building more than a market reading tool. We're building an <span>understanding</span>
            </h2>
          </div>
          <ul className="ow-learn-list">
            {LEARN.map(([icon, title, text]) => (
              <li key={title}>
                <span className="ow-icon-box"><Icon name={icon} /></span>
                <div><h4>{title}</h4><p>{text}</p></div>
              </li>
            ))}
          </ul>
        </div>
        <p className="ow-soon">*COMING SOON</p>
      </section>

      {/* About */}
      <section id="about" className="ow-about">
        <div className="ow-about-left">
          <p className="ow-kicker">About Owli</p>
          <h2 className="ow-h2 left stack">Clarity <br />over <br /><span>complexity</span></h2>
          <div className="ow-stats">
            <div><b>95%</b><span>Traders lose money in F&amp;O</span></div>
            <div><b>1 in 9</b><span>are profitable</span></div>
          </div>
          <div className="ow-tags">
            {['Futures & Options', 'Retail-First', 'Live Data', 'Clutter-Free'].map(t => <span key={t}>{t}</span>)}
          </div>
        </div>
        <p className="ow-about-text">
          Owli is a market reading platform for retail traders. We take options and futures data and present it in a way that's clean, useful, and easy to understand. Focused tools and learning resources that help you spend less time figuring things out and more time reading the market.
        </p>
      </section>

      {/* Culture / values */}
      <section id="values" className="ow-about ow-culture">
        <div className="ow-about-left">
          <p className="ow-kicker">Culture at Owli</p>
          <h2 className="ow-h2 left">Small team. <br />Big <span>ownership</span></h2>
        </div>
        <p className="ow-about-text">
          Owli is run by a small team with zero outside funding. We're a team of owners who believe in openness, honest feedback, initiative, and empathy. Every feature we ship, we build like our own money is on the line, because it is.
        </p>
      </section>
      <section className="ow-values">
        {VALUES.map(([icon, title, text]) => (
          <article key={title}>
            <header><span className="ow-icon-box"><Icon name={icon} /></span><h4>{title}</h4></header>
            <p>{text}</p>
          </article>
        ))}
      </section>

      {/* Closing CTA */}
      <section className="ow-cta">
        <p className="ow-eyebrow">Ready to See the Market Clearly?</p>
        <h2 className="ow-h2 big">Stop guessing, <br />start <span>reading</span></h2>
        <p className="ow-lede">The market has always had a language. With Owli, you finally translate it.</p>
        <a className="ow-pill ow-pill-lg" href="/signin" onClick={go('/signin')}>Explore Owli <Arrow /></a>
      </section>

      {/* Footer */}
      <footer className="ow-footer">
        <div className="ow-footer-inner">
          <div className="ow-footer-top">
            <div>
              <Logo width={64} height={34} />
              <p>Bringing clarity to derivatives data for retail traders.</p>
            </div>
            <div className="ow-footer-cols">
              <div>
                <h5>Product</h5>
                <a href="#features" onClick={goFeatures}>Features</a>
                <a href="#pricing" onClick={e => { e.preventDefault(); document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' }); }}>Pricing</a>
                <a href="#learn" onClick={e => { e.preventDefault(); document.getElementById('learn')?.scrollIntoView({ behavior: 'smooth' }); }}>Learning Hub</a>
              </div>
              <div>
                <h5>Company</h5>
                <a href="#about" onClick={e => { e.preventDefault(); document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' }); }}>About Us</a>
                <a href="#values" onClick={e => { e.preventDefault(); document.getElementById('values')?.scrollIntoView({ behavior: 'smooth' }); }}>Our Values</a>
              </div>
            </div>
          </div>
          <p className="ow-disclaimer">{DISCLAIMER}</p>
          <div className="ow-footer-bottom">
            <span>© {new Date().getFullYear()} {LEGAL_ENTITY}. All rights reserved.</span>
            <span><a href={TERMS_URL}>Terms of Use</a><a href={PRIVACY_URL}>Privacy Policy</a></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
