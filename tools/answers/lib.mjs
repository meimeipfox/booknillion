// Shared helpers for building Bookillion's answer lists: polite, cached requests to Wikidata, Wikipedia and Open Library.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const CACHE = path.join(HERE, '.cache');
fs.mkdirSync(CACHE, { recursive: true });

const UA = 'BookillionAnswerBuilder/1.0 (daily book game; offline answer-list builder)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cached(kind, key, fn) {
  const file = path.join(CACHE, kind + '-' + crypto.createHash('sha1').update(key).digest('hex').slice(0, 20) + '.json');
  if (fs.existsSync(file)) return Promise.resolve(JSON.parse(fs.readFileSync(file, 'utf8')));
  return fn().then((v) => { fs.writeFileSync(file, JSON.stringify(v)); return v; });
}

async function getJSON(url, opts = {}, tries = 8) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) } });
      if (r.status === 404) return null;
      if (r.status === 429 || r.status >= 500) {
        const ra = +r.headers.get('retry-after') || 0, wait = Math.max(ra * 1000 + 500, 2000 * (i + 1));
        if (process.env.VERBOSE) console.log(`    (${r.status} ${url.slice(8, 40)}; waiting ${Math.round(wait / 1000)}s)`);
        await sleep(wait); continue;
      }
      if (!r.ok) throw new Error(r.status + ' ' + url.slice(0, 120));
      return await r.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(1500 * (i + 1));
    }
  }
  // never return "nothing found" for a request that never got through: that would be cached as a real zero
  throw new Error('gave up after repeated rate limits: ' + url.slice(0, 120));
}

// Wikidata facts are queried through QLever (University of Freiburg's fast public Wikidata mirror):
// the main query service times out on queries this large.
const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX schema: <http://schema.org/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
`;
let lastSparql = 0;
const ENDPOINTS = { qlever: 'https://qlever.cs.uni-freiburg.de/api/wikidata', wdqs: 'https://query.wikidata.org/sparql' };
// big = true sends the query to QLever (fast on large queries, 10 min of query time per hour); otherwise the main service
export function sparql(query, big = false) {
  return cached('sparql', query, async () => {
    const order = big ? ['qlever', 'wdqs'] : ['wdqs', 'qlever'];
    for (let attempt = 0; attempt < 8; attempt++) {
      const ep = order[attempt % 2 === 0 || attempt > 3 ? 0 : 1];
      const wait = 700 - (Date.now() - lastSparql); if (wait > 0) await sleep(wait);
      lastSparql = Date.now();
      try {
        const ac = new AbortController(), to = setTimeout(() => ac.abort(), 75000);
        const r = await fetch(ENDPOINTS[ep], { method: 'POST', signal: ac.signal, body: new URLSearchParams({ query: PREFIX + query, format: 'json' }),
          headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/sparql-results+json' } });
        clearTimeout(to);
        const text = await r.text();
        if (r.status === 429 && ep === 'qlever') {
          const m = text.match(/retry in (\d+)s/i); const secs = m ? +m[1] + 5 : 120;
          if (secs > 900) throw new Error('QLever budget used up for ' + secs + 's');   // don't stall: try the main service again
          console.log(`  (QLever's hourly query budget is used up; waiting ${secs}s)`);
          await sleep(secs * 1000); attempt--; continue;
        }
        if (!r.ok) throw new Error(ep + ' ' + r.status);
        const j = JSON.parse(text);
        return j.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
      } catch (e) { if (process.env.VERBOSE) console.log(`    (${ep}: ${e.message})`); await sleep(3000); }
    }
    throw new Error('query failed: ' + query.slice(0, 160).replace(/\s+/g, ' '));
  });
}

// total English Wikipedia page views over the last 12 full months
export function pageviews(title) {
  return cached('pv', title, async () => {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), 0), start = new Date(end.getFullYear() - 1, end.getMonth() + 1, 1);
    const f = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}01`;
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/${encodeURIComponent(title.replace(/ /g, '_'))}/monthly/${f(start)}/${f(end).slice(0, 6)}${String(end.getDate())}`;
    const j = await getJSON(url);
    return j ? (j.items || []).reduce((s, i) => s + i.views, 0) : 0;
  });
}

