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

// Book packs: bought with real money through Tebex, paid out in Books. The Books a pack gives are set here, on the server,
// never by the page. pkg is the package's ID in the Tebex panel (creator.tebex.io/packages/<id>); usd must match its price there.
export const PACKS = {
  handful: { pkg: 7897729, books: 300, usd: 1 },
  satchel: { pkg: 7897733, books: 1650, usd: 5 },     // 1,500 + 150 bonus
  library: { pkg: 7897740, books: 3600, usd: 10 },    // 3,000 + 600 bonus
};
const packBooks = `CASE product ${Object.entries(PACKS).map(([k, p]) => `WHEN 'books-${k}' THEN ${p.books}`).join(' ')} ELSE 0 END`;

// Tebex says this basket is paid: mark it, and if it was a Book pack, add its Books to the buyer, exactly once
// (the ledger's UNIQUE (user, 'pack', basket) row is the guard: checking twice, or from two tabs, can't pay out twice).
// → the Books added now (0 if none, or if they were added before)
export async function markPaid(env, basket) {
  if (!env.DB) return 0;
  const t = now();
  const r = await env.DB.batch([
    env.DB.prepare("UPDATE purchases SET status = 'paid', paid_at = ? WHERE basket = ? AND status = 'pending'").bind(t, basket),
    env.DB.prepare(`INSERT OR IGNORE INTO book_ledger (user_id, delta, reason, ref, created_at)
      SELECT user_id, ${packBooks}, 'pack', basket, ? FROM purchases WHERE basket = ? AND status = 'paid' AND product LIKE 'books-%'`).bind(t, basket),
    env.DB.prepare(`UPDATE users SET books = books + (SELECT delta FROM book_ledger WHERE reason = 'pack' AND ref = ? AND user_id = users.id)
      WHERE id = (SELECT user_id FROM purchases WHERE basket = ?) AND changes() > 0`).bind(basket, basket),
  ]);
  if (!(r[2].meta && r[2].meta.changes > 0)) return 0;
  const row = await env.DB.prepare("SELECT delta FROM book_ledger WHERE reason = 'pack' AND ref = ?").bind(basket).first();
  return row ? row.delta : 0;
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

// (a paid Book pack adds its Books right there: see markPaid)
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
