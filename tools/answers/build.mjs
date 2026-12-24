// Builds Bookillion's answer lists from Wikidata (facts), Wikipedia page views and Open Library reading logs (popularity).
// Usage: node tools/answers/build.mjs [prompt-id ...]
// Output: data/answers/<id>.js (one per prompt), js/prompts.js (the prompt pool), tools/answers/report.md (for review)
import fs from 'node:fs';
import path from 'node:path';
import { wikidataByTitle, sparql, pageviewsBatch, openLibrary, openLibraryAuthor, pool, pageviewsSteady, find, entities, wbsearch, resolveTitles, otherNames } from './lib.mjs';
import { PROMPTS, DESC } from './spec.mjs';
import { HAND } from './hand.mjs';
import { harvest, JUNK as NOT_ANSWER, ALIAS_JUNK, NOT_ALIAS, FICTIONAL_ONLY, OFF, RENAME, HUMAN, WORK, PEOPLE_OK, WORKS_OK } from './harvest.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'data/answers');
fs.mkdirSync(OUT, { recursive: true });

// Wikidata classes, checked by hand against their descriptions
const CLASS = {
  "children's writer": 'Q4853732', poet: 'Q49757', playwright: 'Q214917', novelist: 'Q6625963', 'science fiction writer': 'Q18844224',
  'fairy tale': 'Q699', poem: 'Q5185279', 'graphic novel': 'Q725377', 'picture book': 'Q254554', 'book series': 'Q277759',
  'young adult literature': 'Q1233720', 'dystopian fiction': 'Q15062348', 'science fiction': 'Q24925', fantasy: 'Q132311',
  'horror literature': 'Q193606', 'horror fiction': 'Q16575965', 'romance novel': 'Q858330', 'detective fiction': 'Q186424',
  'crime novel': 'Q208505', 'Gothic fiction': 'Q20669641', 'historical novel': 'Q192239', 'war novel': 'Q908667', thriller: 'Q182015',
  memoir: 'Q112983', autobiography: 'Q4184', 'fictional dog': 'Q15720625', 'fictional cat': 'Q27120684', 'fictional detective': 'Q3656924',
  'fictional robot': 'Q18327510', 'fictional horse': 'Q2962925', 'fictional bear': 'Q27132946', 'fictional location': 'Q3895768',
  'fictional school': 'Q89375447', wizard: 'Q148401', 'Newbery Medal': 'Q622813', 'Booker Prize': 'Q160082',
  'Pulitzer Prize for Fiction': 'Q833633', 'Caldecott Medal': 'Q1026417', 'Nobel Prize in Literature': 'Q37922', 'Hugo Award for Best Novel': 'Q255032',
};
const BOOK_T = 'wd:Q8261 wd:Q7725634 wd:Q571 wd:Q47461344 wd:Q277759 wd:Q149537 wd:Q254554 wd:Q725377 wd:Q1279564';
const NOT_EDITION = 'FILTER NOT EXISTS { ?item wdt:P629 ?ed }';

/* ---------------------------------------------------------------- queries */
// wrap an inner pattern that binds ?item: label, enwiki article, sitelinks, English aliases, an author's name
function wrap(inner, { needArticle = true, author = false } = {}) {
  return { q: `SELECT DISTINCT ?item WHERE { ${inner} }`, needArticle, author };
}
const wrapQ = (w) => ({ q: w.q, needArticle: w.needArticle, withAuthor: w.author });
const ids = (xs) => xs.map((x) => 'wd:' + x).join(' ');
// every subclass of some classes/genres, fetched in a small query of its own: walking the tree inside a big query is what times out
async function subList(qids) {
  const rows = await sparql(`SELECT DISTINCT ?c WHERE { VALUES ?top { ${ids(qids)} } ?c wdt:P279* ?top }`);
  return [...new Set([...qids, ...rows.map((r) => r.c.split('/').pop())])].filter((q) => /^Q\d+$/.test(q));
}
const subs = async (qids) => ids(await subList(qids));
// Wikidata search expressions: "prop is one of vals" split into pieces that fit the search box (300 characters) next to `rest`
function searches(prop, vals, rest) {
  const out = []; let cur = [];
  const expr = (xs) => `haswbstatement:"${xs.map((v) => prop + '=' + v).join('|')}" ${rest}`.trim();
  for (const v of vals) { if (cur.length && expr([...cur, v]).length > 295) { out.push(expr(cur)); cur = []; } cur.push(v); }
  if (cur.length) out.push(expr(cur));
  return out;
}
const BOOK_S = 'haswbstatement:"P31=Q7725634|P31=Q8261|P31=Q571|P31=Q47461344|P31=Q277759|P31=Q149537|P31=Q254554|P31=Q725377"';

async function authorIds(names) {
  const out = [];
  for (const n of names) { const r = await find(n, DESC.author); out.push(r); }
  return out;
}

