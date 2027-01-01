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
  // From EASY_DAY: prompts that too few players can answer leave both decks, and no day repeats a theme (below).
  const EASY_DAY = 7;                      // 25 Dec 2026, from 00:00 UTC
  const HARD = new Set(['comic-places', 'bond-villains', 'manga-series',                                   // daily
    'cryptids', 'bond-characters', 'superman-villains', 'legendary-heroes', 'sidekicks']);                 // Sequel
  // A prompt's themes: its `cat`, plus wider ones, so "a magical creature from Harry Potter", "a wizard or witch" and
  // "a magical object" don't land on the same day, nor a DC hero in the daily and a superhero team in the Sequel.
  const CAT_THEMES = { potter: ['magic'] };
  const SUPER = ['superhero'];
  const ID_THEMES = {
    'dc-heroes': SUPER, 'marvel-heroes': SUPER, 'marvel-villains': ['superhero', 'villains'], 'batman-villains': ['superhero', 'villains'],
    'spiderman-villains': ['superhero', 'villains'], 'superman-villains': ['superhero', 'villains'], 'xmen-characters': SUPER,
    'superhero-teams': SUPER, 'secret-identities': SUPER, sidekicks: ['superhero', 'sidekicks'], superpowers: SUPER,
    'superhero-movies': ['superhero', 'adaptations'], 'comic-places': SUPER,
    'greek-gods': ['gods', 'greek'], 'roman-gods': ['gods', 'greek'], 'egyptian-gods': ['gods'], 'norse-mythology': ['gods'],
    'greek-heroes': ['greek'], 'greek-monsters': ['greek', 'creatures'],
    'kinds-magic-objects': ['magic'], 'wizards-witches': ['magic'], 'hp-creatures': ['creatures'],
    dragons: ['creatures'], monsters: ['creatures'], 'mythical-creatures': ['creatures'],
    vampires: ['creatures'], 'kinds-ghosts': ['creatures'], cryptids: ['creatures'],
    'book-to-movie': ['adaptations'], 'book-to-animated': ['adaptations'], 'book-to-tv': ['adaptations'],
    'disney-book-films': ['adaptations', 'fairytale'], 'disney-live-action-remakes': ['adaptations'],
    'kinds-book-villains': ['villains'], 'disney-villains': ['villains'], 'bond-villains': ['villains'],
    'christmas-characters': ['christmas'], 'christmas-stories': ['christmas'], 'holiday-folklore-figures': ['christmas'],
    detectives: ['detectives'], 'chars-sherlock': ['detectives'], 'chars-christie': ['detectives'],
    'kinds-spies': ['spies'], 'bond-characters': ['spies'], 'disney-sidekicks': ['sidekicks'],
    'peanuts-characters': ['comic-strips'], 'comic-animals': ['comic-strips'],
    'starwars-chars': ['space'], 'mcu-films': ['superhero', 'adaptations'], 'startrek-chars': ['space'], 'kinds-aliens': ['space'], 'kinds-dinosaurs': ['creatures'],
    'fairytale-villains': ['villains', 'fairytale'], 'mad-scientists': ['villains'], 'magic-spells': ['magic'], 'kinds-giants': ['creatures'],
    'shakespeare-plays': ['shakespeare'], 'chars-shakespeare': ['shakespeare'],
  };
  const themesOf = (p) => [...new Set([p.cat, ...(CAT_THEMES[p.cat] || []), ...(ID_THEMES[p.id] || [])])];
  const clash = (p, themes) => themesOf(p).some((t) => themes.has(t));
  // between the daily fall and the Sequel only the narrow topics count: a "character from…" prompt in each is fine,
  // and so is a Greek monster beside Norse gods, but not Greek gods beside Roman ones
  const GENERIC = new Set(['chars', 'books', 'animals', 'kinds', 'kids', 'screen', 'myth', 'comics', 'heroes', 'spooky']);
  const topicSet = (ps) => new Set(ps.flatMap(themesOf).filter((t) => !GENERIC.has(t)));
  const themeSet = (ps) => new Set(ps.flatMap(themesOf));
  // general trivia, not books, films or pop culture: never dealt (asked once, on the morning of 1 Jan)
  const OFF_THEME = new Set(['capital-cities', 'musical-instruments', 'olympic-sports', 'chocolate-bars', 'cheeses', 'flowers', 'cocktails', 'hairstyles']);
  function inDeck(p, which, day) {
    if (OFF_THEME.has(p.id)) return false;
    if ((p.since || NEW_DAY) > day) return false;
    if (day >= EASY_DAY && HARD.has(p.id)) return false;
    // from SEQUEL_APART_DAY the Sequel may take any prompt not in today's daily deck that no daily fall ever asked (see jointDay)
    if (which === 'sequel' && day >= SEQUEL_APART_DAY) return ((p.pool === 'sequel' && !SEQUEL_OUT.has(p.id)) || TO_SEQUEL.has(p.id) || p.pool === 'daily');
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
  const byId = (a, b) => (a.id < b.id ? -1 : 1);
  // the next round of a deck: every prompt once, what was played longest ago (on any day before the deck began, daily or
  // Sequel, then in the deck itself) first and never-played prompts before everything, give or take a day so the same
  // prompts don't always meet. (The first deck, from NEW_DAY, instead keeps its last half-round for the end.)
  function round(prompts, D, start, salt) {
    const r = rng(start * 131 + D.cycle * 7717 + salt), order = shuffled(D.pool.length, r).map((i) => D.pool[i]);
    D.cycle++;
    if (start > NEW_DAY) {
      const last = new Map(lastPlayed(prompts, start));
      D.seq.forEach((p, i) => last.set(p.id, start + Math.floor(i / 7)));
      return order.map((p) => [p, last.has(p.id) ? last.get(p.id) + r() : -1e9 + r()]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
    }
    const recent = new Set(D.seq.slice(-Math.floor(D.pool.length / 2)).map((p) => p.id));
    return [...order.filter((p) => !recent.has(p.id)), ...order.filter((p) => recent.has(p.id))];
  }
  function deckDay(prompts, which, day) {
    if (day >= EASY_DAY) return jointDay(prompts, day)[which];
    const from = which === 'sequel' ? (day >= SEQUEL_SWAP_DAY ? SEQUEL_SWAP_DAY : NEW_DAY) : (day > SEQUEL_SWAP_DAY ? SEQUEL_SWAP_DAY + 1 : NEW_DAY);
    const live = prompts.filter((p) => inDeck(p, which, day));
    const start = live.reduce((m, p) => Math.max(m, p.since || NEW_DAY), from), n = day - start;
    const pool = live.sort(byId);
    if (pool.length < 7) return [];
    const key = which + ':' + pool.map((p) => p.id).join(',');
    let d = decks.get(key);
    if (!d) { d = { pool, seq: [], cycle: 0, left: [] }; decks.set(key, d); }
    while (d.seq.length < (n + 1) * 7) {
      if (!d.left.length) d.left = round(prompts, d, start, which === 'daily' ? 101 : 202);
      // each day's seven come from different themes (`cat`) whenever the deck allows
      const day = d.seq.slice(d.seq.length - (d.seq.length % 7));               // this day's prompts so far
      const ids = new Set(day.map((p) => p.id)), cats = new Set(day.map((p) => p.cat));
      let k = d.left.findIndex((p) => !ids.has(p.id) && !cats.has(p.cat));
      if (k < 0) k = d.left.findIndex((p) => !ids.has(p.id));
      if (k < 0) { d.left = []; continue; }   // only repeats of today left in this cycle: start the next one
      d.seq.push(d.left.splice(k, 1)[0]);
    }
    return d.seq.slice(n * 7, n * 7 + 7);
  }
  // From EASY_DAY the daily fall and the Sequel are dealt together, one prompt for each in turn (the Sequel, with fewer
  // prompts, first). Each pick is the prompt that has waited longest (give or take a day, so the same prompts don't
  // always meet; never-played ones first) among those that keep, in this order of importance:
  //   1. no topic twice in the daily fall, nor twice in the Sequel (and a broad kind like "a character from…" at most twice),
  //   2. no topic shared by the daily fall and the Sequel (Sequel players play both),
  //   3. nothing played in the last few days, and no theme of yesterday's,
  //   4. if not both, no theme of yesterday's and nothing played in the last half of those days.
  // A wish is dropped, last first, only when nothing fits; but a prompt that has waited twice its turn goes first
  // whatever the other mode has, so nothing waits for ever. (Tuned by simulating 120 days: no topic twice in a day,
  // daily and Sequel share one on ~6% of days, a prompt comes back after 4 to 15 days.) Busy topics (there are more superhero prompts than days)
  // so come round a little less often than the rest, instead of doubling up.
  const joints = new Map();
  function jointDay(prompts, day) {
    const live = { daily: prompts.filter((p) => inDeck(p, 'daily', day)).sort(byId), sequel: prompts.filter((p) => inDeck(p, 'sequel', day)).sort(byId) };
    if (live.daily.length < 7 || live.sequel.length < 7) return { daily: [], sequel: [] };
    const start = [...live.daily, ...live.sequel].reduce((m, p) => Math.max(m, p.since || NEW_DAY), EASY_DAY);
    const key = start + ':' + live.daily.map((p) => p.id).join(',') + '|' + live.sequel.map((p) => p.id).join(',');
    let J = joints.get(key);
    if (!J) {
      J = { days: [], last: new Map(lastPlayed(prompts, start)), dailyEver: new Set(), lastTopic: new Map() };
      for (let d = 1; d < start; d++) for (const p of promptsFor(prompts, 'daily', d)) J.dailyEver.add(topic(p.id));
      for (const [id, d] of J.last) J.lastTopic.set(topic(id), Math.max(J.lastTopic.get(topic(id)) || 0, d));
      joints.set(key, J);
    }
    const yesterdayOf = (which, dayNo) => (dayNo - 1 >= start ? J.days[dayNo - 1 - start][which] : promptsFor(prompts, which, dayNo - 1));
    while (J.days.length <= day - start) {
      const dayNo = start + J.days.length, today = { daily: [], sequel: [] };
      // a day picked by hand (FIXED) is what was played: the deal after it counts those, not what it would have dealt
      for (const which of ['daily', 'sequel']) {
        const ids = FIXED[dayNo] && FIXED[dayNo][which], ps = ids ? ids.map((id) => prompts.find((p) => p.id === id)).filter(Boolean) : [];
        if (ps.length === 7) { today[which] = ps; ps.forEach((p) => { J.last.set(p.id, dayNo); J.lastTopic.set(topic(p.id), dayNo); if (which === 'daily') J.dailyEver.add(topic(p.id)); }); }
      }
      const apart = dayNo >= SEQUEL_APART_DAY;
      const r = rng(start * 131 + dayNo * 7717 + 303), jitter = new Map(prompts.map((p) => [p.id, r() * 1.5]));
      const lastOf = (p) => (apart ? J.lastTopic.get(topic(p.id)) : J.last.get(p.id));
      const wait = (p) => (lastOf(p) !== undefined ? lastOf(p) : -1e9) + jitter.get(p.id);
      for (let i = 0; i < 14; i++) {
        const which = i % 2 ? 'daily' : 'sequel', mine = today[which], pool = live[which];
        if (mine.length >= 7) continue;                                   // picked by hand
        const ids = new Set(mine.map((p) => p.id)), now = topicSet(mine), other = topicSet(today[i % 2 ? 'sequel' : 'daily']);
        const cats = mine.reduce((m, p) => m.set(p.cat, (m.get(p.cat) || 0) + 1), new Map());
        const yThemes = themeSet(yesterdayOf(which, dayNo)), rest = Math.floor(pool.length / 7 * 0.75);   // daily 5 days, Sequel 3
        // a broad kind ("a character from…", "a book…") may come twice a day; a real topic only once
        const c1 = (p) => !clash(p, now) && (cats.get(p.cat) || 0) < (GENERIC.has(p.cat) ? 2 : 1), c2 = (p) => !clash(p, other), c4 = (p) => !clash(p, yThemes);
        const c3 = (p) => !J.last.has(p.id) || dayNo - J.last.get(p.id) > rest;
        const c3h = (p) => !J.last.has(p.id) || dayNo - J.last.get(p.id) > Math.ceil(rest / 2);   // half the rest
        // overdue: waited twice its turn (a busy topic can't hold it back longer than that)
        const due = (p) => J.last.has(p.id) && dayNo - J.last.get(p.id) > 2 * pool.length / 7;
        const wishes = [[c1, due], [c1, c2, c3, c4], [c1, c2, c4, c3h], [c1, c2, c3], [c1, c3], [c1, c2], [c1], []];
        // from SEQUEL_APART_DAY the Sequel never takes a topic that was ever in a daily fall, nor one asked today in either mode;
        // and the longest-waiting topic goes first, so nothing comes back while something else has waited longer
        const allowed = (p) => !apart || (!(which === 'sequel' && J.dailyEver.has(topic(p.id)))
          && ![...today.daily, ...today.sequel].some((q) => topic(q.id) === topic(p.id)));
        let best = null;
        for (const w of apart ? [[c1, c2], [c1], []] : wishes) {
          for (const p of pool) if (!ids.has(p.id) && allowed(p) && w.every((c) => c(p)) && (!best || wait(p) < wait(best))) best = p;
          if (best) break;
        }
        if (!best) for (const p of pool) if (!ids.has(p.id) && (!best || wait(p) < wait(best))) best = p;   // nothing allowed is left
        mine.push(best); J.last.set(best.id, dayNo); J.lastTopic.set(topic(best.id), dayNo);
        if (which === 'daily') J.dailyEver.add(topic(best.id));
      }
      J.days.push(today);
    }
    return J.days[day - start];
  }
  // Days whose seven were picked by hand instead (replacing what the shuffle dealt). Never change a day that's over.
  const FIXED = {
    2: { daily: ['chars-harry-potter', 'christmas-characters', 'disney-villains', 'greek-gods', 'dragons', 'books-classics', 'cats'] },
    // Christmas Day: none asked before, nor close to anything asked before; easy to start, with deep cuts to find
    7: { daily: ['alice-characters', 'chars-dahl', 'hogwarts-staff', 'chars-sherlock', 'greek-monsters', 'marvel-villains', 'disney-book-films'],
         sequel: ['chars-narnia', 'chars-peter-pan', 'peanuts-characters', 'arabian-nights', 'kinds-robots', 'egyptian-gods', 'kinds-horses'] },
    // 26 and 27 Dec: brand-new prompts (tools/answers/easy/new-dec26.json), none like anything asked before; daily and Sequel share
    // no topic, and answers that fit two lists of one day were taken out of one of them
    8: { daily: ['pixar-chars', 'pokemon', 'simpsons-chars', 'stranger-things-chars', 'scooby-doo', 'mario-chars', 'kinds-cars'],
         sequel: ['ghibli', 'mad-scientists', 'kinds-snakes', 'friends-chars', 'magic-spells', 'mcu-films', 'kinds-frogs'] },
    9: { daily: ['starwars-chars', 'spongebob-chars', 'looney-tunes', 'muppets', 'kinds-lions', 'kinds-elephants', 'kinds-aliens'],
         sequel: ['disney-princesses', 'kinds-ships', 'mr-men', 'bond-villains', 'kinds-wolves', 'king-arthur', 'thomas-chars'] },
    // 28 Dec: new topics again (easy/new-dec28.json), nothing like any day before: no Marvel, villains, wizards, myths or book series
    10: { daily: ['kinds-foxes', 'addams-family-chars', 'tim-burton-films', 'avatar-tla-chars', 'kung-fu-panda-chars', 'bluey-chars', 'best-picture'],
          sequel: ['taylor-swift-songs', 'books-colour-title', 'minecraft-mobs', 'musicals', 'brand-mascots', 'european-comics', 'sitcoms'] },
    // 29 Dec: new topics again (easy/new-dec29.json); none like any day before
    11: { daily: ['board-games', 'toys', 'boy-bands', 'pirates', 'sonic-chars', 'schools-fiction', 'fictional-companies'],
          sequel: ['kinds-apes', 'breaking-bad-chars', 'zelda-chars', 'game-shows', 'goosebumps-books', 'sanrio-chars', 'kinds-giants'] },
    // 30 Dec: what was dealt and played that day, pinned so nothing later can change it
    12: { daily: ['kinds-rabbits', 'kinds-ducks', 'book-to-movie', 'marvel-heroes', 'kinds-book-villains', 'books-classics', 'christmas-characters'],
          sequel: ['books-kids-series', 'hp-creatures', 'chars-percy-jackson', 'startrek-chars', 'kinds-owls', 'norse-mythology', 'disney-sidekicks'] },
    // 31 Dec: new topics (easy/new-dec31.json), none asked on any day before
    13: { daily: ['beatles-songs', 'dinosaurs-real', 'famous-paintings', 'dance-crazes', 'despicable-me-chars', 'social-media-apps', 'landmarks'],
          sequel: ['game-consoles', 'theme-parks', 'fast-food-chains', 'magazines', 'fnaf-chars', 'adventure-time-chars', 'fonts'] },
    // 1 Jan: new topics (easy/new-jan01.json and new-jan01b.json), all books, films and pop culture; changed during the day (see REPLACED)
    14: { daily: ['netflix-series', 'books-one-word', 'dreamworks-films', 'video-games', 'books-place-title', 'the-office-chars', 'romcom-films'],
          sequel: ['tom-hanks-films', 'wimpy-kid-chars', 'nickelodeon-shows', 'horror-films', 'book-genres', 'ice-age-chars', 'family-guy-chars'] },
    // 2 Jan: new topics (easy/new-jan02.json), none asked on any day before; one book question in each fall
    15: { daily: ['film-sequels', 'singers', 'book-heroines', 'reality-tv', 'scifi-films', 'crime-tv-shows', 'sports-films'],
          sequel: ['actresses', 'rock-bands', 'books-name-title', 'films-number-title', 'period-dramas', 'comedians', 'war-films'] },
  };
  // A day whose set was changed after people had started it: the set it had before. Falls played on that one still count.
  const REPLACED = {
    14: { daily: ['capital-cities', 'musical-instruments', 'books-one-word', 'olympic-sports', 'the-office-chars', 'chocolate-bars', 'dreamworks-films'],
          sequel: ['cheeses', 'flowers', 'book-genres', 'horror-films', 'cocktails', 'family-guy-chars', 'hairstyles'] },
  };
  // From NO_REPEAT_DAY a day not picked by hand never asks a prompt that was asked on any day before, nor one of the same
  // family (a villain prompt after any villain prompt, a myth after any myth...). If nothing new is left, it says so in the
  // console and only then falls back to the old deal: new prompts are needed before that day.
  const NO_REPEAT_DAY = 14;
  const FAMILIES = {
    villains: ['bond-villains', 'bond-characters', 'batman-villains', 'spiderman-villains', 'marvel-villains', 'superman-villains', 'disney-villains', 'kinds-book-villains', 'fairytale-villains'],
    wizards: ['chars-harry-potter', 'hogwarts-staff', 'hp-creatures', 'hp-places', 'hp-objects', 'wizards-witches', 'magic-spells', 'kinds-magic-objects'],
    myths: ['greek-gods', 'roman-gods', 'norse-mythology', 'egyptian-gods', 'greek-heroes', 'greek-monsters', 'mythical-creatures', 'cryptids', 'legendary-heroes', 'mythical-places',
      'trojan-war', 'japanese-folklore', 'myth-names-in-space', 'monsters', 'kinds-giants', 'arabian-nights', 'king-arthur', 'holiday-folklore-figures', 'dragons', 'fictional-fairies'],
    disney: ['disney-princesses', 'disney-villains', 'disney-sidekicks', 'disney-heroes', 'disney-book-films', 'disney-songs', 'disney-live-action-remakes'],
    comics: ['comic-strips', 'manga-series', 'manga-characters', 'famous-graphic-novels', 'european-comics', 'archie-characters', 'comic-animals', 'comic-places', 'peanuts-characters', 'sidekicks', 'secret-identities'],
    superheroes: ['marvel-heroes', 'dc-heroes', 'xmen-characters', 'superhero-movies', 'superpowers', 'superhero-teams', 'mcu-films', 'marvel-villains', 'batman-villains', 'spiderman-villains', 'superman-villains', 'secret-identities'],
    bookseries: ['books-kids-series', 'fantasy-books'],
    dinosaurs: ['kinds-dinosaurs', 'dinosaurs-real'],
    christmas: ['christmas-characters', 'christmas-stories'],
  };
  const familiesOf = new Map();
  for (const [f, ids] of Object.entries(FAMILIES)) for (const id of ids) familiesOf.set(id, [...(familiesOf.get(id) || []), 'family:' + f]);
  const marks = (id) => [topic(id), ...(familiesOf.get(id) || [])];
  const freshDays = new Map();
  function freshDay(prompts, day) {
    const key = prompts.length + ':' + day;
    if (freshDays.has(key)) return freshDays.get(key);
    const asked = new Set();
    for (let d = 1; d < day; d++) for (const m of ['daily', 'sequel']) for (const p of promptsFor(prompts, m, d)) marks(p.id).forEach((x) => asked.add(x));
    const out = { daily: [], sequel: [] }, today = new Set();
    const isNew = (p) => !marks(p.id).some((x) => asked.has(x) || today.has(x));
    const take = (which, p) => { out[which].push(p); marks(p.id).forEach((x) => today.add(x)); };
    const r = rng(day * 9173 + 17);
    const pool = prompts.filter((p) => inDeck(p, 'daily', day) || inDeck(p, 'sequel', day)).sort(byId).map((p) => [r(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    for (const which of ['daily', 'sequel']) {
      for (const p of deckDay(prompts, which, day)) if (out[which].length < 7 && isNew(p)) take(which, p);
      for (const p of pool) if (out[which].length < 7 && isNew(p)) take(which, p);
    }
    for (const which of ['daily', 'sequel']) {
      if (out[which].length < 7 && typeof console !== 'undefined') console.warn(`BOOKILLION: day ${day} ${which} has only ${out[which].length} new prompts; add new ones to FIXED`);
      for (const p of deckDay(prompts, which, day)) if (out[which].length < 7 && !out[which].includes(p)) out[which].push(p);
    }
    freshDays.set(key, out);
    return out;
  }
  // From SEQUEL_APART_DAY: Sequel players have played the daily fall too, so the Sequel never asks anything that was ever in
  // a daily fall; and the same topic under another prompt counts as asked (Game of Thrones places, then its characters).
  const SEQUEL_APART_DAY = 10;
  const SAME = [['got-chars', 'got-places', 'chars-asoiaf'], ['alice-characters', 'chars-alice'], ['cats', 'fictional-cats'], ['dogs', 'fictional-dogs'],
    ['twilight-chars', 'chars-twilight'], ['fairy-tale-titles', 'fairy-tales'], ['famous-graphic-novels', 'graphic-novels'], ['books-scary', 'horror-books'],
    ['disney-book-films', 'book-to-animated'], ['hp-objects', 'kinds-magic-objects'], ['chars-sherlock', 'detectives'], ['greek-monsters', 'mythical-creatures', 'monsters']];
  const topicOf = new Map(SAME.flatMap((g) => g.map((id) => [id, g[0]])));
  const topic = (id) => topicOf.get(id) || id;
  const promptsFor = (prompts, mode, day) => {
    const fixed = FIXED[day] && FIXED[day][mode === 'sequel' ? 'sequel' : 'daily'];
    if (fixed) { const ps = fixed.map((id) => prompts.find((p) => p.id === id)).filter(Boolean); if (ps.length === 7) return ps; }
    if (day >= NO_REPEAT_DAY) return freshDay(prompts, day)[mode === 'sequel' ? 'sequel' : 'daily'];
    if (day >= NEW_DAY) return deckDay(prompts, mode === 'sequel' ? 'sequel' : 'daily', day);
    return mode === 'sequel' ? pickSequel(prompts, day) : pickPrompts(prompts, day, true);
  };

  // every set a day has had: today's first, then the one it replaced (if any)
  const setsFor = (prompts, mode, day) => {
    const old = REPLACED[day] && REPLACED[day][mode === 'sequel' ? 'sequel' : 'daily'];
    const ps = (old || []).map((id) => prompts.find((p) => p.id === id)).filter(Boolean);
    return [promptsFor(prompts, mode, day), ...(ps.length === 7 ? [ps] : [])];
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

  root.BK_RULES = { themesOf, OPEN, normTitle, openFits, offListPct, NEW_DAY, BOOKS, booksFor, hintAnswer, hintName, capHinted, TIERS, TIMEOUT, tierFor, LAUNCH, dayFromDate, rng, pickPrompts, pickSequel, promptsFor, setsFor, parseList };
})(typeof window !== 'undefined' ? window : globalThis);
