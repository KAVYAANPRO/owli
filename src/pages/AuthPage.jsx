import React, { useState } from 'react';
import { postJSON } from '../lib.js';
import { LogoLight } from '../components/Logo.jsx';
import { PRIVACY_URL, TERMS_URL } from '../design/legal.js';

const COPY = {
  signin: { title: 'Welcome Back!', sub: 'Owli’s been watching the market.', cta: 'Sign In' },
  register: { title: 'Get Started', sub: 'Owli’s ready to watch the market with you.', cta: 'Continue' },
  forgot: { title: 'Reset your password', sub: 'Enter your email and we’ll send you a reset link.', cta: 'Send Reset Link' },
  reset: { title: 'Choose a new password', sub: 'Use at least 8 characters.', cta: 'Update Password' },
};
const LIGHT_COPY = {
  signin: { title: 'Welcome back', sub: 'Owli’s been watching the market.', cta: 'Sign in' },
  register: { title: 'Get started', sub: 'Owli’s ready to watch the market with you.', cta: 'Continue' },
  forgot: { title: 'Reset password', sub: 'Enter your email and we’ll send you a reset link.', cta: 'Send reset link' },
  reset: { title: 'New password', sub: 'Use at least 8 characters.', cta: 'Update password' },
};

const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
    <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-7.9-6.1a24 24 0 0 0 0 21.4l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
  </svg>
);

