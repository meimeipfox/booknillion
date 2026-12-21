// Book packs, bought with real money through Tebex (the packs and how many Books each gives: PACKS in purchases.js).
//   POST /api/books/checkout  { pack: 'handful' | 'satchel' | 'library' }  →  { ident, url }
//   GET  /api/books/status?basket=<ident>  →  { paid, added, books }
// The Books are added only once Tebex itself says the basket is paid (never on the browser's word), and only once per basket.
// A buyer who closes the tab before coming back still gets them: purchases.js re-checks open checkouts when their account loads.

import { sameOrigin } from './http.js';
import { currentUser } from './auth.js';
import { tebexConfig, createCheckout, validIdent, basketStatus } from './tebex.js';
import { PACKS, recordCheckout, markPaid } from './purchases.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function checkout({ request, env }) {
  const c = tebexConfig(env);
  if (!c || !env.DB) return json({ error: 'not_configured' }, 503);
  if (!sameOrigin(request)) return json({ error: 'bad_origin' }, 403);
  const user = await currentUser(request, env);
  if (!user) return json({ error: 'signed_out', message: 'Sign in to buy from the shop.' }, 401);
  let pack = null;
  try { pack = (await request.json()).pack; } catch (e) { /* no body */ }
  if (typeof pack !== 'string' || !Object.hasOwn(PACKS, pack)) return json({ error: 'bad_pack' }, 400);

  const out = await createCheckout(c, {
    origin: new URL(request.url).origin, ip: request.headers.get('CF-Connecting-IP'),
    pkg: PACKS[pack].pkg, custom: { product: 'books-' + pack, user: user.id }, back: 'books',
  });
  if (out.error) return json(out, 502);
  await recordCheckout(env, user.id, out.ident, 'books-' + pack, null);   // pending until Tebex confirms payment
  return json({ ident: out.ident, url: out.url });
}

export async function status({ request, env }) {
  const c = tebexConfig(env);
  if (!c || !env.DB) return json({ error: 'not_configured' }, 503);
  const user = await currentUser(request, env);
  if (!user) return json({ error: 'signed_out' }, 401);
  const ident = new URL(request.url).searchParams.get('basket');
  if (!validIdent(ident)) return json({ error: 'bad_basket' }, 400);
  // only the buyer can ask about their own checkout
  const row = await env.DB.prepare("SELECT product, status FROM purchases WHERE basket = ? AND user_id = ? AND product LIKE 'books-%'")
    .bind(ident, user.id).first();
  if (!row) return json({ paid: false, missing: true });
  let added = 0;
  if (row.status !== 'paid') {
    let st;
    try { st = await basketStatus(c, ident); } catch (e) { return json({ error: 'tebex' }, 502); }
    if (!st.paid) return json({ paid: false, missing: st.missing });
    added = await markPaid(env, ident);
  }
  const pack = PACKS[row.product.slice(6)];
  const books = ((await env.DB.prepare('SELECT books FROM users WHERE id = ?').bind(user.id).first()) || {}).books || 0;
  return json({ paid: true, added, pack: pack ? pack.books : 0, books });
}
