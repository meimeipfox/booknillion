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
  // From SEQUEL_SWAP_DAY the Sequel Pack asks the same kind of question as the daily fall (characters, villains and
  // favourites from well-known stories) instead of wide-open topics: the open topics leave it, and some daily prompts move
  // into it (they leave the daily deck a day later, so the daily already being played that day stays the same).
  // Each change starts a new deck on its day, so earlier days replay exactly as they were played.
  const SEQUEL_SWAP_DAY = 6;               // 24 Dec 2026, from 00:00 UTC
  const SEQUEL_OUT = new Set(['chars-discworld', 'got-places', 'european-comics', 'archie-characters', 'famous-graphic-novels',
    'trojan-war', 'japanese-folklore', 'myth-names-in-space', 'fantasy-books', 'scifi-books', 'dystopian-books', 'mystery-books',
    'picture-books', 'comic-strips', 'kinds-places', 'mythical-places', 'kinds-fictional-food', 'books-colour-title',
    'books-number-title', 'books-animal-title', 'fictional-fairies', 'kinds-ships']);
  const TO_SEQUEL = new Set(['hp-places', 'hp-objects', 'chars-narnia', 'chars-peter-pan', 'chars-percy-jackson', 'disney-sidekicks',
    'disney-heroes', 'spiderman-villains', 'tmnt-characters', 'peanuts-characters', 'superhero-teams', 'kinds-pigs', 'kinds-mice',
    'kinds-horses', 'norse-mythology', 'egyptian-gods', 'vampires', 'kinds-ghosts', 'twilight-chars', 'kinds-robots', 'aesop-fables']);
  function inDeck(p, which, day) {
    if ((p.since || NEW_DAY) > day) return false;
    if (which === 'sequel') return day >= SEQUEL_SWAP_DAY ? (p.pool === 'sequel' && !SEQUEL_OUT.has(p.id)) || TO_SEQUEL.has(p.id) : p.pool === 'sequel';
    return p.pool === 'daily' && !(day > SEQUEL_SWAP_DAY && TO_SEQUEL.has(p.id));
  }
  // id → the last day before `until` it was played on, in either mode
  const played = new Map();
  function lastPlayed(prompts, until) {
    if (played.has(until)) return played.get(until);
    const m = new Map();
    for (let day = 1; day < until; day++) for (const mode of ['daily', 'sequel']) for (const p of promptsFor(prompts, mode, day)) m.set(p.id, day);
    played.set(until, m);
    return m;
  }
  function deckDay(prompts, which, day) {
    const from = which === 'sequel' ? (day >= SEQUEL_SWAP_DAY ? SEQUEL_SWAP_DAY : NEW_DAY) : (day > SEQUEL_SWAP_DAY ? SEQUEL_SWAP_DAY + 1 : NEW_DAY);
    const live = prompts.filter((p) => inDeck(p, which, day));
    const start = live.reduce((m, p) => Math.max(m, p.since || NEW_DAY), from), n = day - start;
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
        // a deck that starts after the first one: what was played longest ago (on any earlier day, daily or Sequel) comes
        // first and never-played prompts before everything, give or take a day so the same prompts don't always meet
        if (start > NEW_DAY) {
          const last = new Map(lastPlayed(prompts, start));
          d.seq.forEach((p, i) => last.set(p.id, start + Math.floor(i / 7)));
          d.left = order.map((p) => [p, last.has(p.id) ? last.get(p.id) + r() : -1e9 + r()])
            .sort((a, b) => a[1] - b[1]).map((x) => x[0]);
        }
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
    welcome: 50,          // a gift for signing up (once per account)
    sequel: 0.5,          // a Sequel fall earns half its answers' Books (rounded up), and no daily or streak bonus
    hint: 1,              // each hint after the free ones
    starter: 7,           // a quiet gift, once, for every player (a guest's on their device, an account's on the server)
    freeHints: 3,         // free hints a day when signed in…
    freeHintsGuest: 1,    // …and when not
    outfits: { classic: 0, christmas: 0, gothic: 500, chocolatier: 600, anne: 600, cinderella: 1000, queen: 1200 },   // Alice's outfits, bought once with Books
  };
  // tierIds: the fall's seven tier ids; streak: the daily streak including this fall
  function booksFor(tierIds, mode, streak) {
    let n = tierIds.reduce((s, id) => s + (BOOKS.tier[id] || 0), 0);
    if (mode === 'daily') n += BOOKS.daily + Math.min(BOOKS.streakMax, BOOKS.streakPer * Math.max(0, (streak || 0) - 1));
    else n = Math.ceil(n * BOOKS.sequel);
    return n;
  }
  // A hint is generous (a hinted answer only falls like a Dormouse anyway): the most common answer with just two
  // letters missing, "The Jungle Book" → "The Ju_gle Bo_k". An answer the question already names ("…like The
  // Tortoise and the Hare") is skipped, so the hint shows a different one.
  // the hint's answer in full ("The Jungle Book"): the game types it into the answer box for the player
  function hintName(list, q) {
    const inQ = (a) => q && normTitle(q).includes(normTitle(a.name.replace(/\s+[\u2014-]\s+.*$/, '')));
    const pool = list.filter((a) => !inQ(a));
    const top = (pool.length ? pool : list).reduce((b, a) => (!b || a.pct > b.pct ? a : b), null);
    return top ? top.name.replace(/\s+[\u2014-]\s+.*$/, '') : '';   // drop an "— Author" tail
  }
  function hintAnswer(list, q) {
    const name = hintName(list, q);
    if (!name) return '';
    const chars = [...name];
    // letters that can go: not the first of a word, so every word still starts the right way
    const can = chars.map((c, i) => (/[\p{L}\p{N}]/u.test(c) && i > 0 && /[\p{L}\p{N}]/u.test(chars[i - 1]) ? i : -1)).filter((i) => i >= 0);
    const n = can.length >= 6 ? 2 : can.length >= 2 ? 1 : 0;
    const gone = new Set(n === 2 ? [can[Math.floor(can.length / 3)], can[Math.floor((2 * can.length) / 3)]] : n === 1 ? [can[Math.floor(can.length / 2)]] : []);
    return chars.map((c, i) => (gone.has(i) ? '_' : c)).join('');
  }
  // A hinted answer can't fall deeper than the commonest tier.
  const capHinted = (tier) => (tier === TIMEOUT ? tier : TIERS[0]);

  /* ---- books not on a prompt's list. On book prompts, a real book found in Open Library still counts, if it fits the
   * prompt (a genre among its subjects, a word in its title, an old enough first edition). It's off our list, so it's
   * rare, but how rare depends on how many Open Library readers have logged it, and it's never more than a Jabberwock:
   * One in a Bookillion stays for the deep cuts on the list. worker/lookup.js does the looking up, for the game and
   * when the server re-scores a fall. */
  const COLOUR = /\b(red|blue|green|yellow|black|white|gr[ae]y|pink|purple|orange|brown|gold(en)?|silver|scarlet|crimson|violet|indigo|amber|ivory|ebony|azure|emerald|ruby|sapphire|turquoise|rose|lavender|teal|maroon|beige|tan|bronze|copper|colou?r(s|ed)?)\b/;
  const NUMBER = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|dozen|twice|half)\b/;
  const ANIMAL = /\b(cats?|kittens?|dogs?|pupp(y|ies)|wol(f|ves)|fox(es)?|bears?|lions?|tigers?|leopards?|horses?|pon(y|ies)|mares?|stallions?|pigs?|piglets?|cows?|bulls?|oxen|sheep|lambs?|goats?|rabbits?|bunn(y|ies)|hares?|mice|mouse|rats?|birds?|crows?|ravens?|owls?|eagles?|hawks?|falcons?|swans?|geese|goose|ducks?|hens?|chickens?|roosters?|doves?|pigeons?|sparrows?|robins?|finch(es)?|parrots?|penguins?|mockingbirds?|nightingales?|larks?|fish(es)?|sharks?|whales?|dolphins?|octop(us|i)|crabs?|snakes?|serpents?|dragons?|lizards?|turtles?|tortoises?|frogs?|toads?|spiders?|bees?|butterfl(y|ies)|moths?|ants?|beetles?|crickets?|caterpillars?|monkeys?|apes?|gorillas?|elephants?|giraffes?|zebras?|deer|stags?|does?|elks?|moose|camels?|badgers?|otters?|beavers?|squirrels?|hedgehogs?|bats?|bison|buffalo(es)?|panthers?|jaguars?|cheetahs?|lynx|hounds?|wolfhounds?|unicorns?|kangaroos?|koalas?|pandas?|llamas?|donkeys?|mules?|jackals?|hyenas?|coyotes?|vultures?|pelicans?|flamingos?|peacocks?|storks?|herons?|seals?|walrus(es)?|lobsters?|snails?|worms?|wasps?|hornets?|dinosaurs?)\b/;
  const OPEN = {
    'books-classics':        { before: 1971, subj: /fiction|novel/ },   // a classic: a novel first published before 1971
    'books-childrens':       { subj: /juvenile|children|picture book|board book|nursery/ },
    'picture-books':         { subj: /picture book|board book|stories in rhyme|juvenile fiction|children/ },
    'books-scary':           { subj: /horror|ghost|haunted|supernatural|vampire|zombie|monster|werewol|demon|occult|terror|paranormal/ },
    'fantasy-books':         { subj: /fantasy|magic|wizard|witch|dragon|fairies|elves|sorcer|mythical/ },
    'scifi-books':           { subj: /science fiction|space|robot|time travel|alien|extraterrestrial|dystop|cyberpunk|interplanetary|genetic engineering|artificial intelligence/ },
    'mystery-books':         { subj: /mystery|detective|crime|murder|thriller|suspense|whodunit|investigation/ },
    'dystopian-books':       { subj: /dystop|totalitarian|post apocalyptic|post-apocalyptic|apocalyp|utopia/ },
    'famous-graphic-novels': { subj: /graphic novel|comic|manga|cartoons and comics/ },
    'books-colour-title':    { title: COLOUR },
    'books-number-title':    { title: NUMBER },
    'books-animal-title':    { title: ANIMAL },
  };
  // the same tidying the game uses for answers: accents, case, punctuation and a leading "the/a/an" don't count
  function normTitle(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/&/g, ' and ').replace(/['\u2019`".]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/^(the|a|an) /, '');
  }
  // does an Open Library book fit the prompt? book: { title, year, subjects: [] }
  function openFits(promptId, book) {
    const r = OPEN[promptId];
    if (!r) return false;
    if (r.before && !(book.year && book.year < r.before)) return false;
    if (r.subj && !(book.subjects || []).some((x) => r.subj.test(String(x).toLowerCase()))) return false;
    if (r.title && !r.title.test(String(book.title).toLowerCase())) return false;
    return true;
  }
  // how rare a book off the list counts as, by its Open Library reading logs (a % that falls in a tier)
  const offListPct = (logs) => (logs >= 1000 ? 0.7 : logs >= 200 ? 0.2 : logs >= 20 ? 0.05 : 0.01);

  root.BK_RULES = { OPEN, normTitle, openFits, offListPct, NEW_DAY, BOOKS, booksFor, hintAnswer, hintName, capHinted, TIERS, TIMEOUT, tierFor, LAUNCH, dayFromDate, rng, pickPrompts, pickSequel, promptsFor, parseList };
})(typeof window !== 'undefined' ? window : globalThis);
