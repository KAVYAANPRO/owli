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
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const isPublicRoute = ['/', '/landing', '/signin', '/register', '/forgot-password'].includes(
    currentRoute
  );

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
        <div
          id="scroll-progress"
          aria-hidden="true"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />

        <PublicHeader
          isLoggedIn={isLoggedIn}
          onNavigate={onNavigate}
          onOpenCmd={() => setCmdOpen(true)}
        />

        {children}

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

  return (
    <>
      <div
        id="scroll-progress"
        aria-hidden="true"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />

      <TickerBar onSelectSymbol={onSelectSymbol} />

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
        />

        <main className="workspace">
          {showTitle ? (
            <div className="page-top">
              <div>
                <h1>{title}</h1>
              </div>
              <span className="data-label">Illustrative data · Not live</span>
            </div>
          ) : (
            <div className="demo-strip">DEMO DATA · NOT LIVE MARKET INFORMATION</div>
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
