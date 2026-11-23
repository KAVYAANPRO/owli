import React from 'react';

export function PublicHeader({ isLoggedIn, onNavigate, onOpenCmd }) {
  const scrollTo = id => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      onNavigate('/landing');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  return (
    <header className="public-header">
      <a
        href="/landing"
        onClick={e => {
          e.preventDefault();
          onNavigate('/landing');
        }}
        className="brand-link"
      >
        <div className="brand">
          Owli<span>.</span>
        </div>
      </a>

      <nav aria-label="Public site navigation">
        <a
          href="#about"
          onClick={e => {
            e.preventDefault();
            scrollTo('about');
          }}
        >
          About Us
        </a>
        <a
          href="#features"
          onClick={e => {
            e.preventDefault();
            scrollTo('features');
          }}
        >
          Features
        </a>
        <a
          href="#pricing"
          onClick={e => {
            e.preventDefault();
            scrollTo('pricing');
          }}
        >
          Pricing
        </a>
        <a
          href="#learn"
          onClick={e => {
            e.preventDefault();
            scrollTo('learn');
          }}
        >
          Learn
        </a>
      </nav>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
        <button
          className="cmd-trigger-btn"
          onClick={onOpenCmd}
          aria-label="Quick Search"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span>Search</span> <kbd>Ctrl K</kbd>
        </button>

        {isLoggedIn ? (
          <a
            className="pill orange"
            href="/dashboard"
            onClick={e => {
              e.preventDefault();
              onNavigate('/dashboard');
            }}
          >
            Dashboard →
          </a>
        ) : (
          <a
            className="pill orange"
            href="/signin"
            onClick={e => {
              e.preventDefault();
              onNavigate('/signin');
            }}
          >
            Beta Access
          </a>
        )}
      </div>
    </header>
  );
}