async function queryFor(p) {
  const s = p.src;
  switch (s.type) {
    case 'works': {
      const au = await authorIds([...s.authors, ...(s.also || [])]);
      p.resolved = au.map((x) => `${x.label} = ${x.id} (${x.desc})`);
      const kind = s.plays ? '?item wdt:P31/wdt:P279* wd:Q25379 .'
        : 'FILTER NOT EXISTS { ?item wdt:P31 ?bad . VALUES ?bad { wd:Q13442814 wd:Q3331189 wd:Q1980247 wd:Q191067 wd:Q18918145 } }';  // not articles, editions, chapters, essays…
      return { ...wrapQ(wrap(`VALUES ?a { ${ids(au.map((x) => x.id))} } ?item wdt:P50 ?a . ${kind} ${NOT_EDITION}`)), book: true, minPop: 0 };
    }
    case 'chars': {
      const parts = [];
      if (s.series) { const r = await find(s.series, DESC.series); p.resolved = [`series ${r.label} = ${r.id} (${r.desc})`]; parts.push(`{ ?w (wdt:P179|wdt:P361)* wd:${r.id} . ?item wdt:P1441 ?w }`); }
      if (s.author) { const [r] = await authorIds([s.author]); (p.resolved ||= []).push(`author ${r.label} = ${r.id} (${r.desc})`); parts.push(`{ ?w wdt:P50 wd:${r.id} . ?item wdt:P1441 ?w }`); }
      if (s.universe) { const r = await find(s.universe, DESC.universe); p.resolved.push(`universe ${r.label} = ${r.id} (${r.desc})`); parts.push(`{ ?item wdt:P1080 wd:${r.id} }`); }
      return { ...wrapQ(wrap(`${parts.join(' UNION ')} ?item wdt:P31/wdt:P279* wd:Q95074 . FILTER NOT EXISTS { ?item wdt:P31 wd:Q5 }`, { needArticle: false })), minPop: 0 };
    }
    case 'people':
      return { ...wrapQ(wrap(`VALUES ?o { ${ids(s.occupations.map((o) => CLASS[o]))} } ?item wdt:P106 ?o ; wdt:P31 wd:Q5 . ${s.minSl ? `?item wikibase:sitelinks ?s0 . FILTER(?s0 >= ${s.minSl})` : ''}`)), minPop: s.minPop, byWorks: s.works || '' };
    case 'kidsAuth': {
      // wrote 2+ children's books. Wikidata's "children's writer" label alone isn't trusted: it's on Dickens, Charles III, Colleen Hoover…
      const kids = `{ VALUES ?g { wd:Q131539 wd:Q8275050 wd:Q21615367 wd:Q254554 wd:Q56451354 } ?w wdt:P136 ?g } UNION { VALUES ?k { wd:Q254554 wd:Q8275050 wd:Q21615367 } ?w wdt:P31 ?k }`;
      return { ...wrapQ(wrap(`{ SELECT ?item (COUNT(DISTINCT ?w) AS ?c) WHERE { ${kids} ?w wdt:P50 ?item . ?item wdt:P31 wd:Q5 } GROUP BY ?item }
        FILTER(?c >= 2)`)), minPop: s.minPop, extra: s.include || [], byWorks: kids };
    }
    case 'genreAuth': {
      const g = await subs([s.genre, ...(s.also || [])].map((x) => CLASS[x]));
      return { ...wrapQ(wrap(`{ SELECT ?item (COUNT(DISTINCT ?w) AS ?c) WHERE { VALUES ?g { ${g} } ?w wdt:P136 ?g ; wdt:P50 ?item . ?item wdt:P31 wd:Q5 } GROUP BY ?item HAVING (?c >= ${s.min}) }`)), minPop: s.minPop, byWorks: `VALUES ?g { ${g} } ?w wdt:P136 ?g .` };
    }
    case 'genre': {
      const g = await subList([s.genre, ...(s.also || [])].map((x) => CLASS[x]));
      return { search: searches('P136', g, BOOK_S + ' -haswbstatement:P629'), book: true, minPop: s.minPop };
    }
    case 'award':
      return s.people
        ? { ...wrapQ(wrap(`?item wdt:P166 wd:${CLASS[s.award]} ; wdt:P31 wd:Q5 .`)), minPop: 0 }
        : { search: [`haswbstatement:P166=${CLASS[s.award]} -haswbstatement:P31=Q5`], book: true, minPop: 0 };
    case 'adapted': {
      const film = s.to === 'tv' ? 'VALUES ?ft { wd:Q5398426 wd:Q1259759 } ?f wdt:P31 ?ft .'
        : s.to === 'animated' ? '{ VALUES ?ft { wd:Q29168811 wd:Q202866 } ?f wdt:P31 ?ft . } UNION { ?f wdt:P136 wd:Q202866 ; wdt:P31 wd:Q11424 . }'
        : 'VALUES ?ft { wd:Q11424 wd:Q24869 wd:Q29168811 wd:Q506240 } ?f wdt:P31 ?ft .';
      return { ...wrapQ(wrap(`${film} ?f wdt:P144 ?item . VALUES ?t { ${BOOK_T} } ?item wdt:P31 ?t . ${NOT_EDITION}`, { author: true })), book: true, minPop: s.minPop };
    }
    case 'inst': {
      const cl = await subList(s.classes.map((x) => CLASS[x]));
      // a kind of book (picture book, fairy tale…) is often recorded as the genre of a "literary work" instead: search both
      const srch = searches('P31', cl, '-haswbstatement:P31=Q5 -haswbstatement:P629');
      if (!s.fiction && !s.typeOnly) srch.push(...searches('P136', cl, BOOK_S + ' -haswbstatement:P629'));
      return { search: srch, needArticle: !s.fiction, book: !s.fiction, minPop: s.minPop || 0 };
    }
    case 'places':
      return { ...wrapQ(wrap(`VALUES ?c { ${await subs(['Q3895768'])} } ?item wdt:P31 ?c ; wdt:P1441 ?w . VALUES ?t { ${BOOK_T} } ?w wdt:P31 ?t .`)), minPop: s.minPop };
    case 'title': case 'before':
      return { corpus: true, minPop: s.minPop };
    case 'fixed':
      return { fixed: s.titles || [], items: s.items, book: !!s.book && !s.items, minPop: 0 };
  }
  throw new Error('unknown source ' + s.type);
}

// well-known books, for the title and "published before" prompts (fetched once per book type)
let corpusCache = null;
async function corpus() {
  if (corpusCache) return corpusCache;
  const rows = [];
  for (const t of ['Q8261', 'Q7725634', 'Q571', 'Q277759', 'Q254554', 'Q149537', 'Q47461344']) {
    rows.push(...await sparql(`SELECT ?item ?itemLabel ?sl (MIN(YEAR(?d)) AS ?year) WHERE {
      ?item wdt:P31 wd:${t} ; wikibase:sitelinks ?sl . FILTER(?sl >= 5)
      OPTIONAL { ?item wdt:P577 ?d }
      ?item rdfs:label ?itemLabel FILTER(LANG(?itemLabel) = "en")
    } GROUP BY ?item ?itemLabel ?sl`, true));
  }
  const seen = new Set();
  corpusCache = rows.filter((r) => !seen.has(r.item) && seen.add(r.item));
  return corpusCache;
}

