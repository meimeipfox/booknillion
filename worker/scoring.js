// Re-scoring a fall on the server, with the same rules (js/rules.js) and answer lists the game uses.
import '../js/rules.js';
import { HttpError } from './http.js';
import { lookupBook } from './lookup.js';

export const RULES = globalThis.BK_RULES;

// The prompt pool and answer lists are the site's own static files; read them through the assets binding.
let promptCache = null;
const listCache = new Map();

async function asset(env, request, path) {
  const r = await env.ASSETS.fetch(new Request(new URL(path, request.url)));
  if (!r.ok) throw new HttpError('game_data', 500);
  return r.text();
}

export async function prompts(env, request) {
  if (promptCache) return promptCache;
  const text = await asset(env, request, '/js/prompts.js');
  const start = text.indexOf('['), end = text.lastIndexOf(']');
  promptCache = JSON.parse(text.slice(start, end + 1));
  return promptCache;
}

async function answerList(env, request, id) {
  if (listCache.has(id)) return listCache.get(id);
  const text = await asset(env, request, `/data/answers/${id}.js`);
  const m = text.match(/=\s*("(?:[^"\\]|\\.)*")\s*;?\s*$/);
  if (!m) throw new HttpError('game_data', 500);
  const byName = new Map(RULES.parseList(JSON.parse(m[1])).map((a) => [a.name, a.pct]));
  listCache.set(id, byName);
  return byName;
}

// Was a saved fall played on the set that day has now? (false: on one that was replaced partway through the day)
export async function onCurrentSet(env, request, mode, day, answers) {
  const now = RULES.promptsFor(await prompts(env, request), mode, day);
  return now.every((p, i) => (answers[i] || {}).p === p.id);
}

// answers: [{ p: promptId, name: canonical answer name, or null for "too late", h: true if a hint was used }]
// — exactly the day's seven, in order. hinted: prompt ids the account paid a hint for that day.
// A hinted answer scores no better than the commonest tier (trusting a.h can only lower a score).
export async function scoreFall(env, request, mode, day, answers, hinted = new Set()) {
  if (mode !== 'daily' && mode !== 'sequel') throw new HttpError('bad_mode');
  if (!Number.isInteger(day) || day < 1 || day > 100000) throw new HttpError('bad_day');
  if (!Array.isArray(answers) || answers.length !== 7) throw new HttpError('bad_answers');
  // a day's set can change partway (rules.js REPLACED): a fall counts on whichever whole set it was played on
  const sets = RULES.setsFor(await prompts(env, request), mode, day);
  const expected = sets.find((ps) => ps.every((p, i) => (answers[i] || {}).p === p.id)) || sets[0];
  let miles = 0, score = 0;
  const clean = [], tiers = [];
  for (let i = 0; i < 7; i++) {
    const a = answers[i] || {}, p = expected[i];
    if (a.p !== p.id) throw new HttpError('wrong_prompts');
    let tier = RULES.TIMEOUT;
    const name = a.name == null || a.name === '' || a.name === '\u2014' ? null : String(a.name).slice(0, 300);
    if (name !== null) {
      let pct = (await answerList(env, request, p.id)).get(name);
      // not on the list: a book prompt also takes a real book that fits it (see lookup.js), as rare as Open Library says
      if (pct === undefined && RULES.OPEN[p.id]) {
        const cut = name.lastIndexOf(' \u2014 '), title = cut > 0 ? name.slice(0, cut) : name, author = cut > 0 ? name.slice(cut + 3) : '';
        // the way the game looked it up first (title alone), then with the author
        let r = await lookupBook(p.id, title, '').catch(() => ({ ok: false }));
        if (!(r.ok && r.name === name) && author) r = await lookupBook(p.id, title, author).catch(() => ({ ok: false }));
        if (r.ok && r.name === name) pct = r.pct;
      }
      if (pct === undefined) throw new HttpError('unknown_answer');
      tier = RULES.tierFor(pct);
    }
    const hint = !!a.h || hinted.has(p.id);
    if (hint) tier = RULES.capHinted(tier);
    miles += tier.mi; score += tier.pts;
    clean.push(hint ? { p: p.id, name, h: true } : { p: p.id, name });
    tiers.push(tier.id);
  }
  return { miles, score, answers: clean, tiers, current: expected === sets[0] };
}
