// Leaderboards (today's fall, worldwide or friends) and friends (codes, invite links, requests).
import { json, fail, readJson, sameOrigin, now, serverDay } from './http.js';
import { requireUser, currentUser } from './auth.js';
import { RULES } from './scoring.js';

const pair = (x, y) => (x < y ? [x, y] : [y, x]);
const cleanCode = (c) => String(c || '').toUpperCase().replace(/^BK-?/, '').replace(/[^A-Z0-9]/g, '').slice(0, 6);

async function friendIds(env, userId) {
  const rows = (await env.DB.prepare(
    "SELECT user_a, user_b FROM friends WHERE status = 'accepted' AND (user_a = ? OR user_b = ?)").bind(userId, userId).all()).results;
  return rows.map((r) => (r.user_a === userId ? r.user_b : r.user_a));
}

// GET /api/board?day=N&scope=world|friends  →  top 50, plus your own row and rank
export async function board({ request, env }) {
  const q = new URL(request.url).searchParams;
  const day = parseInt(q.get('day'), 10), scope = q.get('scope') === 'friends' ? 'friends' : 'world';
  const today = serverDay(RULES);
  if (!Number.isInteger(day) || day < 1 || day > today + 1) return fail('bad_day');
  const me = await currentUser(request, env);
  if (scope === 'friends' && !me) return fail('signed_out', 401);

  let filter = '', binds = [day];
  if (scope === 'friends') {
    const ids = [me.id, ...(await friendIds(env, me.id))];
    filter = ` AND r.user_id IN (${ids.map(() => '?').join(',')})`;
    binds = [day, ...ids];
  }
  const base = `FROM results r JOIN users u ON u.id = r.user_id WHERE r.mode = 'daily' AND r.day = ? AND u.nickname IS NOT NULL${filter}`;
  const top = (await env.DB.prepare(
    `SELECT u.nickname, r.miles, r.score, r.user_id = ? AS me ${base} ORDER BY r.miles DESC, r.created_at ASC LIMIT 50`)
    .bind(me ? me.id : '', ...binds).all()).results;
  const total = (await env.DB.prepare(`SELECT COUNT(*) AS n ${base}`).bind(...binds).first()).n;

  let mine = null;
  if (me) {
    const r = await env.DB.prepare("SELECT miles, score, created_at FROM results WHERE user_id = ? AND mode = 'daily' AND day = ?")
      .bind(me.id, day).first();
    if (r) {
      const ahead = (await env.DB.prepare(
        `SELECT COUNT(*) AS n ${base} AND (r.miles > ? OR (r.miles = ? AND r.created_at < ?))`)
        .bind(...binds, r.miles, r.miles, r.created_at).first()).n;
      mine = { rank: ahead + 1, miles: r.miles, score: r.score, nickname: me.nickname };
    }
  }
  return json({ day, scope, total, top: top.map((t, i) => ({ rank: i + 1, nickname: t.nickname, miles: t.miles, score: t.score, me: !!t.me })), mine });
}

// GET /api/friends  →  your code, friends (with today's miles), requests in and out
export async function friends({ request, env }) {
  const u = await requireUser(request, env);
  const day = parseInt(new URL(request.url).searchParams.get('day'), 10);
  const rows = (await env.DB.prepare(
    `SELECT f.status, f.requested_by, o.id, o.nickname, o.friend_code,
            (SELECT miles FROM results r WHERE r.user_id = o.id AND r.mode = 'daily' AND r.day = ?) AS today
     FROM friends f JOIN users o ON o.id = CASE WHEN f.user_a = ? THEN f.user_b ELSE f.user_a END
     WHERE f.user_a = ? OR f.user_b = ? ORDER BY o.nickname COLLATE NOCASE`)
    .bind(Number.isInteger(day) ? day : -1, u.id, u.id, u.id).all()).results;
  const out = { code: u.friend_code, nickname: u.nickname, friends: [], incoming: [], outgoing: [] };
  for (const r of rows) {
    const item = { nickname: r.nickname || '(no name yet)', code: r.friend_code, today: r.today };
    if (r.status === 'accepted') out.friends.push(item);
    else if (r.requested_by === u.id) out.outgoing.push(item);
    else out.incoming.push(item);
  }
  return json(out);
}

// POST /api/friends/add { code }  — send a request, or accept theirs if they already asked you
export async function addFriend({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  if (!u.nickname) return fail('need_nickname', 400, { message: 'Pick a nickname first' });
  const code = cleanCode((await readJson(request)).code);
  if (code.length !== 6) return fail('bad_code', 400, { message: 'That code doesn\u2019t look right' });
  const other = await env.DB.prepare('SELECT id, nickname FROM users WHERE friend_code = ?').bind(code).first();
  if (!other) return fail('no_such_code', 404, { message: 'No player has that code' });
  if (other.id === u.id) return fail('self', 400, { message: 'That\u2019s your own code!' });
  const [a, b] = pair(u.id, other.id);
  const row = await env.DB.prepare('SELECT status, requested_by FROM friends WHERE user_a = ? AND user_b = ?').bind(a, b).first();
  if (row && row.status === 'accepted') return json({ ok: true, status: 'friends', nickname: other.nickname });
  if (row && row.requested_by !== u.id) {
    await env.DB.prepare("UPDATE friends SET status = 'accepted' WHERE user_a = ? AND user_b = ?").bind(a, b).run();
    return json({ ok: true, status: 'friends', nickname: other.nickname });
  }
  if (!row) {
    const pending = (await env.DB.prepare("SELECT COUNT(*) AS n FROM friends WHERE requested_by = ? AND status = 'pending'").bind(u.id).first()).n;
    if (pending >= 50) return fail('too_many', 429, { message: 'Too many requests waiting \u2014 try again later' });
    await env.DB.prepare("INSERT INTO friends (user_a, user_b, requested_by, status, created_at) VALUES (?, ?, ?, 'pending', ?)")
      .bind(a, b, u.id, now()).run();
  }
  return json({ ok: true, status: 'requested', nickname: other.nickname });
}

// POST /api/friends/accept { code }
export async function acceptFriend({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const other = await env.DB.prepare('SELECT id FROM users WHERE friend_code = ?').bind(cleanCode((await readJson(request)).code)).first();
  if (!other) return fail('no_such_code', 404);
  const [a, b] = pair(u.id, other.id);
  const r = await env.DB.prepare("UPDATE friends SET status = 'accepted' WHERE user_a = ? AND user_b = ? AND requested_by = ? AND status = 'pending'")
    .bind(a, b, other.id).run();
  return r.meta.changes ? json({ ok: true }) : fail('no_request', 404);
}

// POST /api/friends/remove { code }  — unfriend, decline, or cancel a request
export async function removeFriend({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  const u = await requireUser(request, env);
  const other = await env.DB.prepare('SELECT id FROM users WHERE friend_code = ?').bind(cleanCode((await readJson(request)).code)).first();
  if (!other) return fail('no_such_code', 404);
  const [a, b] = pair(u.id, other.id);
  await env.DB.prepare('DELETE FROM friends WHERE user_a = ? AND user_b = ?').bind(a, b).run();
  return json({ ok: true });
}
