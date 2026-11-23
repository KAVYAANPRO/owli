import React from 'react';
import { ROUTES, ROUTE_ICONS } from '../constants.js';

export function MobileDrawer({
  isOpen,
  currentRoute,
  onNavigate,
  onClose,
  onSignOut,
}) {
  return (
    <>
      <div
        className={`mobile-nav-backdrop ${isOpen ? 'open' : ''}`}
        id="mobile-nav-backdrop"
        onClick={onClose}
      />
      <div
        className={`mobile-drawer ${isOpen ? 'open' : ''}`}
        id="mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation Menu"
      >
        <div className="mobile-drawer-header">
          <div className="brand">
            Owli<span>.</span>
          </div>
          <button
            className="mobile-drawer-close"
            onClick={onClose}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>
        <div className="mobile-drawer-links">
          {ROUTES.map(([path, label]) => {
            const isActive = currentRoute === path;
            const icon = ROUTE_ICONS[label] || '●';
            return (
              <a
                key={path}
                className={`mobile-drawer-link ${isActive ? 'active' : ''}`}
                href={path}
                onClick={e => {
                  e.preventDefault();
                  onNavigate(path);
                  onClose();
                }}
              >
                <span style={{ marginRight: '8px', opacity: isActive ? 1 : 0.7 }}>{icon}</span>
                {label}
              </a>
            );
          })}
          <div style={{ borderTop: '1px solid #2d2d2d', margin: '12px 0', paddingTop: '12px' }}>
            <button
              className="mobile-drawer-link"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              style={{
                width: '100%',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              🚪 Sign Out
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
