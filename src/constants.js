export const ROUTES = [
  ['/dashboard', 'Dashboard'],
  ['/oi-ladder', 'OI Ladder'],
  ['/oi-activity', 'OI Activity'],
  ['/option-chain', 'Option Chain'],
  ['/max-pain', 'Max Pain'],
  ['/strategic-positioning', 'Strategic Positioning'],
  ['/gamma-map', 'Gamma Map'],
  ['/stocks-ranked', 'Stocks Ranked'],
  ['/top-movers', 'Top Movers'],
  ['/stock-history', 'Stock History'],
];

export const ROUTE_ICONS = {
  Dashboard: '▦',
  'OI Ladder': '▥',
  'OI Activity': '◫',
  'Option Chain': '▤',
  'Max Pain': '◎',
  'Strategic Positioning': '⌁',
  'Gamma Map': '◉',
  'Top Movers': '↗',
  'Stocks Ranked': '≡',
  'Stock History': '◷',
};

// F&O underlyings served by the backend (backend/engine/instruments.js).
export const SYMBOLS = [
  'NIFTY', 'BANKNIFTY',
  'RELIANCE', 'HDFCBANK', 'ICICIBANK', 'TCS', 'INFY', 'SBIN', 'AXISBANK', 'TATAMOTORS',
  'KOTAKBANK', 'LT', 'ITC', 'BHARTIARTL', 'HINDUNILVR', 'MARUTI', 'BAJFINANCE', 'SUNPHARMA',
  'TITAN', 'WIPRO', 'ADANIENT', 'ONGC', 'NTPC', 'TATASTEEL',
];

// Underlyings shown as quick-switch chips in the workspace bar.
export const CHIP_SYMBOLS = ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'HDFCBANK', 'ICICIBANK', 'TCS', 'INFY', 'SBIN', 'AXISBANK', 'TATAMOTORS'];

export const fmt = new Intl.NumberFormat('en-IN');
export const money = n => fmt.format(Math.round(n || 0));
