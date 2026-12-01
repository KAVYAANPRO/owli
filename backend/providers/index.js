import { simulatedProvider } from './simulated.js';
import { upstoxProvider } from './upstox.js';

const PROVIDERS = { simulated: simulatedProvider, upstox: upstoxProvider };

export function getProvider() {
  const name = String(process.env.MARKET_DATA_PROVIDER || 'simulated').toLowerCase();
  return PROVIDERS[name] || simulatedProvider;
}
