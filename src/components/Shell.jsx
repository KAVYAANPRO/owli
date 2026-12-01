import React, { useState, useEffect } from 'react';
import { Header } from './Header.jsx';
import { PublicHeader } from './PublicHeader.jsx';
import { TickerBar } from './TickerBar.jsx';
import { ScripBar } from './ScripBar.jsx';
import { MobileDrawer } from './MobileDrawer.jsx';
import { CommandPalette } from './CommandPalette.jsx';
import { ToastContainer } from './Toast.jsx';

export function Shell({
  isLoggedIn,
  currentRoute,
  currentSymbol,
  onNavigate,
  onSelectSymbol,
  onSignOut,
  toasts,
  onDismissToast,
  showTitle = true,
  title = '',
  tickers = [],
  dataLabel = '',
  isLive = false,
  user = null,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const isPublicRoute = [
    '/', '/landing', '/signin', '/register', '/forgot-password', '/reset-password', '/m/signin', '/m/register',
  ].includes(currentRoute);
  const isLight = currentRoute.startsWith('/m/');
  const isLanding = currentRoute === '/' || currentRoute === '/landing';
  const headerVariant = currentRoute === '/signin' ? 'signin' : currentRoute === '/register' ? 'register' : 'landing';

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable > 0) {
        setScrollProgress(scrollY / scrollable);
      }
      setShowBackToTop(scrollY > 280);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (isPublicRoute) {
    return (
      <>
        {!isLight && (
          <PublicHeader isLoggedIn={isLoggedIn} onNavigate={onNavigate} variant={headerVariant} />
        )}

        {isLanding || isLight ? children : <div className="ow-auth-dark">{children}</div>}

        <CommandPalette
          isOpen={cmdOpen}
          onClose={() => setCmdOpen(false)}
          onNavigate={onNavigate}
          onSelectSymbol={onSelectSymbol}
        />

        <ToastContainer toasts={toasts} onDismiss={onDismissToast} />
      </>
    );
  }

  return (
    <>
      <div
        id="scroll-progress"
        aria-hidden="true"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />

      <TickerBar onSelectSymbol={onSelectSymbol} tickers={tickers} />

      <div className="app-shell horizontal">
        <Header
          isLoggedIn={isLoggedIn}
          currentRoute={currentRoute}
          onNavigate={onNavigate}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />

        <ScripBar
          currentSymbol={currentSymbol}
          onSelectSymbol={onSelectSymbol}
          onOpenCmd={() => setCmdOpen(true)}
          onSignOut={onSignOut}
          tickers={tickers}
          user={user}
        />

        <main className="workspace">
          {showTitle ? (
            <div className="page-top">
              <div>
                <h1>{title}</h1>
              </div>
              {dataLabel && <span className={`data-label ${isLive ? 'live' : ''}`}>{dataLabel}</span>}
            </div>
          ) : (
            !isLive && dataLabel && <div className="demo-strip">SIMULATED MARKET DATA · NOT LIVE EXCHANGE PRICES</div>
          )}
          {children}
        </main>
      </div>

      <MobileDrawer
        isOpen={mobileMenuOpen}
        currentRoute={currentRoute}
        onNavigate={onNavigate}
        onClose={() => setMobileMenuOpen(false)}
        onSignOut={onSignOut}
      />

      <CommandPalette
        isOpen={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={onNavigate}
        onSelectSymbol={onSelectSymbol}
      />

      <ToastContainer toasts={toasts} onDismiss={onDismissToast} />

      {showBackToTop && (
        <button
          id="back-to-top"
          className="back-to-top-btn visible"
          title="Back to top"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          ↑
        </button>
      )}
    </>
  );
}
