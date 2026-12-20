// Books: the in-game currency. Earned when a fall is saved; spent on hints. Every change is a book_ledger row
// (unique per user + reason + ref, so nothing is ever paid twice) and users.books keeps the running balance.
import { json, fail, readJson, sameOrigin, now, serverDay } from './http.js';
import { requireUser } from './auth.js';
import { RULES, prompts } from './scoring.js';

const B = RULES.BOOKS;

// The daily streak that ends on `day` (falls already saved, this one included).
async function streakTo(env, userId, day) {
  const rows = (await env.DB.prepare(
    "SELECT day FROM results WHERE user_id = ? AND mode = 'daily' AND day <= ? AND day > ? ORDER BY day DESC")
    .bind(userId, day, day - 60).all()).results;
  let n = 0;
  for (const r of rows) { if (r.day !== day - n) break; n++; }
  return n;
}

// Pay out a fall that was just saved. Returns the Books earned.
export async function awardFall(env, userId, mode, day, tiers) {
  const streak = mode === 'daily' ? await streakTo(env, userId, day) : 0;
  const n = RULES.booksFor(tiers, mode, streak);
  const ref = `${mode}:${day}`;
  const r = await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO book_ledger (user_id, delta, reason, ref, created_at) VALUES (?, ?, \'fall\', ?, ?)')
      .bind(userId, n, ref, now()),
    env.DB.prepare('UPDATE users SET books = books + ? WHERE id = ? AND changes() > 0').bind(n, userId),
  ]);
  return r[0].meta.changes > 0 ? n : 0;
}

// Prompt ids this account bought a hint for in that mode and day.
export async function hintedPrompts(env, userId, mode, day) {
  const rows = (await env.DB.prepare("SELECT ref FROM book_ledger WHERE user_id = ? AND reason = 'hint' AND ref LIKE ?")
    .bind(userId, `${mode}:${day}:%`).all()).results;
  return new Set(rows.map((r) => r.ref.split(':').slice(2).join(':')));
}

export const balance = async (env, userId) =>
  ((await env.DB.prepare('SELECT books FROM users WHERE id = ?').bind(userId).first()) || { books: 0 }).books;

// POST /api/hint { mode, day, p }  — the first hint of the day is free, then each costs B.hint Books.
// Asking again for the same prompt costs nothing. The game shows the hint itself from its own answer list.
export async function buyHint({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const { mode, day, p } = await readJson(request);
  const today = serverDay(RULES);
  if (mode !== 'daily' && mode !== 'sequel') return fail('bad_mode');
  if (!Number.isInteger(day) || day < today - 1 || day > today + 1) return fail('bad_day');
  if (!RULES.promptsFor(await prompts(env, request), mode, day).some((x) => x.id === p)) return fail('wrong_prompt');
  if (await env.DB.prepare('SELECT 1 FROM results WHERE user_id = ? AND mode = ? AND day = ?').bind(u.id, mode, day).first())
    return fail('already_played', 409, { message: 'You\u2019ve already played this fall.' });

  const ref = `${mode}:${day}:${p}`;
  if (await env.DB.prepare("SELECT 1 FROM book_ledger WHERE user_id = ? AND reason = 'hint' AND ref = ?").bind(u.id, ref).first())
    return json({ ok: true, cost: 0, books: await balance(env, u.id) });

  const used = (await env.DB.prepare("SELECT COUNT(*) AS n FROM book_ledger WHERE user_id = ? AND reason = 'hint' AND (ref LIKE ? OR ref LIKE ?)")
    .bind(u.id, `daily:${day}:%`, `sequel:${day}:%`).first()).n;
  const cost = used < B.freeHints ? 0 : B.hint;
  // take the Books (only if there are enough), then record the hint; both or neither
  const r = await env.DB.batch([
    env.DB.prepare('UPDATE users SET books = books - ? WHERE id = ? AND books >= ?').bind(cost, u.id, cost),
    env.DB.prepare('INSERT OR IGNORE INTO book_ledger (user_id, delta, reason, ref, created_at) SELECT ?, ?, \'hint\', ?, ? WHERE changes() > 0')
      .bind(u.id, -cost, ref, now()),
  ]);
  if (!r[0].meta.changes) return fail('not_enough_books', 402, { message: `A hint costs ${B.hint} Books.`, books: await balance(env, u.id), cost });
  if (!r[1].meta.changes && cost) await env.DB.prepare('UPDATE users SET books = books + ? WHERE id = ?').bind(cost, u.id).run(); // a double tap: refund
  return json({ ok: true, cost, books: await balance(env, u.id) });
}

// POST /api/outfits/buy { id }  — buy one of Alice's outfits with Books (once; it's yours for good)
export async function buyOutfit({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const { id } = await readJson(request);
  const price = B.outfits[id];
  if (typeof price !== 'number' || price <= 0) return fail('bad_outfit');
  if (await env.DB.prepare("SELECT 1 FROM book_ledger WHERE user_id = ? AND reason = 'outfit' AND ref = ?").bind(u.id, id).first())
    return json({ ok: true, books: await balance(env, u.id) });
  const r = await env.DB.batch([
    env.DB.prepare('UPDATE users SET books = books - ? WHERE id = ? AND books >= ?').bind(price, u.id, price),
    env.DB.prepare("INSERT OR IGNORE INTO book_ledger (user_id, delta, reason, ref, created_at) SELECT ?, ?, 'outfit', ?, ? WHERE changes() > 0")
      .bind(u.id, -price, id, now()),
  ]);
  if (!r[0].meta.changes) {
    const books = await balance(env, u.id);
    return fail('not_enough_books', 402, { message: `You need ${price - books} more Books.`, books, cost: price });
  }
  if (!r[1].meta.changes) await env.DB.prepare('UPDATE users SET books = books + ? WHERE id = ?').bind(price, u.id).run(); // a double tap: refund
  return json({ ok: true, books: await balance(env, u.id) });
}