/* ---------------------------------------------------------------- Open Library bibliographies */
const SMALL = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'of', 'in', 'on', 'to', 'for', 'with', 'at', 'by', 'from', 'as', 'into', 'nor']);
const titleCase = (t) => /[A-Z].*\s[a-z]{4,}/.test(t) || t === t.toLowerCase()
  ? t.split(' ').map((w, i) => (i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ') : t;
const JUNK = /box(ed)? ?set|\bset\b|collection|bundle|omnibus|books? \d|\d ?books|summary|study guide|sparknotes|cliffs ?notes|coloring|colouring|journal|calendar|cookbook|unauthori[sz]ed|edition\)|\(.*edition|spanish|french|german|italian|\/| & |, and |\btrilogy\b.*\b(set|collection)|complete works|selected|works of|anthology|treasury|sampler|activity|sticker|audio|cd\b|\bvol(ume)?s? \d+ ?- ?\d+/i;
const LATIN = /^[\u0000-\u024F\u2010-\u201F\s]+$/;
async function olWorks(authors) {
  const out = [], want = new Set(authors.map(norm));
  for (const a of authors) {
    for (const d of await openLibraryAuthor(a)) {
      if (!d.title || !want.has(norm(d.authors[0] || '')) || d.readers < 15 || JUNK.test(d.title) || !LATIN.test(d.title) || d.title.length > 70) continue;
      if (d.lang.length && !d.lang.includes('eng')) continue;
      out.push({ qid: null, name: titleCase(d.title.replace(/\s*[:(].*$/, '').trim()), article: null, sl: 0, author: a, aliases: [], ol: { found: true, readers: d.readers, editions: d.editions } });
    }
  }
  return out;
}

/* ---------------------------------------------------------------- names & aliases */
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/&/g, ' and ').replace(/['\u2019`".]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(the|a|an) /, '');
const BAD_LABEL = /^(Q\d+|List of|Bibliography|Category:|Template:|.*\bbibliography\b|.*\b(filmography|discography)\b)/i;
const clean = (l) => l.replace(/\s*\((novel|book|play|poem|short story|story|novella|character|series|book series|novel series|fairy tale)\)\s*$/i, '').trim();
const STOP = new Set(['the', 'mr', 'mrs', 'miss', 'ms', 'dr', 'sir', 'lady', 'lord', 'king', 'queen', 'prince', 'princess', 'little', 'big', 'old', 'young', 'great', 'saint', 'captain', 'uncle', 'aunt', 'professor', 'doctor', 'baby', 'father', 'mother', 'brother', 'sister', 'and', 'of', 'van', 'von', 'de', 'la', 'le']);

function aliasesFor(e, kind) {
  const out = new Set([e.name]);
  for (const al of e.aliases) if (al.length >= 3 && al.length <= 80 && (!/^\d+$/.test(al) || (e.forced && e.forced.has(norm(al)))) && !/[()]/.test(al)) out.add(al);   // "1984" only when set by hand
  const sub = e.name.split(/:\s| \u2013 | \u2014 | - /)[0]; if (sub.length >= 4) out.add(sub);
  if (kind === 'person' || kind === 'char') {
    const toks = e.name.replace(/\s*\(.*\)\s*$/, '').split(/\s+/);
    if (toks.length >= 2) {
      const last = toks[toks.length - 1], first = toks[0];
      if (last.length >= 4 && !STOP.has(last.toLowerCase())) out.add('#' + last);       // '#' = only if unique in the list
      if (kind === 'char' && first.length >= 4 && !STOP.has(first.toLowerCase())) out.add('#' + first);
      out.add(e.name.replace(/\b([A-Z])\.\s*/g, '$1'));                                  // J. K. Rowling -> JK Rowling
    }
  }
  return [...out];
}

/* ---------------------------------------------------------------- other names for hand-picked answers */
// Hand-picked answers come with no other names, so a player who types "Romeo & Juilet" or "Hogwards" misses. Wikipedia's
// redirects and Wikidata's aliases are full of the spellings people really use ("A Midnight Summer's Dream"), but also of
// other things that point at the same page: characters ("Hermia and Helena" -> the play), quotes, and different answers
// (Wikidata calls Zeus "Jupiter"). So a fetched name is kept only when it plainly is the same name: a near spelling, the
// name with words added ("The Tragedy of Macbeth"), or the name's own words ("Professor Snape"); never another answer's name.
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 8) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const LIGHT = new Set(['tragedy', 'tragedie', 'play', 'shakespeare', 'shakespeares', 's', 'character', 'novel', 'book', 'story', 'tale', 'film', 'god', 'goddess']);
function sameName(name, alias) {
  const n = norm(name.replace(/\s*\([^)]*\)\s*$/, '')), a = norm(alias);
  if (!n || a.length < 3 || a === n || /[^\x00-\x7f]/.test(alias.normalize('NFD').replace(/[\u0300-\u036f\u2019\u2018\u201c\u201d\u2013\u2014]/g, ''))) return false;
  const sq = (x) => x.replace(/ /g, '');
  const L = Math.max(sq(a).length, sq(n).length);
  if (lev(sq(a), sq(n)) <= (L <= 6 ? 1 : Math.max(2, Math.floor(0.3 * L)))) return true;                       // a spelling
  if ((' ' + a + ' ').includes(' ' + n + ' ')) return true;                                                     // words added
  const nt = new Set(n.split(' ')), at = a.split(' ').filter((w) => !STOP.has(w) && !LIGHT.has(w));
  return at.length > 0 && at.every((w) => nt.has(w));                                                         // its own words
}
async function addOtherNames(p, es) {
  const mine = es.filter((e) => e.picked && e.article && !e.redirectViews && !e.fragment && !e.borrowed);
  if (!mine.length) return;
  const got = await otherNames(mine.map((e) => e.article));
  const names = new Set(es.map((e) => norm(e.name)));
  let n = 0;
  for (const e of mine) {
    const v = got.get(e.article); if (!v) continue;
    const have = new Set([e.name, ...e.aliases].map(norm));
    for (const raw of [...v.redirects, ...v.wikidata]) {
      const al = raw.replace(/\s*\([^)]*\)\s*$/, '').replace(/\.$/, '').trim(), k = norm(al);
      if (!k || have.has(k) || names.has(k) || al.length > 60 || NOT_ANSWER.test(al) || !sameName(e.name, al)) continue;
      have.add(k); e.aliases.push(al); (e.fetched ||= new Set()).add(k); n++;
    }
  }
  if (n) p.otherNames = n;
}

/* ---------------------------------------------------------------- popularity -> share */
// share of players we'd expect to give each answer: popularity^k, normalised, with k chosen so the top answer gets ~top%
function shares(pops, top) {
  const lp = pops.map((v) => Math.log(Math.max(v, 1)));
  const share = (k) => { const m = Math.max(...lp); const w = lp.map((x) => Math.exp(k * (x - m))); const s = w.reduce((a, b) => a + b, 0); return w.map((x) => (100 * x) / s); };
  let lo = 0.2, hi = 4;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (Math.max(...share(mid)) < top) lo = mid; else hi = mid; }
  return share((lo + hi) / 2);
}

