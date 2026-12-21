// POST /api/sequel/checkout  →  { ident, url }
// Creates a Tebex basket holding the Sequel Pack (a lifetime unlock; the day it was bought is kept only for the record) and returns the Tebex checkout page to send the player to.
// The player must be signed in; their account id goes into the basket's custom data.

import { sameOrigin } from './http.js';
import { currentUser } from './auth.js';
import { tebexConfig, createCheckout } from './tebex.js';
import { recordCheckout, ownsSequel } from './purchases.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  const c = tebexConfig(env);
  if (!c) return json({ error: 'not_configured' }, 503);
  if (!sameOrigin(request)) return json({ error: 'bad_origin' }, 403);
  // buying needs an account, so every purchase belongs to someone we can help if it goes wrong
  const user = env.DB ? await currentUser(request, env) : null;
  if (!user) return json({ error: 'signed_out', message: 'Sign in to buy from the shop.' }, 401);
  // the Sequel Pack is for life: nobody needs to buy it twice
  if (await ownsSequel(env, user.id)) return json({ error: 'already_owned' }, 409);

  let day = null;
  try { const b = await request.json(); if (Number.isInteger(b.day) && b.day > 0 && b.day < 100000) day = b.day; } catch (e) { /* no body */ }
  const origin = new URL(request.url).origin;
  const ip = request.headers.get('CF-Connecting-IP');

  const out = await createCheckout(c, { origin, ip, pkg: c.pkg, custom: { product: 'sequel', day, user: user.id }, back: 'sequel' });
  if (out.error) return json(out, 502);
  const basket = { ident: out.ident }, url = out.url;
  await recordCheckout(env, user.id, basket.ident, 'sequel', day);   // pending until Tebex confirms payment
  return json({ ident: basket.ident, url });
}
