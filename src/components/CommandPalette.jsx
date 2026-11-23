import React, { useState, useEffect, useRef } from 'react';
import { ROUTES, ROUTE_ICONS, SYMBOLS } from '../constants.js';

export function CommandPalette({
  isOpen,
  onClose,
  onNavigate,
  onSelectSymbol,
}) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const q = query.trim().toLowerCase();

  const matchedRoutes = ROUTES.filter(([path, label]) =>
    label.toLowerCase().includes(q) || path.toLowerCase().includes(q)
  );

  const matchedSymbols = SYMBOLS.filter(sym =>
    sym.toLowerCase().includes(q)
  );

  const items = [
    ...matchedRoutes.map(([path, label]) => ({
      type: 'route',
      id: path,
      title: label,
      sub: `Navigate to ${path}`,
      badge: 'PAGE',
      icon: ROUTE_ICONS[label] || '▦',
      action: () => onNavigate(path),
    })),
    ...matchedSymbols.map(sym => ({
      type: 'symbol',
      id: sym,
      title: `${sym} Analysis`,
      sub: `Switch active instrument to ${sym}`,
      badge: 'SCRIP',
      icon: '📈',
      action: () => onSelectSymbol(sym),
    })),
  ];

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keep selected item scrolled into view
  useEffect(() => {
    if (listRef.current) {
      const activeItem = listRef.current.querySelector('.cmd-item.selected');
      if (activeItem) {
        activeItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedIndex]);

  const handleKeyDown = e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[selectedIndex]) {
        items[selectedIndex].action();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="cmd-palette-backdrop open"
      id="cmd-palette-root"
      onClick={e => {
        if (e.target.classList.contains('cmd-palette-backdrop')) onClose();
      }}
    >
      <div
        className="cmd-palette-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
      >
        <div className="cmd-search-wrap">
          <svg
            className="cmd-search-icon"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            stroke="currentColor"
            fill="none"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            className="cmd-search-input"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a page name or scrip symbol (e.g. NIFTY, Max Pain)..."
            aria-label="Command search"
            autoComplete="off"
            spellCheck="false"
          />
          <kbd className="cmd-esc-badge" onClick={onClose}>ESC</kbd>
        </div>

        <div ref={listRef} className="cmd-results-list" role="listbox">
          {items.length === 0 ? (
            <div className="cmd-empty">
              <span>No matching routes or instruments found</span>
            </div>
          ) : (
            items.map((item, idx) => (
              <div
                key={`${item.type}-${item.id}`}
                className={`cmd-item ${idx === selectedIndex ? 'selected' : ''}`}
                role="option"
                aria-selected={idx === selectedIndex}
                onClick={() => {
                  item.action();
                  onClose();
                }}
                onMouseEnter={() => setSelectedIndex(idx)}
              >
                <div className="cmd-item-left">
                  <span className="cmd-item-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className="cmd-item-main">
                    <span className="cmd-item-title">{item.title}</span>
                    <span className="cmd-item-desc">{item.sub}</span>
                  </div>
                </div>
                <span className="cmd-item-badge">{item.badge}</span>
              </div>
            ))
          )}
        </div>

        <div className="cmd-palette-footer">
          <span>Use <b>↑</b> <b>↓</b> to navigate</span>
          <span><b>↵</b> to select</span>
          <span><b>ESC</b> to close</span>
        </div>
      </div>
    </div>
  );
}
