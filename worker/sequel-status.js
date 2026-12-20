// GET /api/sequel/status?basket=<ident>  →  { paid: true|false }
// Asks Tebex directly whether the basket was paid, so the game never takes the browser's word for it.

import { tebexConfig, validIdent, basketStatus } from './tebex.js';
import { markPaid } from './purchases.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function onRequestGet({ request, env }) {
  const c = tebexConfig(env);
  if (!c) return json({ error: 'not_configured' }, 503);
  const ident = new URL(request.url).searchParams.get('basket');
  if (!validIdent(ident)) return json({ error: 'bad_basket' }, 400);
  let st;
  try { st = await basketStatus(c, ident); } catch (e) { return json({ error: 'tebex' }, 502); }
  if (st.paid) await markPaid(env, ident);          // saved to the buyer's account: unlocks on their other devices too
  return json(st);
}
