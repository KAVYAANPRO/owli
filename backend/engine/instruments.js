// F&O universe. Reference prices, lot sizes and strike steps are approximate
// settings for the simulated feed; a live provider overrides price and lot size.
// `oiScale` is the peak per-strike open interest (in shares/units) of a mature contract.

export const INDICES = {
  NIFTY: { name: 'NIFTY 50', type: 'index', ref: 26050, lot: 75, step: 50, vol: 0.115, weekly: true, oiScale: 1.4e7, volume: 0 },
  BANKNIFTY: { name: 'NIFTY BANK', type: 'index', ref: 59300, lot: 35, step: 100, vol: 0.135, weekly: false, oiScale: 2.6e6, volume: 0 },
};

const STOCK_ROWS = [
  // symbol, name, ref, lot, step, vol, sector
  ['RELIANCE', 'Reliance Industries', 1545, 500, 10, 0.21, 'Energy'],
  ['HDFCBANK', 'HDFC Bank', 990, 550, 10, 0.18, 'Banks'],
  ['ICICIBANK', 'ICICI Bank', 1385, 700, 10, 0.2, 'Banks'],
  ['TCS', 'Tata Consultancy Services', 3150, 175, 20, 0.2, 'IT'],
  ['INFY', 'Infosys', 1565, 400, 20, 0.23, 'IT'],
  ['SBIN', 'State Bank of India', 965, 750, 10, 0.24, 'Banks'],
  ['AXISBANK', 'Axis Bank', 1265, 625, 10, 0.23, 'Banks'],
  ['TATAMOTORS', 'Tata Motors', 690, 800, 10, 0.3, 'Auto'],
  ['KOTAKBANK', 'Kotak Mahindra Bank', 2120, 400, 20, 0.2, 'Banks'],
  ['LT', 'Larsen & Toubro', 3980, 175, 20, 0.21, 'Infra'],
  ['ITC', 'ITC', 405, 1600, 5, 0.17, 'FMCG'],
  ['BHARTIARTL', 'Bharti Airtel', 2080, 475, 20, 0.19, 'Telecom'],
  ['HINDUNILVR', 'Hindustan Unilever', 2440, 300, 20, 0.18, 'FMCG'],
  ['MARUTI', 'Maruti Suzuki', 15900, 50, 100, 0.22, 'Auto'],
  ['BAJFINANCE', 'Bajaj Finance', 1020, 750, 10, 0.27, 'Finance'],
  ['SUNPHARMA', 'Sun Pharmaceutical', 1770, 350, 20, 0.2, 'Pharma'],
  ['TITAN', 'Titan Company', 3850, 175, 20, 0.22, 'Consumer'],
  ['WIPRO', 'Wipro', 248, 3000, 2.5, 0.24, 'IT'],
  ['ADANIENT', 'Adani Enterprises', 2390, 300, 20, 0.36, 'Metals & Mining'],
  ['ONGC', 'Oil & Natural Gas Corp', 245, 2250, 2.5, 0.26, 'Energy'],
  ['NTPC', 'NTPC', 330, 1500, 5, 0.22, 'Power'],
  ['TATASTEEL', 'Tata Steel', 172, 5500, 2.5, 0.29, 'Metals & Mining'],
];

export const STOCKS = Object.fromEntries(STOCK_ROWS.map(([symbol, name, ref, lot, step, vol, sector]) => [
  symbol,
  { name, type: 'stock', ref, lot, step, vol, weekly: false, sector, oiScale: (2.2e9 / ref) * 0.9 },
]));

export const INSTRUMENTS = { ...INDICES, ...STOCKS };
export const SYMBOLS = Object.keys(INSTRUMENTS);
export const STOCK_SYMBOLS = Object.keys(STOCKS);

export function instrument(symbol) {
  return INSTRUMENTS[String(symbol || '').toUpperCase()] || null;
}

export const RISK_FREE_RATE = 0.065;
