import React, { useState } from 'react';
import { money } from '../constants.js';

export function BarChart({
  rows = [],
  field = 'ceOI',
  color = 'var(--neon-cyan)',
  negColor = '#ff3b5c',
  labelKey = 'strike',
  labelPrefix = 'Strike',
  format = money,
  highlight = null,
}) {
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
          <span style={{ color: '#888888' }}>{labelPrefix} {typeof hovered.label === 'number' ? money(hovered.label) : hovered.label}:</span>
          <strong style={{ color: hovered.val < 0 ? negColor : color }}>{format(hovered.val)}</strong>
        </div>
      )}
      <div className="bar-chart" role="img" aria-label={`${field} by ${labelKey}`}>
        {rows.map((r, i) => {
          const raw = r[field] || 0;
          const pct = Math.max(4, Math.round((Math.abs(raw) / max) * 100));
          const barColor = raw < 0 ? negColor : color;
          const label = r[labelKey];
          return (
            <div
              key={label ?? i}
              className={`bar-col ${highlight !== null && label === highlight ? 'highlight' : ''}`}
              style={{ '--bar-index': i }}
              onMouseEnter={() => setHovered({ label, val: raw })}
              onMouseLeave={() => setHovered(null)}
            >
              <i
                style={{
                  height: `${pct}%`,
                  background: `linear-gradient(180deg, ${barColor} 0%, rgba(255, 72, 0, 0.15) 100%)`,
                  borderRadius: '3px 3px 0 0',
                  boxShadow: '0 0 6px rgba(0, 0, 0, 0.4)',
                  outline: highlight !== null && label === highlight ? '1px solid #fff' : 'none',
                }}
              />
              <span>{typeof label === 'number' ? money(label) : label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
