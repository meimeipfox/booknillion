// Books that aren't on a prompt's answer list: is it a real book (Open Library), and does it fit the prompt?
// GET /api/lookup?p=<prompt id>&q=<what the player typed>  →  { ok: true, name, pct } | { ok: false }
// The game asks this when an answer isn't on the list; the server asks it again when it re-scores a fall
// (scoring.js), so a score can't be made up. The rules (which prompts, what fits, how rare) are in js/rules.js.
import '../js/rules.js';
import { json } from './http.js';

const R = globalThis.BK_RULES;
const UA = 'Bookillion/1.0 (https://bookillion.com)';
const FIELDS = 'key,title,author_name,first_publish_year,subject,readinglog_count,edition_count';
const DAY = 86400;
const mem = new Map();          // this Worker's own short memory, on top of Cloudflare's cache

// Open Library's books with exactly this title (and this author, if given), best known first
async function search(title, author, ctx) {
  const u = new URL('https://openlibrary.org/search.json');
  u.searchParams.set('title', title);
  if (author) u.searchParams.set('author', author);
  u.searchParams.set('fields', FIELDS);
  u.searchParams.set('limit', '20');
  const cacheKey = new Request(u.toString());
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  let res = cache && await cache.match(cacheKey);
  if (!res) {
    const r = await fetch(u.toString(), { headers: { 'User-Agent': UA, Accept: 'application/json' }, cf: { cacheTtl: 30 * DAY } });
    if (!r.ok) throw new Error('open_library ' + r.status);
    res = new Response(await r.text(), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${30 * DAY}` } });
    if (cache) { const put = cache.put(cacheKey, res.clone()); if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put; }
  }
  const want = R.normTitle(title);
  const docs = ((await res.json()).docs || []).filter((d) => R.normTitle(d.title) === want);
  return docs.sort((a, b) => (b.readinglog_count || 0) - (a.readinglog_count || 0) || (b.edition_count || 0) - (a.edition_count || 0));
}

// title (and optionally author) → { ok, name: "Title — Author", pct } for a prompt
export async function lookupBook(promptId, title, author, ctx) {
  if (!R.OPEN[promptId]) return { ok: false };
  title = String(title || '').trim().slice(0, 200); author = String(author || '').trim().slice(0, 120);
  if (R.normTitle(title).length < 2) return { ok: false };
  const key = `${promptId}|${R.normTitle(title)}|${R.normTitle(author)}`;
  if (mem.has(key)) return mem.get(key);
  const docs = await search(title, author, ctx);
  const best = docs[0];
  let out = { ok: false };
  // a real, published book: someone has logged it, or it has more than one edition
  if (best && ((best.readinglog_count || 0) >= 1 || (best.edition_count || 0) >= 2)) {
    const by = (best.author_name || [])[0] || '';
    // subjects from every edition-record of this book by the same author (Open Library splits some books in several)
    const same = docs.filter((d) => ((d.author_name || [])[0] || '') === by);
    const book = { title: best.title, year: Math.min(...same.map((d) => d.first_publish_year || 9999)), subjects: same.flatMap((d) => d.subject || []) };
    if (R.openFits(promptId, book)) {
      const logs = same.reduce((s, d) => s + (d.readinglog_count || 0), 0);
      out = { ok: true, name: by ? `${best.title.trim()} \u2014 ${by}` : best.title.trim(), pct: R.offListPct(logs) };
    }
  }
  if (mem.size > 500) mem.clear();
  mem.set(key, out);
  return out;
}

// what the player typed: a title, or "title by author"
export async function onLookup({ request, ctx }) {
  const url = new URL(request.url);
  const p = url.searchParams.get('p') || '', q = (url.searchParams.get('q') || '').trim().slice(0, 240);
  if (!R.OPEN[p] || q.length < 2) return json({ ok: false });
  try {
    let r = await lookupBook(p, q, '', ctx);
    const m = !r.ok && q.match(/^(.+?)\s+by\s+(.+)$/i);
    if (m) r = await lookupBook(p, m[1], m[2], ctx);
    return json(r);
  } catch (e) {
    return json({ ok: false, error: 'lookup_failed' });   // Open Library is down: the game says it couldn't check
  }
}
