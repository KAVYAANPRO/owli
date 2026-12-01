import React from 'react';
import { Logo } from './Logo.jsx';

const LINKS = [
  ['about', 'About Us'],
  ['features', 'Features'],
  ['pricing', 'Pricing'],
  ['learn', 'Learn'],
];

/**
 * variant: 'landing' → "Beta Access", 'signin' → "Sign Up", 'register' → "Sign In".
 * Matches the public site's 76px sticky bar.
 */
export function PublicHeader({ isLoggedIn, onNavigate, variant = 'landing' }) {
  const scrollTo = id => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    else {
      onNavigate('/landing');
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  const cta = isLoggedIn
    ? { label: 'Dashboard', to: '/dashboard' }
    : variant === 'signin'
      ? { label: 'Sign Up', to: '/register' }
      : variant === 'register'
        ? { label: 'Sign In', to: '/signin' }
        : { label: 'Beta Access', to: '/signin' };

  return (
    <header className="ow-header">
      <a
        className="ow-header-logo"
        href="/landing"
        onClick={e => {
          e.preventDefault();
          onNavigate('/landing');
        }}
        aria-label="Owli home"
      >
        <Logo />
      </a>

      <nav className="ow-nav" aria-label="Public site navigation">
        {LINKS.map(([id, label]) => (
          <a key={id} href={`#${id}`} onClick={e => { e.preventDefault(); scrollTo(id); }}>
            {label}
          </a>
        ))}
      </nav>

      <a
        className="ow-pill ow-pill-sm ow-header-cta"
        href={cta.to}
        onClick={e => {
          e.preventDefault();
          onNavigate(cta.to);
        }}
      >
        {cta.label}
      </a>

    </header>
  );
}