// a typical month of English Wikipedia views over the last 12 full months (the median month, x12 for a year):
// one month of news or bot traffic (Cedric Diggory, "Jocasta (Marvel Comics)") doesn't move it
export function pageviewsSteady(title) {
  return cached('pvm', title, async () => {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), 0), start = new Date(end.getFullYear() - 1, end.getMonth() + 1, 1);
    const f = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}01`;
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/${encodeURIComponent(title.replace(/ /g, '_'))}/monthly/${f(start)}/${f(end).slice(0, 6)}${String(end.getDate())}`;
    const j = await getJSON(url);
    const a = ((j && j.items) || []).map((i) => i.views).sort((x, y) => x - y);
    if (a.length < 3) return null;
    while (a.length < 12) a.unshift(0);
    return a[a.length >> 1] * 12;
  });
}

// how many Open Library readers logged a book (want to read / reading / read), matched by title and author
export function openLibrary(title, author) {
  return cached('ol', title + '|' + author, async () => {
    await sleep(350);
    const q = new URLSearchParams({ title, limit: '5', fields: 'title,author_name,readinglog_count,edition_count' });
    if (author) q.set('author', author);
    const j = await getJSON('https://openlibrary.org/search.json?' + q);
    const docs = (j && j.docs) || [];
    const best = docs.sort((a, b) => (b.readinglog_count || 0) - (a.readinglog_count || 0))[0];
    return best ? { found: true, readers: best.readinglog_count || 0, editions: best.edition_count || 0 } : { found: false, readers: 0, editions: 0 };
  });
}

// run async jobs with limited concurrency
export async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

// find a Wikidata item by its exact English label, optionally requiring a class (e.g. a human who is a writer)
export async function resolve(label, extra = '') {
  const rows = await sparql(`SELECT ?x ?d (COUNT(?sl) AS ?n) WHERE { ?x rdfs:label "${label.replace(/"/g, '\\"')}"@en . ${extra}
    OPTIONAL { ?x schema:description ?d FILTER(LANG(?d)="en") } OPTIONAL { ?sl schema:about ?x } } GROUP BY ?x ?d ORDER BY DESC(?n) LIMIT 3`);
  if (!rows.length) throw new Error('could not resolve ' + label);
  return { id: rows[0].x.split('/').pop(), desc: rows[0].d || '' };
}

// find an entity by name with Wikidata's search, taking the first result whose description fits (e.g. /writer|novelist/)
export function find(name, descRe) {
  return cached('find', name + '|' + descRe, async () => {
    const j = await getJSON('https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&type=item&limit=12&search=' + encodeURIComponent(name));
    const hit = (j.search || []).find((h) => descRe.test(h.description || ''));
    if (!hit) throw new Error(`no match for "${name}" (${descRe})`);
    return { id: hit.id, label: hit.label, desc: hit.description };
  });
}

// an author's books on Open Library, most-read first (one search, up to `limit` works)
export function openLibraryAuthor(name, limit = 300) {
  return cached('olauth', name + '|' + limit, async () => {
    await sleep(400);
    const q = new URLSearchParams({ author: name, sort: 'readinglog', limit: String(limit), fields: 'title,author_name,readinglog_count,edition_count,language,first_publish_year' });
    const j = await getJSON('https://openlibrary.org/search.json?' + q);
    return ((j && j.docs) || []).map((d) => ({ title: d.title, authors: d.author_name || [], readers: d.readinglog_count || 0, editions: d.edition_count || 0, lang: d.language || [], year: d.first_publish_year }));
  });
}

