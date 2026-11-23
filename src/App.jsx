import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ROUTES, nextExpiry } from './constants.js';
import { Shell } from './components/Shell.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { OiLadderPage } from './pages/OiLadderPage.jsx';
import { OiActivityPage } from './pages/OiActivityPage.jsx';
import { OptionChainPage } from './pages/OptionChainPage.jsx';
import { MaxPainPage } from './pages/MaxPainPage.jsx';
import { StrategicPositioningPage } from './pages/StrategicPositioningPage.jsx';
import { GammaMapPage } from './pages/GammaMapPage.jsx';
import { TopMoversPage } from './pages/TopMoversPage.jsx';
import { StocksRankedPage } from './pages/StocksRankedPage.jsx';
import { StockHistoryPage } from './pages/StockHistoryPage.jsx';

const marketCache = new Map();

export function App() {
  const [currentPath, setCurrentPath] = useState(() => {
    let p = window.location.pathname.replace(/\/$/, '') || '/';
    if (p === '/m') return '/dashboard';
    if (p === '/m/signin') return '/signin';
    if (p === '/m/register') return '/register';
    return p;
  });

  const [state, setState] = useState({
    symbol: localStorage.getItem('owli-symbol') || 'NIFTY',
    expiry: nextExpiry(),
    range: '1D',
    interval: '15',
    mode: 'oi',
    search: '',
    sort: 'change',
    reverse: false,
    perLot: false,
    strikes: 8,
  });

  const [sessionUser, setSessionUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [marketData, setMarketData] = useState(null);
  const [loadingMarket, setLoadingMarket] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Check auth session
  useEffect(() => {
    const checkAuth = async () => {
      const isDemo =
        new URLSearchParams(window.location.search).has('demo') ||
        sessionStorage.getItem('owli-demo-session') === 'yes';

      if (isDemo) {
        setSessionUser({ email: 'demo@owli.local' });
        setAuthChecked(true);
        return;
      }

      try {
        const res = await fetch('/api/auth/session');
        if (res.ok) {
          const data = await res.json();
          if (data.signedIn) {
            setSessionUser(data);
          } else {
            setSessionUser(null);
          }
        } else {
          setSessionUser(null);
        }
      } catch {
        setSessionUser(null);
      } finally {
        setAuthChecked(true);
      }
    };

    checkAuth();
  }, []);

  // Popstate history navigation
  useEffect(() => {
    const handlePopState = () => {
      let p = window.location.pathname.replace(/\/$/, '') || '/';
      if (p === '/m') p = '/dashboard';
      setCurrentPath(p);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Toast helper
  const showToast = useCallback(message => {
    const id = Date.now() + Math.random().toString();
    setToasts(prev => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback(id => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Navigate with View Transitions API when supported
  const navigate = useCallback((path, replace = false) => {
    if (path === window.location.pathname) return;

    const doNav = () => {
      if (replace) {
        window.history.replaceState({}, '', path);
      } else {
        window.history.pushState({}, '', path);
      }
      setCurrentPath(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (document.startViewTransition) {
      document.startViewTransition(doNav);
    } else {
      doNav();
    }
  }, []);

  // State updates
  const updateState = useCallback(patch => {
    setState(prev => {
      const next = { ...prev, ...patch };
      if (patch.symbol) {
        localStorage.setItem('owli-symbol', patch.symbol);
      }
      return next;
    });
  }, []);

  // Symbol selector
  const handleSelectSymbol = useCallback(
    sym => {
      if (!sym) return;
      const cleanSym = sym.trim().toUpperCase();
      updateState({ symbol: cleanSym });

      if (['/', '/landing', '/signin', '/register', '/forgot-password'].includes(currentPath)) {
        navigate('/dashboard');
      }
    },
    [currentPath, navigate, updateState]
  );

  // Fetch market data when symbol/expiry changes
  useEffect(() => {
    const isPublic = ['/', '/landing', '/signin', '/register', '/forgot-password'].includes(
      currentPath
    );
    if (isPublic && !sessionUser) return;

    let isMounted = true;
    const cacheKey = `${state.symbol}|${state.expiry}`;

    if (marketCache.has(cacheKey)) {
      setMarketData(marketCache.get(cacheKey));
      return;
    }

    setLoadingMarket(true);
    fetch(`/api/market?symbol=${encodeURIComponent(state.symbol)}&expiry=${encodeURIComponent(state.expiry)}`)
      .then(res => {
        if (!res.ok) throw new Error('Market data failed to load');
        return res.json();
      })
      .then(data => {
        if (isMounted) {
          marketCache.set(cacheKey, data);
          setMarketData(data);
        }
      })
      .catch(err => {
        console.error(err);
        showToast('Error loading live market data. Retrying...');
      })
      .finally(() => {
        if (isMounted) setLoadingMarket(false);
      });

    return () => {
      isMounted = false;
    };
  }, [state.symbol, state.expiry, currentPath, sessionUser, showToast]);

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    sessionStorage.removeItem('owli-demo-session');
    setSessionUser(null);
    showToast('Signed out successfully');
    navigate('/landing');
  };

  const handleLoginSuccess = () => {
    setSessionUser({ email: 'demo@owli.local' });
    showToast('Welcome to Owli Workspace');
    navigate('/dashboard');
  };

  // Auth routing protection
  const isPublicRoute = ['/', '/landing', '/signin', '/register', '/forgot-password'].includes(
    currentPath
  );

  if (authChecked && !sessionUser && !isPublicRoute) {
    navigate(`/signin?next=${encodeURIComponent(currentPath)}`, true);
    return null;
  }

  // Render current view
  let pageContent = null;
  let pageTitle = 'Dashboard';
  let showTopTitle = true;

  if (currentPath === '/' || currentPath === '/landing') {
    return (
      <Shell
        isLoggedIn={Boolean(sessionUser)}
        currentRoute={currentPath}
        currentSymbol={state.symbol}
        onNavigate={navigate}
        onSelectSymbol={handleSelectSymbol}
        onSignOut={handleSignOut}
        toasts={toasts}
        onDismissToast={dismissToast}
        showTitle={false}
      >
        <LandingPage onNavigate={navigate} />
      </Shell>
    );
  }

  if (currentPath === '/signin') {
    return (
      <Shell
        isLoggedIn={false}
        currentRoute={currentPath}
        currentSymbol={state.symbol}
        onNavigate={navigate}
        onSelectSymbol={handleSelectSymbol}
        onSignOut={handleSignOut}
        toasts={toasts}
        onDismissToast={dismissToast}
        showTitle={false}
      >
        <AuthPage mode="signin" onNavigate={navigate} onLoginSuccess={handleLoginSuccess} />
      </Shell>
    );
  }

  if (currentPath === '/register') {
    return (
      <Shell
        isLoggedIn={false}
        currentRoute={currentPath}
        currentSymbol={state.symbol}
        onNavigate={navigate}
        onSelectSymbol={handleSelectSymbol}
        onSignOut={handleSignOut}
        toasts={toasts}
        onDismissToast={dismissToast}
        showTitle={false}
      >
        <AuthPage mode="register" onNavigate={navigate} onLoginSuccess={handleLoginSuccess} />
      </Shell>
    );
  }

  if (currentPath === '/forgot-password') {
    return (
      <Shell
        isLoggedIn={false}
        currentRoute={currentPath}
        currentSymbol={state.symbol}
        onNavigate={navigate}
        onSelectSymbol={handleSelectSymbol}
        onSignOut={handleSignOut}
        toasts={toasts}
        onDismissToast={dismissToast}
        showTitle={false}
      >
        <AuthPage mode="forgot" onNavigate={navigate} onLoginSuccess={handleLoginSuccess} />
      </Shell>
    );
  }

  switch (currentPath) {
    case '/dashboard':
      pageTitle = 'Dashboard';
      showTopTitle = false;
      pageContent = (
        <DashboardPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
          onSelectSymbol={handleSelectSymbol}
        />
      );
      break;

    case '/oi-ladder':
      pageTitle = 'OI Ladder';
      pageContent = (
        <OiLadderPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
        />
      );
      break;

    case '/oi-activity':
      pageTitle = 'OI Activity';
      pageContent = (
        <OiActivityPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
        />
      );
      break;

    case '/option-chain':
      pageTitle = 'Option Chain';
      pageContent = (
        <OptionChainPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
        />
      );
      break;

    case '/max-pain':
      pageTitle = 'Max Pain';
      pageContent = (
        <MaxPainPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
        />
      );
      break;

    case '/strategic-positioning':
      pageTitle = 'Strategic Positioning';
      pageContent = (
        <StrategicPositioningPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
          onSelectSymbol={handleSelectSymbol}
        />
      );
      break;

    case '/gamma-map':
      pageTitle = 'Gamma Map';
      pageContent = (
        <GammaMapPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
        />
      );
      break;

    case '/top-movers':
      pageTitle = 'Top Movers';
      pageContent = (
        <TopMoversPage
          market={marketData}
          onSelectSymbol={handleSelectSymbol}
        />
      );
      break;

    case '/stocks-ranked':
      pageTitle = 'Stocks Ranked';
      pageContent = (
        <StocksRankedPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
          onSelectSymbol={handleSelectSymbol}
        />
      );
      break;

    case '/stock-history':
      pageTitle = 'Stock History';
      pageContent = (
        <StockHistoryPage
          market={marketData}
          state={state}
          onUpdateState={updateState}
        />
      );
      break;

    default:
      pageTitle = 'Page Not Found';
      pageContent = (
        <main className="not-found">
          <h1>Page Not Found</h1>
          <p>The requested page does not exist or has moved.</p>
          <a
            className="pill orange"
            href="/landing"
            onClick={e => {
              e.preventDefault();
              navigate('/landing');
            }}
          >
            Return home
          </a>
        </main>
      );
      break;
  }

  return (
    <Shell
      isLoggedIn={Boolean(sessionUser)}
      currentRoute={currentPath}
      currentSymbol={state.symbol}
      onNavigate={navigate}
      onSelectSymbol={handleSelectSymbol}
      onSignOut={handleSignOut}
      toasts={toasts}
      onDismissToast={dismissToast}
      showTitle={showTopTitle}
      title={pageTitle}
    >
      {loadingMarket && !marketData ? (
        <div className="loading-state">Syncing live options chain...</div>
      ) : (
        pageContent
      )}
    </Shell>
  );
}
