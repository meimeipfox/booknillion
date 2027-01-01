// The player's account: profile and stats, nickname, saving falls, importing old falls, deleting everything.
import { json, fail, readJson, sameOrigin, now, serverDay, HttpError } from './http.js';
import { requireUser, currentUser } from './auth.js';
import { RULES, scoreFall, onCurrentSet, prompts } from './scoring.js';
import { awardFall, hintedPrompts, grantStarter } from './books.js';
import { owned } from './purchases.js';

// ---- nicknames: 3–16 letters, numbers or underscores; unique; nothing rude or official-looking
const BLOCK = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'bitch', 'whore', 'slut', 'rape', 'nazi', 'hitler', 'dick', 'cock',
  'pussy', 'porn', 'penis', 'vagina', 'anal', 'cum', 'retard', 'kike', 'spic', 'chink', 'twat', 'wank', 'kkk'];
const RESERVED = ['admin', 'administrator', 'mod', 'moderator', 'bookillion', 'owner', 'support', 'official', 'staff', 'system'];
export function nicknameProblem(n) {
  if (typeof n !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(n)) return 'Use 3\u201316 letters, numbers or _';
  const low = n.toLowerCase().replace(/_/g, '');
  if (RESERVED.includes(low) || BLOCK.some((w) => low.includes(w))) return 'Please pick a different name';
  return null;
}

async function stats(env, userId, today) {
  const rows = (await env.DB.prepare(
    "SELECT day, miles FROM results WHERE user_id = ? AND mode = 'daily' ORDER BY day DESC").bind(userId).all()).results;
  const best = rows.reduce((m, r) => Math.max(m, r.miles), 0);
  let streak = 0;
  if (rows.length && Number.isInteger(today) && rows[0].day >= today - 1) {
    streak = 1;
    for (let i = 1; i < rows.length && rows[i].day === rows[i - 1].day - 1; i++) streak++;
  }
  return { falls: rows.length, best, streak, recent: rows.slice(0, 14) };
}

// A nickname can change once every 7 days; choosing the first one doesn't count.
export const RENAME_EVERY = 7 * 24 * 60 * 60 * 1000;
const nextRename = (u) => (u.nickname && u.nickname_changed_at ? u.nickname_changed_at + RENAME_EVERY : 0);

const publicUser = (u) => ({ nickname: u.nickname, code: u.friend_code, since: u.created_at, books: u.books || 0,
  renameAt: nextRename(u) > now() ? nextRename(u) : 0 });

const booksOf = async (env, id) => ((await env.DB.prepare('SELECT books FROM users WHERE id = ?').bind(id).first()) || {}).books || 0;

// GET /api/me?day=N
export async function me({ request, env }) {
  const u = await currentUser(request, env);
  if (!u) return json({ user: null });
  if (await grantStarter(env, u.id)) u.books = (u.books || 0) + RULES.BOOKS.starter;
  const day = parseInt(new URL(request.url).searchParams.get('day'), 10);
  // the day's falls this account already finished (on any device), so another device shows them instead of a fresh fall
  const played = Number.isInteger(day) ? ((await env.DB.prepare('SELECT mode, day, miles, score, answers FROM results WHERE user_id = ? AND day = ?')
    .bind(u.id, day).all()).results || []).map((r) => ({ ...r, answers: JSON.parse(r.answers) })) : [];
  return json({ user: publicUser(u), stats: await stats(env, u.id, day), owned: await owned(env, u.id), played });
}