// page views for up to 50 English Wikipedia articles per request (last 60 days, scaled to a year), cached per title
// English Wikipedia views per article for a whole month, from Wikimedia's public pageview dump (no API, no rate limits).
// Made once by tools/answers/pageviews.sh; views on a redirect title count only for that redirect, so a minor character
// whose name redirects to "List of characters" doesn't inherit the list's views.
let dumpViews = null;
function loadDump() {
  if (dumpViews !== null) return dumpViews;
  const dir = path.join(CACHE, 'dump'), f = fs.existsSync(dir) && fs.readdirSync(dir).filter((x) => /^enwiki-\d{6}\.tsv$/.test(x)).sort().pop();
  dumpViews = false;
  if (f) {
    dumpViews = new Map();
    for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { const i = line.lastIndexOf('\t'); if (i > 0) dumpViews.set(line.slice(0, i), +line.slice(i + 1)); }
    console.log(`  (page views from ${f}: ${dumpViews.size} articles)`);
  }
  return dumpViews;
}

export async function pageviewsBatch(titles) {
  const dv = loadDump();
  if (dv) return new Map(titles.map((t) => [t, (dv.get(t.replace(/ /g, '_')) || 0) * 12]));
  const out = new Map(), need = [];
  const file = (t) => path.join(CACHE, 'pvr-' + crypto.createHash('sha1').update(t).digest('hex').slice(0, 20) + '.json');
  for (const t of new Set(titles)) { if (fs.existsSync(file(t))) out.set(t, JSON.parse(fs.readFileSync(file(t), 'utf8'))); else need.push(t); }
  // Wikimedia's pageview service: daily views over the last 60 days, typical day (median) x 365, so a week of news doesn't make an answer look common.
  // redirect=user-only counts the article itself, so a minor character that redirects to "List of characters" gets no views of its own.
  const end = new Date(Date.now() - 2 * 864e5), start = new Date(end - 60 * 864e5);
  const d = (x) => x.toISOString().slice(0, 10).replace(/-/g, '');
  await pool(need, 6, async (t) => {
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/${encodeURIComponent(t.replace(/ /g, '_'))}/daily/${d(start)}/${d(end)}`;
    const j = await getJSON(url);
    const a = ((j && j.items) || []).map((i) => i.views).sort((x, y) => x - y);
    while (a.length < 60) a.unshift(0);   // missing days = no views
    const v = a[a.length >> 1] * 365;
    out.set(t, v); fs.writeFileSync(file(t), JSON.stringify(v));
  });
  return out;
}

// labels, English aliases, sitelink count and English Wikipedia title for many items (50 per request), cached per item
export async function entities(qids) {
  const out = new Map(), need = [];
  for (const q of new Set(qids)) {
    const f = path.join(CACHE, 'ent-' + q + '.json');
    if (fs.existsSync(f)) out.set(q, JSON.parse(fs.readFileSync(f, 'utf8'))); else need.push(q);
  }
  const chunks = []; for (let i = 0; i < need.length; i += 50) chunks.push(need.slice(i, i + 50));
  await pool(chunks, 2, async (chunk) => {
    const q = new URLSearchParams({ action: 'wbgetentities', format: 'json', props: 'labels|aliases|sitelinks', languages: 'en', ids: chunk.join('|') });
    const j = await getJSON('https://www.wikidata.org/w/api.php?' + q);
    for (const id of chunk) {
      const e = j && j.entities && j.entities[id];
      const v = e && !e.missing ? { label: e.labels && e.labels.en ? e.labels.en.value : '', aliases: ((e.aliases && e.aliases.en) || []).map((a) => a.value),
        sl: Object.keys(e.sitelinks || {}).length, enwiki: e.sitelinks && e.sitelinks.enwiki ? e.sitelinks.enwiki.title : null } : null;
      out.set(id, v); fs.writeFileSync(path.join(CACHE, 'ent-' + id + '.json'), JSON.stringify(v));
    }
  });
  return out;
}

// Wikidata's own search (CirrusSearch haswbstatement filters): item ids matching statements, no SPARQL and no hourly query budget.
// expr e.g. 'haswbstatement:"P136=Q1|P136=Q2" -haswbstatement:P629' (the API caps a search at 300 characters)
export function wbsearch(expr) {
  return cached('wbs', expr, async () => {
    const out = [];
    for (let off = 0; off < 3000;) {   // search ranks well-known items (more sitelinks, more links) first
      const q = new URLSearchParams({ action: 'query', list: 'search', format: 'json', srlimit: '500', srprop: '', srnamespace: '0', sroffset: String(off), srsearch: expr });
      const j = await getJSON('https://www.wikidata.org/w/api.php?' + q);
      if (j && j.error && /too busy/i.test(j.error.info)) { await sleep(20000); continue; }   // Wikidata's search asks us to come back later
      if (j && j.error) throw new Error('search: ' + j.error.info);
      out.push(...((j && j.query && j.query.search) || []).map((s) => s.title));
      if (!j || !j.continue) break;
      off = j.continue.sroffset;
    }
    return out;
  });
}

// Where English Wikipedia titles really point: { title -> { to, fragment, missing } }, following redirects (50 per request).
export async function resolveTitles(titles) {
  const out = new Map(), need = [];
  const file = (t) => path.join(CACHE, 'rt-' + crypto.createHash('sha1').update(t).digest('hex').slice(0, 20) + '.json');
  for (const t of new Set(titles)) { if (fs.existsSync(file(t))) out.set(t, JSON.parse(fs.readFileSync(file(t), 'utf8'))); else need.push(t); }
  for (let i = 0; i < need.length; i += 50) {
    const batch = need.slice(i, i + 50);
    const j = await getJSON('https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&titles=' + encodeURIComponent(batch.join('|')));
    const q = (j && j.query) || {}, norm = new Map((q.normalized || []).map((n) => [n.from, n.to]));
    const red = new Map((q.redirects || []).map((r) => [r.from, r]));
    const pages = new Map((q.pages || []).map((p) => [p.title, p]));
    for (const t of batch) {
      const n = norm.get(t) || t, r = red.get(n), to = r ? r.to : n, pg = pages.get(to);
      const v = { to, fragment: r && r.tofragment ? r.tofragment : '', missing: !pg || !!pg.missing || !!pg.invalid };
      out.set(t, v); fs.writeFileSync(file(t), JSON.stringify(v));
    }
  }
  return out;
}

/* ---------------------------------------------------------------- harvesting: categories, list pages and fan wikis
 * Any MediaWiki site works: 'en.wikipedia.org' (api at /w/api.php) or a Fandom wiki like 'roalddahl.fandom.com' (/api.php). */
const apiOf = (host) => `https://${host}${host.endsWith('wikipedia.org') ? '/w' : ''}/api.php`;
async function mw(host, params) {
  const out = [];
  let cont = {};
  for (let i = 0; i < 200; i++) {
    const q = new URLSearchParams({ format: 'json', formatversion: '2', ...params, ...cont });
    const j = await getJSON(apiOf(host) + '?' + q);
    if (!j) break;
    out.push(j);
    if (!j.continue) break;
    cont = j.continue;
  }
  return out;
}

// every article in a category, down `depth` levels of subcategories (skipping subcategories that match `skip`)
export function wikiCategory(host, cat, depth = 0, skip = null) {
  return cached('cat', `${host}|${cat}|${depth}|${skip}`, async () => {
    const pages = new Set(), seen = new Set();
    const walk = async (c, d) => {
      if (seen.has(c)) return; seen.add(c);
      for (const j of await mw(host, { action: 'query', list: 'categorymembers', cmtitle: 'Category:' + c, cmlimit: '500', cmtype: 'page|subcat' })) {
        for (const m of (j.query && j.query.categorymembers) || []) {
          if (m.ns === 0) pages.add(m.title);
          else if (m.ns === 14 && d > 0) { const sub = m.title.replace(/^Category:/, ''); if (!(skip && new RegExp(skip, 'i').test(sub))) await walk(sub, d - 1); }
        }
      }
    };
    await walk(cat, depth);
    return [...pages];
  });
}

// the articles a page links to (a "List of …" page), optionally only from some of its sections (by heading)
export function wikiLinks(host, page, sections = null) {
  return cached('links', `${host}|${page}|${sections}`, async () => {
    if (!sections) {
      const out = [];
      for (const j of await mw(host, { action: 'query', prop: 'links', titles: page, plnamespace: '0', pllimit: '500' }))
        for (const p of (j.query && j.query.pages) || []) for (const l of p.links || []) out.push(l.title);
      return out;
    }
    const [toc] = await mw(host, { action: 'parse', page, prop: 'sections' });
    const re = new RegExp(sections, 'i'), idx = ((toc && toc.parse && toc.parse.sections) || []).filter((s) => re.test(s.line)).map((s) => s.index);
    const out = [];
    for (const i of idx) { const [j] = await mw(host, { action: 'parse', page, prop: 'links', section: String(i) });
      for (const l of (j && j.parse && j.parse.links) || []) if (l.ns === 0 && l.exists !== false) out.push(l.title); }
    return out;
  });
}

// the other names that redirect to each title (50 per request): { title -> [aliases] }
export async function wikiRedirects(host, titles) {
  const out = new Map(), need = [];
  const file = (t) => path.join(CACHE, 'rd2-' + crypto.createHash('sha1').update(host + '|' + t).digest('hex').slice(0, 20) + '.json');
  for (const t of new Set(titles)) { if (fs.existsSync(file(t))) out.set(t, JSON.parse(fs.readFileSync(file(t), 'utf8'))); else need.push(t); }
  const chunks = []; for (let i = 0; i < need.length; i += 50) chunks.push(need.slice(i, i + 50));
  await pool(chunks, 3, async (batch) => {
    const got = new Map(batch.map((t) => [t, []]));
    for (const j of await mw(host, { action: 'query', prop: 'redirects', titles: batch.join('|'), rdlimit: '500', rdnamespace: '0', redirects: '1' })) {
      const q = j.query || {}, back = new Map();
      for (const n of q.normalized || []) back.set(n.to, n.from);
      // a title that is itself a redirect ("Hopper (A Bug's Life)" -> "A Bug's Life") gets no aliases: the target's
      // other names (Flik, Dot…) belong to something else
      const isRedirect = new Set((q.redirects || []).map((r) => back.get(r.from) || r.from));
      for (const p of q.pages || []) { const t = got.has(p.title) ? p.title : null; if (t && !isRedirect.has(t)) got.get(t).push(...(p.redirects || []).map((r) => r.title)); }
    }
    for (const [t, v] of got) { out.set(t, v); fs.writeFileSync(file(t), JSON.stringify(v)); }
  });
  return out;
}

// Every other name for each English Wikipedia page, for hand-picked answers (which come with none of their own):
// { title -> { redirects: [names], wikidata: [names] } }, 50 titles per request, cached. Only redirects to the whole page
// count: one to a section ("Rosaline" -> "Romeo and Juliet#Characters") names something else. A title that is itself a
// redirect gets nothing, because its target is something else too.
export async function otherNames(titles) {
  const out = new Map(), need = [];
  const file = (t) => path.join(CACHE, 'on-' + crypto.createHash('sha1').update(t).digest('hex').slice(0, 20) + '.json');
  for (const t of new Set(titles)) { if (fs.existsSync(file(t))) out.set(t, JSON.parse(fs.readFileSync(file(t), 'utf8'))); else need.push(t); }
  const chunks = []; for (let i = 0; i < need.length; i += 50) chunks.push(need.slice(i, i + 50));
  await pool(chunks, 2, async (batch) => {
    const got = new Map(batch.map((t) => [t, { redirects: [], wikidata: [] }]));
    const back = new Map(), isRedirect = new Set();
    for (const j of await mw(WP_HOST, { action: 'query', prop: 'redirects', titles: batch.join('|'), rdlimit: '500', rdnamespace: '0', rdprop: 'title|fragment', redirects: '1' })) {
      const q = j.query || {};
      for (const n of q.normalized || []) back.set(n.to, n.from);
      for (const r of q.redirects || []) isRedirect.add(back.get(r.from) || r.from);
      for (const p of q.pages || []) {
        const t = got.has(p.title) ? p.title : back.get(p.title);
        if (got.has(t) && !isRedirect.has(t)) got.get(t).redirects.push(...(p.redirects || []).filter((r) => !r.fragment).map((r) => r.title));
      }
    }
    const q = new URLSearchParams({ action: 'wbgetentities', format: 'json', sites: 'enwiki', titles: batch.filter((t) => !isRedirect.has(t)).join('|'), props: 'aliases|sitelinks', languages: 'en', sitefilter: 'enwiki' });
    const j = q.get('titles') ? await getJSON('https://www.wikidata.org/w/api.php?' + q) : null;
    for (const e of Object.values((j && j.entities) || {})) {
      if (!e || e.missing !== undefined || !e.sitelinks || !e.sitelinks.enwiki) continue;
      const st = e.sitelinks.enwiki.title, t = got.has(st) ? st : back.get(st);
      if (got.has(t)) got.get(t).wikidata.push(...((e.aliases && e.aliases.en) || []).map((a) => a.value));
    }
    for (const [t, v] of got) { out.set(t, v); fs.writeFileSync(file(t), JSON.stringify(v)); }
  });
  return out;
}
const WP_HOST = 'en.wikipedia.org';

// how long each page is, in bytes (50 per request): on a fan wiki, main characters have long pages and walk-ons stubs
export async function wikiLengths(host, titles) {
  const out = new Map(), need = [];
  const file = (t) => path.join(CACHE, 'len-' + crypto.createHash('sha1').update(host + '|' + t).digest('hex').slice(0, 20) + '.json');
  for (const t of new Set(titles)) { if (fs.existsSync(file(t))) out.set(t, JSON.parse(fs.readFileSync(file(t), 'utf8'))); else need.push(t); }
  const chunks = []; for (let i = 0; i < need.length; i += 50) chunks.push(need.slice(i, i + 50));
  await pool(chunks, 3, async (batch) => {
    const got = new Map(batch.map((t) => [t, 0]));
    for (const j of await mw(host, { action: 'query', prop: 'info', titles: batch.join('|') })) {
      const back = new Map(((j.query && j.query.normalized) || []).map((n) => [n.to, n.from]));
      for (const p of (j.query && j.query.pages) || []) { const t = got.has(p.title) ? p.title : back.get(p.title); if (got.has(t)) got.set(t, p.length || 0); }
    }
    for (const [t, v] of got) { out.set(t, v); fs.writeFileSync(file(t), JSON.stringify(v)); }
  });
  return out;
}

// What Wikidata says each English Wikipedia title is about (50 titles per request, no query-service budget):
// { title -> { qid, classes: [instance-of QIDs] } }, or nothing for a title with no item (a redirect, say)
export async function wikidataByTitle(titles) {
  const out = new Map(), need = [];
  const file = (t) => path.join(CACHE, 'wdt-' + crypto.createHash('sha1').update(t).digest('hex').slice(0, 20) + '.json');
  for (const t of new Set(titles)) { if (fs.existsSync(file(t))) { const v = JSON.parse(fs.readFileSync(file(t), 'utf8')); if (v) out.set(t, v); } else need.push(t); }
  const chunks = []; for (let i = 0; i < need.length; i += 50) chunks.push(need.slice(i, i + 50));
  await pool(chunks, 2, async (batch) => {
    const q = new URLSearchParams({ action: 'wbgetentities', format: 'json', sites: 'enwiki', titles: batch.join('|'), props: 'claims|sitelinks', sitefilter: 'enwiki' });
    const j = await getJSON('https://www.wikidata.org/w/api.php?' + q);
    const got = new Map();
    for (const [id, e] of Object.entries((j && j.entities) || {})) {
      if (!e || e.missing !== undefined || !e.sitelinks || !e.sitelinks.enwiki) continue;
      const classes = ((e.claims && e.claims.P31) || []).map((c) => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value.id).filter(Boolean);
      got.set(e.sitelinks.enwiki.title, { qid: id, classes });
    }
    for (const t of batch) { const v = got.get(t) || got.get(t.charAt(0).toUpperCase() + t.slice(1)) || null; if (v) out.set(t, v); fs.writeFileSync(file(t), JSON.stringify(v)); }
  });
  return out;
}