const Eye = ({ off }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

/** light=true renders the mobile (/m/...) design; otherwise the dark desktop one. */
export function AuthPage({ mode = 'signin', light = false, onNavigate, onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agree, setAgree] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const copy = (light ? LIGHT_COPY : COPY)[mode] || COPY.signin;
  const needsEmail = mode !== 'reset';
  const needsPassword = mode !== 'forgot';
  const needsConfirm = mode === 'register' || mode === 'reset';
  const prefix = light ? '/m' : '';
  const resetToken = mode === 'reset' ? new URLSearchParams(window.location.search).get('token') : null;

  const go = path => e => {
    e.preventDefault();
    setError('');
    setNotice('');
    onNavigate(path);
  };

  const submit = async e => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (needsConfirm && password !== confirm) return setError('Passwords do not match.');
    if (mode === 'register' && !agree) return setError('Please accept the Terms of Use & Privacy Policy to continue.');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        setNotice((await postJSON('/api/auth/forgot', { email })).message);
      } else if (mode === 'reset') {
        if (!resetToken) throw new Error('This reset link is missing its token. Request a new one.');
        setNotice((await postJSON('/api/auth/reset', { token: resetToken, password })).message);
        setTimeout(() => onNavigate(`${prefix}/signin`), 1500);
      } else {
        const res = await postJSON(mode === 'register' ? '/api/auth/register' : '/api/auth/login', { email, password });
        onLoginSuccess(res.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const google = async e => {
    e.preventDefault();
    setError('');
    try {
      await postJSON('/api/users/google', {});
    } catch (err) {
      setError(err.message);
    }
  };

  const pwType = show ? 'text' : 'password';

  /* ------------------------------ light (mobile) ------------------------------ */
  if (light) {
    const topLink = mode === 'signin' ? ['SIGN UP', `${prefix}/register`] : ['SIGN IN', `${prefix}/signin`];
    return (
      <div className="ow-auth-light">
        <div className="ow-light-bar">
          <a href="/landing" className="ow-logo-light" onClick={go('/landing')} style={{ textDecoration: 'none' }}><LogoLight /></a>
          <a className="top" href={topLink[1]} onClick={go(topLink[1])}>{topLink[0]}</a>
        </div>
        <main className="ow-light-main">
          <form onSubmit={submit} noValidate={false}>
            <p className="ow-light-eyebrow">OWLI BETA</p>
            <h1>{copy.title}</h1>
            <p className="ow-light-sub">{copy.sub}</p>
            <hr className="ow-light-rule" />
            {error && <div className="ow-light-error" role="alert">{error}</div>}
            {notice && <div className="ow-light-notice" role="status">{notice}</div>}

            {needsEmail && (
              <div className="ow-light-field">
                <label className="ow-light-label" htmlFor="lm-email">Email</label>
                <div className="ow-light-input">
                  <input id="lm-email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
              </div>
            )}
            {needsPassword && (
              <div className="ow-light-field">
                <div className="ow-light-label">
                  <label htmlFor="lm-pw">{mode === 'reset' ? 'New password' : 'Password'}</label>
                  {mode === 'signin' && <a href={`${prefix}/forgot-password`} onClick={go('/forgot-password')}>FORGOT?</a>}
                </div>
                <div className="ow-light-input">
                  <input id="lm-pw" type={pwType} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={mode === 'signin' ? undefined : 8} placeholder={mode === 'signin' ? 'Enter your password' : 'Create a password'} value={password} onChange={e => setPassword(e.target.value)} required />
                  <button type="button" onClick={() => setShow(s => !s)}>{show ? 'HIDE' : 'SHOW'}</button>
                </div>
              </div>
            )}
            {needsConfirm && (
              <div className="ow-light-field">
                <label className="ow-light-label" htmlFor="lm-pw2">Confirm password</label>
                <div className="ow-light-input">
                  <input id="lm-pw2" type={pwType} autoComplete="new-password" minLength={8} placeholder="Re-enter your password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
                </div>
              </div>
            )}
            {mode === 'register' && (
              <label className="ow-light-foot" style={{ display: 'flex', gap: 8, alignItems: 'center', border: 0, margin: '0 0 12px', padding: 0, textAlign: 'left' }}>
                <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />
                <span>I agree to the <a href={TERMS_URL}>Terms of Use</a> &amp; <a href={PRIVACY_URL}>Privacy Policy</a></span>
              </label>
            )}
            <button className="ow-light-btn owli-press" type="submit" disabled={loading}>{loading ? 'Please wait…' : copy.cta}</button>
            {(mode === 'signin' || mode === 'register') && (
              <>
                <div className="ow-light-or">OR</div>
                <a className="ow-light-btn-outline" href="#google" onClick={google}><GoogleG /> Continue with Google</a>
              </>
            )}
            <p className="ow-light-foot">
              {mode === 'register'
                ? <>Already have an account? <a href={`${prefix}/signin`} onClick={go(`${prefix}/signin`)}>Sign in</a></>
                : mode === 'signin'
                  ? <>No account yet? <a href={`${prefix}/register`} onClick={go(`${prefix}/register`)}>Create one for free</a></>
                  : <>Remembered it? <a href={`${prefix}/signin`} onClick={go(`${prefix}/signin`)}>Sign in</a></>}
            </p>
          </form>
        </main>
      </div>
    );
  }

  /* ------------------------------- dark (desktop) ------------------------------ */
  return (
    <div className="ow-auth-wrap">
      <div className="ow-auth-card">
        <form className="ow-auth-form" onSubmit={submit}>
          <div className="ow-auth-fields">
            <div>
              <h1>{copy.title}</h1>
              <p className="sub">{copy.sub}</p>
            </div>
            {error && <div className="ow-auth-error" role="alert">{error}</div>}
            {notice && <div className="ow-auth-notice" role="status">{notice}</div>}

            {needsEmail && (
              <div className="ow-field">
                <label htmlFor="d-email">Email</label>
                <div className="ow-input">
                  <input id="d-email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
              </div>
            )}
            {needsPassword && (
              <div className="ow-field">
                <div className="ow-field-row">
                  <label htmlFor="d-pw">{mode === 'reset' ? 'New Password' : 'Password'}</label>
                  {mode === 'signin' && <a href="/forgot-password" onClick={go('/forgot-password')}>Forgot password?</a>}
                </div>
                <div className="ow-input">
                  <input id="d-pw" type={pwType} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={mode === 'signin' ? undefined : 8} placeholder={mode === 'signin' ? 'Enter your password' : 'Create a password'} value={password} onChange={e => setPassword(e.target.value)} required />
                  <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(s => !s)}><Eye off={show} /></button>
                </div>
              </div>
            )}
            {needsConfirm && (
              <div className="ow-field">
                <label htmlFor="d-pw2">Confirm Password</label>
                <div className="ow-input">
                  <input id="d-pw2" type={pwType} autoComplete="new-password" minLength={8} placeholder="Re-enter your password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
                  <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(s => !s)}><Eye off={show} /></button>
                </div>
              </div>
            )}
            {mode === 'register' && (
              <label className="ow-check">
                <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />
                <span>I agree to the <a href={TERMS_URL}>Terms of Use</a> &amp; <a href={PRIVACY_URL}>Privacy Policy</a></span>
              </label>
            )}
          </div>

          <button className="ow-btn-primary" type="submit" disabled={loading}>{loading ? 'Please wait…' : copy.cta}</button>

          {(mode === 'signin' || mode === 'register') && (
            <>
              <div className="ow-or">Or continue with</div>
              <a className="ow-btn-google" href="#google" onClick={google}><GoogleG /> Google</a>
            </>
          )}

          <p className="ow-auth-switch">
            {mode === 'register' ? (
              <>Already have an account <a href="/signin" onClick={go('/signin')}>Sign In</a></>
            ) : mode === 'signin' ? (
              <>No account yet? <a href="/register" onClick={go('/register')}>Create one for free</a></>
            ) : (
              <>Remembered it? <a href="/signin" onClick={go('/signin')}>Sign In</a></>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
