import { useEffect, useState } from 'react';

export async function getJSON(path) {
  const res = await fetch(path, { credentials: 'same-origin' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || `Request failed (${res.status})`), { status: res.status });
  return body;
}

export async function postJSON(path, data = {}) {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || `Request failed (${res.status})`), { status: res.status });
  return body;
}

/** Fetch JSON for a path; refetches when the path or `refreshKey` changes. */
export function useApi(path, refreshKey) {
  const [state, setState] = useState({ data: null, error: null, loading: Boolean(path) });
  useEffect(() => {
    if (!path) return undefined;
    let alive = true;
    setState(prev => ({ ...prev, loading: true, error: null }));
    getJSON(path)
      .then(data => alive && setState({ data, error: null, loading: false }))
      .catch(error => alive && setState(prev => ({ data: prev.data, error, loading: false })));
    return () => { alive = false; };
  }, [path, refreshKey]);
  return state;
}

const inr = new Intl.NumberFormat('en-IN');
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const num = n => (n === null || n === undefined || Number.isNaN(n) ? '—' : inr.format(Math.round(n)));
export const price = n => (n === null || n === undefined || Number.isNaN(n) ? '—' : inr2.format(n));
export const pct = (n, digits = 2) => (n === null || n === undefined ? '—' : `${n >= 0 ? '+' : ''}${Number(n).toFixed(digits)}%`);
export const signed = n => (n === null || n === undefined ? '—' : `${n >= 0 ? '+' : '−'}${inr.format(Math.abs(Math.round(n)))}`);

/** Indian compact units: L (lakh) and Cr (crore). */
export function compact(n, { sign = false } = {}) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const abs = Math.abs(n);
  const s = n < 0 ? '−' : sign ? '+' : '';
  if (abs >= 1e7) return `${s}${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${s}${(abs / 1e5).toFixed(2)} L`;
  if (abs >= 1e3) return `${s}${(abs / 1e3).toFixed(1)} K`;
  return `${s}${Math.round(abs)}`;
}

export function around(rows = [], atm, count) {
  const index = rows.findIndex(row => row.strike === atm);
  if (index < 0) return rows;
  return rows.slice(Math.max(0, index - count), index + count + 1);
}

/** Apply the per-lot toggle to OI-like fields. */
export function perLot(rows, lotSize, enabled) {
  if (!enabled || !lotSize) return rows;
  const keys = ['ceOI', 'peOI', 'ceChange', 'peChange', 'ceVolume', 'peVolume'];
  return rows.map(row => {
    const next = { ...row };
    keys.forEach(k => { if (typeof next[k] === 'number') next[k] = next[k] / lotSize; });
    return next;
  });
}

export function istTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
}

export function sourceLabel(market) {
  if (!market) return '';
  const kind = market.source === 'live' ? 'Live data' : 'Simulated data';
  const status = market.session?.status || '';
  return `${kind} · as of ${istTime(market.asOf)} IST · ${status}`;
}

export const toneClass = n => (n > 0 ? 'up' : n < 0 ? 'down' : '');

export const BUILDUP_TONE = {
  'Long Buildup': 'up',
  'Short Covering': 'up',
  'Short Buildup': 'down',
  'Long Unwinding': 'down',
};

export const timeLeft = days => (days === null || days === undefined ? '—' : days < 1 ? `${(days * 24).toFixed(1)} h` : `${days.toFixed(1)} d`);
