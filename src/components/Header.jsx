import React, { useRef, useEffect } from 'react';
import { ROUTES, ROUTE_ICONS } from '../constants.js';

export function Header({
  isLoggedIn,
  currentRoute,
  onNavigate,
  onOpenMenu,
}) {
  const navRef = useRef(null);

  // Automatically ensure the active route link is scrolled into view safely without shifting the page
  useEffect(() => {
    if (navRef.current) {
      const activeEl = navRef.current.querySelector('.active');
      if (activeEl) {
        const nav = navRef.current;
        const targetScroll = activeEl.offsetLeft - nav.offsetLeft - 16;
        nav.scrollTo({ left: Math.max(0, targetScroll), behavior: 'smooth' });
      }
    }
  }, [currentRoute]);

  return (
    <header className="app-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
        {isLoggedIn && (
          <button
            className="mobile-menu"
            onClick={onOpenMenu}
            aria-label="Open Navigation Menu"
          >
            ☰
          </button>
        )}
        <a
          href="/dashboard"
          onClick={e => {
            e.preventDefault();
            onNavigate('/dashboard');
          }}
          className="brand-link"
        >
          <div className="brand">
            Owli<span>.</span>
          </div>
        </a>
      </div>

      <nav ref={navRef} className="app-nav" aria-label="Dashboard pages">
        {ROUTES.map(([path, label]) => {
          const isActive = currentRoute === path;
          const icon = ROUTE_ICONS[label] || '●';
          return (
            <a
              key={path}
              className={isActive ? 'active' : ''}
              href={path}
              onClick={e => {
                e.preventDefault();
                onNavigate(path);
              }}
            >
              <span className="nav-icon" aria-hidden="true" style={{ marginRight: '6px', opacity: isActive ? 1 : 0.7 }}>
                {icon}
              </span>
              {label}
            </a>
          );
        })}
      </nav>
    </header>
  );
}
