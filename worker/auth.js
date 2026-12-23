// Sign in with Google → a Bookillion session cookie.
// The browser gets a Google ID token from Google's button; we check its signature against Google's public keys,
// that it was issued for our client id (GOOGLE_CLIENT_ID) and hasn't expired, then start a session.
import '../js/rules.js';                       // BK_RULES: the welcome gift's size
import { json, fail, readJson, sameOrigin, now, sha256, randomToken, HttpError } from './http.js';

const COOKIE = 'bk_session';
const SESSION_DAYS = 90;
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

let keyCache = { keys: null, at: 0 };
async function googleKeys(force) {
  if (!force && keyCache.keys && Date.now() - keyCache.at < 3600e3) return keyCache.keys;
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!r.ok) throw new HttpError('google_keys', 502);
  keyCache = { keys: (await r.json()).keys || [], at: Date.now() };
  return keyCache.keys;
}

const b64urlBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

export async function verifyGoogleToken(token, clientId) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new HttpError('bad_token', 401);
  const [h, p, s] = parts;
  let header, claims;
  try { header = b64urlJson(h); claims = b64urlJson(p); } catch (e) { throw new HttpError('bad_token', 401); }
  if (header.alg !== 'RS256' || !header.kid) throw new HttpError('bad_token', 401);
  let jwk = (await googleKeys()).find((k) => k.kid === header.kid);
  if (!jwk) jwk = (await googleKeys(true)).find((k) => k.kid === header.kid);   // Google rotates its keys
  if (!jwk) throw new HttpError('bad_token', 401);
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlBytes(s), new TextEncoder().encode(h + '.' + p));
  if (!ok) throw new HttpError('bad_token', 401);
  const t = Math.floor(Date.now() / 1000);
  if (!ISSUERS.includes(claims.iss) || claims.aud !== clientId || !(claims.exp > t - 60) || typeof claims.sub !== 'string') {
    throw new HttpError('bad_token', 401);
  }
  return claims;
}

// ---- sessions
function readCookie(request, name) {
  const m = (request.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : null;
}
const cookieHeader = (value, maxAge) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

export async function currentUser(request, env) {
  const token = readCookie(request, COOKIE);
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.nickname, u.friend_code, u.email, u.created_at, u.books, u.nickname_changed_at FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`).bind(await sha256(token), now()).first();
  return row || null;
}

export async function requireUser(request, env) {
  const u = await currentUser(request, env);
  if (!u) throw new HttpError('signed_out', 401);
  return u;
}

async function startSession(env, userId) {
  const token = randomToken();
  const t = now();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), userId, t, t + SESSION_DAYS * 864e5).run();
  return cookieHeader(token, SESSION_DAYS * 86400);
}

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no 0/O, 1/I/L
export function newFriendCode() {
  const a = crypto.getRandomValues(new Uint8Array(6));
  return [...a].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

// Books for signing up: once per account (the ledger's unique key makes sure)
async function welcomeGift(env, id) {
  const n = (globalThis.BK_RULES && globalThis.BK_RULES.BOOKS.welcome) || 0;
  if (!n) return 0;
  try {
    const r = await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO book_ledger (user_id, delta, reason, ref, created_at) VALUES (?, ?, 'welcome', 'signup', ?)").bind(id, n, now()),
      env.DB.prepare('UPDATE users SET books = books + ? WHERE id = ? AND changes() > 0').bind(n, id),
    ]);
    return r[0].meta.changes > 0 ? n : 0;
  } catch (e) { console.error('welcome gift', e); return 0; }   // never let a gift stop a sign-in
}

// find or create the player for a Google account
async function signIn(env, sub, email) {
  let user = await env.DB.prepare('SELECT id, nickname FROM users WHERE google_sub = ?').bind(sub).first();
  if (user) {
    if (email) await env.DB.prepare('UPDATE users SET email = ? WHERE id = ?').bind(email, user.id).run();
    return { id: user.id, isNew: false };
  }
  for (let i = 0; i < 5; i++) {
    const id = crypto.randomUUID();
    try {
      await env.DB.prepare('INSERT INTO users (id, google_sub, email, friend_code, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind(id, sub, email || null, newFriendCode(), now()).run();
      return { id, isNew: true, welcome: await welcomeGift(env, id) };
    } catch (e) {
      if (!/UNIQUE/i.test(String(e))) throw e;
      const again = await env.DB.prepare('SELECT id FROM users WHERE google_sub = ?').bind(sub).first();
      if (again) return { id: again.id, isNew: false };            // signed in twice at once
    }
  }
  throw new HttpError('could_not_create', 500);
}

// POST /api/auth/google  { credential }
export async function googleSignIn({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  if (!env.GOOGLE_CLIENT_ID) return fail('not_configured', 503);
  const { credential } = await readJson(request);
  const claims = await verifyGoogleToken(credential, env.GOOGLE_CLIENT_ID);
  const email = claims.email_verified ? String(claims.email || '').slice(0, 200) : null;
  const { id, isNew, welcome } = await signIn(env, claims.sub, email);
  return json({ ok: true, isNew, welcome: welcome || 0 }, 200, { 'Set-Cookie': await startSession(env, id) });
}

// POST /api/auth/dev  { sub }  — local testing only: needs DEV_LOGIN=1 *and* a localhost address
export async function devSignIn({ request, env }) {
  const host = new URL(request.url).hostname;
  if (env.DEV_LOGIN !== '1' || !['localhost', '127.0.0.1'].includes(host)) return fail('not_found', 404);
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const { sub } = await readJson(request);
  const { id, isNew, welcome } = await signIn(env, 'dev:' + String(sub || 'tester').slice(0, 40), null);
  return json({ ok: true, isNew, welcome: welcome || 0 }, 200, { 'Set-Cookie': await startSession(env, id) });
}

// POST /api/auth/logout
export async function signOut({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const token = readCookie(request, COOKIE);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', 0) });
}
