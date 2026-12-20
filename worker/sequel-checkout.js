// POST /api/sequel/checkout  →  { ident, url }
// Creates a Tebex basket holding the Sequel Pack and returns the Tebex checkout page to send the player to.
// The player must be signed in; their account id goes into the basket's custom data.

// Shared helpers for the Sequel Pack purchase (Tebex Headless API).
// Settings live in Cloudflare → Workers & Pages → booknillion → Settings → Variables and Secrets, never in the page:
//   TEBEX_PUBLIC_TOKEN  the webstore's public token (starts like "abcd-…")
//   TEBEX_PRIVATE_KEY   the webstore's private key (secret) — lets us pass the buyer's IP for fraud checks
//   TEBEX_PACKAGE_ID    the Sequel Pack package's ID (or ident) in Tebex
import { sameOrigin } from './http.js';
import { currentUser } from './auth.js';

const API = 'https://headless.tebex.io/api';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function config(env) {
  const token = env.TEBEX_PUBLIC_TOKEN, key = env.TEBEX_PRIVATE_KEY, pkg = env.TEBEX_PACKAGE_ID;
  if (!token || !pkg) return null;
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (key) headers.Authorization = 'Basic ' + btoa(token + ':' + key);
  return { token, key, pkg, headers };
}

// Basket idents are opaque strings from Tebex; accept only a safe shape before putting one in a URL.
const validIdent = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{6,80}$/.test(s);

export async function onRequestPost({ request, env }) {
  const c = config(env);
  if (!c) return json({ error: 'not_configured' }, 503);
  if (!sameOrigin(request)) return json({ error: 'bad_origin' }, 403);
  // buying needs an account, so every purchase belongs to someone we can help if it goes wrong
  const user = env.DB ? await currentUser(request, env) : null;
  if (!user) return json({ error: 'signed_out', message: 'Sign in to buy from the shop.' }, 401);

  let day = null;
  try { const b = await request.json(); if (Number.isInteger(b.day) && b.day > 0 && b.day < 100000) day = b.day; } catch (e) { /* no body */ }
  const origin = new URL(request.url).origin;
  const ip = request.headers.get('CF-Connecting-IP');

  // 1. a basket for this purchase
  const basketBody = {
    complete_url: origin + '/?sequel=paid',
    cancel_url: origin + '/?sequel=cancel',
    complete_auto_redirect: true,
    custom: { product: 'sequel', day, user: user.id },
  };
  if (c.key && ip) basketBody.ip_address = ip;          // needs the private key; helps Tebex's fraud checks
  const made = await fetch(`${API}/accounts/${c.token}/baskets`, { method: 'POST', headers: c.headers, body: JSON.stringify(basketBody) });
  if (!made.ok) return json({ error: 'basket', status: made.status, detail: (await made.text()).slice(0, 300) }, 502);
  const basket = (await made.json()).data;
  if (!basket || !validIdent(basket.ident)) return json({ error: 'basket_shape' }, 502);

  // 2. put the Sequel Pack in it (the docs show this path both with and without the store token)
  const pkgBody = JSON.stringify({ package_id: String(c.pkg), quantity: 1 });
  let added = await fetch(`${API}/baskets/${basket.ident}/packages`, { method: 'POST', headers: c.headers, body: pkgBody });
  if (added.status === 404 || added.status === 405) {
    added = await fetch(`${API}/accounts/${c.token}/${basket.ident}/packages`, { method: 'POST', headers: c.headers, body: pkgBody });
  }
  if (!added.ok) return json({ error: 'package', status: added.status, detail: (await added.text()).slice(0, 300) }, 502);
  const after = (await added.json()).data || basket;

  const url = (after.links && after.links.checkout) || (basket.links && basket.links.checkout);
  if (!url) return json({ error: 'no_checkout_link' }, 502);
  return json({ ident: basket.ident, url });
}
