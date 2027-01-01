// Books: the in-game currency. Earned when a fall is saved; spent on hints. Every change is a book_ledger row
// (unique per user + reason + ref, so nothing is ever paid twice) and users.books keeps the running balance.
import { json, fail, readJson, sameOrigin, now, serverDay } from './http.js';
import { requireUser } from './auth.js';
import { RULES, prompts, onCurrentSet } from './scoring.js';

const B = RULES.BOOKS;
const books1 = (n) => (n === 1 ? '1 Book' : `${n} Books`);

// Every account gets B.starter Books once, quietly (old accounts too, the next time they open the game).
// → true when they were given just now
export async function grantStarter(env, userId) {
  if (!B.starter) return false;
  const r = await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO book_ledger (user_id, delta, reason, ref, created_at) VALUES (?, ?, 'starter', 'once', ?)").bind(userId, B.starter, now()),
    env.DB.prepare('UPDATE users SET books = books + ? WHERE id = ? AND changes() > 0').bind(B.starter, userId),
  ]);
  return r[0].meta.changes > 0;
}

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

// Hints a day: the first B.freeHints are free (daily and Sequel together), then each costs B.hint Books.
// The server's count is the only one that matters: the game's own count is per device and can be wrong.
const HINTS_TODAY = "SELECT COUNT(*) AS n FROM book_ledger WHERE user_id = ? AND reason = 'hint' AND (ref LIKE ? OR ref LIKE ?)";
const hintsUsed = async (env, userId, day) =>
  (await env.DB.prepare(HINTS_TODAY).bind(userId, `daily:${day}:%`, `sequel:${day}:%`).first()).n;

// → an error response, or null when the mode, day (and prompt, if given) are fine
async function badHint(request, env, mode, day, p) {
  const today = serverDay(RULES);
  if (mode !== 'daily' && mode !== 'sequel') return fail('bad_mode');
  if (!Number.isInteger(day) || day < today - 1 || day > today) return fail('bad_day');
  if (p !== undefined && !RULES.setsFor(await prompts(env, request), mode, day).flat().some((x) => x.id === p)) return fail('wrong_prompt');
  return null;
}

// GET /api/hint/quote?mode=&day=  → { freeLeft, cost, books }: what the next hint costs this account, for the button's label.
export async function hintQuote({ request, env }) {
  const u = await requireUser(request, env);
  const q = new URL(request.url).searchParams, mode = q.get('mode'), day = Number(q.get('day'));
  const bad = await badHint(request, env, mode, day);
  if (bad) return bad;
  const used = await hintsUsed(env, u.id, day);
  return json({ freeLeft: Math.max(0, B.freeHints - used), cost: used < B.freeHints ? 0 : B.hint, books: await balance(env, u.id) });
}

