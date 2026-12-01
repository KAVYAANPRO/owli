// Account, session and password-reset storage in a local JSON file.
// Session and reset tokens are stored only as SHA-256 hashes; passwords use
// scrypt with a per-user salt. Swap this module for a database in production.

import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;
const DEMO_TTL_MS = 12 * 3600 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;

const defaultFile = join(dirname(fileURLToPath(import.meta.url)), '..', '.data', 'db.json');

let db = null;
let dbFile = null;

function file() {
  return process.env.OWLI_DATA_FILE || defaultFile;
}

function load() {
  if (db && dbFile === file()) return db;
  dbFile = file();
  db = { users: {}, sessions: {}, resets: {}, settings: {} };
  if (existsSync(dbFile)) {
    const parsed = JSON.parse(readFileSync(dbFile, 'utf8'));
    db = { users: parsed.users || {}, sessions: parsed.sessions || {}, resets: parsed.resets || {}, settings: parsed.settings || {} };
  } else {
    // Migrate accounts from the earlier demo format (.data/accounts.json).
    const legacy = join(dirname(dbFile), 'accounts.json');
    if (existsSync(legacy)) {
      const accounts = JSON.parse(readFileSync(legacy, 'utf8'));
      for (const [email, acct] of Object.entries(accounts)) {
        db.users[email] = { id: randomBytes(8).toString('hex'), email, salt: acct.salt, hash: acct.hash, createdAt: new Date().toISOString() };
      }
      save();
    }
  }
  return db;
}

function save() {
  mkdirSync(dirname(dbFile), { recursive: true });
  const temp = `${dbFile}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(db, null, 2), { mode: 0o600 });
  renameSync(temp, dbFile);
}

const sha = text => createHash('sha256').update(text).digest('hex');
const hashPassword = (password, salt) => scryptSync(password, salt, 64).toString('hex');

function prune() {
  const now = Date.now();
  let changed = false;
  for (const [key, s] of Object.entries(db.sessions)) if (s.expiresAt < now) { delete db.sessions[key]; changed = true; }
  for (const [key, r] of Object.entries(db.resets)) if (r.expiresAt < now) { delete db.resets[key]; changed = true; }
  if (changed) save();
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function validEmail(email) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && email.length <= 254;
}

export function validPassword(password) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

export function publicUser(user, demo = false) {
  return user ? { id: user.id, email: user.email, name: user.name || null, createdAt: user.createdAt, demo } : null;
}

export function createUser(email, password, name) {
  load();
  if (db.users[email]) return null;
  const salt = randomBytes(16).toString('hex');
  const user = { id: randomBytes(8).toString('hex'), email, name: name ? String(name).slice(0, 80) : null, salt, hash: hashPassword(password, salt), createdAt: new Date().toISOString() };
  db.users[email] = user;
  save();
  return user;
}

export function verifyUser(email, password) {
  load();
  const user = db.users[email];
  const attempted = Buffer.from(hashPassword(String(password || ''), user?.salt || 'invalid-salt'), 'hex');
  const expected = Buffer.from(user?.hash || '0'.repeat(128), 'hex');
  return user && timingSafeEqual(attempted, expected) ? user : null;
}

export function createSession(email, { demo = false } = {}) {
  load();
  prune();
  const token = randomBytes(32).toString('base64url');
  const ttl = demo ? DEMO_TTL_MS : SESSION_TTL_MS;
  db.sessions[sha(token)] = { email, demo, createdAt: Date.now(), expiresAt: Date.now() + ttl };
  save();
  return { token, maxAge: Math.floor(ttl / 1000) };
}

export function getSession(token) {
  if (!token) return null;
  load();
  const session = db.sessions[sha(token)];
  if (!session || session.expiresAt < Date.now()) return null;
  if (session.demo) return { session, user: { id: 'demo', email: session.email, name: 'Demo Trader', createdAt: null }, demo: true };
  const user = db.users[session.email];
  return user ? { session, user, demo: false } : null;
}

export function deleteSession(token) {
  if (!token) return;
  load();
  delete db.sessions[sha(token)];
  save();
}

export function deleteSessionsFor(email) {
  load();
  for (const [key, s] of Object.entries(db.sessions)) if (s.email === email) delete db.sessions[key];
  save();
}

export function createResetToken(email) {
  load();
  prune();
  if (!db.users[email]) return null;
  const token = randomBytes(32).toString('base64url');
  db.resets[sha(token)] = { email, expiresAt: Date.now() + RESET_TTL_MS };
  save();
  return token;
}

export function consumeResetToken(token, newPassword) {
  load();
  const key = sha(String(token || ''));
  const entry = db.resets[key];
  if (!entry || entry.expiresAt < Date.now()) return null;
  const user = db.users[entry.email];
  if (!user) return null;
  user.salt = randomBytes(16).toString('hex');
  user.hash = hashPassword(newPassword, user.salt);
  delete db.resets[key];
  save();
  deleteSessionsFor(user.email);
  return user;
}

export function changePassword(email, currentPassword, newPassword) {
  const user = verifyUser(email, currentPassword);
  if (!user) return false;
  user.salt = randomBytes(16).toString('hex');
  user.hash = hashPassword(newPassword, user.salt);
  save();
  return true;
}

// Server-side settings (e.g. the broker access token). Never sent to the browser.
export function getSetting(key) {
  load();
  return db.settings[key] ?? null;
}

export function setSetting(key, value) {
  load();
  if (value === null) delete db.settings[key];
  else db.settings[key] = value;
  save();
}

// Fixed-window rate limiter (in memory, per key).
const buckets = new Map();
export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  bucket.count += 1;
  if (bucket.count > limit) return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  return { ok: true };
}

export function resetRateLimits() {
  buckets.clear();
}
