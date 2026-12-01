import React, { useState, useEffect, useCallback } from 'react';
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
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { getJSON, postJSON, sourceLabel } from './lib.js';
import { SYMBOLS } from './constants.js';

const PUBLIC_ROUTES = [
  '/', '/landing', '/signin', '/register', '/forgot-password', '/reset-password', '/m/signin', '/m/register', '/404',
];
const REFRESH_MS = 60000;

function initialPath() {
  const p = window.location.pathname.replace(/\/$/, '') || '/';
  if (p === '/m') return '/dashboard';
  return p;
}

const PAGES = {
  '/dashboard': ['Dashboard', DashboardPage, false],
  '/oi-ladder': ['OI Ladder', OiLadderPage, true],
  '/oi-activity': ['OI Activity', OiActivityPage, true],
  '/option-chain': ['Option Chain', OptionChainPage, true],
  '/max-pain': ['Max Pain', MaxPainPage, true],
  '/strategic-positioning': ['Strategic Positioning', StrategicPositioningPage, true],
  '/gamma-map': ['Gamma Map', GammaMapPage, true],
  '/top-movers': ['Top Movers', TopMoversPage, true],
  '/stocks-ranked': ['Stocks Ranked', StocksRankedPage, true],
  '/stock-history': ['Stock History', StockHistoryPage, true],
};

