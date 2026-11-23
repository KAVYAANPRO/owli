import React, { useEffect, useRef } from 'react';

export function TypewriterText({
  text = '',
  speed = 7, // ultra-fast default: ~7ms per character
  delay = 0,
  className = '',
  as: Component = 'span',
  children,
}) {
  const content = text || (typeof children === 'string' ? children : '');
  const containerRef = useRef(null);
  const visibleRef = useRef(null);
  const ghostRef = useRef(null);

  useEffect(() => {
    if (!content) return;

    // Accessibility check: Reduced motion renders final text immediately
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (visibleRef.current) visibleRef.current.textContent = content;
      if (ghostRef.current) ghostRef.current.textContent = '';
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let isCancelled = false;
    let rAfId = null;
    let timeoutId = null;

    const runFastStream = () => {
      let charIndex = 0;
      let lastTime = performance.now();

      // Ultra-fast streaming cadence: 2-3 characters per tick for crisp responsiveness
      const charInterval = Math.max(4, speed);
      const stepSize = content.length > 50 ? 3 : content.length > 20 ? 2 : 1;

      function tick(now) {
        if (isCancelled) return;

        const delta = now - lastTime;

        if (delta >= charInterval) {
          lastTime = now;
          charIndex += stepSize;

          if (charIndex >= content.length) {
            charIndex = content.length;
            if (visibleRef.current) visibleRef.current.textContent = content;
            if (ghostRef.current) ghostRef.current.textContent = '';
            return;
          }

          if (visibleRef.current) visibleRef.current.textContent = content.slice(0, charIndex);
          if (ghostRef.current) ghostRef.current.textContent = content.slice(charIndex);
        }

        rAfId = requestAnimationFrame(tick);
      }

      rAfId = requestAnimationFrame(tick);
    };

    if (!('IntersectionObserver' in window)) {
      timeoutId = setTimeout(runFastStream, delay);
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) {
          observer.disconnect();
          timeoutId = setTimeout(runFastStream, delay);
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px -2% 0px' }
    );

    observer.observe(container);

    return () => {
      isCancelled = true;
      observer.disconnect();
      if (rAfId) cancelAnimationFrame(rAfId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [content, delay, speed]);

  if (!content) {
    return <Component className={className}>{children}</Component>;
  }

  return (
    <Component
      ref={containerRef}
      className={`type-node-wrapper ${className}`}
      aria-label={content}
    >
      <span ref={visibleRef} className="type-char-visible" />
      <span ref={ghostRef} className="type-char-ghost" aria-hidden="true">
        {content}
      </span>
    </Component>
  );
}
