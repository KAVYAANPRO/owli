import { sessionClock } from '../engine/calendar.js';
import { expiriesForSymbol, simulatedHistory, simulatedQuotes, simulatedSnapshot } from '../engine/simulator.js';
import { instrument } from '../engine/instruments.js';

function now() {
  // OWLI_SIM_NOW pins the simulated clock (ISO timestamp) for tests and demos.
  return process.env.OWLI_SIM_NOW ? new Date(process.env.OWLI_SIM_NOW) : new Date();
}

export const simulatedProvider = {
  name: 'simulated',
  label: 'Simulated data',
  live: false,
  async clock() {
    return sessionClock(now());
  },
  async expiries(symbol) {
    const clock = await this.clock();
    return expiriesForSymbol(symbol, clock.date);
  },
  async lotSize(symbol) {
    return instrument(symbol)?.lot ?? null;
  },
  async snapshot(symbol, expiry) {
    return simulatedSnapshot(symbol, expiry, await this.clock());
  },
  async quotes(symbols) {
    return simulatedQuotes(symbols, await this.clock());
  },
  async history(symbol, days) {
    const clock = await this.clock();
    const rows = simulatedHistory(symbol, clock, days);
    // Replace the session's bar with the as-of quote so a live session is not
    // shown with its future close.
    const [quote] = simulatedQuotes([symbol], clock);
    const last = rows.at(-1);
    if (last && last.date === clock.date) {
      rows[rows.length - 1] = { ...last, high: quote.high, low: quote.low, close: quote.price, volume: quote.volume, futOI: quote.futures.oi, partial: clock.live };
    }
    return rows;
  },
};
