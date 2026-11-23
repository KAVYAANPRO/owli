import React, { useState } from 'react';
import { TypewriterText } from '../components/TypewriterText.jsx';

export function AuthPage({ mode = 'signin', onNavigate, onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isForgot = mode === 'forgot';
  const isSignIn = mode === 'signin';
  const isRegister = mode === 'register';

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');

    if (isForgot) {
      setError('Email recovery is not configured for this demo. Use Explore demo dashboard.');
      return;
    }

    if (!email || !password) {
      setError('Please provide both email and password.');
      return;
    }

    setLoading(true);
    const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Authentication failed. Please verify credentials.');
      }

      sessionStorage.setItem('owli-demo-session', 'yes');
      onLoginSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = () => {
    sessionStorage.setItem('owli-demo-session', 'yes');
    onLoginSuccess();
  };

  return (
    <main className="auth-page">
      <div className="auth-art">
        <div className="auth-orbit">⌁</div>
        <h2>
          Markets move.<br />
          <em>Read the flow.</em>
        </h2>
        <p>Options data, made clear.</p>
      </div>

      <div className="auth-panel">
        <div className="auth-box">
          <div className="eyebrow">OWLI BETA</div>
          <h1>
            <TypewriterText
              text={
                isForgot
                  ? 'Reset your password'
                  : isSignIn
                  ? 'Welcome Back!'
                  : 'Create your account'
              }
            />
          </h1>
          <p>
            {isForgot
              ? "Set a new password for this browser's demo account."
              : isSignIn
              ? "Owli's been watching the market."
              : 'Start reading the market with Owli.'}
          </p>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <label>
              <span>Email Address</span>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="trader@domain.com"
                required
              />
            </label>

            {!isForgot && (
              <label>
                <span>Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                />
              </label>
            )}

            <button className="pill orange wide" type="submit" disabled={loading}>
              {loading
                ? 'Processing...'
                : isForgot
                ? 'Send Reset Link'
                : isSignIn
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          <button
            className="pill outline wide"
            type="button"
            onClick={handleDemoAccess}
            style={{ marginTop: '10px' }}
          >
            Explore demo dashboard
          </button>

          <p className="auth-switch">
            {isSignIn ? (
              <>
                No account yet?{' '}
                <a
                  href="/register"
                  onClick={e => {
                    e.preventDefault();
                    onNavigate('/register');
                  }}
                >
                  Create one for free
                </a>
              </>
            ) : isForgot ? (
              <>
                Remembered it?{' '}
                <a
                  href="/signin"
                  onClick={e => {
                    e.preventDefault();
                    onNavigate('/signin');
                  }}
                >
                  Sign in
                </a>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <a
                  href="/signin"
                  onClick={e => {
                    e.preventDefault();
                    onNavigate('/signin');
                  }}
                >
                  Sign in
                </a>
              </>
            )}
          </p>
          <p className="demo-note">
            Demo accounts are stored on this local server. Live feeds and Google sign-in need provider
            credentials.
          </p>
        </div>
      </div>
    </main>
  );
}
