import React from 'react';
import { money } from '../constants.js';

export function BarChart({ rows = [], field = 'ceOI', color = '#00d4ff' }) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map(r => Math.abs(r[field] || 0)), 1);

  return (
    <div className="bar-chart" role="img" aria-label={`${field} distribution by strike`}>
      {rows.map((r, i) => {
        const val = Math.abs(r[field] || 0);
        const pct = Math.max(4, Math.round((val / max) * 100));
        return (
          <div key={r.strike || i} className="bar-col" style={{ '--bar-index': i }}>
            <i style={{ height: `${pct}%`, background: color }} />
            <span>{money(r.strike)}</span>
          </div>
        );
      })}
    </div>
  );
}
