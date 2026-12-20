// Shared Tebex Headless API helpers. Settings live in Cloudflare → Workers & Pages → booknillion → Settings →
// Variables and Secrets, never in the page:
//   TEBEX_PUBLIC_TOKEN  the webstore's public token
//   TEBEX_PRIVATE_KEY   the webstore's private key (secret) — lets us pass the buyer's IP for fraud checks
//   TEBEX_PACKAGE_ID    the Sequel Pack package's ID (or ident) in Tebex
export const API = 'https://headless.tebex.io/api';

export function tebexConfig(env) {
  const token = env.TEBEX_PUBLIC_TOKEN, key = env.TEBEX_PRIVATE_KEY, pkg = env.TEBEX_PACKAGE_ID;
  if (!token || !pkg) return null;
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (key) headers.Authorization = 'Basic ' + btoa(token + ':' + key);
  return { token, key, pkg, headers };
}

// Basket idents are opaque strings from Tebex; accept only a safe shape before putting one in a URL.
export const validIdent = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{6,80}$/.test(s);

// Ask Tebex whether a basket was paid. → { paid, day, missing } or throws on a Tebex error.
export async function basketStatus(c, ident) {
  const r = await fetch(`${API}/accounts/${c.token}/baskets/${ident}`, { headers: c.headers });
  if (r.status === 404) return { paid: false, day: null, missing: true };
  if (!r.ok) throw new Error('tebex ' + r.status);
  const b = (await r.json()).data || {};
  // Tebex only gives a basket a payment link once a payment exists for it; `complete` marks a finished basket.
  const paid = b.complete === true || !!(b.links && b.links.payment);
  const day = b.custom && Number.isInteger(b.custom.day) ? b.custom.day : null;
  return { paid, day, missing: false };
}
