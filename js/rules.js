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

  // Day 1 is the launch day. Players count days by their own local date.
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
  // the day's seven (daily: level-1 prompts only)
  function pickPrompts(prompts, seed, daily) {
    const pool = daily ? prompts.filter((p) => p.level === 1) : prompts;
    return shuffled(pool.length, rng(seed * 9973 + 7)).slice(0, 7).map((i) => pool[i]);
  }
  // the Sequel Pack: 7 more prompts for the day (the same for everyone), never one of the day's daily seven
  function pickSequel(prompts, day) {
    const daily = new Set(pickPrompts(prompts, day, true).map((p) => p.id));
    const pool = prompts.filter((p) => !daily.has(p.id));
    return shuffled(pool.length, rng(day * 7919 + 13)).slice(0, 7).map((i) => pool[i]);
  }
  const promptsFor = (prompts, mode, day) => (mode === 'sequel' ? pickSequel(prompts, day) : pickPrompts(prompts, day, true));

  // an answer file's text ("Name|alias:pct; …") → [{ name, pct, names }]
  function parseList(raw) {
    return String(raw || '').split(';').map((e) => e.trim()).filter(Boolean).map((e) => {
      const i = e.lastIndexOf(':'), names = e.slice(0, i).split('|');
      return { name: names[0], pct: parseFloat(e.slice(i + 1)), names };
    });
  }

  root.BK_RULES = { TIERS, TIMEOUT, tierFor, LAUNCH, dayFromDate, rng, pickPrompts, pickSequel, promptsFor, parseList };
})(typeof window !== 'undefined' ? window : globalThis);
