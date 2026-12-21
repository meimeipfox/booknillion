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

// Open a Tebex checkout for one package. → { ident, url } or { error, status } (shared by the Sequel Pack and Book packs).
// back: the word the game reads on return, e.g. 'sequel' → /?sequel=paid or /?sequel=cancel
export async function createCheckout(c, { origin, ip, pkg, custom, back }) {
  const basketBody = {
    complete_url: `${origin}/?${back}=paid`,
    cancel_url: `${origin}/?${back}=cancel`,
    complete_auto_redirect: true,
    custom,
  };
  if (c.key && ip) basketBody.ip_address = ip;          // needs the private key; helps Tebex's fraud checks
  const made = await fetch(`${API}/accounts/${c.token}/baskets`, { method: 'POST', headers: c.headers, body: JSON.stringify(basketBody) });
  if (!made.ok) return { error: 'basket', status: made.status, detail: (await made.text()).slice(0, 300) };
  const basket = (await made.json()).data;
  if (!basket || !validIdent(basket.ident)) return { error: 'basket_shape' };

  // the docs show this path both with and without the store token
  const pkgBody = JSON.stringify({ package_id: String(pkg), quantity: 1 });
  let added = await fetch(`${API}/baskets/${basket.ident}/packages`, { method: 'POST', headers: c.headers, body: pkgBody });
  if (added.status === 404 || added.status === 405) {
    added = await fetch(`${API}/accounts/${c.token}/${basket.ident}/packages`, { method: 'POST', headers: c.headers, body: pkgBody });
  }
  if (!added.ok) return { error: 'package', status: added.status, detail: (await added.text()).slice(0, 300) };
  const after = (await added.json()).data || basket;
  const url = (after.links && after.links.checkout) || (basket.links && basket.links.checkout);
  if (!url) return { error: 'no_checkout_link' };
  return { ident: basket.ident, url };
}