// POST /api/hint { mode, day, p, maxCost }  — Books are money, so this is strict:
//  · the price is worked out here, never taken from the game;
//  · maxCost is the price the player was shown: if the real price is higher, nothing is charged (409 price_changed)
//    and the game shows the real price first. A missing maxCost counts as 0, so an old page can't be charged at all;
//  · Books are only taken if the balance covers them, in the same statement that checks it;
//  · the free hints are counted in the same statement that records one, so two quick taps can't both be free;
//  · asking again for a hint already bought costs nothing.
export async function buyHint({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const { mode, day, p, maxCost } = await readJson(request);
  if (typeof p !== 'string') return fail('wrong_prompt');
  const bad = await badHint(request, env, mode, day, p);
  if (bad) return bad;
  const played = await env.DB.prepare('SELECT answers FROM results WHERE user_id = ? AND mode = ? AND day = ?').bind(u.id, mode, day).first();
  if (played && await onCurrentSet(env, request, mode, day, JSON.parse(played.answers)))   // finished on a set replaced since: the new one is still to play
    return fail('already_played', 409, { message: 'You already finished this fall on your account (maybe on another device), so reveals are off for it. Go back to the menu to see your result.' });
  const shown = Number.isInteger(maxCost) && maxCost > 0 ? maxCost : 0;

  const ref = `${mode}:${day}:${p}`;
  const owned = () => env.DB.prepare("SELECT 1 FROM book_ledger WHERE user_id = ? AND reason = 'hint' AND ref = ?").bind(u.id, ref).first();
  if (await owned()) return json({ ok: true, cost: 0, books: await balance(env, u.id) });
  const refuse = async (cost) => {
    const books = await balance(env, u.id), freeLeft = Math.max(0, B.freeHints - await hintsUsed(env, u.id, day));
    return cost > shown
      ? fail('price_changed', 409, { cost, books, freeLeft, message: `This reveal costs ${books1(cost)}.` })
      : fail('not_enough_books', 402, { cost, books, freeLeft, message: `A reveal costs ${books1(cost)}, and you have ${books}.` });
  };

  // a free one: recorded only while fewer than B.freeHints are recorded for the day, all in one statement
  if ((await hintsUsed(env, u.id, day)) < B.freeHints) {
    const r = await env.DB.prepare(`INSERT OR IGNORE INTO book_ledger (user_id, delta, reason, ref, created_at)
      SELECT ?, 0, 'hint', ?, ? WHERE (${HINTS_TODAY.replace('COUNT(*) AS n', 'COUNT(*)')}) < ?`)
      .bind(u.id, ref, now(), u.id, `daily:${day}:%`, `sequel:${day}:%`, B.freeHints).run();
    if (r.meta.changes) return json({ ok: true, cost: 0, books: await balance(env, u.id) });
    if (await owned()) return json({ ok: true, cost: 0, books: await balance(env, u.id) });   // a double tap
    // the last free one went to another tap in the meantime: fall through to the paid price
  }

  const cost = B.hint;
  if (cost > shown) return refuse(cost);                          // never charge more than the button said
  // one transaction: record the hint only if the balance covers it, then take the Books only if it was recorded.
  // A double tap finds the hint already recorded, so it records nothing and takes nothing.
  const r = await env.DB.batch(spend(env, u.id, cost, 'hint', ref));
  if (!r[0].meta.changes) {
    if (await owned()) return json({ ok: true, cost: 0, books: await balance(env, u.id) });   // a double tap
    return refuse(cost);
  }
  return json({ ok: true, cost, books: await balance(env, u.id) });
}

// The two statements that spend Books, for env.DB.batch (which runs them as one transaction):
// a ledger row only if the balance covers the price and the thing isn't already bought, then the balance, only if that row went in.
const spend = (env, userId, price, reason, ref) => [
  env.DB.prepare(`INSERT OR IGNORE INTO book_ledger (user_id, delta, reason, ref, created_at)
    SELECT ?, ?, ?, ?, ? WHERE (SELECT books FROM users WHERE id = ?) >= ?`).bind(userId, -price, reason, ref, now(), userId, price),
  env.DB.prepare('UPDATE users SET books = books - ? WHERE id = ? AND changes() > 0').bind(price, userId),
];

// POST /api/outfits/buy { id }  — buy one of Alice's outfits with Books (once; it's yours for good)
export async function buyOutfit({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const { id } = await readJson(request);
  const price = B.outfits[id];
  if (typeof price !== 'number' || price <= 0) return fail('bad_outfit');
  if (await env.DB.prepare("SELECT 1 FROM book_ledger WHERE user_id = ? AND reason = 'outfit' AND ref = ?").bind(u.id, id).first())
    return json({ ok: true, books: await balance(env, u.id) });
  const r = await env.DB.batch(spend(env, u.id, price, 'outfit', id));
  if (!r[0].meta.changes) {
    const books = await balance(env, u.id);
    if (await env.DB.prepare("SELECT 1 FROM book_ledger WHERE user_id = ? AND reason = 'outfit' AND ref = ?").bind(u.id, id).first())
      return json({ ok: true, books });                                                    // a double tap
    return fail('not_enough_books', 402, { message: `You need ${price - books} more Books.`, books, cost: price });
  }
  return json({ ok: true, books: await balance(env, u.id) });
}
