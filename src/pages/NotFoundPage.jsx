import React, { useEffect } from 'react';
import { Logo } from '../components/Logo.jsx';

export function NotFoundPage({ onNavigate }) {
  // Like the live site, unknown URLs end up at /404.
  useEffect(() => {
    if (window.location.pathname !== '/404') window.history.replaceState({}, '', '/404');
  }, []);
  const go = path => e => { e.preventDefault(); onNavigate(path); };
  return (
    <main className="ow-404">
      <Logo width={98} height={52} />
      <h1>404</h1>
      <p className="lead">Oops! Page not found</p>
      <p className="sub">The page you're looking for doesn't exist.</p>
      <div className="links">
        <a href="/landing" onClick={go('/landing')}>Return to Home</a>
        <a className="outline" href="/dashboard" onClick={go('/dashboard')}>Open App</a>
      </div>
    </main>
  );
}
