// Purchases belong to accounts, so a Sequel Pack bought on one device unlocks on every device the buyer signs in on.
// A purchase is saved as 'pending' when checkout starts and marked 'paid' once Tebex confirms it: either when the
// game checks on returning from checkout (sequel-status.js), or here, the next time the buyer's account is loaded
// (in case they closed the tab before coming back).
import { now } from './http.js';
import { tebexConfig, basketStatus } from './tebex.js';

export async function recordCheckout(env, userId, basket, product, day) {
  await env.DB.prepare('INSERT OR IGNORE INTO purchases (basket, user_id, product, day, status, created_at) VALUES (?, ?, ?, ?, \'pending\', ?)')
    .bind(basket, userId, product, day, now()).run();
}

// Has this account paid for the Sequel Pack? (one purchase unlocks it for good)
export async function ownsSequel(env, userId) {
  return !!(await env.DB.prepare("SELECT 1 FROM purchases WHERE user_id = ? AND product = 'sequel' AND status = 'paid' LIMIT 1").bind(userId).first());
}

export async function markPaid(env, basket) {
  if (!env.DB) return;
  await env.DB.prepare("UPDATE purchases SET status = 'paid', paid_at = ? WHERE basket = ? AND status = 'pending'").bind(now(), basket).run();
}

// Re-check this account's recent unconfirmed checkouts with Tebex (a few, from the last 2 days).
async function settlePending(env, userId) {
  const c = tebexConfig(env);
  if (!c) return;
  const rows = (await env.DB.prepare(
    "SELECT basket FROM purchases WHERE user_id = ? AND status = 'pending' AND created_at > ? ORDER BY created_at DESC LIMIT 3")
    .bind(userId, now() - 2 * 864e5).all()).results;
  await Promise.all(rows.map(async (r) => {
    try { if ((await basketStatus(c, r.basket)).paid) await markPaid(env, r.basket); } catch (e) { /* Tebex hiccup: try next time */ }
  }));
}

// What this account owns: { sequel: true once a Sequel Pack is paid for (it's for life), outfits: [ids] }  (outfits are bought with Books: see books.js)
export async function owned(env, userId) {
  await settlePending(env, userId);
  const [paid, outfits] = await Promise.all([
    env.DB.prepare("SELECT product, day FROM purchases WHERE user_id = ? AND status = 'paid'").bind(userId).all(),
    env.DB.prepare("SELECT ref FROM book_ledger WHERE user_id = ? AND reason = 'outfit'").bind(userId).all(),
  ]);
  return {
    sequel: paid.results.some((r) => r.product === 'sequel'),
    outfits: outfits.results.map((r) => r.ref),
  };
}
