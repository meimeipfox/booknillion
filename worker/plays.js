// POST /api/played { mode, day, step: 'start' | 'finish' }  — one more browser played (or finished) that day's fall.
// Only a counter: nothing about the player is stored (see migrations/0005_plays.sql). Count them with:
//   npx wrangler d1 execute bookillion --remote --command "SELECT * FROM plays ORDER BY day DESC LIMIT 14"
import { json, fail, readJson, sameOrigin, serverDay } from './http.js';
import { RULES } from './scoring.js';

export async function played({ request, env }) {
  if (!sameOrigin(request)) return fail('bad_origin', 403);
  if (!env.DB) return json({ ok: false });
  const { mode, day, step } = await readJson(request, 1024);
  const today = serverDay(RULES);
  if (mode !== 'daily' && mode !== 'sequel') return fail('bad_mode');
  if (!Number.isInteger(day) || day < today - 1 || day > today + 1) return fail('bad_day');
  if (step !== 'start' && step !== 'finish') return fail('bad_step');
  const col = step === 'start' ? 'starts' : 'finishes';
  try {
    await env.DB.prepare(`INSERT INTO plays (day, mode, ${col}) VALUES (?, ?, 1) ON CONFLICT (day, mode) DO UPDATE SET ${col} = ${col} + 1`)
      .bind(day, mode).run();
  } catch (e) { return json({ ok: false }); }          // table not made yet: never get in the way of the game
  return json({ ok: true });
}
