import React, { useState, useRef, useId } from 'react';
import { money } from '../constants.js';

export function LineChart({ values = [], labels = [], color = '#FF4800', height = 220, width = 760, prefix = '₹', format = money, markers = [] }) {
  const [tooltip, setTooltip] = useState(null);
  const containerRef = useRef(null);
  const rawGradId = useId();
  const gradId = `grad-${rawGradId.replace(/[^a-zA-Z0-9]/g, '')}`;

  if (values.length < 2) return null;

  const markerValues = markers.map(m => m.value).filter(v => Number.isFinite(v));
  const min = Math.min(...values, ...markerValues);
  const max = Math.max(...values, ...markerValues);
  const span = max - min || 1;

  const coords = values.map((v, i) => [
    (i * width) / (values.length - 1),
    height - ((v - min) / span) * (height - 30) - 15,
  ]);

  const pathD = coords.reduce(
    (acc, [x, y], i) => (i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : `${acc} L ${x.toFixed(1)} ${y.toFixed(1)}`),
    ''
  );
  const areaD = `${pathD} L ${width} ${height} L 0 ${height} Z`;

  const handlePointerMove = e => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const xPct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx = Math.min(values.length - 1, Math.max(0, Math.round(xPct * (values.length - 1))));

    const [ptX, ptY] = coords[idx];
    const val = values[idx];
    setTooltip({
      x: (ptX / width) * rect.width,
      y: (ptY / height) * rect.height,
      ptX,
      ptY,
      time: labels[idx] ?? '',
      price: format(val),
    });
  };

  const handlePointerLeave = () => {
    setTooltip(null);
  };

  return (
    <div
      ref={containerRef}
      className="chart-container-rel"
      onMouseMove={handlePointerMove}
      onTouchMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      onTouchEnd={handlePointerLeave}
    >
      {tooltip && (
        <div
          className="chart-tooltip visible"
          style={{
            left: `${tooltip.x}px`,
            top: `${Math.max(10, tooltip.y - 45)}px`,
          }}
        >
          <span className="tooltip-time">{tooltip.time}</span>
          <strong className="tooltip-price">{prefix}{tooltip.price}</strong>
        </div>
      )}
      <svg
        className="line-chart"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Time series chart"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.38" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" y1={height * 0.25} x2={width} y2={height * 0.25} />
        <line x1="0" y1={height * 0.5} x2={width} y2={height * 0.5} />
        <line x1="0" y1={height * 0.75} x2={width} y2={height * 0.75} />
        <path className="chart-flow-area" d={areaD} fill={`url(#${gradId})`} />
        {markers.filter(m => Number.isFinite(m.value)).map(m => {
          const y = height - ((m.value - min) / span) * (height - 30) - 15;
          return (
            <g key={m.label}>
              <line x1="0" y1={y} x2={width} y2={y} stroke={m.color || '#888'} strokeDasharray="6 5" strokeWidth="1.2" style={{ opacity: 0.8 }} />
              <text x={width - 6} y={y - 5} textAnchor="end" fill={m.color || '#888'} fontSize="12">{m.label}</text>
            </g>
          );
        })}
        <path
          className="chart-flow-path"
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength="100"
        />
        {tooltip && (
          <>
            <line
              className="chart-crosshair"
              x1={tooltip.ptX}
              y1="0"
              x2={tooltip.ptX}
              y2={height}
              style={{ display: 'block' }}
            />
            <circle
              className="chart-point-glow"
              cx={tooltip.ptX}
              cy={tooltip.ptY}
              r="5"
              style={{ display: 'block' }}
            />
          </>
        )}
      </svg>
    </div>
  );
}