export function App() {
  const [currentPath, setCurrentPath] = useState(initialPath);
  const [state, setState] = useState(() => {
    let symbol = 'NIFTY';
    try {
      const saved = localStorage.getItem('owli-symbol');
      if (saved && SYMBOLS.includes(saved)) symbol = saved;
    } catch {}
    return {
      symbol,
      expiry: '',
      range: '3M',
      interval: '15',
      period: '1D',
      mode: 'oi',
      search: '',
      sort: 'change',
      reverse: false,
      perLot: false,
      strikes: 8,
    };
  });

  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [marketData, setMarketData] = useState(null);
  const [marketError, setMarketError] = useState(null);
  const [loadingMarket, setLoadingMarket] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback(message => {
    const id = Date.now() + Math.random().toString();
    setToasts(prev => [...prev, { id, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3800);
  }, []);
  const dismissToast = useCallback(id => setToasts(prev => prev.filter(t => t.id !== id)), []);

  const navigate = useCallback((path, replace = false) => {
    if (path === window.location.pathname + window.location.search) return;
    const doNav = () => {
      if (replace) window.history.replaceState({}, '', path);
      else window.history.pushState({}, '', path);
      setCurrentPath(path.split('?')[0]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    if (document.startViewTransition) document.startViewTransition(doNav);
    else doNav();
  }, []);

  // Session check (and ?demo shortcut, which opens a server-side demo session).
  useEffect(() => {
    (async () => {
      try {
        const session = await getJSON('/api/auth/session');
        if (session.signedIn) setUser(session.user);
        else if (new URLSearchParams(window.location.search).has('demo')) {
          const demo = await postJSON('/api/auth/demo');
          setUser(demo.user);
        }
      } catch {
        setUser(null);
      } finally {
        setAuthChecked(true);
      }
    })();
  }, []);

  useEffect(() => {
    const onPop = () => setCurrentPath(initialPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const updateState = useCallback(patch => {
    setState(prev => {
      const next = { ...prev, ...patch };
      if (patch.symbol && patch.symbol !== prev.symbol) {
        if (!('expiry' in patch)) next.expiry = '';
        try { localStorage.setItem('owli-symbol', patch.symbol); } catch {}
      }
      return next;
    });
  }, []);

  const handleSelectSymbol = useCallback(sym => {
    if (!sym) return;
    const clean = sym.trim().toUpperCase();
    if (!SYMBOLS.includes(clean)) return;
    updateState({ symbol: clean });
    if (PUBLIC_ROUTES.includes(currentPath)) navigate('/dashboard');
  }, [currentPath, navigate, updateState]);

  const isPublic = PUBLIC_ROUTES.includes(currentPath);

  // Market snapshot for the selected symbol/expiry.
  useEffect(() => {
    if (!user || isPublic) return undefined;
    let alive = true;
    setLoadingMarket(true);
    const params = new URLSearchParams({ symbol: state.symbol });
    if (state.expiry) params.set('expiry', state.expiry);
    getJSON(`/api/market?${params}`)
      .then(data => {
        if (!alive) return;
        setMarketData(data);
        setMarketError(null);
        if (data.expiry !== state.expiry) setState(prev => (prev.symbol === data.symbol ? { ...prev, expiry: data.expiry } : prev));
      })
      .catch(err => {
        if (!alive) return;
        if (err.status === 401) {
          setUser(null);
          return;
        }
        setMarketError(err.message);
        showToast(`Market data: ${err.message}`);
      })
      .finally(() => alive && setLoadingMarket(false));
    return () => { alive = false; };
  }, [state.symbol, state.expiry, user, isPublic, refreshKey, showToast]);

  // Refresh every minute while the market is open.
  const live = Boolean(marketData?.session?.live);
  useEffect(() => {
    if (!live || isPublic) return undefined;
    const timer = setInterval(() => setRefreshKey(k => k + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, [live, isPublic]);

  const handleSignOut = async () => {
    await postJSON('/api/auth/logout').catch(() => {});
    setUser(null);
    setMarketData(null);
    showToast('Signed out successfully');
    navigate('/landing');
  };

  const handleLoginSuccess = nextUser => {
    setUser(nextUser);
    showToast('Welcome to Owli Workspace');
    const next = new URLSearchParams(window.location.search).get('next');
    navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
  };

  if (!authChecked && !isPublic) return <div className="loading-state">Checking your session...</div>;

  if (authChecked && !user && !isPublic) {
    navigate(`/signin?next=${encodeURIComponent(currentPath)}`, true);
    return null;
  }

  const shellProps = {
    isLoggedIn: Boolean(user),
    currentRoute: currentPath,
    currentSymbol: state.symbol,
    onNavigate: navigate,
    onSelectSymbol: handleSelectSymbol,
    onSignOut: handleSignOut,
    toasts,
    onDismissToast: dismissToast,
    user,
  };

  if (currentPath === '/' || currentPath === '/landing') {
    return (
      <Shell {...shellProps} showTitle={false}>
        <LandingPage onNavigate={navigate} />
      </Shell>
    );
  }

  const authModes = {
    '/signin': 'signin', '/register': 'register', '/forgot-password': 'forgot', '/reset-password': 'reset',
    '/m/signin': 'signin', '/m/register': 'register',
  };
  if (authModes[currentPath]) {
    return (
      <Shell {...shellProps} isLoggedIn={false} showTitle={false}>
        <AuthPage
          mode={authModes[currentPath]}
          light={currentPath.startsWith('/m/')}
          onNavigate={navigate}
          onLoginSuccess={handleLoginSuccess}
        />
      </Shell>
    );
  }

  const page = PAGES[currentPath];
  let content;
  let title = 'Page Not Found';
  let showTitle = true;
  if (page) {
    const [pageTitle, Component, titled] = page;
    title = pageTitle;
    showTitle = titled;
    content = (
      <Component
        market={marketData}
        state={state}
        onUpdateState={updateState}
        onSelectSymbol={handleSelectSymbol}
        refreshKey={refreshKey}
      />
    );
  } else {
    return <NotFoundPage onNavigate={navigate} />;
  }

  return (
    <Shell
      {...shellProps}
      showTitle={showTitle}
      title={title}
      tickers={marketData?.tickers || []}
      dataLabel={sourceLabel(marketData)}
      isLive={marketData?.source === 'live'}
    >
      {!marketData && marketError ? (
        <div className="loading-state">Could not load market data: {marketError}</div>
      ) : loadingMarket && !marketData ? (
        <div className="loading-state">Syncing options chain...</div>
      ) : (
        content
      )}
    </Shell>
  );
}
