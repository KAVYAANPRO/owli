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

export const SYMBOLS = [
  'NIFTY',
  'BANKNIFTY',
  'RELIANCE',
  'HDFCBANK',
  'ICICIBANK',
  'TCS',
  'INFY',
  'SBIN',
  'AXISBANK',
  'TATAMOTORS',
];

export const TICKER_DATA = [
  { symbol: 'NIFTY', price: 26120, change: 0.13, up: true },
  { symbol: 'BANKNIFTY', price: 54310, change: 0.42, up: true },
  { symbol: 'RELIANCE', price: 2985, change: -0.28, up: false },
  { symbol: 'HDFCBANK', price: 1642, change: 0.65, up: true },
  { symbol: 'ICICIBANK', price: 1215, change: 0.88, up: true },
  { symbol: 'TCS', price: 3920, change: -0.35, up: false },
  { symbol: 'INFY', price: 1845, change: 1.15, up: true },
  { symbol: 'SBIN', price: 815, change: -0.45, up: false },
  { symbol: 'AXISBANK', price: 1190, change: 0.52, up: true },
  { symbol: 'TATAMOTORS', price: 968, change: -1.24, up: false },
];

export const fmt = new Intl.NumberFormat('en-IN');
export const money = n => fmt.format(Math.round(n || 0));

export const nextExpiry = () => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + ((4 - date.getUTCDay() + 7) % 7));
  return date.toISOString().slice(0, 10);
};

export const seed = sym => [...(sym || 'NIFTY')].reduce((a, c) => a + c.charCodeAt(0), 0);
