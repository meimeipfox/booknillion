// GET /api/sequel/status?basket=<ident>  →  { paid: true|false }
// Asks Tebex directly whether the basket was paid, so the game never takes the browser's word for it.

// Shared helpers for the Sequel Pack purchase (Tebex Headless API).
// Settings live in Cloudflare → Workers & Pages → booknillion → Settings → Variables and Secrets, never in the page:
//   TEBEX_PUBLIC_TOKEN  the webstore's public token (starts like "abcd-…")
//   TEBEX_PRIVATE_KEY   the webstore's private key (secret) — lets us pass the buyer's IP for fraud checks
//   TEBEX_PACKAGE_ID    the Sequel Pack package's ID (or ident) in Tebex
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

export async function onRequestGet({ request, env }) {
  const c = config(env);
  if (!c) return json({ error: 'not_configured' }, 503);
  const ident = new URL(request.url).searchParams.get('basket');
  if (!validIdent(ident)) return json({ error: 'bad_basket' }, 400);

  const r = await fetch(`${API}/accounts/${c.token}/baskets/${ident}`, { headers: c.headers });
  if (r.status === 404) return json({ paid: false, missing: true });
  if (!r.ok) return json({ error: 'tebex', status: r.status }, 502);
  const b = (await r.json()).data || {};
  // Tebex only gives a basket a payment link once a payment exists for it; `complete` marks a finished basket.
  const paid = b.complete === true || !!(b.links && b.links.payment);
  const day = b.custom && Number.isInteger(b.custom.day) ? b.custom.day : null;
  return json({ paid, day });
}