// POST /api/me/nickname { nickname }
export async function setNickname({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const { nickname } = await readJson(request);
  const problem = nicknameProblem(nickname);
  if (problem) return fail('bad_nickname', 400, { message: problem });
  if (u.nickname === nickname) return json({ ok: true, nickname, renameAt: nextRename(u) > now() ? nextRename(u) : 0 });
  const wait = nextRename(u) - now();
  if (wait > 0) {
    const days = Math.ceil(wait / 86400000);
    return fail('rename_wait', 429, { message: `You can change your nickname once every 7 days. Try again in ${days === 1 ? '1 day' : days + ' days'}.`, renameAt: nextRename(u) });
  }
  const at = u.nickname ? now() : null;   // the first pick starts no cooldown
  try {
    const r = await env.DB.prepare('UPDATE users SET nickname = ?, nickname_changed_at = COALESCE(?, nickname_changed_at) WHERE id = ? AND (nickname IS NULL OR nickname_changed_at IS NULL OR nickname_changed_at <= ?)')
      .bind(nickname, at, u.id, now() - RENAME_EVERY).run();
    if (!r.meta.changes) return fail('rename_wait', 429, { message: 'You can change your nickname once every 7 days.' });
  } catch (e) {
    if (/UNIQUE/i.test(String(e))) return fail('taken', 409, { message: 'That name is taken' });
    throw e;
  }
  return json({ ok: true, nickname, renameAt: at ? at + RENAME_EVERY : 0 });
}

async function saveFall(env, request, userId, mode, day, answers) {
  const s = await scoreFall(env, request, mode, day, answers, await hintedPrompts(env, userId, mode, day));
  const r = await env.DB.prepare(
    'INSERT OR IGNORE INTO results (user_id, mode, day, miles, score, answers, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(userId, mode, day, s.miles, s.score, JSON.stringify(s.answers), now()).run();
  let saved = r.meta.changes > 0;
  // the day's set was replaced after they finished it: their first fall on the new set takes the old one's place, once
  // (Books for a day's fall are still paid only once: see awardFall)
  if (!saved && s.current && RULES.setsFor(await prompts(env, request), mode, day).length > 1) {
    const old = await env.DB.prepare('SELECT answers FROM results WHERE user_id = ? AND mode = ? AND day = ?').bind(userId, mode, day).first();
    if (old && !(await onCurrentSet(env, request, mode, day, JSON.parse(old.answers)))) {
      const up = await env.DB.prepare('UPDATE results SET miles = ?, score = ?, answers = ?, created_at = ? WHERE user_id = ? AND mode = ? AND day = ? AND answers = ?')
        .bind(s.miles, s.score, JSON.stringify(s.answers), now(), userId, mode, day, old.answers).run();
      saved = up.meta.changes > 0;
    }
  }
  return { ...s, saved, earned: saved ? await awardFall(env, userId, mode, day, s.tiers) : 0 };
}

// POST /api/results { mode, day, answers }  — a fall just played. Only the first fall of each day counts.
export async function submitResult({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const { mode, day, answers } = await readJson(request);
  const today = serverDay(RULES);
  if (!Number.isInteger(day) || day < today - 1 || day > today) return fail('bad_day');
  const s = await saveFall(env, request, u.id, mode, day, answers);
  if (!s.saved) {                                    // already had a fall that day: report the one that counts
    const kept = await env.DB.prepare('SELECT miles, score FROM results WHERE user_id = ? AND mode = ? AND day = ?').bind(u.id, mode, day).first();
    return json({ ok: true, saved: false, miles: kept.miles, score: kept.score, earned: 0, books: await booksOf(env, u.id) });
  }
  return json({ ok: true, saved: true, miles: s.miles, score: s.score, earned: s.earned, books: await booksOf(env, u.id) });
}

// POST /api/results/import { results: [{ mode, day, answers }] }  — falls played on this device before signing in
export async function importResults({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const { results } = await readJson(request, 256 * 1024);
  if (!Array.isArray(results)) return fail('bad_results');
  const today = serverDay(RULES);
  let saved = 0, skipped = 0, earned = 0;
  const list = results.slice(0, 120).sort((a, b) => ((a && a.day) || 0) - ((b && b.day) || 0)); // oldest first, so streak bonuses add up
  for (const r of list) {
    if (!r || !Number.isInteger(r.day) || r.day > today) { skipped++; continue; }
    try { const s = await saveFall(env, request, u.id, r.mode, r.day, r.answers); if (s.saved) { saved++; earned += s.earned; } else skipped++; }
    catch (e) { if (e instanceof HttpError) skipped++; else throw e; }
  }
  return json({ ok: true, saved, skipped, earned });
}

// POST /api/me/delete { confirm: "DELETE" }  — removes the account, its falls, friends and sessions
export async function deleteAccount({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const { confirm } = await readJson(request);
  if (confirm !== 'DELETE') return fail('confirm');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM friends WHERE user_a = ? OR user_b = ?').bind(u.id, u.id),
    env.DB.prepare('DELETE FROM results WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM book_ledger WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM purchases WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id),
  ]);
  return json({ ok: true }, 200, { 'Set-Cookie': 'bk_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
}
