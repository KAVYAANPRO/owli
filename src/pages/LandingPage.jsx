import React, { useState } from 'react';
import { TypewriterText } from '../components/TypewriterText.jsx';
import { HeroTerminal } from '../components/HeroTerminal.jsx';

export function LandingPage({ onNavigate }) {
  const [selectedFeatureTab, setSelectedFeatureTab] = useState(0);

  return (
    <main className="landing">
      {/* ===================================================================
          1. Hero Section with Live Terminal & Interactive Command Stream
          =================================================================== */}
      <section className="hero" id="top">
        <span className="beta">
          <span className="beta-dot" aria-hidden="true" />
          <TypewriterText text="LIVE HIGH-FREQUENCY OPTIONS ENGINE · BETA ACCESS" delay={0} />
        </span>

        <h1>
          <em><TypewriterText text="Discover" delay={15} /></em>{' '}
          <TypewriterText text="what really drives the" delay={35} />
          <br />
          <em><TypewriterText text="market" delay={65} /></em>
        </h1>

        <p>
          <em><TypewriterText text="Owli" delay={85} /></em>{' '}
          <TypewriterText text="makes options and futures data mathematically transparent and actionable." delay={105} />
          <br className="desktop" />{' '}
          <em><TypewriterText text="Because markets go where institutional options flow." delay={135} /></em>
        </p>

        <div className="hero-actions">
          <a
            className="pill orange"
            href="/register"
            onClick={e => {
              e.preventDefault();
              onNavigate('/register');
            }}
          >
            Get Beta Access →
          </a>
          <a
            className="pill outline"
            href="#features"
            onClick={e => {
              e.preventDefault();
              document.querySelector('#features')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            Explore Orderflow Engine ↓
          </a>
        </div>

        {/* Live Interactive Hero Terminal */}
        <HeroTerminal onNavigate={onNavigate} />

        {/* Proof & Quant Engine Stats Ribbon */}
        <div className="hero-proof-ribbon">
          <div className="proof-item">
            <span className="proof-stat">₹4.8<em>T+</em></span>
            <span className="proof-label">Monthly Indian derivatives volume processed</span>
          </div>
          <div className="proof-item">
            <span className="proof-stat">12<em>ms</em></span>
            <span className="proof-label">Algorithmic Greek & OI calculation latency</span>
          </div>
          <div className="proof-item">
            <span className="proof-stat">100<em>%</em></span>
            <span className="proof-label">Pure institutional orderbook math — no lag</span>
          </div>
          <div className="proof-item">
            <span className="proof-stat">0.00<em>%</em></span>
            <span className="proof-label">Zero AI hallucinations · Raw market facts</span>
          </div>
        </div>

        <a
          className="scroll-cue"
          href="#features"
          onClick={e => {
            e.preventDefault();
            document.querySelector('#features')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          SCROLL <span>↓</span>
        </a>
      </section>

      {/* ===================================================================
          2. Features Section with Interactive Live Visualizers
          =================================================================== */}
      <section className="landing-section" id="features">
        <div className="eyebrow">PROP-GRADE ANALYTICS</div>
        <h2>
          <TypewriterText text="Built to Read the Real Market" />
        </h2>
        <p className="subhead">
          Focused tools engineered specifically for retail traders. Zero clutter. Pure orderbook flow.
        </p>

        <div className="feature-grid">
          {/* Feature 01: OI Activity */}
          <article className="scroll-reveal">
            <span className="feature-no">01</span>
            <h3>Intraday OI Activity</h3>
            <p>Track cumulative institutional call & put buildup in real-time across every 15-minute interval.</p>
            
            <div className="feature-interactive-box">
              <div className="feature-bars-live">
                {[32, 48, 42, 68, 54, 88, 72, 95].map((h, i) => (
                  <span
                    key={i}
                    style={{
                      height: `${h}%`,
                      background: i % 2 ? 'var(--neon-green)' : 'var(--neon-orange)',
                    }}
                    title={`Session Bar ${i + 1}: ${h}% volume intensity`}
                  />
                ))}
              </div>
              <div className="feature-bars-meta">
                <span>09:15 OPEN</span>
                <span style={{ color: 'var(--neon-green)', fontWeight: 700 }}>PCR 1.24 (BULLISH FLOW)</span>
                <span>15:30 CLOSE</span>
              </div>
            </div>
          </article>

          {/* Feature 02: Option Chain & Greeks */}
          <article className="scroll-reveal">
            <span className="feature-no">02</span>
            <h3>Real-Time Option Matrix</h3>
            <p>Calls, puts, IV, Delta, Gamma and strike-level positioning unified in a single high-contrast view.</p>
            
            <div className="feature-interactive-box">
              <div className="feature-matrix-mini">
                <div className="feature-matrix-row head">
                  <span>CALL OI</span>
                  <span>STRIKE</span>
                  <span>PUT OI</span>
                </div>
                <div className="feature-matrix-row">
                  <span style={{ color: 'var(--neon-red)' }}>24.2L</span>
                  <b>26,000</b>
                  <span style={{ color: 'var(--neon-green)' }}>88.5L</span>
                </div>
                <div className="feature-matrix-row atm">
                  <span style={{ color: 'var(--neon-orange)' }}>54.8L</span>
                  <b>26,050 <small style={{ color: 'var(--neon-orange)' }}>ATM</small></b>
                  <span style={{ color: 'var(--neon-green)' }}>62.1L</span>
                </div>
                <div className="feature-matrix-row">
                  <span style={{ color: 'var(--neon-red)' }}>78.4L</span>
                  <b>26,100</b>
                  <span style={{ color: 'var(--neon-green)' }}>32.4L</span>
                </div>
              </div>
            </div>
          </article>

          {/* Feature 03: Gamma Map */}
          <article className="scroll-reveal">
            <span className="feature-no">03</span>
            <h3>Gamma Map & Acceleration</h3>
            <p>Pinpoint dealer hedging flip points where market volatility shifts from compression to explosive runs.</p>
            
            <div className="feature-interactive-box">
              <svg className="feature-wave-svg" viewBox="0 0 300 60" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="waveGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="var(--neon-red)" />
                    <stop offset="50%" stopColor="#888888" />
                    <stop offset="100%" stopColor="var(--neon-green)" />
                  </linearGradient>
                </defs>
                <line x1="0" y1="30" x2="300" y2="30" stroke="#222222" strokeDasharray="3 3" />
                <path
                  d="M 0,30 Q 75,-5 150,30 T 300,30"
                  fill="none"
                  stroke="url(#waveGrad)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="150" cy="30" r="4" fill="var(--neon-orange)" />
              </svg>
              <div className="feature-bars-meta">
                <span style={{ color: 'var(--neon-red)' }}>- SHORT GAMMA</span>
                <span>ZERO FLIP (26,050)</span>
                <span style={{ color: 'var(--neon-green)' }}>+ LONG GAMMA</span>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* ===================================================================
          3. Transparent Pricing Section
          =================================================================== */}
      <section className="landing-section" id="pricing">
        <div className="eyebrow">TRANSPARENT PRICING</div>
        <h2>
          <TypewriterText text="Every move has a smart buildup" />
        </h2>
        <p className="subhead">Professional-grade market insights now accessible to individual retail traders.</p>
        
        <div className="pricing-card">
          <span className="beta">● BETA STAGE · UNLIMITED ACCESS</span>
          <h3>Early Beta Pass</h3>
          <p>We're testing the platform, not charging your wallet. Your active feedback shapes the product.</p>
          
          <div className="price">
            ₹0 <span>/ completely free during beta</span>
          </div>

          <div className="checks">
            <span>✓ Strike-Level Buildup & Pulse</span>
            <span>✓ High-Performance Option Chain</span>
            <span>✓ Dynamic Market Open / Closed Status</span>
            <span>✓ Gamma Map & Strategic Positioning</span>
            <span>✓ Quick Scrip Switcher (10 Top Instruments)</span>
            <span>✓ Zero AI Distortion · Pure Math</span>
          </div>

          <a
            className="pill orange wide"
            href="/register"
            onClick={e => {
              e.preventDefault();
              onNavigate('/register');
            }}
          >
            Claim Your Free Beta Pass →
          </a>
        </div>
      </section>

      {/* ===================================================================
          4. Learning Hub
          =================================================================== */}
      <section className="landing-section" id="learn">
        <div className="eyebrow">OWLI LEARNING HUB</div>
        <h2>
          <TypewriterText text="We're building an understanding, not just another dashboard." />
        </h2>
        
        <div className="learn-grid">
          <div className="learn-card">
            <span style={{ color: 'var(--neon-orange)', fontWeight: 800, fontSize: '13px' }}>MODULE 01</span>
            <h3>Platform Walkthrough</h3>
            <p>Step-by-step masterclasses on deciphering OI spikes, PCR divergence, and max pain walls.</p>
          </div>
          <div className="learn-card">
            <span style={{ color: 'var(--neon-orange)', fontWeight: 800, fontSize: '13px' }}>MODULE 02</span>
            <h3>Greeks Demystified</h3>
            <p>Move past textbook theory. Learn how market maker delta & gamma hedging shifts intraday prices.</p>
          </div>
          <div className="learn-card">
            <span style={{ color: 'var(--neon-orange)', fontWeight: 800, fontSize: '13px' }}>MODULE 03</span>
            <h3>Live Market Sessions</h3>
            <p>Watch experienced market reads with Owli live as Indian options flow unfolds minute by minute.</p>
          </div>
        </div>
      </section>

      {/* ===================================================================
          5. About Us
          =================================================================== */}
      <section className="landing-section" id="about">
        <div className="eyebrow">ABOUT OWLI</div>
        <h2>
          <TypewriterText text="Clarity over complexity" />
        </h2>
        <div className="about-grid">
          <p>
            Owli was built with one goal: give retail traders the exact institutional clarity needed to read derivatives markets.
            No opaque AI black boxes, no noisy ads, no deceptive indicators. Just pure mathematical orderflow presented with speed, elegance, and precision.
          </p>
          <div className="about-stat">
            <span className="stat">100%</span>
            <span className="label">Mathematical Clarity</span>
          </div>
        </div>
      </section>

      {/* ===================================================================
          6. Final Call to Action
          =================================================================== */}
      <section className="final-cta">
        <div className="eyebrow">READY TO SEE THE MARKET CLEARLY?</div>
        <h2>
          <TypewriterText text="Stop guessing, start reading" />
        </h2>
        <p>The derivatives market has always had a language. With Owli, you finally read it.</p>
        <a
          className="pill orange"
          href="/register"
          onClick={e => {
            e.preventDefault();
            onNavigate('/register');
          }}
        >
          Join The Beta Free →
        </a>
      </section>

      {/* Footer */}
      <footer className="public-footer">
        <div>
          <div className="brand">
            Owli<span>.</span>
          </div>
          <p>Bringing institutional clarity to derivatives data for retail traders.</p>
        </div>
        <div>
          <h3>Product</h3>
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
        </div>
        <div>
          <h3>Company</h3>
          <a href="#about">About</a>
          <a href="#learn">Learn</a>
        </div>
      </footer>
      <p className="disclaimer">
        This independent demo uses illustrative market data. It is for interface evaluation and education
        only, and does not provide financial or trading recommendations.
      </p>
    </main>
  );
}
