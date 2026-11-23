import React, { useState, useEffect, useRef } from 'react';
import { money } from '../constants.js';

export function AnimatedNumber({
  value,
  format = 'raw',
  prefix = '',
  suffix = '',
  duration = 800,
}) {
  const target = typeof value === 'number' ? value : parseFloat(String(value).replace(/[^0-9.-]/g, ''));
  const [displayValue, setDisplayValue] = useState(() => (isNaN(target) ? value : 0));
  const animRef = useRef(null);
  const startValRef = useRef(0);

  useEffect(() => {
    if (isNaN(target)) {
      setDisplayValue(value);
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplayValue(target);
      return;
    }

    const startVal = startValRef.current;
    const startTime = performance.now();

    function frame(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutCubic
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (target - startVal) * ease;

      setDisplayValue(current);

      if (progress < 1) {
        animRef.current = requestAnimationFrame(frame);
      } else {
        startValRef.current = target;
      }
    }

    animRef.current = requestAnimationFrame(frame);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [target, duration]);

  if (isNaN(target)) {
    return <span>{value}</span>;
  }

  let formatted;
  if (format === 'money') {
    formatted = money(displayValue);
  } else if (format === 'decimal' || (typeof value === 'number' && !Number.isInteger(value)) || (typeof value === 'string' && value.includes('.'))) {
    formatted = displayValue.toFixed(2);
  } else {
    formatted = Math.round(displayValue).toString();
  }

  return (
    <span>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
