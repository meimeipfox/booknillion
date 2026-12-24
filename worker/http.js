// Small helpers shared by the API routes.
export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });

export const fail = (error, status = 400, extra = {}) => json({ error, ...extra }, status);

export async function readJson(request, limit = 64 * 1024) {
  const text = await request.text();
  if (text.length > limit) throw new HttpError('too_large', 413);
  try { return text ? JSON.parse(text) : {}; } catch (e) { throw new HttpError('bad_json', 400); }
}

export class HttpError extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}

// Requests that change something must come from our own pages (blocks other sites posting with the player's cookie).
export function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  return !!origin && origin === new URL(request.url).origin;
}

export const now = () => Date.now();

const enc = new TextEncoder();
export const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
export function randomToken(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Today's day number by the server's clock (UTC). The game takes its day from the same clock (GET /api/now), so
// nothing after today is accepted; yesterday still is, for a fall started just before midnight.
export function serverDay(rules) {
  const d = new Date();
  return rules.dayFromDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}