/* ---------------------------------------------------------------- authors of book items (for Open Library lookups) */
async function bookAuthors(qids) {
  const out = new Map();
  for (let i = 0; i < qids.length; i += 200) {
    const rows = await sparql(`SELECT ?item (SAMPLE(?auL) AS ?author) WHERE { VALUES ?item { ${ids(qids.slice(i, i + 200))} } ?item wdt:P50 ?au . ?au rdfs:label ?auL FILTER(LANG(?auL) = "en") } GROUP BY ?item`);
    for (const r of rows) out.set(r.item.split('/').pop(), r.author);
  }
  return out;
}

// which English Wikipedia titles are about something fictional (a character, a fictional place or object…)
// (and, in `known`, which titles Wikidata has an item for at all: a redirect to a list of characters has none).
// An item is fictional when one of its classes is: by the class's English label ("fictional human", "literary
// character", "Marvel Comics character"…), so no query-service budget is spent walking the class tree.
const FICTION_LABEL = /fictional|character|fictitious|superhero|supervillain|alien race|in-universe/i;
async function fictionalTitles(titles, withKnown = false) {
  const out = new Set(), known = new Set();
  const items = await wikidataByTitle(titles);
  const classIds = [...new Set([...items.values()].flatMap((v) => v.classes))];
  const cls = await entities(classIds);
  for (const [t, v] of items) {
    known.add(t);
    if (v.classes.some((c) => { const e = cls.get(c); return e && FICTION_LABEL.test(e.label || ''); })) out.add(t);
  }
  return withKnown ? { fictional: out, known } : out;
}

