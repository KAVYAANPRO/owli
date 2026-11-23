import React, { useState } from 'react';
import { money } from '../constants.js';

export function BarChart({ rows = [], field = 'ceOI', color = 'var(--neon-cyan)' }) {
  const [hovered, setHovered] = useState(null);
  if (!rows.length) return null;
  const max = Math.max(...rows.map(r => Math.abs(r[field] || 0)), 1);

  return (
    <div className="bar-chart-wrap" style={{ position: 'relative' }}>
      {hovered && (
        <div
          className="bar-chart-hover-pill"
          style={{
            position: 'absolute',
            top: '-24px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#161616',
            border: '1px solid #282828',
            borderRadius: '4px',
            padding: '2px 8px',
            fontSize: '11px',
            color: '#ffffff',
            display: 'flex',
            gap: '6px',
            zIndex: 3,
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ color: '#888888' }}>Strike {money(hovered.strike)}:</span>
          <strong style={{ color: color }}>{money(hovered.val)}</strong>
        </div>
      )}
      <div className="bar-chart" role="img" aria-label={`${field} distribution by strike`}>
        {rows.map((r, i) => {
          const val = Math.abs(r[field] || 0);
          const pct = Math.max(4, Math.round((val / max) * 100));
          return (
            <div
              key={r.strike || i}
              className="bar-col"
              style={{ '--bar-index': i }}
              onMouseEnter={() => setHovered({ strike: r.strike, val })}
              onMouseLeave={() => setHovered(null)}
            >
              <i
                style={{
                  height: `${pct}%`,
                  background: `linear-gradient(180deg, ${color} 0%, rgba(255, 85, 0, 0.2) 100%)`,
                  borderRadius: '3px 3px 0 0',
                  boxShadow: '0 0 6px rgba(0, 0, 0, 0.4)',
                }}
              />
              <span>{money(r.strike)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
