/* Bookillion game rules, shared by the game (window.BK_RULES) and the server (worker/, which re-scores falls for
 * the leaderboards). Change scoring or prompt picking here only, so both always agree. */
(function (root) {
  // min = minimum % of readers giving that answer
  const TIERS = [
    { id: 'dormouse',    name: 'DORMOUSE',            min: 15,   pts: 10,  mi: 60,   emoji: '🐭', color: '#c99c72', quote: 'Half the table was dreaming this one. Twinkle, twinkle\u2026' },
    { id: 'card',        name: 'PLAYING CARD',        min: 6,    pts: 20,  mi: 150,  emoji: '🃏', color: '#f7f3ea', quote: 'One of the deck \u2014 shuffled in with all the rest.' },
    { id: 'hare',        name: 'MARCH HARE',          min: 2,    pts: 35,  mi: 300,  emoji: '🐇', color: '#e0b07a', quote: 'A little mad, in a popular sort of way.' },
    { id: 'caterpillar', name: 'CATERPILLAR',         min: 0.7,  pts: 50,  mi: 450,  emoji: '🐛', color: '#5ab3d9', quote: '\u201cWho\u2026 are\u2026 YOU?\u201d A curious choice.' },
    { id: 'hatter',      name: 'MAD HATTER',          min: 0.2,  pts: 70,  mi: 600,  emoji: '🎩', color: '#7fd08a', quote: 'Entirely bonkers. All the best people are.' },
    { id: 'cheshire',    name: 'CHESHIRE CAT',        min: 0.05, pts: 100, mi: 800,  emoji: '😼', color: '#e18fd0', quote: 'Hardly anyone saw that coming. Only a grin remains.' },
    { id: 'jabberwock',  name: 'JABBERWOCK',          min: 0.01, pts: 150, mi: 1000, emoji: '🐉', color: '#b6e35a', quote: 'Frumious! The jaws that bite, the claws that catch!' },
    { id: 'booknillion', name: 'ONE IN A BOOKILLION', min: 0,   pts: 250, mi: 1400, emoji: '👑', color: '#f1c34a', quote: 'Not a single other reader went there.' },
  ];
  const TIMEOUT = { id: 'timeout', name: 'TOO LATE!', pts: 0, mi: 20, emoji: '⏱️', color: '#9aa3ad', quote: '\u201cOh dear! Oh dear! I shall be too late!\u201d' };
  const tierFor = (pct) => TIERS.find((t) => pct >= t.min) || TIERS[TIERS.length - 1];

  // Day 1 is the launch day (19 Dec 2026). A new day starts for everyone at midnight UTC.
  const LAUNCH = { y: 2026, m: 11, d: 19 };
  const dayFromDate = (y, m, d) => Math.round((Date.UTC(y, m, d) - Date.UTC(LAUNCH.y, LAUNCH.m, LAUNCH.d)) / 86400000) + 1;

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(n, r) {
    const idx = Array.from({ length: n }, (_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx;
  }
  /* ---- the launch days (before NEW_DAY): 7 random prompts a day from the original pool (`level`), kept so those days replay */
  const legacy = (prompts) => prompts.filter((p) => p.level === 1 || p.level === 2);
  function pickPrompts(prompts, seed, daily) {
    const all = legacy(prompts), pool = daily ? all.filter((p) => p.level === 1) : all;
    return shuffled(pool.length, rng(seed * 9973 + 7)).slice(0, 7).map((i) => pool[i]);
  }
  function pickSequel(prompts, day) {
    const daily = new Set(pickPrompts(prompts, day, true).map((p) => p.id));
    const pool = legacy(prompts).filter((p) => !daily.has(p.id));
    return shuffled(pool.length, rng(day * 7919 + 13)).slice(0, 7).map((i) => pool[i]);
  }

  /* ---- from NEW_DAY: a deck. Every prompt in the pool (`pool: 'daily' | 'sequel'`) is played once before any comes back,
   * and each day's seven come from different themes (`cat`) whenever the deck allows. Same for everyone.
   * Prompts added later carry `since` (the first day they may appear): a new deck starts that day, so days already
   * played never change. */
  const NEW_DAY = 3;                       // 21 Dec 2026, from 00:00 UTC
  const decks = new Map();
  function deckDay(prompts, which, day) {
    const live = prompts.filter((p) => p.pool === which && (p.since || NEW_DAY) <= day);
    const start = live.reduce((m, p) => Math.max(m, p.since || NEW_DAY), NEW_DAY), n = day - start;
    const pool = live.sort((a, b) => (a.id < b.id ? -1 : 1));
    if (pool.length < 7) return [];
    const key = which + ':' + pool.map((p) => p.id).join(',');
    let d = decks.get(key);
    if (!d) { d = { seq: [], cycle: 0, left: [] }; decks.set(key, d); }
    while (d.seq.length < (n + 1) * 7) {
      if (!d.left.length) {
        const r = rng(start * 131 + d.cycle * 7717 + (which === 'daily' ? 101 : 202)), order = shuffled(pool.length, r).map((i) => pool[i]);
        // a new round: what was played in the last half-round waits until the end, so nothing comes back too soon
        const recent = new Set(d.seq.slice(-Math.floor(pool.length / 2)).map((p) => p.id));
        d.left = [...order.filter((p) => !recent.has(p.id)), ...order.filter((p) => recent.has(p.id))];
        d.cycle++;
      }
      const day = d.seq.slice(d.seq.length - (d.seq.length % 7));               // this day's prompts so far
      const ids = new Set(day.map((p) => p.id)), cats = new Set(day.map((p) => p.cat));
      let k = d.left.findIndex((p) => !ids.has(p.id) && !cats.has(p.cat));
      if (k < 0) k = d.left.findIndex((p) => !ids.has(p.id));
      if (k < 0) { d.left = []; continue; }   // only repeats of today left in this cycle: start the next one
      d.seq.push(d.left.splice(k, 1)[0]);
    }
    return d.seq.slice(n * 7, n * 7 + 7);
  }
  // Days whose seven were picked by hand instead (replacing what the shuffle dealt). Never change a day that's over.
  const FIXED = {
    2: { daily: ['chars-harry-potter', 'christmas-characters', 'disney-villains', 'greek-gods', 'dragons', 'books-classics', 'cats'] },
  };
  const promptsFor = (prompts, mode, day) => {
    const fixed = FIXED[day] && FIXED[day][mode === 'sequel' ? 'sequel' : 'daily'];
    if (fixed) { const ps = fixed.map((id) => prompts.find((p) => p.id === id)).filter(Boolean); if (ps.length === 7) return ps; }
    if (day >= NEW_DAY) return deckDay(prompts, mode === 'sequel' ? 'sequel' : 'daily', day);
    return mode === 'sequel' ? pickSequel(prompts, day) : pickPrompts(prompts, day, true);
  };

  // an answer file's text ("Name|alias:pct; …") → [{ name, pct, names }]
  function parseList(raw) {
    return String(raw || '').split(';').map((e) => e.trim()).filter(Boolean).map((e) => {
      const i = e.lastIndexOf(':'), names = e.slice(0, i).split('|');
      return { name: names[0], pct: parseFloat(e.slice(i + 1)), names };
    });
  }

  // Books: earned on every fall (rarer answers earn more), spent on hints. Server and game use the same numbers.
  const BOOKS = {
    tier: { dormouse: 1, card: 2, hare: 3, caterpillar: 5, hatter: 8, cheshire: 12, jabberwock: 20, booknillion: 40 },
    daily: 10,            // for finishing the day's fall
    streakPer: 2,         // + 2 a day of streak…
    streakMax: 20,        // …up to 20
    sequel: 0.5,          // a Sequel fall earns half its answers' Books (rounded up), and no daily or streak bonus
    hint: 15,             // each hint after the free one
    freeHints: 3,         // free hints a day when signed in…
    freeHintsGuest: 1,    // …and when not
    outfits: { classic: 0, gothic: 500, queen: 1200 },   // Alice's outfits, bought once with Books
  };
  // tierIds: the fall's seven tier ids; streak: the daily streak including this fall
  function booksFor(tierIds, mode, streak) {
    let n = tierIds.reduce((s, id) => s + (BOOKS.tier[id] || 0), 0);
    if (mode === 'daily') n += BOOKS.daily + Math.min(BOOKS.streakMax, BOOKS.streakPer * Math.max(0, (streak || 0) - 1));
    else n = Math.ceil(n * BOOKS.sequel);
    return n;
  }
  // A hint shows the most common answer with most letters hidden: "The Jungle Book" → "T__ J_____ B___".
  function hintAnswer(list) {
    const top = list.reduce((b, a) => (!b || a.pct > b.pct ? a : b), null);
    if (!top) return '';
    const name = top.name.replace(/\s+[\u2014-]\s+.*$/, '');          // drop an "— Author" tail
    return name.split(/(\s+)/).map((w) => [...w].map((c, i) => (i > 0 && /[\p{L}\p{N}]/u.test(c) ? '_' : c)).join('')).join('');
  }
  // A hinted answer can't fall deeper than the commonest tier.
  const capHinted = (tier) => (tier === TIMEOUT ? tier : TIERS[0]);

  root.BK_RULES = { NEW_DAY, BOOKS, booksFor, hintAnswer, capHinted, TIERS, TIMEOUT, tierFor, LAUNCH, dayFromDate, rng, pickPrompts, pickSequel, promptsFor, parseList };
})(typeof window !== 'undefined' ? window : globalThis);