/* ---------------------------------------------------------------- build one prompt */
async function build(p) {
  const t0 = Date.now(), T = (m) => process.env.VERBOSE && console.log(`    ${((Date.now() - t0) / 1000).toFixed(1)}s ${m}`);
  const plan = await queryFor(p); T('plan');
  let qids;
  if (plan.fixed) qids = [];
  else if (plan.search) { qids = []; for (const x of plan.search) qids.push(...await wbsearch(x)); T(plan.search.length + ' searches'); }
  else if (plan.corpus) {
    const all = await corpus(), s = p.src;
    const hit = s.type === 'title' ? all.filter((r) => new RegExp(s.re, 'i').test(clean(r.itemLabel))) : all.filter((r) => r.year && +r.year < s.year && +r.year > 1000);
    qids = hit.map((r) => r.item.split('/').pop()); plan.book = true;
  } else qids = (await sparql(plan.q, ['people', 'genreAuth', 'kidsAuth', 'genre', 'inst', 'places', 'award', 'adapted'].includes(p.src.type))).map((r) => r.item.split('/').pop());
  if (plan.extra) for (const n of plan.extra) { const r = await find(n, DESC.author); qids.push(r.id); (p.resolved ||= []).push(`added ${r.label} = ${r.id} (${r.desc})`); }
  qids = [...new Set(qids)].filter((q) => /^Q\d+$/.test(q));
  T(qids.length + ' ids'); const ent = await entities(qids); T('entities');
  const needArticle = plan.corpus ? true : plan.needArticle !== false;
  let es = qids.map((q) => [q, ent.get(q)]).filter(([, v]) => v && v.label && !BAD_LABEL.test(v.label) && (!needArticle || v.enwiki) && !(v.enwiki && BAD_LABEL.test(v.enwiki)))
    .map(([q, v]) => ({ qid: q, name: clean(v.label), article: v.enwiki, sl: v.sl, author: '', aliases: v.aliases }));
  if (plan.fixed) es = plan.fixed.map((t) => ({ picked: true, qid: null, name: clean(t), article: t, sl: 0, author: p.src.author || '', aliases: [...((p.src.aliases || {})[t] || [])] }));
  // hand-picked answers: { t: Wikipedia title, a: [other names] }. The shown name drops a "(disambiguation)" tail.
  if (plan.items) {
    const rt = await resolveTitles(plan.items.map((it) => it.t));
    es = [];
    for (const it of plan.items) {
      const r = rt.get(it.t);
      if (!r || r.missing) { (p.dropped ||= []).push(it.t); continue; }
      // n: the shown name, when the answer has no page of its own and borrows one for its views (a minor character -> the book)
      const name = it.n || it.t.replace(/\s*\([^)]*\)\s*$/, '').trim();
      // a redirect counts its own views, not its target's: "Ursula" -> "The Little Mermaid#Characters", "Copper" -> the film
      es.push({ picked: true, qid: null, name, title: it.t, target: r.to, fragment: r.fragment, article: r.to !== it.t ? it.t : r.to, redirectViews: r.to !== it.t, w: +it.w || 1, sl: 0, author: '', aliases: (it.a || []).filter((x) => typeof x === 'string'), borrowed: !!it.n });
    }
    // two names for one thing ("Count Dracula" next to a plain redirect to it): the redirect becomes an alias of the item that is that page
    // (an answer that borrows a page isn't that page: Mr. McGregor borrowing "The Tale of Peter Rabbit" doesn't absorb Mrs. Rabbit)
    { const main = new Map(es.filter((e) => e.title === e.target && !e.borrowed).map((e) => [e.target, e]));
      es = es.filter((e) => { const m = main.get(e.target); if (!m || m === e || e.fragment) return true; m.aliases.push(e.name, ...e.aliases); return false; }); }
  }
  if (plan.book && !plan.fixed) {
    const au = await bookAuthors(es.map((e) => e.qid));
    for (const e of es) e.author = au.get(e.qid) || '';
  }
  if (p.src.type === 'works' && !p.src.plays) es.push(...await olWorks([...p.src.authors, ...(p.src.also || [])]));
  if (p.src.alsoTitles) es.push(...p.src.alsoTitles.map((t) => ({ picked: true, qid: null, name: clean(t), article: t, sl: 0, author: '', aliases: [] })));
  // the long tail from categories, list pages and fan wikis (tools/answers/harvest.mjs); answers already here keep their place
  for (const e of es) { const r = RENAME[e.name]; if (r) { e.name = r[0]; e.aliases = r.slice(1); } }
  { const have = new Map(); for (const e of es) for (const k of [e.name, ...(e.aliases || [])]) if (!have.has(norm(k))) have.set(norm(k), e);
    let added = 0;
    const hv = await harvest(p);
    // a fan-wiki name that is a big Wikipedia page is a real-world thing, not this prompt's answer (unless it was already one)
    const cv = await pageviewsBatch(hv.filter((h) => h.check).map((h) => h.check));
    const REAL = 120000;   // views a year
    const big = hv.filter((h) => h.check && (cv.get(h.check) || 0) > REAL && !have.has(norm(h.name))).map((h) => h.check);
    const fictional = await fictionalTitles(big);   // Luna Lovegood has a big page too, but she's a character, not a real thing
    // prompts asking for a character: a Wikipedia page Wikidata knows as something real (Vlad the Impaler in "Fictional
    // vampires", a book, a film) is left out; a page it doesn't know (a redirect to a list of characters) stays
    const charOnly = FICTIONAL_ONLY.has(p.id) ? await fictionalTitles(hv.filter((h) => h.host === 'en.wikipedia.org' && !have.has(norm(h.name))).map((h) => h.article), true) : null;
    const what = await wikidataByTitle(hv.filter((h) => h.host === 'en.wikipedia.org' && !have.has(norm(h.name))).map((h) => h.article));
    const wrongKind = (h) => { const w = h.host === 'en.wikipedia.org' && what.get(h.article); if (!w) return false;
      return (!PEOPLE_OK.has(p.id) && w.classes.includes(HUMAN)) || (!WORKS_OK.has(p.id) && w.classes.some((c) => WORK.has(c))); };
    for (const h of hv) {
      if (!have.has(norm(h.name)) && wrongKind(h)) { (p.realWorld ||= []).push(h.name); continue; }
      if (h.check && (cv.get(h.check) || 0) > REAL && !have.has(norm(h.name)) && !fictional.has(h.check)) { (p.realWorld ||= []).push(h.name); continue; }
      if (charOnly && h.host === 'en.wikipedia.org' && !have.has(norm(h.name)) && charOnly.known.has(h.article) && !charOnly.fictional.has(h.article)) { (p.realWorld ||= []).push(h.name); continue; }
      const o = have.get(norm(h.name));
      if (o) { o.aliases = [...new Set([...(o.aliases || []), ...h.aliases])]; for (const a of h.aliases) (o.fetched ||= new Set()).add(norm(a)); if (h.len) o.fanLen = Math.max(o.fanLen || 0, h.len); continue; }
      const e = { qid: null, name: h.name, article: h.article, sl: 0, author: '', aliases: h.aliases, fetched: new Set(h.aliases.map(norm)), harvested: h.host, fanLen: h.len || 0 };
      es.push(e); added++; for (const k of [h.name, ...h.aliases]) if (!have.has(norm(k))) have.set(norm(k), e);
    }
    if (added) p.harvested = added; }
  // hand edits (tools/answers/hand.mjs): answers and other names a person added; their other names always point here
  if (HAND[p.id] && HAND[p.id].add) {
    const items = HAND[p.id].add, rt = await resolveTitles(items.map((it) => it.t));
    const have = new Map(); for (const e of es) if (!have.has(norm(e.name))) have.set(norm(e.name), e);
    for (const it of items) {
      const name = it.n || it.t.replace(/\s*\([^)]*\)\s*$/, '').trim(), a = (it.a || []).filter((x) => typeof x === 'string');
      let e = have.get(norm(name));
      if (!e) {
        const r = rt.get(it.t);
        if (!r || r.missing) { (p.dropped ||= []).push(it.t); continue; }
        e = { picked: true, qid: null, name, title: it.t, target: r.to, article: r.to !== it.t ? it.t : r.to, redirectViews: r.to !== it.t, w: +it.w || 1, sl: 0, author: '', aliases: [], borrowed: !!it.n };
        es.push(e); have.set(norm(name), e); (p.handAdded ||= []).push(name);
      } else {
        // a crawled page with the same name: the hand item wins, with its own page for the views (the crawl can bring a
        // renamed page with no views yet: "Totoro (My Neighbor Totoro)" next to "Totoro")
        const r = e.harvested && rt.get(it.t);
        if (r && !r.missing) Object.assign(e, { harvested: undefined, fanLen: 0, title: it.t, target: r.to, article: r.to !== it.t ? it.t : r.to, redirectViews: r.to !== it.t, w: +it.w || 1, borrowed: !!it.n });
        else if (it.w) e.w = +it.w;
      }
      e.picked = true;
      e.aliases = [...new Set([...(e.aliases || []), ...a])];
      e.forced = new Set([...(e.forced || []), ...a.map(norm)]);
    }
  }
  // after the harvest, so a fetched name can't swallow a harvested answer ("Logi" is a Wikidata alias of Loki, and also Logi)
  await addOtherNames(p, es);
  // one entry per name: keep the best-known item when two share a title (Wikidata first, Open Library fills gaps)
  const byName = new Map();
  for (const e of es) {
    const k = norm(e.name); if (!k) continue; const o = byName.get(k);
    if (!o) { byName.set(k, e); continue; }
    const keep = (o.qid && !e.qid) ? o : (e.qid && !o.qid) ? e : (e.sl > o.sl ? e : o), other = keep === o ? e : o;
    if (other.ol && (!keep.ol || other.ol.readers > keep.ol.readers)) keep.ol = other.ol;
    if (other.forced) { keep.forced = new Set([...(keep.forced || []), ...other.forced]); keep.aliases = [...new Set([...(keep.aliases || []), ...other.aliases])]; keep.picked = true; }   // a hand edit's other names survive the merge
    byName.set(k, keep);
  }
  es = [...byName.values()];
  // index pages, "unidentified" people, "X's grandmother": never an answer, whatever the source
  // (a hand-picked answer was checked by a person, and Wikidata says what each of its items is: "2001: A Space Odyssey"
  // and "11/22/63" are books, not junk)
  es = es.filter((e) => e.picked || e.qid || !NOT_ANSWER.test(e.name));
  // a fetched other name (Wikipedia redirect, Wikidata alias) never takes another answer's name: "Logi" is a spelling of
  // Loki and also Logi, and "Mockingjay" redirects to The Hunger Games but is a book of its own
  { const own = new Set(es.map((e) => norm(e.name)));
    for (const e of es) if (e.fetched) e.aliases = e.aliases.filter((a) => !(e.fetched.has(norm(a)) && own.has(norm(a)) && !(e.forced && e.forced.has(norm(a))))); }   // unless set by hand
  // answers a person checked and found wrong for this prompt (Wikidata mislabels, internet fiction, thought experiments…)
  if (OFF[p.id]) { const re = new RegExp(OFF[p.id], 'i'); es = es.filter((e) => !re.test(e.name) && !re.test(e.name.replace(/\s*:\s*/g, ' - '))); }   // a colon is written out as " - "
  const drop = new Set((p.src.exclude || []).map(norm));
  if (drop.size) es = es.filter((e) => !drop.has(norm(e.name)));

  T('authors/ol works'); const pvs = await pageviewsBatch(es.filter((e) => e.article).map((e) => e.article));
  for (const e of es) e.pv = (e.article ? pvs.get(e.article) || 0 : 0) * (e.redirectViews ? 4 : 1) * (e.w || 1);   // w: a hand-set weight (a general page like "Vampire" in a Harry Potter list)
  // the top of the list decides which answers are "obvious": there a single month is too noisy, so the 40 best-viewed
  // answers use their median month of the last year instead
  { const top = es.filter((e) => e.article && e.pv > 0).sort((x, y) => y.pv - x.pv).slice(0, 40);
    const st = await pool(top, 6, (e) => pageviewsSteady(e.article));
    top.forEach((e, i) => { if (st[i] != null) e.pv = st[i] * (e.redirectViews ? 4 : 1) * (e.w || 1); }); }
  // hand-picked lists are written best-known first, and one month of views is noisy ("Ancalagon" spiked past Smaug):
  // the i-th item gets the i-th highest view count, blended 3:1 with its own views
  // answers with no Wikipedia views of their own but a fan-wiki page (fan-wiki finds, and Wikidata characters with no
  // article, like the BFG): ranked by page length, matched by rank to the answers that have both. A page longer than
  // 90% of theirs gets the views of their 90th percentile, halved (fan wikis write long pages on obscure things too).
  { const fit = es.filter((e) => e.fanLen > 0 && e.pv > 0), fan = es.filter((e) => e.fanLen > 0);
    if (fan.length && fit.length >= 5) {
      const L = fit.map((e) => e.fanLen).sort((x, y) => x - y), V = fit.map((e) => e.pv).sort((x, y) => x - y);
      for (const e of fan) {
        let i = 0; while (i < L.length && L[i] <= e.fanLen) i++;
        const q = i / L.length, v = V[Math.min(V.length - 1, Math.floor(q * (V.length - 1)))];
        // the shortest pages fall well below the least-known answer with views; an answer with a few views of its own
        // (Hopper's Wikipedia page is a small redirect) keeps whichever is higher
        e.pv = Math.max(e.pv || 0, v * 0.5 * Math.max(0.05, q));
      }
      p.fit = `${fit.length} answers`;
    } }
  // a crawled answer nobody listed can be rare, never the face of the list: one month of views is noisy and bots pick on
  // odd pages ("Jocasta (Marvel Comics)" outdrew Iron Man), so it is held to the views of the list's 10th-percentile core answer (the median one, when the core is a short hand list)
  { const core = es.filter((e) => !e.harvested && e.pv > 0).map((e) => e.pv).sort((x, y) => y - x);
    if (core.length >= 5) { const cap = core[Math.max(2, Math.floor(core.length * (core.length < 60 ? 0.5 : 0.1)))]; for (const e of es) if (e.harvested && e.pv > cap) e.pv = cap; } }
  if (plan.items) { const hand = es.filter((e) => !e.harvested), s = hand.map((e) => e.pv).sort((x, y) => y - x); hand.forEach((e, i) => { e.pv = Math.pow(s[i] + 1, 0.75) * Math.pow(e.pv + 1, 0.25); }); }
  // an author is as well known as their books (of this kind), not as famous as they are: Madonna wrote a children's book, Churchill won a Nobel…
  if (plan.byWorks !== undefined) {
    es = es.sort((x, y) => y.pv - x.pv).slice(0, 2500);
    if (p.src.desc) {   // what they're known for, by their Wikidata description: "English comedian and actor" isn't a poet, even with a poetry book
      const re = new RegExp(p.src.desc, 'i'), keep = new Set();
      for (let i = 0; i < es.length; i += 150) {
        const rows = await sparql(`SELECT ?p ?d WHERE { VALUES ?p { ${ids(es.slice(i, i + 150).map((e) => e.qid))} } ?p schema:description ?d FILTER(LANG(?d) = "en") }`);
        for (const r of rows) if (re.test(r.d)) keep.add(r.p.split('/').pop());
      }
      es = es.filter((e) => keep.has(e.qid));
    }
    const wpv = new Map(), arts = new Map();
    for (let i = 0; i < es.length; i += 100) {
      const rows = await sparql(`SELECT DISTINCT ?p ?a WHERE { VALUES ?p { ${ids(es.slice(i, i + 100).map((e) => e.qid))} } ?w wdt:P50 ?p . ${plan.byWorks}
        ?a schema:about ?w ; schema:isPartOf <https://en.wikipedia.org/> . }`);
      for (const r of rows) { const t = decodeURIComponent(r.a.split('/wiki/').pop()).replace(/_/g, ' '); (arts.get(r.p.split('/').pop()) || arts.set(r.p.split('/').pop(), []).get(r.p.split('/').pop())).push(t); }
    }
    const wv = await pageviewsBatch([...arts.values()].flat());
    for (const e of es) { e.works = (arts.get(e.qid) || []).length; e.pv = (arts.get(e.qid) || []).reduce((s, t) => s + (wv.get(t) || 0), 0) + e.pv * 0.05; }
    es = es.filter((e) => e.works > 0);
    T('works popularity');
  }
  if (plan.book) {
    const look = es.filter((e) => !e.ol).sort((x, y) => (y.pv + y.sl * 30) - (x.pv + x.sl * 30)).slice(0, p.src.type === 'works' ? 40 : 120);
    await pool(look, 4, async (e) => { e.ol = await openLibrary(e.name, e.author || (p.src.authors || [])[0] || ''); });
  }
  T('pageviews+ol'); for (const e of es) {
    const readers = e.ol ? e.ol.readers : 0;
    e.pop = e.pv + readers * 40 + (plan.byWorks !== undefined ? 0 : e.sl * 30) + 1;
  }
  { const b = (HAND[p.id] || {}).boost; if (b) for (const e of es) if (b[e.name]) e.pop *= b[e.name]; }   // hand-set: how well known (tools/answers/hand.mjs)
  const minPop = plan.minPop || 0;
  es = es.filter((e) => e.pop >= minPop || (e.ol && e.ol.readers >= 300)).sort((x, y) => y.pop - x.pop).slice(0, 6000);
  if (!es.length) return { p, es, skipped: 'no answers' };

  const kind = p.src.type === 'chars' || p.src.chars || p.src.type === 'inst' && p.src.fiction ? 'char' : ['people', 'genreAuth'].includes(p.src.type) || p.src.people ? 'person' : 'book';
  const top = es.length > 300 ? 22 : es.length > 60 ? 28 : es.length > 15 ? 34 : 40;
  // WHY="Hopper" node tools/answers/build.mjs disney-villains  — how one answer's rarity was worked out
  if (process.env.WHY) for (const e of es) if (process.env.WHY.split('|').some((w) => norm(w) === norm(e.name)))   // several: WHY="A|B"
    console.log(`  WHY ${e.name}: article=${e.article} views=${Math.round(e.pv)} fanLen=${e.fanLen || 0} harvested=${e.harvested || 'no'} pop=${Math.round(e.pop)} rank=${es.indexOf(e) + 1}/${es.length}`);
  const pct = shares(es.map((e) => e.pop), top);
  // A floor under the long tail: answers to "name a…" prompts roughly follow Zipf's law (the 10th answer is given about
  // a tenth as often as the 1st), so the n-th best-known answer is given by at least ~top/(3n)%. Without it, a big list's
  // popularity range (Harry Potter's page against a walk-on's) would make thousands of answers a one-in-a-Bookillion.
  // The deepest 3% (at least 3) keep their own, tiny estimate, so every prompt still has a few one-in-a-Bookillion answers.
  const deep = pct.length >= 60 ? Math.max(3, Math.ceil(pct.length * 0.03)) : 0;
  for (let i = 0; i < pct.length - deep; i++) pct[i] = Math.max(pct[i], (0.35 * top) / (i + 1));
  for (let i = Math.max(0, pct.length - deep); i < pct.length; i++) pct[i] = Math.min(pct[i], 0.009);
  // other names that aren't names: "Wolverine in other media", "Harley Quinn - Rebirth"; and ones checked by hand and found
  // to be someone else ("Banshee" on Siryn's page, "Kang" on Kamala Khan's)
  const notAlias = NOT_ALIAS[p.id] ? new RegExp(NOT_ALIAS[p.id], 'i') : null;
  const aliasOk = (e, k) => norm(k.replace(/^#/, '')) === norm(e.name) || !(ALIAS_JUNK.test(k) || (notAlias && notAlias.test(k.replace(/^#/, ''))));
  es.forEach((e, i) => { e.pct = pct[i]; e.keys = aliasesFor(e, kind).filter((k) => aliasOk(e, k)); });
  // one book under two names ("1984" next to "Nineteen Eighty-Four"): an answer whose name is another, better-known answer's alias is dropped
  { const seen = new Map(); for (const e of es) for (const k of e.keys) { const n = norm(k.replace(/^#/, '')); if (!k.startsWith('#') && n && !seen.has(n)) seen.set(n, e); }
    es = es.filter((e) => { const o = seen.get(norm(e.name)); return !o || o === e || o.pct < e.pct; }); }
  // an alias that two answers share points to neither (unless it's one answer's own name)
  const owners = new Map();
  for (const e of es) for (const k of e.keys) { const n = norm(k.replace(/^#/, '')); if (!n) continue; (owners.get(n) || owners.set(n, new Set()).get(n)).add(e); }
  // ...except a surname/first name where one owner is far better known ("Snape" -> Severus, not his parents)
  const winner = (n) => { const o = [...owners.get(n)].sort((x, y) => y.pct - x.pct); return o.length === 1 || o[0].pct >= 4 * o[1].pct ? o[0] : null; };
  const forcedBy = new Map(); for (const e of es) for (const n of e.forced || []) forcedBy.set(n, e);   // hand-set other names (hand.mjs)
  for (const e of es) {
    const own = norm(e.name);
    e.keys = [...new Set(e.keys.filter((k) => { const n = norm(k.replace(/^#/, '')); if (!n) return false;
      if (forcedBy.has(n) && n !== own) return forcedBy.get(n) === e;
      if (n === own || owners.get(n).size === 1) return true;
      return k.startsWith('#') && ![...owners.get(n)].some((o) => norm(o.name) === n) && winner(n) === e; }).map((k) => k.replace(/^#/, '')))]
      .filter((k, i, arr) => arr.findIndex((x) => norm(x) === norm(k)) === i);
    e.keys.sort((x, y) => (norm(x) === own ? -1 : norm(y) === own ? 1 : 0));
  }
  return { p, es };
}

const fmt = (v) => (v >= 1 ? v.toFixed(1) : v >= 0.1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(3) : v.toPrecision(2));
const esc = (s) => s.replace(/[|;:]/g, (m) => ({ '|': '/', ';': ',', ':': ' -' }[m]));

function write(res) {
  const { p, es } = res;
  const list = es.map((e) => e.keys.map(esc).join('|') + ':' + fmt(e.pct)).join('; ');
  fs.writeFileSync(path.join(OUT, p.id + '.js'), `/* ${p.q} — ${es.length} answers. Generated by tools/answers/build.mjs; do not edit by hand. */\n(window.BK_ANSWERS = window.BK_ANSWERS || {})[${JSON.stringify(p.id)}] = ${JSON.stringify(list)};\n`);
}

/* ---------------------------------------------------------------- main */
const only = process.argv.slice(2);
const todo = only.length ? PROMPTS.filter((p) => only.includes(p.id)) : PROMPTS;
const results = [];
for (const p of todo) {
  try {
    const r = await build(p);
    if (r.skipped || r.es.length < (p.src.type === 'works' ? 6 : 8)) { console.log(`SKIP ${p.id}: ${r.skipped || r.es.length + ' answers'}`); results.push({ ...r, skipped: r.skipped || 'too few answers' }); continue; }
    write(r); results.push(r);
    console.log(`ok   ${p.id.padEnd(26)} ${String(r.es.length).padStart(5)}  top: ${r.es.slice(0, 4).map((e) => e.name).join(' / ')}`);
  } catch (e) { console.log(`FAIL ${p.id}: ${e.message}`); results.push({ p, es: [], skipped: 'error: ' + e.message }); }
}

// the prompt pool the game loads: only prompts that built, keeping any built earlier when run for a subset
const built = new Set(fs.readdirSync(OUT).map((f) => f.replace(/\.js$/, '')));
// level (1 daily / 2 sequel) = the original pool, still used to replay the first days; pool + cat = the pool from NEW_DAY on (see js/rules.js)
const pool_ = PROMPTS.filter((p) => built.has(p.id)).map((p) => {
  const o = { id: p.id, q: p.q };
  if (p.level) o.level = p.level;
  if (p.pool) { o.pool = p.pool; o.cat = p.cat; if (p.since) o.since = p.since; }
  return o;
});
fs.writeFileSync(path.join(ROOT, 'js/prompts.js'), `/* Bookillion prompt pool — generated by tools/answers/build.mjs from tools/answers/spec.mjs; do not edit by hand.
 * Answers live in data/answers/<id>.js. level 1 = daily prompts, level 2 = Sequel Pack only. */
window.PROMPTS = ${JSON.stringify(pool_, null, 1)};\n`);

// a report for a human pass over the data
const rep = ['# Answer lists — review report', '', `Generated ${new Date().toISOString().slice(0, 10)}. ${pool_.length} prompts in the pool.`, ''];
for (const r of results) {
  rep.push(`## ${r.p.q}  \`${r.p.id}\` (level ${r.p.level})`);
  if (r.p.resolved) rep.push('Resolved: ' + r.p.resolved.join('; '));
  if (r.p.dropped) rep.push('Not on Wikipedia (dropped): ' + r.p.dropped.join('; '));
  if (r.p.harvested) rep.push(`Harvested: ${r.p.harvested} more answers from categories and fan wikis (tools/answers/harvest.mjs)${r.p.fit ? `; fan-wiki rarity matched by page length to ${r.p.fit}` : ''}.`);
  if (r.p.otherNames) rep.push(`Other names: ${r.p.otherNames} spellings from Wikipedia redirects and Wikidata aliases.`);
  if (r.p.realWorld) rep.push('Fan-wiki pages left out as real-world things: ' + r.p.realWorld.slice(0, 40).join('; ') + (r.p.realWorld.length > 40 ? ` … (${r.p.realWorld.length})` : ''));
  if (r.skipped) { rep.push(`**Skipped:** ${r.skipped}`, ''); continue; }
  rep.push(`${r.es.length} answers. Most common → rarest (share %):`, '');
  rep.push(r.es.slice(0, 25).map((e) => `${e.name} ${fmt(e.pct)}`).join(' · '));
  if (r.es.length > 25) rep.push('', '…rarest: ' + r.es.slice(-8).map((e) => `${e.name} ${fmt(e.pct)}`).join(' · '));
  rep.push('');
}
fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'report.md'), rep.join('\n'));
console.log(`\n${pool_.length} prompts: ${pool_.filter((p) => p.pool === 'daily').length} daily, ${pool_.filter((p) => p.pool === 'sequel').length} sequel (original pool: ${pool_.filter((p) => p.level).length}).`);
