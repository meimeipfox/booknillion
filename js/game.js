/* BOOKILLION — the daily fall. */
(function () {
  const $ = (s) => document.querySelector(s);
  const W_ = window.WORLD;

  /* ------------------------------------------------------------ tiers (js/rules.js, shared with the server) */
  const R_ = window.BK_RULES;
  const { TIERS, TIMEOUT, tierFor } = R_;

  /* ------------------------------------------------------------ text matching */
  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/&/g, ' and ').replace(/['\u2019`".]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/^(the|a|an) /, '');
  }
  function lev(a, b) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > 3) return 99;
    // edit distance, where swapping two neighbouring letters ("zues" / "zeus") counts as one mistake
    let pp = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
      }
      pp = prev; prev = cur;
    }
    return prev[b.length];
  }
  // a title in front of a name doesn't have to match: "Mrs Sprout" finds Professor Sprout, "Tumnus" finds Mr. Tumnus
  const TITLE = /^(mr|mrs|ms|miss|mister|madam|madame|mme|professor|prof|dr|doctor|sir|dame|lady|lord|captain|capt|king|queen|prince|princess|uncle|aunt|auntie|headmaster|headmistress|inspector|detective|general|count|countess|baron|baroness|duke|duchess) (?!of )(?=\S{3})/;
  const untitled = (n) => n.replace(TITLE, '');
  const tol = (n) => (n <= 4 ? 0 : n <= 8 ? 1 : n <= 14 ? 2 : 3);
  const close = (n, k) => n === k || lev(n, k) <= tol(Math.min(n.length, k.length)) ||
    (k.length >= 5 && n.startsWith(k + ' ')) || (n.length >= 8 && n.split(' ').length >= 2 && k.startsWith(n + ' '));

  // Answer lists are built offline (tools/answers/build.mjs) and loaded only for the prompts being played.
  const ANS_V = '17';
  const loading = {};
  function loadList(p) {
    if (p.list) return Promise.resolve();
    loading[p.id] = loading[p.id] || new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'data/answers/' + p.id + '.js?v=' + ANS_V;
      s.onload = () => {
        const raw = (window.BK_ANSWERS || {})[p.id] || '';
        p.list = raw.split(';').map((e) => e.trim()).filter(Boolean).map((e) => {
          const i = e.lastIndexOf(':'), names = e.slice(0, i).split('|');
          const keys = names.map(norm);
          for (const k of keys.slice()) { const u = untitled(k); if (u !== k && !keys.includes(u)) keys.push(u); }
          return { name: names[0], pct: parseFloat(e.slice(i + 1)), keys };
        });
        ok();
      };
      s.onerror = () => { delete loading[p.id]; fail(new Error('could not load answers for ' + p.id)); };
      document.head.append(s);
    });
    return loading[p.id];
  }
  const ensureLists = (ps) => Promise.all(ps.map(loadList));

  /* Descriptions: hand-written keywords for an answer, so "the girl who went through the wardrobe" can find Lucy
   * Pevensie with no name typed. data/describe/<prompt id>.js (not every prompt has one) holds
   * { "Answer name": ["wardrobe girl", "youngest pevensie"] }: every word of one phrase must be in what was typed.
   * It's only ever offered as a suggestion ("→ Lucy Pevensie?"), confirmed with enter, like a misspelling. */
  const describing = {};
  function loadDescriptions(p) {
    if (p.desc !== undefined) return Promise.resolve();
    describing[p.id] = describing[p.id] || new Promise((ok) => {
      const s = document.createElement('script');
      s.src = 'data/describe/' + p.id + '.js?v=' + ANS_V;
      s.onload = () => { p.desc = ((window.BK_DESCRIBE || {})[p.id]) || null; ok(); };
      s.onerror = () => { p.desc = null; ok(); };            // no descriptions for this prompt
      document.head.append(s);
    });
    return describing[p.id];
  }
  const DSTOP = new Set(['the', 'a', 'an', 'who', 'whom', 'that', 'which', 'what', 'is', 'was', 'are', 'were', 'with', 'of', 'in', 'on', 'at', 'to',
    'from', 'and', 'his', 'her', 'their', 'its', 'he', 'she', 'it', 'they', 'one', 'guy', 'person', 'character', 'thing', 'about', 'by', 'for', 'has',
    'had', 'have', 'there', 'this', 'into', 'like', 'very', 'really', 'called', 'named', 'name', 'some', 'just']);
  const dstem = (w) => (w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
  const dwords = (s) => norm(s).split(' ').filter((w) => w && !DSTOP.has(w)).map(dstem);
  function describeMatch(p, raw) {
    if (!p.desc) return null;
    const typed = new Set(dwords(raw));
    if (!typed.size) return null;
    let best = null, bn = 0, tie = false;
    for (const [name, phrases] of Object.entries(p.desc)) {
      for (const ph of phrases) {
        const ws = dwords(ph);
        if (!ws.length || !ws.every((w) => typed.has(w))) continue;
        if (ws.length > bn) { best = name; bn = ws.length; tie = false; } else if (ws.length === bn && name !== best) tie = true;
      }
    }
    if (!best || tie) return null;                           // nothing, or two answers fit equally: don't guess
    const a = p.list.find((x) => x.name === best);
    return a ? { ...a, suggest: true } : null;
  }

  // a near-miss spelling (not just extra or missing words at the end): offer it, don't take it
  const typo = (n, k) => n !== k && !n.startsWith(k + ' ') && !k.startsWith(n + ' ');
  function matchCurated(p, raw) {
    const tries = [norm(raw)];
    const noBy = tries[0].replace(/ by .*$/, '');
    if (noBy !== tries[0] && noBy.length > 1) tries.push(noBy);
    const bare = untitled(tries[0]);
    if (bare !== tries[0]) tries.push(bare);
    for (const n of tries) for (const a of p.list) if (a.keys.includes(n)) return a;
    for (const n of tries) {
      let best = null, bd = 999;
      for (const a of p.list) for (const k of a.keys) {
        if (!close(n, k)) continue;
        const d = typo(n, k) ? 100 + lev(n, k) : 0;
        if (d < bd) { bd = d; best = a; }
      }
      if (best) return bd >= 100 ? { ...best, suggest: true } : best;
    }
    return suggestFor(p, tries[0]);
  }
  // A wider net, for suggestions only (the player confirms them): a few more wrong letters ("scroug" → Scrooge), or one
  // word of a longer name ("ebenizer" → Ebenezer Scrooge). Same first letter, so the guesses stay sensible.
  const stol = (n) => (n <= 3 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : n <= 14 ? 3 : 4);
  const FILLER = new Set(['the', 'and', 'of', 'von', 'van', 'del', 'des', 'mr', 'mrs', 'miss', 'sir', 'lady', 'lord', 'king', 'queen', 'prince', 'princess', 'saint', 'great', 'little', 'big', 'old', 'red', 'man', 'woman']);
  function suggestFor(p, n) {
    if (n.length < 3) return null;
    let best = null, bd = 999;
    const consider = (a, k, base) => {
      if (k[0] !== n[0]) return;
      const d = lev(n, k);
      if (d > stol(Math.min(n.length, k.length))) return;
      const score = base + d;
      if (score < bd || (score === bd && a.pct > best.pct)) { bd = score; best = a; }
    };
    for (const a of p.list) for (const k of a.keys) {
      consider(a, k, 0);
      if (!n.includes(' ') && k.includes(' ') && !FILLER.has(n)) for (const w of k.split(' ')) if (w.length >= 3 && !FILLER.has(w)) consider(a, w, 10);
    }
    return best && { ...best, suggest: true };
  }

  // TESTING ONLY: answers that always count as one in a bookillion. Empty this list before launch.
  const TEST_BOOKILLION = { 'dating plan': 'Dating Plan \u2014 Sara Desai' };
  async function judge(p, raw) {
    const n = norm(raw), key = Object.keys(TEST_BOOKILLION).find((k) => n === k || n.startsWith(k + ' '));
    const test = key && TEST_BOOKILLION[key];
    if (test) return { ok: true, name: test, pct: 0, src: 'crowd' };
    await loadList(p);
    const hit = matchCurated(p, raw);
    if (hit && !hit.suggest) return { ok: true, name: hit.name, pct: hit.pct, src: 'crowd' };
    if (hit) return { ok: false, suggest: hit.name, hit };
    // not on the list: on book prompts, a real book that fits still counts (the server checks Open Library)
    if (R_.OPEN[p.id]) {
      try {
        const r = await fetch(`/api/lookup?p=${encodeURIComponent(p.id)}&q=${encodeURIComponent(raw)}`);
        const d = r.ok ? await r.json() : null;
        if (d && d.ok) return { ok: true, name: d.name, pct: d.pct, src: 'library' };
      } catch (e) { /* offline or Open Library is down: treated as not found */ }
    }
    // a description ("the girl who went through the wardrobe"): offered as a suggestion, never taken on its own
    await loadDescriptions(p);
    const d = describeMatch(p, raw);
    if (d) return { ok: false, suggest: d.name, hit: d };
    return { ok: false };
  }

  /* ------------------------------------------------------------ daily */
  // A new fall starts for everyone at the same moment: midnight UTC (the server counts days the same way).
  // ...by the server's clock, not the device's: setting a phone's date ahead mustn't open tomorrow's fall early.
  // The gap to the server's clock is remembered, so a visit starts on the right day before /api/now answers.
  const CLOCK = 'bookillion.clock';
  let clockSkew = (() => { try { return Number(localStorage.getItem(CLOCK)) || 0; } catch (e) { return 0; } })();
  const serverNow = () => Date.now() + clockSkew;
  const clockSync = (async () => {
    try {
      const t0 = Date.now(), r = await fetch('/api/now', { cache: 'no-store' }), { now } = await r.json(), t1 = Date.now();
      if (Number.isFinite(now)) { clockSkew = Math.round(now - (t0 + t1) / 2); try { localStorage.setItem(CLOCK, String(clockSkew)); } catch (e) { /* private mode */ } }
    } catch (e) { /* offline: the device's clock it is, and the server still refuses any day after today */ }
  })();
  function dayNo(d) {
    d = d || new Date(serverNow());
    return R_.dayFromDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  // time left until the next fall, as "03:24:10"
  function untilNext() {
    const now = new Date(serverNow()), next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    const s = Math.max(0, Math.ceil((next - now) / 1000)), two = (n) => String(n).padStart(2, '0');
    return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  }
  // the countdowns on the meadow and the end screen; when the day turns, a player who isn't mid-fall gets the new one
  // Everyone plays the same seven: the day's. A fall still open when the day turns (a phone tab left mid-fall overnight)
  // never goes on with yesterday's prompts: the question being answered may finish, then the page loads today's fall.
  const NEWDAY = 'bookillion.newday';
  function dayTurned() {
    if (dayNo() === G.day) return false;
    try { if (G.state !== 'start' && G.state !== 'end') sessionStorage.setItem(NEWDAY, '1'); } catch (e) { /* private mode */ }
    location.reload();
    return true;
  }
  function tickNext() {
    if (dayNo() !== G.day) {
      if (G.state !== 'prompt') { dayTurned(); return; }
      for (const el of document.querySelectorAll('.nextIn')) el.textContent = 'NOW';
      return;
    }
    const t = untilNext();
    for (const el of document.querySelectorAll('.nextIn')) el.textContent = t;
  }
  // the day's prompts come from js/rules.js, so the server can check a fall against the very same seven
  const pickPrompts = (seed, daily) => R_.pickPrompts(window.PROMPTS, seed, daily);
  const pickSequel = (day) => R_.pickSequel(window.PROMPTS, day);
  const promptsFor = (mode, day) => R_.promptsFor(window.PROMPTS, mode, day);
  // the set a fall was played on: a day's set can change partway (rules.js REPLACED), so match the questions already answered
  const playedSet = (mode, day, fits) => { const sets = R_.setsFor(window.PROMPTS, mode, day); return sets.find(fits) || sets[0]; };
  // today's fall already finished — on today's set: one finished on a set that was replaced since doesn't count, so the new set can be played too
  const doneToday = (mode) => { const d = (mode === 'sequel' ? store.seq : store.days)[G.day]; return d && sameQs(d.answers)(promptsFor(mode, G.day)) ? d : null; };
  const sameQs = (answers) => (ps) => (answers || []).every((a, i) => !a || !ps[i] || a.q === ps[i].q);
  const STORE_KEY = 'bookillion.v1';
  const store = (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; } })();
  store.days = store.days || {};
  store.seq = store.seq || {};   // Sequel Pack results, by day
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* private mode */ } };

  /* ------------------------------------------------------------ sound */
  const SND = {
    on: localStorage.getItem('bn.sound') !== '0', ac: null,
    beep(f, d, type, v, delay) {
      if (!this.on) return;
      try {
        this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)();
        const c = this.ac, o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + (delay || 0);
        o.type = type || 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(v || 0.04, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (d || 0.08));
        o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + (d || 0.08) + 0.02);
      } catch (e) { /* no audio */ }
    },
    arp(n) { const N = [523, 659, 784, 988, 1175, 1319, 1568, 2093]; for (let i = 0; i <= n; i++) this.beep(N[i], 0.14, 'square', 0.035, i * 0.07); },
    fall() { for (let i = 0; i < 8; i++) this.beep(900 - i * 90, 0.08, 'triangle', 0.035, i * 0.05); },
    pomf(n) { this.beep(110 + n * 12, 0.18, 'sine', 0.09); this.beep(220 + n * 30, 0.08, 'triangle', 0.04, 0.03); },
    tick() { this.beep(1800 + Math.random() * 600, 0.015, 'square', 0.012); },
  };

  /* ------------------------------------------------------------ state */
  const G = {
    state: 'start', mode: 'daily', day: dayNo(), prompts: [], i: 0,
    miles: 0, milesShown: 0, score: 0, scoreShown: 0, answers: [], hints: [], timeLeft: 25, checking: false,
    fall: null, introT: 0, surpriseShown: false, zone: -1,
  };
  const cam = { x: 0, y: 0 };
  let W = 0, H = 0, U = 4, Wu = 0, Hu = 0, dpr = 1, OX = 0;   // OX: the canvas's left edge on screen
  const bg = $('#bg'), fg = $('#fg');
  const bctx = bg.getContext('2d'), fctx = fg.getContext('2d');
  let rEff = 1, rPulse = 0, bufKey = '';
  const alice = { x: -34, y: -10, a: 1 };
  const rabbit = { x: -14, y: 0, a: 1 };
  const flyImg = new Image(); flyImg.src = 'assets/butterfly.png?v=1';
  const fly = { x: -60, y: -40, a: 0 };            // the blue butterfly that leads Alice to the looking-glass (sequel)

  function resize() {
    // the canvas's own box: the whole window, or the centre column on wide screens with ads (css)
    const box = fg.getBoundingClientRect();
    W = Math.round(box.width) || innerWidth; H = Math.round(box.height) || innerHeight; OX = box.left; dpr = Math.min(2, devicePixelRatio || 1);
    U = Math.max(2.4, Math.min(H / 180, W / 110));
    Wu = W / U; Hu = H / U;
    cam.x = -Wu / 2;
    fg.width = Math.round(W * dpr); fg.height = Math.round(H * dpr);
    bufKey = '';
    fitTitle();
  }

  // Phones: the title sits in the patch of sky between the edge trees' leaves and the far hedge, never on them.
  // This mirrors the meadow's own layout (js/world.js drawSurface, start camera at -0.62 Hu): it finds where the
  // leaves end above the title's width and where the hedge begins, then sizes the logo (750/1529 as tall as it
  // is wide, plus ~24px for THE DAILY FALL) to fit, centred in that gap. Bigger screens keep the CSS layout.
  function fitTitle() {
    const st = document.getElementById('start');
    if (!st) return;
    if (W > 600) { st.style.removeProperty('--titleTop'); st.style.removeProperty('--logoW'); return; }
    const Wh = Math.max(Wu, 200), g = Math.min(1, Wh / 288), sh = (Wh - Wu) * 0.05;
    const L = -Wu / 2 - sh, Rr = Wu / 2 + sh, sTop = -0.62 * Hu, cTop = sTop - 10;
    const crowns = [[L + Wh * 0.06, cTop + 26, Wh * 0.17, 40 * g], [Rr - Wh * 0.05, cTop + 22, Wh * 0.18, 38 * g]];
    const leafEnd = x => Math.max(sTop, ...crowns.map(([cx, cy, rx, ry]) => {
      const u = (x - cx) / rx; return Math.abs(u) < 1 ? cy + ry * Math.sqrt(1 - u * u) * 1.08 + 2 : -Infinity;   // +8% and 2u for the ragged clumps
    }));
    const px = y => (y - sTop) * U, hedge = px(-47) - 6, ASPECT = 750 / 1529, SUB = 24;
    let w = Math.min(W * 0.66, W - 116, 340), top = 60;
    for (; w >= 140; w -= 4) {
      let end = sTop;
      for (let x = -w / 2 / U; x <= w / 2 / U; x += 1) end = Math.max(end, leafEnd(x));
      const from = Math.max(px(end) + 6, 56), h = w * ASPECT + SUB;
      if (from + h <= hedge) { top = from + (hedge - from - h) / 2; break; }
      top = from;
    }
    st.style.setProperty('--titleTop', Math.round(top) + 'px');
    st.style.setProperty('--logoW', Math.round(w) + 'px');
  }

  /* ------------------------------------------------------------ UI helpers */
  const show = (el, on) => { el.hidden = !on; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  // progress: one pixel heart per prompt, filled with a gradient of the tier's colour once answered
  const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
  const HEART_PX = []; HEART.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') HEART_PX.push([x + 1, y + 1]); }));
  const OUTLINE_PX = (() => { const on = new Set(HEART_PX.map(([x, y]) => x + ',' + y)), out = new Set();
    for (const [x, y] of HEART_PX) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (!on.has(k)) out.add(k); }
    return [...out].map((k) => k.split(',').map(Number)); })();
  const mix = (hex, to, f) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
    const ch = (s) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f);
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1); };
  function heartSVG(k, state, color) {
    const id = 'hg' + k, rects = (px, fill) => px.map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`).join('');
    const line = state === 'done' ? '#1a0f16' : state === 'cur' ? '#f1c34a' : 'rgba(245,234,214,.45)';
    let fill = state === 'cur' ? '#5a1622' : '#24142b', defs = '';
    if (state === 'done') {
      defs = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${mix(color, '#ffffff', 0.55)}"/><stop offset=".45" stop-color="${color}"/><stop offset="1" stop-color="${mix(color, '#000000', 0.4)}"/></linearGradient></defs>`;
      fill = `url(#${id})`;
    }
    const shine = state === 'done' ? '<rect x="2" y="2" width="1" height="1" fill="#ffffff" opacity=".85"/>' : '';
    return `<svg viewBox="0 0 9 8" shape-rendering="crispEdges" aria-hidden="true">${defs}${rects(OUTLINE_PX, line)}<path d="${HEART_PX.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')}" fill="${fill}"/>${shine}</svg>`;
  }
  function setHUD() {
    const n = G.prompts.length || 7;
    $('#progLabel').textContent = `PROMPT ${Math.min(G.i + 1, n)} OF ${n}`;
    const pips = $('#pips');
    if (pips.children.length !== n) pips.innerHTML = '<i></i>'.repeat(n);
    [...pips.children].forEach((el, k) => {
      const a = G.answers[k], state = a ? 'done' : k === G.i ? 'cur' : '';
      const key = state + (a ? a.tier.id : '');
      if (el.dataset.k !== key) { el.dataset.k = key; el.className = state; el.innerHTML = heartSVG(k, state, a && a.tier.color); el.title = a ? a.tier.name : ''; }
    });
  }
  function pctText(pct, src) {
    if (src === 'library') return 'not on our list \u00b7 a real book from the library';
    if (pct >= 1) return `${pct % 1 ? pct.toFixed(1) : pct}% of readers said this`;
    const one = Math.round(100 / pct);
    return `about 1 in ${fmt(one)} readers said this`;
  }
  let toastTimer = 0, blushOn = false;
  function toast(text) {
    const el = $('#zoneToast');
    el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 2800);
  }

  // A big pop-up for a purchase (a Book pack: the book and +N; the Sequel Pack: the butterfly and + SEQUEL).
  // It goes inside an open dialog when there is one, so the shop doesn't cover it.
  function buyPop(icon, text) {
    const el = document.createElement('div');
    el.className = 'buyPop'; el.setAttribute('role', 'status');
    el.innerHTML = `<img src="assets/${icon}.png" alt=""><b></b>`;
    el.querySelector('b').textContent = text;
    (document.querySelector('dialog[open]') || document.body).append(el);
    el.addEventListener('animationend', () => el.remove());
    setTimeout(() => el.remove(), 3000);
  }

  /* ------------------------------------------------------------ flow */
  function refreshStart() {
    const done = doneToday('daily');
    $('#fallNo').textContent = `FALL #${G.day} \u00b7 STREAK ${store.streak || 0}`;
    const pd = !done && readPaused('daily'), ps = !doneToday('sequel') && readPaused('sequel');
    const at = (p) => `${Math.min(7, p.i + 1)}/7`;                    // the prompt they'll be on
    const label = done ? 'SEE TODAY\u2019S FALL' : pd ? `CONTINUE YOUR FALL \u00b7 ${at(pd)}` : store.days[G.day] ? 'PLAY TODAY\u2019S NEW SET' : 'FOLLOW THE WHITE RABBIT', sp = '<i class="spade" aria-hidden="true"></i>';
    $('#sequelBtn').innerHTML = `<img class="bfIcon" src="assets/butterfly.png" alt="">${ps ? `CONTINUE SEQUEL \u00b7 ${at(ps)}` : 'SEQUEL PACK'}`;
    $('#startBtn').innerHTML = `${sp} ${label} ${sp}`;
  }

  // The Sequel Pack is a $3 lifetime unlock, sold through Tebex (see worker/sequel-*.js): one purchase opens a new
  // sequel every day, for good. ?sequel=1 unlocks it for testing, but only on this computer (localhost).
  const SEQUEL_FREE = false;
  const SEQUEL_USD = 3;                   // must match the package price in Tebex
  const SEQUEL_PRICE = '$' + SEQUEL_USD;
  // On sale yet? While false, the shop shows the pack as "coming soon" (anyone who already bought it can still play).
  const SEQUEL_ON_SALE = true;
  // Book packs on sale yet? (same idea; the packs and the Books they give are set on the server: PACKS in worker/purchases.js)
  const PACKS_ON_SALE = true;
  // Before the shop opens to everyone: bookillion.com/?shoptest=1 opens every checkout button, in this tab only.
  // (Payments made this way are real: use a 100%-off Tebex coupon to test for free.)
  const shopTest = (() => { try {
    if (new URLSearchParams(location.search).get('shoptest') === '1') sessionStorage.setItem('bookillion.shoptest', '1');
    return sessionStorage.getItem('bookillion.shoptest') === '1';
  } catch (e) { return false; } })();
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  // The Sequel Pack belongs to the signed-in account: it unlocks on every device you sign in on, and signing out
  // locks it again until you sign back in (js/account.js fills this in from the server). Until the server answers,
  // this browser's note of the last signed-in answer stands in, so owners don't flash locked on load.
  let ownedSequel = (() => { try { return !!localStorage.getItem('bookillion.sequel'); } catch (e) { return false; } })();
  const ownedOutfits = new Set();     // outfits bought with Books on the signed-in account
  const hasSequel = () => SEQUEL_FREE || ownedSequel || (isLocal && new URLSearchParams(location.search).get('sequel') === '1');

  // ---- buying the Sequel Pack: our server asks Tebex for a checkout page; back here, it asks Tebex whether it was paid
  const PENDING = 'bookillion.sequelPending';
  function paintShop(msg) {
    const owned = hasSequel(), btn = $('#buySequel'), price = $('#sequelPrice'), note = $('#shopNote');
    if (!owned && !(SEQUEL_ON_SALE || shopTest)) {
      btn.disabled = true; btn.textContent = 'COMING SOON';
      price.innerHTML = `${SEQUEL_PRICE} <small>yours for life</small>`;
      note.textContent = msg || 'The Sequel Pack opens very soon. Check back!';
      return;
    }
    btn.disabled = false;
    btn.textContent = owned ? 'PLAY THE SEQUEL' : `BUY \u00b7 ${SEQUEL_PRICE}`;
    price.innerHTML = owned ? 'UNLOCKED <small>for life</small>' : `${SEQUEL_PRICE} <small>once \u00b7 yours for life</small>`;
    note.textContent = msg || (owned ? 'A new sequel every day.' : 'Pay once, play a new sequel every day, forever. Sign in to buy; it unlocks on every device you sign in on. Secure checkout by Tebex. All sales are final.');
  }
  function showShop() { for (const d of document.querySelectorAll('dialog[open]')) d.close(); $('#shopDlg').showModal(); }
  const SIGN_IN_TO_BUY = 'Sign in to buy from the shop. Purchases belong to your account, so we can always help if something goes wrong.';
  async function buySequel() {
    if (!(SEQUEL_ON_SALE || shopTest)) return;
    if (window.BK_ACCOUNT && !(await window.BK_ACCOUNT.needSignIn(SIGN_IN_TO_BUY))) return;
    const btn = $('#buySequel');
    btn.disabled = true; btn.textContent = 'OPENING CHECKOUT\u2026';
    try {
      const r = await fetch('/api/sequel/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ day: G.day }) });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401 && window.BK_ACCOUNT) { paintShop(); window.BK_ACCOUNT.needSignIn(SIGN_IN_TO_BUY); return; }
      if (d.error === 'already_owned') { ownedSequel = true; goAdFree(); paintShop('You already own the Sequel Pack. Enjoy!'); return; }
      if (!r.ok || !d.url || !d.ident) throw new Error(d.error || 'checkout');
      try { localStorage.setItem(PENDING, JSON.stringify({ ident: d.ident, day: G.day, at: Date.now() })); } catch (e) { /* private mode */ }
      if (window.gtag) gtag('event', 'begin_checkout', { currency: 'USD', value: SEQUEL_USD, items: [{ item_id: 'sequel', item_name: 'Sequel Pack' }] });
      location.href = d.url;
    } catch (e) {
      paintShop('Checkout couldn\u2019t open just now. Please try again in a moment.');
    }
  }
  async function confirmSequel() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PENDING)); } catch (e) { p = null; }
    const q = new URLSearchParams(location.search), back = q.get('sequel');
    if (back) history.replaceState(null, '', location.pathname);       // tidy the address bar
    if (back === 'cancel') { try { localStorage.removeItem(PENDING); } catch (e) {} return; }
    if (!p || !p.ident || Date.now() - (p.at || 0) > 864e5) { try { localStorage.removeItem(PENDING); } catch (e) {} return; }
    const tries = back === 'paid' ? 8 : 1;                               // payment can take a few seconds to settle
    for (let i = 0; i < tries; i++) {
      try {
        const r = await fetch('/api/sequel/status?basket=' + encodeURIComponent(p.ident), { cache: 'no-store' });
        const d = await r.json();
        if (d.paid) {
          try { localStorage.setItem('bookillion.sequel', 'owned'); localStorage.removeItem(PENDING); } catch (e) {}
          if (window.gtag) gtag('event', 'purchase', { transaction_id: p.ident, currency: 'USD', value: SEQUEL_USD, items: [{ item_id: 'sequel', item_name: 'Sequel Pack' }] });
          ownedSequel = true; goAdFree();
          paintShop('Thank you! The Sequel Pack is yours for life: a new sequel every day.');
          showShop();
          buyPop('butterfly', '+ SEQUEL');
          return;
        }
        if (d.missing) break;
      } catch (e) { /* network hiccup: try again */ }
      if (i < tries - 1) await new Promise((res) => setTimeout(res, 2500));
    }
    if (back === 'paid') { paintShop('We couldn\u2019t confirm your payment yet. Reload in a minute, or email owner@bookillion.com.'); showShop(); }
  }

  // ---- buying a Book pack: the same trip to Tebex. Back here, our server asks Tebex whether it was paid and only then
  // adds the Books, once (a buyer who closes the tab gets them the next time their account loads).
  const PACK_USD = { handful: 1, satchel: 5, library: 10 };   // only for analytics: Tebex charges, the server pays out
  const PACK_PENDING = 'bookillion.packPending';
  const packsOpen = () => PACKS_ON_SALE || shopTest;
  const n0 = (n) => Number(n || 0).toLocaleString('en-US');
  function paintPacks(msg) {
    const open = packsOpen();
    for (const b of document.querySelectorAll('[data-pack]')) { b.disabled = !open; b.textContent = '$' + PACK_USD[b.dataset.pack]; }
    $('#packsSoon').hidden = open;
    $('#packsNote').textContent = msg || (open
      ? 'Every fall earns Books for free, too. Sign in to buy; Books stay on your account. Secure checkout by Tebex. All sales are final: no refunds.'
      : 'Coming soon. Every fall earns Books for free, too. Sign in to buy.');
  }
  async function buyPack(pack) {
    if (!packsOpen() || !PACK_USD[pack]) return;
    if (window.BK_ACCOUNT && !(await window.BK_ACCOUNT.needSignIn(SIGN_IN_TO_BUY))) return;
    const btns = document.querySelectorAll('[data-pack]'), btn = document.querySelector(`[data-pack="${pack}"]`);
    for (const b of btns) b.disabled = true;
    btn.textContent = '\u2026';
    try {
      const r = await fetch('/api/books/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pack }) });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401 && window.BK_ACCOUNT) { paintPacks(); window.BK_ACCOUNT.needSignIn(SIGN_IN_TO_BUY); return; }
      if (!r.ok || !d.url || !d.ident) throw new Error(d.error || 'checkout');
      try { localStorage.setItem(PACK_PENDING, JSON.stringify({ ident: d.ident, pack, at: Date.now() })); } catch (e) { /* private mode */ }
      if (window.gtag) gtag('event', 'begin_checkout', { currency: 'USD', value: PACK_USD[pack], items: [{ item_id: 'books-' + pack, item_name: 'Book pack: ' + pack }] });
      location.href = d.url;
    } catch (e) {
      paintPacks('Checkout couldn\u2019t open just now. Please try again in a moment.');
    }
  }
  async function confirmPack() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PACK_PENDING)); } catch (e) { p = null; }
    const q = new URLSearchParams(location.search), back = q.get('books');
    if (back) history.replaceState(null, '', location.pathname);
    const drop = () => { try { localStorage.removeItem(PACK_PENDING); } catch (e) { /* private mode */ } };
    if (back === 'cancel') { drop(); return; }
    if (!p || !p.ident || Date.now() - (p.at || 0) > 864e5) { drop(); return; }
    const tries = back === 'paid' ? 8 : 1;                               // payment can take a few seconds to settle
    for (let i = 0; i < tries; i++) {
      try {
        const r = await fetch('/api/books/status?basket=' + encodeURIComponent(p.ident), { cache: 'no-store' });
        const d = await r.json();
        if (d.paid) {
          drop();
          if (window.gtag && PACK_USD[p.pack]) gtag('event', 'purchase', { transaction_id: p.ident, currency: 'USD', value: PACK_USD[p.pack], items: [{ item_id: 'books-' + p.pack, item_name: 'Book pack: ' + p.pack }] });
          if (window.BK_ACCOUNT && window.BK_ACCOUNT.refreshWallet) window.BK_ACCOUNT.refreshWallet();
          paintPacks(`Thank you! ${n0(d.pack)} Books are on your account. You now have ${n0(d.books)}.`);
          showShop();
          if (d.pack > 0) buyPop('book', '+' + n0(d.pack));
          return;
        }
        if (d.missing || r.status === 401) break;
      } catch (e) { /* network hiccup: try again */ }
      if (i < tries - 1) await new Promise((res) => setTimeout(res, 2500));
    }
    if (back === 'paid') { paintPacks('We couldn\u2019t confirm your payment yet. Your Books will appear once it goes through; reload in a minute, or email owner@bookillion.com.'); showShop(); }
  }
  const results = (mode) => (mode === 'sequel' ? store.seq : store.days);

  // Going back to the main menu mid-fall parks the fall here (this browser, today only); starting again picks it up.
  const PAUSED = 'bookillion.paused.';
  const readPaused = (mode) => { try { const p = JSON.parse(localStorage.getItem(PAUSED + mode)); return p && p.day === G.day ? p : null; } catch (e) { return null; } };
  const clearPaused = () => { try { localStorage.removeItem(PAUSED + G.mode); } catch (e) { /* private mode */ } };
  function pauseFall() {
    if (G.state === 'start' || G.state === 'end' || (G.state === 'intro' && !G.answers.length)) return;
    const p = { day: G.day, mode: G.mode, i: G.i, miles: G.miles, score: G.score, hints: G.hints, surpriseShown: G.surpriseShown,
      timeLeft: G.state === 'prompt' ? Math.max(0, G.timeLeft - (G.checking || !G.clock ? 0 : (Date.now() - G.clock) / 1000)) : 25,
      answers: G.answers.map((a) => ({ ...a, tier: a.tier.id })) };
    try { localStorage.setItem(PAUSED + G.mode, JSON.stringify(p)); } catch (e) { /* private mode */ }
  }
  function resumeFall(p) {
    G.i = p.i; G.miles = G.milesShown = p.miles; G.score = G.scoreShown = p.score;
    G.answers = p.answers.map((a) => ({ ...a, tier: TIERS.find((t) => t.id === a.tier) || TIMEOUT }));
    G.hints = p.hints || []; G.surpriseShown = !!p.surpriseShown;
    phys.v = 0; phys.phase = 'idle'; G.fall = null; prevBaseY = null;
    show($('#start'), false); show($('#end'), false);
    W_.SCENE_TOP.room = G.mode === 'sequel'; W_.ROOM.ripple = 0; fly.a = 0;
    alice.a = 1; alice.x = 0; alice.y = W_.yOf(G.miles);
    if (G.answers.length > G.i) { showResult(); cam.y = alice.y - 0.26 * Hu; }       // left while falling or on the result card
    else if (G.i >= G.prompts.length) { finish(); cam.y = alice.y - 0.2 * Hu; }
    else { startPrompt(); G.timeLeft = p.timeLeft; G.clock = Date.now(); cam.y = alice.y - 0.6 * Hu; }   // the watch keeps the time that was left (none: it times out)
    G.zone = W_.zoneAtY(cam.y + Hu * 0.5);
    toast('\u2014 PICKING UP WHERE YOU LEFT OFF \u2014');
  }
  let starting = false;
  async function begin(mode) {
    if (starting) return;
    starting = true; await clockSync; starting = false;
    if (dayNo() !== G.day) { location.reload(); return; }   // the server's clock says it's another day: load that one
    if (mode === 'sequel' && !hasSequel()) { document.getElementById('shopBtn').click(); return; }
    SND.beep(880, 0.1);
    if (doneToday(mode)) { G.mode = mode; W_.SCENE_TOP.room = mode === 'sequel'; return showStoredEnd(); }
    const paused = readPaused(mode), prompts = paused ? playedSet(mode, G.day, sameQs(paused.answers)) : promptsFor(mode, G.day);
    starting = true;
    try { await ensureLists(prompts); } catch (e) { starting = false; alert('Sorry, the prompts could not load. Please check your connection and try again.'); return; }
    starting = false;
    G.mode = mode; G.prompts = prompts;
    if (paused) return resumeFall(paused);
    G.i = 0; G.miles = 0; G.milesShown = 0; G.score = 0; G.scoreShown = 0; G.answers = []; G.hints = []; phys.v = 0; phys.phase = 'idle'; G.surpriseShown = false; G.zone = -1;
    show($('#start'), false); show($('#end'), false);
    G.state = 'intro'; G.introT = 0; prevBaseY = null;
    rabbit.a = 1; alice.a = 1; alice.x = -34;
    W_.SCENE_TOP.room = mode === 'sequel'; W_.ROOM.ripple = 0;
    fly.x = -70; fly.y = -36; fly.a = mode === 'sequel' ? 1 : 0;
  }

  /* ------------------------------------------------------------ hints: the commonest answer, mostly hidden.
   * Free a day: 1 for guests, 3 when signed in; more cost Books (js/account.js asks the server). A hinted answer falls no deeper than a Dormouse. */
  const HINTS = 'bookillion.hints';
  const hintsUsed = () => { try { const h = JSON.parse(localStorage.getItem(HINTS)); return h && h.day === G.day ? h.ids : []; } catch (e) { return []; } };
  const noteHint = (id) => { try { localStorage.setItem(HINTS, JSON.stringify({ day: G.day, ids: [...new Set([...hintsUsed(), id])] })); } catch (e) { /* private mode */ } };
  // Guests: one free hint a day, counted on this device; after that a hint costs Books from this device's guest wallet (js/account.js).
  const signedIn = () => !!(window.BK_ACCOUNT && window.BK_ACCOUNT.signedIn());
  const freeHintsLeft = () => Math.max(0, R_.BOOKS.freeHintsGuest - hintsUsed().length);
  // Signed in: the price comes from the server ({ freeLeft, cost, books }), because Books cost real money and the
  // device's own count can be wrong (another device, another account on this one, hints used while signed out).
  let hintQuote = null;
  async function refreshHintQuote() {
    hintQuote = null;
    if (!signedIn() || !window.BK_ACCOUNT.hintQuote) return;
    const i = G.i, q = await window.BK_ACCOUNT.hintQuote(G.mode, G.day);
    if (G.i !== i) return;
    hintQuote = q;
    if (G.state === 'prompt' && !G.hints[G.i]) paintHint();
  }
  function paintHint(msg) {
    const p = G.prompts[G.i], on = !!G.hints[G.i], btn = $('#hintBtn'), txt = $('#hintText');
    btn.hidden = on; btn.disabled = false;
    let lbl;
    const price = (n) => `REVEAL \u00b7 ${n}<img class="bk" src="assets/book.png" alt=" Book${n === 1 ? '' : 's'}">`;
    if (!signedIn()) { const left = freeHintsLeft(); lbl = left > 0 ? `REVEAL \u00b7 ${left} FREE` : price(R_.BOOKS.hint); }
    else if (!hintQuote) lbl = 'REVEAL';                         // price not known yet: only a free hint can be given
    else lbl = hintQuote.cost === 0 ? `REVEAL \u00b7 ${hintQuote.freeLeft} FREE` : price(hintQuote.cost);
    $('#hintLbl').innerHTML = lbl;
    txt.hidden = !on && !msg;
    if (on) txt.innerHTML = '<small>a revealed answer falls like a Dormouse</small>';   // the answer itself is already in the box
    else if (msg) txt.innerHTML = msg;
  }
  async function useHint() {
    if (G.state !== 'prompt') return;
    const inp = $('#answer');
    if (!inp.disabled) inp.focus();           // straight to the answer box (in the tap itself, so phones open the keyboard)
    if (G.hints[G.i]) return;
    const i = G.i, p = G.prompts[i], btn = $('#hintBtn');
    // the most the server may take is the price the button shows (0 when it shows no price)
    const shown = signedIn() && hintQuote ? hintQuote.cost : 0;
    if (shown > 0 && hintQuote.books < shown)
      return paintHint(`A reveal costs ${shown === 1 ? '1 Book' : shown + ' Books'}, and you have ${fmt(hintQuote.books)}. Every fall earns more!`);
    btn.disabled = true; $('#hintLbl').textContent = '\u2026';
    const free = !signedIn() && freeHintsLeft() > 0;
    const r = window.BK_ACCOUNT ? await window.BK_ACCOUNT.hint(G.mode, G.day, p.id, free, shown) : { ok: free, msg: 'You\u2019ve used today\u2019s free reveal.' };
    if (G.state !== 'prompt' || G.i !== i) return;               // time ran out meanwhile
    if (!r.ok) { if (r.quote) hintQuote = r.quote; paintHint(r.msg); btn.disabled = false; return; }
    G.hints[i] = true; noteHint(p.id);
    SND.beep(660, 0.08);
    paintHint();
    if (r.cost) toast(`\u2212${r.cost} BOOK${r.cost === 1 ? '' : 'S'} \u00b7 ${fmt(r.books)} LEFT`);
    refreshHintQuote();
    // the hinted answer goes straight into the answer box, ready to SUBMIT
    if (!inp.disabled) { clearPending(); inp.value = R_.hintName(p.list, p.q); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }

  function startPrompt() {
    if (dayTurned()) return;
    const p = G.prompts[G.i];
    G.state = 'prompt'; G.timeLeft = 25; G.checking = false; G.lastTick = 25; G.clock = Date.now(); clearPending();
    $('#pKicker').textContent = `PROMPT ${G.i + 1} OF ${G.prompts.length}`;
    $('#pText').textContent = p.q;
    $('#pMsg').textContent = '';
    const inp = $('#answer'); inp.value = ''; inp.disabled = false;
    $('#drinkBtn').disabled = false; $('#drinkBtn').textContent = 'SUBMIT';
    paintHint(); refreshHintQuote();
    show($('#hud'), true); show($('#promptCard'), true); show($('#answerBar'), true); show($('#result'), false);
    setHUD();
    setTimeout(() => inp.focus(), 60);
  }

  // a suggested correction waits in the box until the player submits it again
  function clearPending() { G.pending = null; $('#answer').classList.remove('suggested'); }
  async function submit(fromTimeout) {
    if (G.state !== 'prompt' || G.checking) return;
    const raw = $('#answer').value.trim();
    if (!raw) { if (fromTimeout) return land(null); return; }
    const pend = G.pending;
    if (pend && raw === pend.text) {
      clearPending(); $('#pMsg').textContent = '';
      // confirmed, or time ran out while the suggestion was showing: they knew it, so it counts
      return land({ ok: true, name: pend.hit.name, pct: pend.hit.pct, src: 'crowd' }, pend.raw);
    }
    clearPending();
    G.checking = true;
    $('#answer').disabled = true; $('#drinkBtn').disabled = true; $('#drinkBtn').textContent = '\u2026';
    $('#pMsg').textContent = 'checking\u2026';
    SND.beep(440, 0.06);
    const res = await judge(G.prompts[G.i], raw);
    G.checking = false;
    if (G.state !== 'prompt') return;                             // left for the main menu meanwhile
    if (res.ok) return land(res, raw);
    // time's up on a misspelling: take the suggestion rather than lose an answer they knew
    if (G.timeLeft <= 0 || fromTimeout) return res.suggest ? land({ ok: true, name: res.hit.name, pct: res.hit.pct, src: 'crowd' }, raw) : land(null);
    if (res.suggest) {
      G.pending = { raw, text: res.suggest, hit: res.hit };
      $('#pMsg').innerHTML = `<span class="fix"><span class="was">\u201c${esc(raw)}\u201d</span> \u2192 <b>\u201c${esc(res.suggest)}\u201d</b></span>`
        + '<small class="fixHow">press enter again to confirm \u00b7 or edit</small>';
      SND.beep(330, 0.08);
      const inp = $('#answer'); inp.disabled = false; inp.value = res.suggest; inp.classList.add('suggested'); inp.focus();
      $('#drinkBtn').disabled = false; $('#drinkBtn').textContent = 'SUBMIT';
      return;
    }
    $('#pMsg').innerHTML = '\u201cWho\u2026 are\u2026 YOU?\u201d \u2014 the Caterpillar has never heard of that. Try another!';
    SND.beep(180, 0.2, 'sawtooth', 0.03);
    face.over = 'worried'; face.until = performance.now() / 1000 + 1.8; tilt.v += 9; shake = 4;
    const inp = $('#answer'); inp.disabled = false; inp.value = ''; inp.focus();
    $('#drinkBtn').disabled = false; $('#drinkBtn').textContent = 'SUBMIT';
    const bar = $('#answerBar'); bar.classList.remove('shake'); void bar.offsetWidth; bar.classList.add('shake');
  }

  // Daily play counts (worker/plays.js): each browser adds itself once per fall, when it answers its first question and when it
  // finishes. Just a number per day on the server, nothing about the player.
  function countPlay(step) {
    const key = `${G.mode}:${G.day}:${step}`;
    let done = [];
    try { done = JSON.parse(localStorage.getItem('bookillion.counted')) || []; } catch (e) { done = []; }
    if (done.includes(key)) return;
    try { localStorage.setItem('bookillion.counted', JSON.stringify([...done, key].slice(-20))); } catch (e) { /* private mode */ }
    fetch('/api/played', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: G.mode, day: G.day, step }), keepalive: true }).catch(() => {});
  }
  function land(res, raw) {
    const hinted = !!G.hints[G.i];
    const tier = res ? (hinted ? R_.capHinted(tierFor(res.pct)) : tierFor(res.pct)) : TIMEOUT;
    const entry = { q: G.prompts[G.i].q, raw: raw || '', name: res ? res.name : '\u2014', pct: res ? res.pct : null, src: res ? res.src : null, tier, hint: hinted };
    G.answers.push(entry);
    // analytics: someone played at least one question today (counts guests too; a resumed fall doesn't count twice)
    if (G.answers.length === 1) { countPlay('start'); if (window.gtag) gtag('event', 'first_answer', { mode: G.mode, timed_out: !res }); }
    G.score += tier.pts;
    const from = G.miles; G.miles += tier.mi;
    G.state = 'falling';
    show($('#promptCard'), false); show($('#answerBar'), false);
    SND.fall();
    const idx = TIERS.indexOf(tier), T = 0.75 + Math.max(0, idx) * 0.13, D = Math.max(1, G.miles - from);
    phys.phase = 'drop'; phys.v = 0; hop.v = -70; squash.v = 4;
    if (!res) { face.over = 'sad'; face.until = performance.now() / 1000 + 2.5; }
    G.fall = { from, to: G.miles, tier, g: (2 * D) / (T * T), tumble: idx >= 5,
      done() {
        if (tier.id === 'booknillion' && !G.surpriseShown) runSurprise(entry, showResult);
        else showResult();
      } };
    setHUD();
    pauseFall();          // every answer is kept, so a refresh or a closed tab picks up from here
  }

  function showResult() {
    const e = G.answers[G.answers.length - 1];
    G.state = 'result';
    drawTierArt($('#tierArt'), e.tier.id);
    { const ta = $('#tierArt'); ta.classList.remove('pop'); void ta.offsetWidth; ta.classList.add('pop'); }
    $('#tierArt').style.filter = `drop-shadow(0 0 18px ${e.tier.color})`;
    $('#rTier').textContent = e.tier.name; $('#rTier').style.color = e.tier.color;
    $('#rAnswer').textContent = e.tier.id === 'timeout' ? 'no answer' : `\u201c${e.name}\u201d`;
    // Books this answer earns (signed-in players collect them when the fall is saved; a hinted answer earns a Dormouse's)
    const bk = window.BK_ACCOUNT && window.BK_ACCOUNT.signedIn() ? R_.BOOKS.tier[e.tier.id] || 0 : 0;
    $('#rPts').innerHTML = `<b>+${e.tier.pts} PTS</b> \u00b7 fell ${fmt(e.tier.mi)} mi${e.hint ? ' \u00b7 \ud83d\udca1 revealed' : ''}`
      + (bk ? `<span class="rBooks"><img class="bkInline" src="assets/book.png" alt="">+${bk} Books</span>` : '');
    $('#rQuote').textContent = e.tier.quote;
    $('#rPct').textContent = e.pct != null ? pctText(e.pct, e.src) : '';
    $('#nextBtn').innerHTML = G.i + 1 >= G.prompts.length ? 'LAND <i class="spade" aria-hidden="true"></i>' : 'KEEP FALLING <i class="spade" aria-hidden="true"></i>';
    show($('#result'), true); liftResult();
    if (e.tier.id !== 'timeout') SND.arp(TIERS.indexOf(e.tier));
    setHUD();
    setTimeout(() => $('#nextBtn').focus(), 50);
  }

  function next() {
    show($('#result'), false);
    G.i++;
    if (G.i < G.prompts.length) return startPrompt();
    finish();
  }

  function finish() {
    if (dayTurned()) return;
    clearPaused();
    const zi = W_.zoneIndexForMiles(G.miles);
    if (zi === W_.ZONES.length - 1 && !G.surpriseShown) {
      return runSurprise({ name: 'the centre of the earth', tier: TIERS[7], centre: true }, finish);
    }
    const rec = { miles: G.miles, score: G.score, answers: G.answers.map((a) => ({ q: a.q, name: a.name, pct: a.pct, src: a.src, tier: a.tier.id, ...(a.hint ? { hint: true } : {}) })) };
    // the first fall of the day counts; if the day's set was replaced since, the first one on the new set takes its place
    const had = results(G.mode)[G.day], first = !had || (!doneToday(G.mode) && sameQs(rec.answers)(promptsFor(G.mode, G.day)));
    if (G.mode === 'daily' && first) {
      if (!had) store.streak = store.lastDay === G.day - 1 ? (store.streak || 0) + 1 : 1;
      store.lastDay = G.day;
      store.best = Math.max(store.best || 0, G.miles);
      store.days[G.day] = rec; save();
    }
    if (G.mode === 'sequel' && first) { store.seq[G.day] = rec; save(); }   // the sequel never touches the streak
    // signed in? save it to the account too (js/account.js re-checks it on the server for the leaderboard)
    countPlay('finish');
    if (window.gtag) gtag('event', 'fall_complete', { mode: G.mode, miles: G.miles });
    if (window.BK_ACCOUNT) window.BK_ACCOUNT.onFall(G.mode, G.day, G.prompts.map((p) => p.id), G.answers.map((x) => (x.tier === TIMEOUT ? null : x.name)), G.answers.map((x) => !!x.hint));
    showEnd();
  }

  function showStoredEnd() {
    const d = results(G.mode)[G.day];
    G.miles = G.milesShown = d.miles; G.score = G.scoreShown = d.score; phys.v = 0; phys.phase = 'idle'; prevBaseY = null;
    G.answers = d.answers.map((a) => ({ ...a, tier: TIERS.find((t) => t.id === a.tier) || TIMEOUT }));
    G.prompts = playedSet(G.mode, G.day, sameQs(d.answers)); G.i = G.prompts.length;
    show($('#start'), false);
    alice.x = 0; cam.y = W_.yOf(G.miles) - 0.22 * Hu;
    showEnd();
  }

  const SITE = 'bookillion.com';
  // a link to this fall: its link preview is a card of the result (drawn by the server, worker/og.js)
  const TIER_IDS = [...TIERS.map((t) => t.id), TIMEOUT.id];
  function shareUrl() {
    const h = G.answers.map((a) => Math.max(0, TIER_IDS.indexOf(a.tier.id))).join('');
    return `https://bookillion.com/fall?n=${G.day}&m=${G.mode === 'sequel' ? 's' : 'd'}&h=${h}&mi=${Math.round(G.miles)}&p=${Math.round(G.score)}`;
  }
  // withLink: the link on its own line, so Messages and friends turn it into the link preview
  function shareText(withLink = true) {
    const zi = W_.zoneIndexForMiles(G.miles);
    const head = G.mode === 'daily' ? `BOOKILLION #${G.day}` : `BOOKILLION #${G.day} \u00b7 THROUGH THE LOOKING-GLASS`;
    return `${head} \u00b7 ${fmt(G.miles)} mi \u00b7 ${fmt(G.score)} pts \u00b7 landed in ${W_.ZONES[zi].name}` + (withLink ? `\n${shareUrl()}` : '');
  }

  /* ------------------------------------------------------------ the share card: a picture of your fall */
  async function shareCard() {
    const SZ = 1080, cv = document.createElement('canvas'); cv.width = SZ; cv.height = SZ;
    const c = cv.getContext('2d'), seq = G.mode === 'sequel';
    try { await document.fonts.ready; } catch (e) { /* fonts load or not */ }
    // night-plum backdrop (looking-glass teal for the sequel), a soft glow, gold frame and heart corners
    const bgG = c.createLinearGradient(0, 0, 0, SZ);
    bgG.addColorStop(0, seq ? '#123b3c' : '#341f40'); bgG.addColorStop(1, seq ? '#071a1c' : '#140a1a');
    c.fillStyle = bgG; c.fillRect(0, 0, SZ, SZ);
    const glow = c.createRadialGradient(SZ / 2, 560, 40, SZ / 2, 560, 520);
    glow.addColorStop(0, seq ? 'rgba(127,184,255,.22)' : 'rgba(241,195,74,.16)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow; c.fillRect(0, 0, SZ, SZ);
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,246,236,${(0.15 + W_.hash(i, 1, 5) * 0.5).toFixed(2)})`; const s = W_.hash(i, 2, 5) < 0.2 ? 6 : 3; c.fillRect(Math.floor(W_.hash(i, 3, 5) * SZ / 3) * 3, Math.floor(W_.hash(i, 4, 5) * SZ / 3) * 3, s, s); }
    c.strokeStyle = '#f1c34a'; c.lineWidth = 8; c.strokeRect(28, 28, SZ - 56, SZ - 56);
    c.strokeStyle = 'rgba(241,195,74,.45)'; c.lineWidth = 3; c.strokeRect(48, 48, SZ - 96, SZ - 96);
    // the title, red with a cream edge
    const svg = (window.TITLE_SVG || '').replace(/class="tp[^"]*"|style="[^"]*"/g, '').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    const title = async (fill) => { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('fill="#ab1c0e"', `fill="${fill}"`)); await im.decode(); return im; };
    try {
      const tw = 760, th = tw * 750 / 1529, tx = (SZ - tw) / 2, ty = 70;
      const edge = await title('#fff6ec'), red = await title('#c41e3a');
      for (const [dx, dy] of [[-5, 0], [5, 0], [0, -5], [0, 5], [-4, -4], [4, 4], [-4, 4], [4, -4]]) c.drawImage(edge, tx + dx, ty + dy, tw, th);
      c.globalAlpha = 0.5; c.drawImage(edge, tx + 10, ty + 12, tw, th); c.globalAlpha = 1;
      c.drawImage(red, tx, ty, tw, th);
    } catch (e) { c.fillStyle = '#fff6ec'; c.font = '120px "Jersey 10", monospace'; c.textAlign = 'center'; c.fillText('Bookillion', SZ / 2, 250); }
    c.textAlign = 'center'; c.fillStyle = seq ? '#9fd0ff' : '#f1c34a';
    c.font = '34px Silkscreen, monospace';
    const spaced = (s) => s.split('').join(String.fromCharCode(8202));
    c.fillText(spaced(seq ? `THROUGH THE LOOKING-GLASS  #${G.day}` : `THE DAILY FALL  #${G.day}`), SZ / 2, 480);
    // seven pixel hearts, each the colour of its tier
    const n = G.answers.length || 7, cell = 13, hw = 9 * cell, gap = 18, rowW = n * hw + (n - 1) * gap, x0 = Math.round((SZ - rowW) / 2), y0 = 540;
    G.answers.forEach((a, k) => {
      const hx = x0 + k * (hw + gap), col = a.tier.color;
      c.fillStyle = '#120a12'; for (const [x, y] of OUTLINE_PX) c.fillRect(hx + x * cell, y0 + y * cell, cell, cell);
      const gr = c.createLinearGradient(hx, y0 + cell, hx + hw * 0.4, y0 + 7 * cell);
      gr.addColorStop(0, mix(col, '#ffffff', 0.55)); gr.addColorStop(0.45, col); gr.addColorStop(1, mix(col, '#000000', 0.4));
      c.fillStyle = gr; for (const [x, y] of HEART_PX) c.fillRect(hx + x * cell, y0 + y * cell, cell, cell);
      c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(hx + 2 * cell, y0 + 2 * cell, cell, cell);
    });
    // the numbers
    const zi = W_.zoneIndexForMiles(G.miles);
    c.fillStyle = '#fff6ec'; c.font = '96px "Jersey 10", VT323, monospace';
    c.fillText(`${fmt(G.miles)} mi down`, SZ / 2, 790);
    c.fillStyle = '#f19a9e'; c.font = '60px "Jersey 10", VT323, monospace';
    c.fillText(`${fmt(G.score)} pts`, SZ / 2, 856);
    c.fillStyle = 'rgba(245,234,214,.8)'; c.font = '26px Silkscreen, monospace';
    c.fillText(spaced('ALICE LANDED IN'), SZ / 2, 920);
    c.fillStyle = '#f1c34a'; c.font = '44px "Jersey 10", VT323, monospace';
    c.fillText(W_.ZONES[zi].name, SZ / 2, 966);
    c.fillStyle = 'rgba(245,234,214,.55)'; c.font = '24px Silkscreen, monospace';
    c.fillText(spaced(SITE.toUpperCase()), SZ / 2, 1022);
    return new Promise((ok) => cv.toBlob((b) => ok(b), 'image/png'));
  }
  let shareBlob = null;
  async function openShare() {
    const btn = $('#shareBtn');
    // phones and Safari: the share sheet with the score and the link, which Messages shows as a link preview
    if (navigator.share) {
      try { await navigator.share({ text: shareText(false), url: shareUrl() }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; /* sharing failed: fall back to the picture card */ }
    }
    btn.textContent = '\u2026';
    try { shareBlob = await shareCard(); } catch (e) { shareBlob = null; }
    btn.textContent = 'SHARE';
    if (!shareBlob) { try { await navigator.clipboard.writeText(shareText()); btn.textContent = 'COPIED!'; } catch (e) { prompt('Copy your fall:', shareText()); } return; }
    const img = $('#shareImg'); if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(shareBlob);
    const file = new File([shareBlob], `bookillion-${G.day}${G.mode === 'sequel' ? '-sequel' : ''}.png`, { type: 'image/png' });
    show($('#shareNative'), true);
    $('#shareNative').textContent = 'COPY LINK';
    show($('#shareCopy'), !!(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write));
    $('#shareMsg').textContent = '';
    $('#shareNative').onclick = async () => {
      try { await navigator.clipboard.writeText(shareText()); $('#shareMsg').textContent = 'Copied: paste it to a friend.'; }
      catch (e) { prompt('Copy your fall:', shareText()); }
    };
    $('#shareCopy').onclick = async () => {
      try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': shareBlob })]); $('#shareMsg').textContent = 'Image copied: paste it anywhere.'; }
      catch (e) { $('#shareMsg').textContent = 'Couldn\u2019t copy here: try DOWNLOAD instead.'; }
    };
    $('#shareSave').onclick = () => { const a = document.createElement('a'); a.href = img.src; a.download = file.name; document.body.append(a); a.click(); a.remove(); };
    $('#shareDlg').showModal();
  }

  function showEnd() {
    G.state = 'end';
    const zi = W_.zoneIndexForMiles(G.miles);
    show($('#hud'), true); setHUD();
    $('#eZone').textContent = W_.ZONES[zi].name;
    $('#eStats').innerHTML = `<b>${fmt(G.miles)}</b> miles down \u00b7 <b>${fmt(G.score)}</b> pts`;
    const quips = [
      '\u201cI wonder how many miles I\u2019ve fallen by this time?\u201d',
      '\u201cCuriouser and curiouser!\u201d',
      '\u201cIt\u2019s no use going back to yesterday, because I was a different person then.\u201d',
      '\u201cWhy, sometimes I\u2019ve believed as many as six impossible things before breakfast.\u201d',
    ];
    $('#eQuip').textContent = quips[Math.min(quips.length - 1, Math.floor(zi / 2))];
    $('#eList').innerHTML = G.answers.map((a) =>
      `<li><canvas class="em" data-tier="${a.tier.id}" role="img" aria-label="${a.tier.name}"></canvas><span class="eq">${esc(a.q)}</span><span class="ea">${a.hint ? '\ud83d\udca1 ' : ''}${esc(a.name)}</span><span class="et" style="color:${a.tier.color}">${a.tier.name}</span></li>`).join('');
    // each answer's tier, drawn with the same pixel art as the result card (mouse, card, hare, watch…)
    for (const cv of $('#eList').querySelectorAll('canvas.em')) {
      const art = window.SPRITES.tiers[cv.dataset.tier]; if (!art) continue;
      cv.width = art.width; cv.height = art.height; cv.getContext('2d').drawImage(art, 0, 0);
    }
    $('#eNext').innerHTML = G.mode === 'daily' ? 'next fall in <span class="nextIn"></span>' : 'the sequel \u2014 not counted toward your streak \u00b7 a new one in <span class="nextIn"></span>';
    tickNext();
    $('#eKick').textContent = G.mode === 'sequel' ? 'THROUGH THE LOOKING-GLASS, ALICE LANDED IN' : 'ALICE LANDED IN';
    show($('#againBtn'), G.mode === 'daily');
    // the Sequel: a nudge for those who don't have it yet
    $('#againBtn').innerHTML = '<img class="bfIcon" src="assets/butterfly.png" alt="">' + (hasSequel() ? 'PLAY THE SEQUEL'
      : '<span class="seqPitch">GET THE SEQUEL<small>want 7 more prompts every day? yours for life</small></span>');
    show($('#end'), true);
    paintEndBooks();
    fitEndList();
    if (document.fonts) document.fonts.ready.then(() => { if (!$('#end').hidden) fitEndList(); });   // measured again in the real font
  }
  // Books this fall earned (js/account.js fills it in once the server has counted them; kept with the fall's record)
  function paintEndBooks() {
    const el = $('#eBooks'), rec = results(G.mode)[G.day], A = window.BK_ACCOUNT;
    let n = rec && rec.books;
    if (!(n > 0) && A && !A.signedIn()) n = A.guestBooksFor(G.mode, G.day);     // a guest's Books, kept on this device
    if (!(n > 0)) { el.innerHTML = ''; return; }
    el.innerHTML = `<img class="bk" src="assets/book.png" alt=""><b>+${fmt(n)}</b> BOOKS EARNED<button type="button" class="link eSpend">SPEND THEM ON OUTFITS \u203a</button>`;
    el.querySelector('.eSpend').onclick = () => $('#wardrobeBtn').click();
  }
  // the answers list shows three at a time and scrolls for the rest
  function fitEndList() {
    const list = $('#eList'), items = [...list.children], more = $('#eMore');
    list.style.maxHeight = ''; list.scrollTop = 0;
    const shown = W <= 600 && H < 720 ? 2 : 3;      // short phones: two at a time, so the whole card fits
    if (items.length <= shown) { more.hidden = true; return; }
    const h = items.slice(0, shown).reduce((s, li) => s + li.offsetHeight, 0);
    list.style.maxHeight = h + 'px';
    more.hidden = false;
    list.onscroll = () => { more.classList.toggle('done', list.scrollTop + list.clientHeight >= list.scrollHeight - 4); };
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function toMeadow() {
    show($('#end'), false); show($('#hud'), false); show($('#result'), false);
    show($('#promptCard'), false); show($('#answerBar'), false); show($('#surprise'), false);
    G.checking = false; starting = false;
    G.state = 'start'; G.miles = G.milesShown = 0; phys.v = 0; phys.phase = 'idle'; G.fall = null; prevBaseY = null;
    alice.x = -34; alice.a = 1; rabbit.x = -14; rabbit.a = 1; fly.a = 0;
    W_.SCENE_TOP.room = false; W_.ROOM.ripple = 0; G.mode = 'daily';
    refreshStart(); show($('#start'), true);
  }

  /* ------------------------------------------------------------ tier art */
  function drawTierArt(cv, id) {
    const s = window.SPRITES.tiers[id];
    cv.width = s.width; cv.height = s.height;
    cv.style.height = Math.min(150, s.height * 4) + 'px';
    const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(s, 0, 0);
  }

  /* ------------------------------------------------------------ the surprise */
  function runSurprise(entry, cb) {
    G.surpriseShown = true;
    const prev = G.state; G.state = 'surprise';
    const box = $('#surprise'), cv = $('#sCanvas'), txt = $('#sText'), btn = $('#sBtn');
    const c = cv.getContext('2d');
    const VW = 224, VH = 140; cv.width = VW; cv.height = VH;
    show(box, true); btn.hidden = true; txt.innerHTML = ''; txt.className = 'sText';
    const t0 = performance.now() / 1000;
    const cards = Array.from({ length: 70 }, (_, i) => ({ a: Math.random() * 6.28, v: 40 + Math.random() * 110, s: Math.random() * 10 - 5, red: i % 2 }));
    let phase = '';

    /* ---- the Cheshire Cat: a starry night-black cat, revealed grin first ---- */
    const CW = 112, CH = 106, HX = 56;
    const cat = (() => {
      const { PX, ramp } = window.PIX;
      const FUR = ramp(['#07040c', '#120a1e', '#1c1230', '#2c1d48', '#43306a']);
      const head = new PX(CW, CH);
      head.poly([[30, 30], [22, 2], [50, 22]], FUR[2]); head.poly([[82, 30], [90, 2], [62, 22]], FUR[1]);       // ears
      head.poly([[32, 24], [26, 9], [43, 21]], '#4a1f44'); head.poly([[80, 24], [86, 9], [69, 21]], '#3a1838');
      head.ellipse(HX, 42, 36, 26, FUR);
      const fluff = (side) => { const s = side, b = HX + s * 30; // jagged cheek fluff
        head.poly([[b, 34], [b + s * 18, 40], [b + s * 6, 45], [b + s * 20, 52], [b + s * 4, 55], [b + s * 14, 62], [b - s * 6, 62]], side < 0 ? FUR[2] : FUR[1]); };
      fluff(-1); fluff(1);
      head.poly([[HX - 6, 18], [HX - 2, 11], [HX, 17], [HX + 3, 10], [HX + 6, 18]], FUR[2]); // tuft
      head.outline(0, '#6a3f9a');
      return head;
    })();
    const noise = new Float32Array(CW * CH);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++)
      noise[y * CW + x] = Math.min(1, Math.hypot(x - HX, (y - 56) * 1.1) / 62) * 0.62 + W_.hash(x, y, 9) * 0.38;
    const catCv = document.createElement('canvas'); catCv.width = CW; catCv.height = CH;
    const catCtx = catCv.getContext('2d'), catImg = catCtx.createImageData(CW, CH), catBuf = new Uint32Array(catImg.data.buffer);
    const hx = window.PIX.hex;
    const SWIRL = ['#5a2f8a', '#8e55aa', '#c8547a', '#e88ab8', '#c8547a', '#8e55aa', '#5a2f8a', '#160c24'].map(hx);
    const SPARK = [hx('#ffffff'), hx('#f6c8ff'), hx('#e18fd0')];
    const STARS = [[18, 26], [94, 22], [12, 60], [100, 56], [40, 16], [74, 66], [28, 86], [88, 92], [58, 100]];
    const F = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

    // reveal: 0 = nothing, 1 = whole cat; ears/tail/swirl animate with t
    function body(t, reveal, ox, oy, bob) {
      catBuf.fill(0);
      // swirling coat, the round body under the head
      for (let y = 64; y < CH; y++) for (let x = 14; x < CW - 14; x++) {
        const dx = (x - HX) / 40, dy = (y - 84) / 21, q = dx * dx + dy * dy;
        if (q > 1) continue;
        const a = Math.atan2(dy, dx), r = Math.sqrt(q);
        const band = Math.floor(((a / 6.283 + r * 1.4 - t * 0.35) * 8 % 8 + 8) % 8);
        catBuf[y * CW + x] = q > 0.86 ? hx('#3a2058') : SWIRL[band];
      }
      // a striped tail curling up on the right, swaying
      for (let i = 0; i < 26; i++) {
        const f = i / 25, sw = Math.sin(t * 1.8 - f * 3) * 6 * f;
        const tx = 86 + f * 18 + sw, ty = 92 - f * 70 + Math.sin(f * 4) * 2, rr = 4 - f * 1.6;
        const col = Math.floor(i / 3) % 2 ? hx('#e88ab8') : hx('#5a2f8a');
        for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) if (xx * xx + yy * yy <= rr * rr) {
          const X = Math.round(tx + xx), Y = Math.round(ty + yy);
          if (X >= 0 && Y >= 0 && X < CW && Y < CH) catBuf[Y * CW + X] = col;
        }
      }
      // the head over everything, bobbing; ears flick
      const ear = Math.sin(t * 9) > 0.96 ? 1 : 0;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        let sy = y - bob; if (ear && y < 26 && x > HX) sy = y + 2 - bob;
        const v = cat.get(x, sy); if (v) catBuf[y * CW + x] = v;
      }
      // dissolve
      for (let k = 0; k < catBuf.length; k++) {
        if (!catBuf[k]) continue;
        const n = noise[k];
        if (n > reveal) catBuf[k] = 0;
        else if (n > reveal - 0.05 && reveal < 1.05) catBuf[k] = SPARK[k % 3];
      }
      catCtx.putImageData(catImg, 0, 0);
      c.drawImage(catCv, ox, oy);
    }
    function eyes(ox, oy, open, slit, look, bob) {
      if (open <= 0) return;
      for (const ex of [HX - 17, HX + 17]) {
        const X = ox + ex, Y = oy + 38 + bob, rx = 9, ry = Math.max(0.6, 9 * open);
        for (let yy = -Math.ceil(ry); yy <= Math.ceil(ry); yy++) {
          const w = Math.round(Math.sqrt(Math.max(0, 1 - (yy / (ry + 0.4)) ** 2)) * rx);
          if (w <= 0) continue;
          F(X - w, Y + yy, w * 2, 1, '#c88a10');
          F(X - w + 1, Y + yy, w * 2 - 2, 1, yy < -ry * 0.25 ? '#ffe36a' : '#f6c81e');
        }
        const ph = Math.round(ry * 1.5);
        if (ph > 1) { F(X - Math.floor(slit / 2) + look, Y - ph / 2, slit, ph, '#0a0610'); F(X - Math.floor(slit / 2) + look - (slit > 2 ? 1 : 0), Y - ph / 2 + 2, slit + (slit > 2 ? 2 : 0), ph - 4, '#0a0610'); }
        if (open > 0.6) { F(X - 5, Y - 5, 2, 2, '#ffffff'); F(X + 3, Y + 3, 1, 1, '#fff6c8'); }
      }
    }
    function brows(ox, oy, a, up, bob) {
      if (a <= 0) return;
      c.globalAlpha = a;
      for (const ex of [HX - 17, HX + 17]) for (let x = -9; x <= 9; x++) {
        const y = oy + 38 + bob - 14 - up - Math.round(Math.sqrt(1 - (x / 10) ** 2) * 4);
        F(ox + ex + x, y, 1, Math.abs(x) > 7 ? 1 : 2, '#f4eefc');
      }
      c.globalAlpha = 1;
    }
    // the grin: p reveals it from the middle out, open parts the teeth, wide stretches it
    function smile(ox, oy, p, open, wide, bob) {
      if (p <= 0) return;
      const cx = ox + HX, base = oy + 44 + bob, half = 35 * wide, span = Math.round(half * Math.min(1, p));
      for (let x = -span; x <= span; x++) {
        const f = Math.sqrt(Math.max(0, 1 - (x / (half + 1)) ** 2));
        const u = Math.round(base + f * 9), th = Math.max(1, Math.round(f * 4));
        const gap = Math.round(open * f * 5), l = u + th * 2 + gap;
        if (gap > 0) F(cx + x, u + th, 1, gap, '#2a0a1e');
        const tooth = Math.abs(x) % 4 === 0;
        F(cx + x, u, 1, th, tooth ? '#a89cc0' : '#ffffff');
        F(cx + x, u + th + gap, 1, th, tooth ? '#a89cc0' : '#ffffff');
        if (!tooth && Math.abs(x) % 4 === 2) { F(cx + x, u + th, 1, 1, '#ffffff'); F(cx + x, u + th + gap - 1, 1, gap > 0 ? 1 : 0, '#ffffff'); } // pointy tips
        F(cx + x, u - 1, 1, 1, '#05030a'); F(cx + x, l, 1, 1, '#05030a');
      }
      if (p >= 1) for (const s of [-1, 1]) { // curled corners
        const X = cx + s * (span + 1);
        F(X, base - 1, 1, 2, '#ffffff'); F(X + s, base - 3, 1, 2, '#ffffff'); F(X, base - 4, 1, 1, '#ffffff');
      }
    }
    function twinkles(ox, oy, a, t) {
      if (a <= 0) return;
      c.globalAlpha = a;
      STARS.forEach(([x, y], i) => {
        const L = Math.sin(t * 3.2 + i * 1.7) > 0.4 ? 2 : 1, X = ox + x, Y = oy + y;
        F(X, Y, 1, 1, '#ffffff'); F(X - L, Y, L, 1, '#e8dcff'); F(X + 1, Y, L, 1, '#e8dcff'); F(X, Y - L, 1, L, '#e8dcff'); F(X, Y + 1, 1, L, '#e8dcff');
      });
      c.globalAlpha = 1;
    }
    const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const back = (x) => { x = Math.max(0, Math.min(1, x)); const s = 1.9; return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2; };
    const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    // the whole performance, by time
    function cheshire(t) {
      const ox = Math.round(VW / 2 - HX), oy = 6;
      const bob = Math.round(Math.sin(t * 2.2) * 1.5);
      // purple glow
      const glow = ease(seg(t, 2.3, 3.6)) * (1 - ease(seg(t, 5.8, 6.8)));
      if (glow > 0) { const g = c.createRadialGradient(VW / 2, 60, 4, VW / 2, 60, 74); g.addColorStop(0, `rgba(142,85,170,${0.45 * glow})`); g.addColorStop(1, 'rgba(142,85,170,0)'); c.fillStyle = g; c.fillRect(0, 0, VW, VH); }
      const reveal = seg(t, 2.3, 3.7) * 1.1 - seg(t, 5.8, 6.8) * 1.1;
      if (reveal > 0) body(t, reveal, ox, oy, bob);
      twinkles(ox, oy, Math.max(0, reveal), t);
      // eyes: open with a spring, blink once, pupils go wide then thin, glance about
      let open = back(seg(t, 1.8, 2.3));
      const blink = seg(t, 4.2, 4.42); if (blink > 0 && blink < 1) open = Math.abs(Math.cos(blink * Math.PI));
      open *= 1 - ease(seg(t, 6.5, 6.75));
      const dil = Math.sin(Math.PI * seg(t, 4.6, 5.4));
      const slit = 1 + Math.round(dil * 5);
      const look = Math.round(Math.sin(Math.PI * 2 * seg(t, 3.7, 4.2)) * 2);
      eyes(ox, oy, open, slit, look, bob);
      brows(ox, oy, Math.max(0, Math.min(reveal, 1)), Math.round(Math.sin(Math.PI * seg(t, 4.8, 5.4)) * 3), bob);
      // the grin: first and last
      const chuckle = seg(t, 5.0, 5.6) > 0 && seg(t, 5.0, 5.6) < 1 ? Math.abs(Math.sin(seg(t, 5.0, 5.6) * Math.PI * 3)) : 0;
      const wide = 1 + ease(seg(t, 6.8, 7.1)) * 0.12;
      const gp = ease(seg(t, 0.8, 1.8));
      c.globalAlpha = 1 - ease(seg(t, 7.3, 7.9));
      smile(ox, oy, gp, chuckle, wide, bob);
      c.globalAlpha = 1;
    }
    function burst(p) {
      for (const k of cards) {
        const d = k.v * p;
        c.save(); c.translate(VW / 2 + Math.cos(k.a) * d, 62 + Math.sin(k.a) * d + p * p * 40); c.rotate(k.s * p);
        c.fillStyle = '#ffffff'; c.fillRect(-3, -4, 6, 8); c.fillStyle = k.red ? '#d9293f' : '#120a14'; c.fillRect(-1, -1, 2, 2);
        c.restore();
      }
    }
    const FREEZE = parseFloat(new URLSearchParams(location.search).get('st') || '0'); // test-only: hold one moment
    const SPEED = 1.45, END = 8.2;  // the cat's whole act plays in about 5.6 seconds
    let done = false;
    function finish() {
      if (done) return; done = true;
      box.style.transition = 'opacity .45s'; box.style.opacity = '0';
      setTimeout(() => { show(box, false); box.style.transition = ''; box.style.opacity = ''; box.onclick = null; G.state = prev; cb(); }, 450);
    }
    box.onclick = finish; // a tap skips straight to the result
    function step() {
      const t = FREEZE || (performance.now() / 1000 - t0) * SPEED;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = '#05030a'; c.fillRect(0, 0, VW, VH);
      box.style.background = `rgba(5,3,10,${Math.min(1, t / 0.8)})`;
      for (let i = 0; i < 40; i++) { const a = Math.min(1, t / 0.8) * (0.25 + 0.75 * Math.abs(Math.sin(t * 1.3 + i * 2.1))); c.fillStyle = `rgba(232,220,255,${a.toFixed(2)})`; c.fillRect((i * 53) % VW, (i * 29 + (i % 3) * 7) % VH, 1, 1); }
      cheshire(t);
      if (t > 7.0) burst((t - 7.0) / 1.2);
      if (phase === '' && t > 1.0) { phase = 'grin'; txt.className = 'sText low'; txt.innerHTML = '<span class="whisper">\u201cWe\u2019re all mad here.\u201d</span>'; }
      if (phase === 'grin' && t > 1.8) { phase = 'eyes'; SND.beep(1568, 0.12, 'sine', 0.05); SND.beep(2093, 0.18, 'sine', 0.04, 0.06); }
      if (phase === 'eyes' && t > 2.3) { phase = 'cat'; [523, 659, 784, 988, 1175].forEach((f, i) => SND.beep(f, 0.22, 'triangle', 0.03, i * 0.07)); }
      if (phase === 'cat' && t > 5.0) { phase = 'chuckle'; [0, 0.13, 0.26].forEach((d) => SND.beep(330, 0.05, 'square', 0.025, d)); }
      if (phase === 'chuckle' && t > 5.8) { phase = 'fade'; txt.innerHTML = '<span class="whisper">\u201c\u2026or you wouldn\u2019t have come here.\u201d</span>'; }
      if (phase === 'fade' && t > 7.0) { phase = 'cards'; SND.pomf(7); }
      if (t >= END && !FREEZE) finish();
      if (G.state === 'surprise' && !done) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------ physics & juice */
  const phys = { v: 0, phase: 'idle' };          // Alice's fall, in miles
  const spin = { a: 0 };                         // horizontal twirl while dropping
  const bubble = { kind: null, at: 0 };
  const tilt = { a: 0, v: 0 }, squash = { s: 0, v: 0 }, hop = { y: 0, v: 0 };
  let wind = 0, prevBaseY = null, shake = 0, parts = [];
  const face = { over: null, until: 0, nextBlink: 2, blinkUntil: 0, typeT: -9, hover: false };
  const rnd = Math.random;

  const DEBRIS = [
    { k: 'sq', c: ['#8a4a32', '#5a2a1d', '#c27a4e'] },
    { k: 'spark', c: ['#f1c34a', '#fff3c4'] },
    { k: 'ring', c: ['#bfefff', '#8fd2ea'] },
    { k: 'leaf', c: ['#5fa36d', '#2f6b3a', '#9ad07a'] },
    { k: 'sq', c: ['#f7f3ea', '#f19a9e', '#e2b54a'] },
    { k: 'leaf', c: ['#d9293f', '#f7f3ea', '#ff8a9a'] },
    { k: 'card', c: ['#ffffff'], c2: ['#d9293f', '#1e1d2c'] },
    { k: 'spark', c: ['#e8e4ff', '#f1c34a'] },
  ];
  const pick = (a) => a[(rnd() * a.length) | 0];
  function emit(p) { if (parts.length < 400) parts.push(Object.assign({ vx: 0, vy: 0, g: 0, sz: 1, life: 1, k: 'sq', rot: 0, vr: 0 }, p, { max: p.life || 1 })); }
  function burst(x, y, color, n, power) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, v = (30 + rnd() * 90) * (power || 1);
      emit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, g: 110, life: 0.6 + rnd() * 0.6, c: i % 3 ? color : '#ffffff', k: i % 4 ? 'spark' : 'sq', sz: 1 + (rnd() < 0.3 ? 1 : 0) });
    }
  }
  function floater(text, color) {
    const d = document.createElement('div');
    d.className = 'floater'; d.textContent = text; d.style.color = color;
    d.style.left = OX + (alice.x - cam.x) * U + 'px'; d.style.top = (alice.y - cam.y) * U - 60 + 'px';
    document.body.appendChild(d); d.addEventListener('animationend', () => d.remove());
  }
  function expressFor(state, t) {
    if (face.over && t < face.until) return face.over;
    if (face.hover && G.state === 'start') return 'happy';
    switch (state) {
      case 'start': return Math.sin(t * 0.45) > 0.55 ? 'curious' : 'calm';
      case 'intro': return G.introT < 1.6 ? 'curious' : 'surprised';
      case 'prompt':
        if (G.checking) return 'curious';
        if (G.timeLeft < 3) return 'surprised';
        if (G.timeLeft < 8) return 'worried';
        return t - face.typeT < 1.2 ? 'thinking' : 'calm';
      case 'falling': return wind > 0.35 ? 'surprised' : 'happy';
      case 'result': {
        const e = G.answers[G.answers.length - 1];
        return e ? ({ timeout: 'sad', dormouse: 'sleepy', card: 'calm', hare: 'happy', caterpillar: 'curious', hatter: 'happy', cheshire: 'ecstatic', jabberwock: 'surprised', booknillion: 'ecstatic' })[e.tier.id] : 'calm';
      }
      case 'end': return W_.zoneIndexForMiles(G.miles) >= 4 ? 'happy' : 'calm';
    }
    return 'calm';
  }
  function catchFall() {
    const f = G.fall, idx = Math.max(0, TIERS.indexOf(f.tier));
    shake = f.tier.id === 'timeout' ? 2 : 3 + idx * 2.4;
    squash.v = -5 - idx * 0.6;
    burst(alice.x, alice.y + 4, f.tier.color, 16 + idx * 7, 1 + idx * 0.12);
    if (f.tier.id !== 'timeout') floater(`+${f.tier.pts}`, f.tier.color);
    SND.pomf(idx);
    const dv = $('#depthVal').parentNode; dv.classList.remove('bump'); void dv.offsetWidth; dv.classList.add('bump');
    setTimeout(() => { if (G.fall === f) { G.fall = null; f.done(); } }, 420);
  }

  /* ------------------------------------------------------------ loop */
  let lastT = performance.now() / 1000;
  function update(dt, t) {
    let baseY;
    if (G.state === 'intro' && G.mode === 'sequel') {
      // through the looking-glass: a blue butterfly flutters to the mirror, Alice follows it up onto the mantel
      // and through the glass, and falls out the other side
      if (!G.introHold) G.introT += dt;
      const it = G.introT, stand = standY(), mirrorY = -64;
      if (it < 2.2) { const p = Math.min(1, it / 2.2), e = p * p * (3 - 2 * p); fly.x = -70 + 70 * e + Math.sin(it * 5) * 6 * (1 - e); fly.y = -36 + (mirrorY + 36) * e + Math.sin(it * 7) * 5 * (1 - e); }
      else { fly.x = Math.sin(it * 4) * 2; fly.y = mirrorY + Math.cos(it * 3) * 2; fly.a = Math.max(0, 1 - (it - 2.2) * 2.5); }
      if (it > 0.6 && it < 2.2) alice.x = -34 + 34 * ((it - 0.6) / 1.6);
      if (it >= 2.2) alice.x = 0;
      const mantel = stand - 34;                     // standing on the mantelpiece
      if (it < 2.2) baseY = stand;
      else if (it < 2.6) { const p = (it - 2.2) / 0.4; baseY = stand + (mantel - stand) * p - Math.sin(p * Math.PI) * 10; }
      else if (it < 3.3) baseY = mantel;
      W_.ROOM.ripple = it < 2.3 ? 0 : it < 3.3 ? (it - 2.3) / 1.0 : Math.max(0, 1 - (it - 3.3) * 2);
      alice.a = it < 2.8 ? 1 : it < 3.3 ? 1 - (it - 2.8) / 0.5 : it < 3.5 ? 0 : 1;
      if (it >= 3.3) { const p = Math.min(1, (it - 3.5) / 1.4); baseY = it < 3.5 ? 4 : 4 + (W_.yOf(0) - 4) * p * p; }
      if (it > 2.75 && it - dt <= 2.75) for (let i = 0; i < 6; i++) SND.beep(1600 + i * 220, 0.12, 'sine', 0.03, i * 0.06);   // the glass chimes
      if (it > 3.5 && it - dt <= 3.5) SND.fall();
      if (it > 4.9) { G.milesShown = 0; phys.v = 120; phys.phase = 'idle'; squash.v = -5; shake = 4; burst(0, W_.yOf(0), '#7fb8ff', 18); SND.pomf(1); fly.a = 0; startPrompt(); }
    } else if (G.state === 'intro') {
      G.introT += dt;
      const it = G.introT;
      if (it < 0.8) { const p = it / 0.8; rabbit.x = -14 + 14 * p; rabbit.y = -Math.abs(Math.sin(p * Math.PI * 3)) * 6; }
      else { rabbit.x = 0; rabbit.y = Math.min(20, (it - 0.8) * 50); rabbit.a = Math.max(0, 1 - (it - 0.8) * 3); }
      if (it > 0.5 && it < 1.6) alice.x = -34 + 34 * ((it - 0.5) / 1.1);
      if (it >= 1.6) alice.x = 0;
      const stand = standY();
      if (it < 1.9) baseY = stand - (it > 1.6 ? Math.sin(((it - 1.6) / 0.3) * Math.PI) * 8 : 0);
      else { const p = Math.min(1, (it - 1.9) / 1.5); baseY = stand + (W_.yOf(0) - stand) * p * p; }
      if (it > 1.9 && it - dt <= 1.9) SND.fall();
      if (it > 3.4) { G.milesShown = 0; phys.v = 120; phys.phase = 'idle'; squash.v = -5; shake = 4; burst(0, W_.yOf(0), '#f1c34a', 18); SND.pomf(1); startPrompt(); }
    } else if (G.state === 'start') {
      alice.x = -34; baseY = standY();
      rabbit.x = -14 + Math.sin(t * 0.6) * 2; rabbit.y = -Math.abs(Math.sin(t * 4)) * (Math.sin(t * 0.6) > 0.3 ? 3 : 0);
      if (rnd() < dt * 5) emit({ x: cam.x + rnd() * Wu, y: -rnd() * 60, vx: 4 + rnd() * 6, vy: -2 - rnd() * 4, life: 3 + rnd() * 2, c: pick(['#fff3c4', '#f9dc6e', '#ffffff']), k: 'sq', sz: 0.5 });
    } else {
      alice.x = Math.sin(t * 0.9) * 3;
      // real gravity while dropping, then the parasol catches her and she bobs on a spring
      if (phys.phase === 'drop' && G.fall) {
        phys.v += G.fall.g * dt; G.milesShown += phys.v * dt;
        if (G.milesShown >= G.fall.to) { G.milesShown = G.fall.to; phys.v *= 0.11; phys.phase = 'bob'; catchFall(); }
      } else {
        const a = -55 * (G.milesShown - G.miles) - 6.5 * phys.v;
        phys.v += a * dt; G.milesShown += phys.v * dt;
      }
      baseY = W_.yOf(G.milesShown) + Math.sin(t * 2) * 1.2;
    }

    // wind = how fast the air rushes past (drives hair, skirt, parasol)
    const vy = prevBaseY == null ? 0 : (baseY - prevBaseY) / Math.max(dt, 1e-3);
    prevBaseY = baseY;
    wind += (Math.max(0, Math.min(1, (vy - 15) / 110)) - wind) * Math.min(1, dt * 7);
    if (phys.phase === 'drop' && G.fall) spin.a += dt * (2 + wind * 9);
    else { const tgt = Math.round(spin.a / (Math.PI * 2)) * Math.PI * 2; spin.a += (tgt - spin.a) * Math.min(1, dt * 6); }
    let tiltTarget = G.state === 'start' ? 0 : Math.sin(t * 0.9 + 1) * 0.06 + Math.sin(t * 9) * 0.1 * wind;
    if (G.fall && G.fall.tumble && phys.phase === 'drop') {
      const p = Math.min(1, (G.milesShown - G.fall.from) / (G.fall.to - G.fall.from));
      tilt.a = Math.PI * 2 * (p * p * (3 - 2 * p)); tilt.v = 0;
    } else {
      if (tilt.a > Math.PI) tilt.a -= Math.PI * 2;
      tilt.v += ((tiltTarget - tilt.a) * 60 - tilt.v * 8) * dt; tilt.a += tilt.v * dt;
    }
    squash.v += (-squash.s * 220 - squash.v * 11) * dt; squash.s += squash.v * dt;
    hop.v += (-hop.y * 260 - hop.v * 13) * dt; hop.y += hop.v * dt;
    alice.y = baseY + hop.y;
    shake *= Math.exp(-dt * 7);

    // particles
    if (wind > 0.25 && G.state !== 'start') {
      const zi = Math.max(0, W_.zoneAtY(alice.y)), D = DEBRIS[zi];
      for (let n = 0; n < 60 * wind * dt * 1.5 + (rnd() < 0.5 ? 1 : 0) - 0.5; n++) {
        emit({ x: alice.x + (rnd() - 0.5) * Wu, y: cam.y + Hu + 6, vy: -(vy * 0.55 + 60 + rnd() * 80), vx: (rnd() - 0.5) * 20,
          life: 1.6, c: pick(D.c), c2: D.c2 && pick(D.c2), k: D.k, sz: rnd() < 0.3 ? 2 : 1, vr: (rnd() - 0.5) * 8 });
      }
    }
    for (const p of parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt; }
    parts = parts.filter((p) => p.life > 0 && p.y > cam.y - 40 && p.y < cam.y + Hu + 60);

    // blink
    if (t > face.nextBlink) { face.blinkUntil = t + 0.13; face.nextBlink = t + 1.8 + rnd() * 3.5; }

    // camera
    let target;
    if (G.state === 'start') target = -0.62 * Hu;
    else if (G.state === 'intro') target = G.mode === 'sequel' && G.introT < 3.4 ? -0.62 * Hu : Math.max(-0.62 * Hu, alice.y - 0.62 * Hu);
    else {
      // follow her only while she drops; once she's floating the world holds still and only she bobs
      const still = phys.phase === 'drop' && G.fall ? alice.y : W_.yOf(G.miles);
      if (G.state === 'result') target = still - 0.28 * Hu;
      else if (G.state === 'end') target = still - 0.2 * Hu;
      else if (G.state === 'falling') target = still - 0.28 * Hu;
      else target = still - 0.6 * Hu;
    }
    if (G.state === 'intro' && G.mode === 'sequel' && G.introT >= 3.3 && G.introT < 3.5) cam.y = target;   // the glass flash hides the cut
    cam.y += (target - cam.y) * Math.min(1, dt * (G.state === 'falling' || G.state === 'intro' ? 7 : 3.5));

    // HUD numbers roll
    G.scoreShown += (G.score - G.scoreShown) * Math.min(1, dt * 5);
    if (Math.abs(G.score - G.scoreShown) < 0.5) G.scoreShown = G.score;
    $('#depthVal').textContent = fmt(Math.max(0, G.milesShown)) + ' mi';
    $('#scoreVal').textContent = fmt(G.scoreShown);

    // timer
    // on the wall clock, not the frame clock: a hidden tab gets no frames, so switching tabs (or apps) to look an
    // answer up used to freeze the watch. Now the time away is taken off the moment the page is back.
    const nowMs = Date.now(), wall = G.clock ? (nowMs - G.clock) / 1000 : dt; G.clock = nowMs;
    if (G.state === 'prompt' && !G.checking) {
      G.timeLeft = Math.max(0, G.timeLeft - wall);
      const s = Math.ceil(G.timeLeft);
      if (s !== G.lastTick) {
        G.lastTick = s;
        if (s <= 5 && s > 0) {
          SND.beep(1200, 0.03, 'square', 0.025);
          // the red blush flashes once with each second of the countdown
          const b = $('#blush'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
        }
      }
      $('#timeVal').textContent = s;
      $('#watch').style.setProperty('--p', (G.timeLeft / 25).toFixed(3));
      $('#watch').classList.toggle('late', G.timeLeft <= 5);
      $('#hintBtn').classList.toggle('nudge', G.timeLeft <= 5 && !G.hints[G.i]);   // stuck? the hint wobbles for the last 5 seconds
      if (G.timeLeft <= 0) submit(true);
    }
    // the last 5 seconds: a faint red blush at the sides of the screen (no sound)
    const late = G.state === 'prompt' && !G.checking && G.timeLeft <= 5;
    if (late !== blushOn) { blushOn = late; $('#blush').classList.toggle('on', late); if (!late) $('#blush').classList.remove('flash'); }

    // zone & pixel dimension
    const zi = W_.zoneAtY(cam.y + Hu * 0.5);
    if (zi !== G.zone) {
      if (G.zone !== -2 && G.state !== 'start' && zi >= 0) {
        rPulse = 1;
        const z = W_.ZONES[zi];
        if (G.state !== 'end') toast(z.secret && G.miles < z.from ? '\u2014 ??? \u2014' : `\u2014 ${z.name.toUpperCase()} \u2014`);
      }
      G.zone = zi;
    }
    rPulse = Math.max(0, rPulse - dt * 1.6);
    const rBase = zi < 0 ? 1 : W_.ZONES[zi].r;
    rEff = Math.round((rBase + rPulse * rPulse * 2.2) * 8) / 8;
  }

  function spx() { return Math.max(2, Math.round(U * 0.42)); }
  const PIV = 0.55;                               // Alice's pivot: her hips, 55% down the sprite
  function standY() { return -(53 * (1 - PIV) * spx()) / U; }

  let playingCls = null, endedCls = null, homeCls = null;
  function render(t) {
    const playing = G.state !== 'start' && G.state !== 'end', ended = G.state === 'end';
    if (playing !== playingCls) { playingCls = playing; document.body.classList.toggle('playing', playing); }
    // the home screen scrolls down to "What is Bookillion?"; anywhere else the page is locked at the top
    const home = G.state === 'start';
    if (home !== homeCls) { homeCls = home; document.documentElement.classList.toggle('home', home); if (!home) window.scrollTo(0, 0); }
    if (ended !== endedCls) { endedCls = ended; document.body.classList.toggle('ended', ended); }   // phones hide the side buttons here too
    const shx = (rnd() - 0.5) * shake, shy = (rnd() - 0.5) * shake;
    const camR = { x: cam.x + shx / U, y: cam.y + shy / U };
    // background at this depth's pixel dimension
    const k = 1 / rEff;
    const bw = Math.ceil(W / (U * rEff)), bh = Math.ceil(H / (U * rEff));
    const key = bw + 'x' + bh;
    if (key !== bufKey) { bg.width = bw; bg.height = bh; bufKey = key; }
    bctx.imageSmoothingEnabled = false;
    W_.draw(bctx, camR, k, Wu, Hu, t);

    // foreground
    const c = fctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    c.imageSmoothingEnabled = false;
    const sx = (x) => (x - camR.x) * U, sy = (y) => (y - camR.y) * U;
    const S = spx();

    // rabbit
    if ((G.state === 'start' || G.state === 'intro') && rabbit.a > 0 && !W_.SCENE_TOP.room) {
      const r = window.SPRITES.rabbit;
      c.globalAlpha = rabbit.a;
      c.drawImage(r, Math.round(sx(rabbit.x) - (r.width * S) / 2), Math.round(sy(rabbit.y) - (r.height - 2) * S), r.width * S, r.height * S);
      c.globalAlpha = 1;
      if (G.state === 'start' && Math.sin(t * 0.9) > 0.2) {
        c.font = `${Math.max(11, Math.round(U * 2.4))}px Silkscreen, monospace`;
        c.fillStyle = '#2a1a24'; c.textAlign = 'center';
        c.fillText('I\u2019m late!', sx(rabbit.x), sy(rabbit.y) - r.height * S - 4);
      }
    }

    // the blue butterfly (the artist's 22×15 sprite), flapping by squeezing its wings in and out
    if (fly.a > 0 && W_.SCENE_TOP.room && flyImg.complete && flyImg.naturalWidth) {
      const p = Math.max(1, Math.round(S * 0.8)), fw = flyImg.naturalWidth * p, fh = flyImg.naturalHeight * p;
      const flap = 0.3 + 0.7 * Math.abs(Math.cos(t * 12)), w = Math.max(2 * p, Math.round(fw * flap / (2 * p)) * 2 * p);
      const bx = Math.round(sx(fly.x)), by = Math.round(sy(fly.y));
      c.globalAlpha = fly.a;
      c.drawImage(flyImg, Math.round(bx - w / 2), Math.round(by - fh), w, fh);
      c.globalAlpha = 1;
    }

    // speed streaks
    if (wind > 0.1) {
      c.fillStyle = `rgba(255,255,255,${(0.08 + wind * 0.22).toFixed(2)})`;
      const n = Math.round(6 + wind * 18);
      for (let i = 0; i < n; i++) {
        const x = sx(alice.x) + (W_.hash(i, 3, 1) - 0.5) * Math.min(W, 520);
        const y = ((W_.hash(i, 4, 2) * H + t * (600 + wind * 900)) % (H + 80)) - 40;
        c.fillRect(Math.round(x), Math.round(H - y), 2, 18 + wind * 50 * W_.hash(i, 5, 3));
      }
    }

    // particles
    for (const p of parts) {
      const a = Math.min(1, p.life / p.max * 2), x = sx(p.x), y = sy(p.y), z = p.sz * S;
      c.globalAlpha = a; c.fillStyle = p.c;
      if (p.k === 'spark') { c.fillRect(x - z, y, z * 3, z); c.fillRect(x, y - z, z, z * 3); }
      else if (p.k === 'ring') { c.fillRect(x - z, y, z, z); c.fillRect(x + z, y, z, z); c.fillRect(x, y - z, z, z); c.fillRect(x, y + z, z, z); }
      else if (p.k === 'leaf') { c.fillRect(x, y, z * 2, z); c.fillRect(x + z * (Math.sin(p.rot) > 0 ? 1 : 0), y - z, z, z); }
      else if (p.k === 'card') {
        c.save(); c.translate(x, y); c.rotate(p.rot); c.fillRect(-2 * S, -3 * S, 4 * S, 6 * S);
        c.fillStyle = p.c2 || '#d9293f'; c.fillRect(-S / 2, -S / 2, S, S); c.restore();
      } else c.fillRect(x, y, z, z);
    }
    c.globalAlpha = 1;

    // Alice (the artist's own sprite poses)
    if (G.state !== 'surprise' && window.SPRITES.ready()) {
      let pose = 'twirl', flip = 1;
      if (G.state === 'start') { pose = 'stand'; flip = -1; }
      if (G.state === 'intro' && G.mode !== 'sequel' && G.introT < 1.9) { pose = G.introT > 0.5 && G.introT < 1.6 ? 'walk' + (1 + Math.floor(t * 8) % 4) : 'stand'; flip = -1; }
      if (G.state === 'intro' && G.mode === 'sequel' && G.introT < 3.4) { pose = G.introT > 0.6 && G.introT < 2.2 ? 'walk' + (1 + Math.floor(t * 8) % 4) : 'stand'; flip = G.introT < 2.4 ? -1 : 1; }
      if (G.state === 'result' || (G.state === 'prompt' && G.checking)) pose = 'sit';
      if (G.state === 'end') pose = 'stand';
      const im = window.SPRITES.alice[pose], w = im.naturalWidth, h = im.naturalHeight;
      const breathe = pose === 'stand' ? Math.sin(t * 2.2) * 0.012 : 0;
      const sY = 1 + wind * 0.08 + squash.s * 0.06 + breathe, sX = 1 - wind * 0.05 - squash.s * 0.045;
      let fx = Math.cos(spin.a); if (Math.abs(fx) < 0.15) fx = fx < 0 ? -0.15 : 0.15;
      c.save();
      c.globalAlpha = alice.a;
      c.translate(Math.round(sx(alice.x)), Math.round(sy(alice.y)));
      c.rotate(tilt.a);
      c.scale(sX * flip * fx, sY);
      c.drawImage(im, Math.round(-w * S / 2), Math.round(-h * PIV * S), w * S, h * S);
      c.restore();
      // things that came off in the fall (a top hat, a Santa hat, a present): they tumble along just out of reach
      for (const pr of window.SPRITES.propsFor(pose)) {
        const im2 = pr.im, at = pr.at, ph = pr.i * 1.9, side = pr.float === 'side', fall = pose === 'twirl';
        const lift = side ? (fall ? 2 + Math.sin(t * 2.4 + ph) * 3 : 1 + Math.sin(t * 1.6 + ph))
          : fall ? 7 + Math.sin(t * 2.1 + ph) * 2.5 : 4 + Math.sin(t * 1.6 + ph) * 1.5;
        const drift = side ? (fall ? 3 + Math.sin(t * 1.3 + ph) * 3 : 2) : Math.sin(t * 1.7 + ph) * 6 + (fall ? 3 : 0);
        const hx = sx(alice.x) + ((at[0] - w / 2) + drift) * S * flip * Math.sign(fx);
        const hy = sy(alice.y) - (h * PIV - at[1]) * S - lift * S;
        c.save(); c.globalAlpha = alice.a;
        c.translate(Math.round(hx), Math.round(hy));
        c.rotate(side ? (fall ? t * 2.2 + ph + spin.a * 0.2 : Math.sin(t * 1.5) * 0.2)
          : fall ? Math.sin(t * 2.7 + ph) * 0.7 + spin.a * 0.15 : Math.sin(t * 1.9 + ph) * 0.25);
        c.drawImage(im2, Math.round(-im2.width * S / 2), Math.round(-im2.height * S / 2), im2.width * S, im2.height * S);
        c.restore();
      }
      // feelings pop up in a little bubble over her head
      const expr = expressFor(G.state, t);
      const kind = expr === 'calm' || alice.a < 1 ? null : expr;
      if (kind !== bubble.kind) { bubble.kind = kind; bubble.at = t; }
      if (kind) {
        const b = window.SPRITES.emote(kind), age = t - bubble.at;
        const pop = age < 0.25 ? 1 + Math.sin((age / 0.25) * Math.PI) * 0.35 : 1, sc = Math.min(1, age * 8) * pop;
        const bx = sx(alice.x) + (w * 0.32) * S, by = sy(alice.y) - h * PIV * S - 2 + Math.sin(t * 3) * 2;
        c.save(); c.translate(Math.round(bx), Math.round(by)); c.scale(sc, sc);
        c.drawImage(b, 0, -b.height * S, b.width * S, b.height * S);
        c.restore();
      }
    }

    // the looking-glass flash as Alice passes through
    if (G.state === 'intro' && G.mode === 'sequel' && G.introT > 3.0 && G.introT < 3.9) {
      const p = G.introT < 3.4 ? (G.introT - 3.0) / 0.4 : 1 - (G.introT - 3.4) / 0.5;
      c.fillStyle = `rgba(214,244,240,${(Math.max(0, p) * 0.85).toFixed(2)})`; c.fillRect(0, 0, W, H);
    }

    // depth ruler
    if (G.state !== 'start' && cam.y + Hu > W_.B0) {
      const x = W - 14;
      c.fillStyle = 'rgba(245,234,214,.35)';
      c.fillRect(x, Math.max(0, sy(W_.B0)), 2, H);
      c.font = '11px VT323, monospace'; c.textAlign = 'right';
      const m0 = Math.max(0, Math.floor(W_.milesOf(cam.y) / 100) * 100), m1 = W_.milesOf(cam.y + Hu) + 100;
      for (let m = m0; m <= m1; m += 100) {
        const y = sy(W_.yOf(m));
        const big = m % 500 === 0;
        c.fillRect(x - (big ? 10 : 5), Math.round(y), big ? 10 : 5, 1);
        if (big) c.fillText(fmt(m) + ' mi', x - 13, Math.round(y) + 4);
      }
      const ay = sy(alice.y);
      c.fillStyle = '#f19a9e';
      c.fillRect(x - 30, Math.round(ay), 28, 2);
      c.beginPath(); c.moveTo(x + 2, ay + 1); c.lineTo(x + 9, ay - 5); c.lineTo(x + 9, ay + 7); c.fill();
      c.fillText('YOU', x - 33, Math.round(ay) + 4);
    }
  }

  const SIM = parseInt(new URLSearchParams(location.search).get('sim') || '0', 10); // test-only: fixed steps per frame
  let simT = 0;
  function frame(now) {
    if (SIM) { for (let i = 0; i < SIM; i++) { simT += 1 / 60; update(1 / 60, simT); } render(simT); return requestAnimationFrame(frame); }
    const t = now / 1000, dt = Math.min(0.05, t - lastT); lastT = t;
    update(dt, t); render(t);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------ wiring */
  // ---- Ezoic ads (as on Herdict) ----
  // The anchor ad along the bottom: its height goes into --anchor, and the answer box, start buttons and end card
  // sit just above it (css). Measured every 1.5 s, since the ad arrives (and changes size) whenever Ezoic likes.
  const OURS = '#start, #end, #hud, #answerBar, #result, #tools, #menuBtn, #ckBanner, #err, #surprise, #vignette, #blush, #zoneToast, dialog, canvas, .screen, .card, .floater, .buyPop';
  function anchorHeight() {
    let top = innerHeight;
    for (const x of [0.3, 0.5, 0.7].map((f) => innerWidth * f)) {
      for (const el of document.elementsFromPoint(x, innerHeight - 3)) {
        if (el === document.body || el === document.documentElement || el.closest(OURS)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 250 || r.height < 30 || r.height > 250 || r.bottom < innerHeight - 4) continue;
        top = Math.min(top, r.top);
      }
    }
    // tablets: the ad may not be hit at those three points (a narrower ad, or one that ignores taps), so also look
    // for a fixed box pinned along the bottom among the page's top-level elements
    for (const el of document.body.children) {
      if (el.matches(OURS) || el.matches('script, style, link, noscript')) continue;
      const r = el.getBoundingClientRect();
      if (!r.height || r.width < 250 || r.height < 30 || r.height > 250 || r.bottom < innerHeight - 4 || r.top >= innerHeight) continue;
      const cs = getComputedStyle(el);
      if ((cs.position === 'fixed' || cs.position === 'sticky') && cs.visibility !== 'hidden' && cs.display !== 'none') top = Math.min(top, r.top);
    }
    return Math.max(0, Math.ceil(innerHeight - top));
  }
  function checkAnchor() {
    // (plus a gap, so nothing sits right on the ad's edge)
    const root = document.documentElement.style;
    // (28px clears the little collapse tab Ezoic puts on top of its anchor ad)
    const h = document.documentElement.classList.contains('ad-free') ? 0 : anchorHeight(), px = (h ? h + 28 : 0) + 'px';
    if (root.getPropertyValue('--anchor') !== px) root.setProperty('--anchor', px);
    // phones that place the start buttons from the top: lift them above the ad if it would cover them
    const sb = document.querySelector('.startBottom');
    if (sb) { sb.classList.remove('lift'); if (parseInt(px, 10) && sb.getBoundingClientRect().bottom > innerHeight - parseInt(px, 10) - 8) sb.classList.add('lift'); }
    liftResult();
  }
  // the result card (KEEP FALLING): if its bottom would reach the ad, move it up just enough (never off the top)
  function liftResult() {
    const card = $('#result');
    if (!card || card.hidden) return;
    const was = parseFloat(card.style.marginTop) || 0, a = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--anchor'), 10) || 0;
    const r = card.getBoundingClientRect(), over = r.bottom - was - (innerHeight - a);   // (measured as if not lifted)
    const lift = a && over > 0 ? Math.min(over, Math.max(0, r.top - was - 8)) : 0;
    const m = lift ? -Math.ceil(lift) + 'px' : '';
    if (card.style.marginTop !== m) card.style.marginTop = m;
  }
  // Sequel Pack owners get no ads, from the moment it's theirs (not just from the next visit)
  function goAdFree() {
    if (document.documentElement.classList.contains('ad-free')) return;
    document.documentElement.classList.add('ad-free');
    const ez = window.ezstandalone;
    if (ez && ez.cmd) ez.cmd.push(() => { try { ez.setEzoicAnchorAd && ez.setEzoicAnchorAd(false); ez.destroyAll && ez.destroyAll(); } catch (e) {} });
    for (const el of document.querySelectorAll('.side-ad')) el.remove();
    checkAnchor(); resize();   // back to the full-width meadow
  }

  function init() {
    setInterval(checkAnchor, 1500); addEventListener('resize', checkAnchor);
    if (hasSequel()) goAdFree();
    tickNext(); setInterval(tickNext, 1000);
    try { if (sessionStorage.getItem(NEWDAY)) { sessionStorage.removeItem(NEWDAY); setTimeout(() => toast('\u2014 A NEW DAY: HERE IS TODAY\u2019S FALL \u2014'), 600); } } catch (e) { /* private mode */ }
    // opened from a friend's shared fall (bookillion.com/fall?…): it's just the game, so show the plain address
    if (location.pathname === '/fall') history.replaceState(null, '', '/');
    // leaving mid-fall (refresh, closed tab, switched app): park it, so the menu offers to continue where they were
    addEventListener('pagehide', pauseFall);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') pauseFall(); });
    if (!window.PIX || !window.SPRITES || !window.WORLD) {
      document.documentElement.classList.remove('boot');
      const d = document.getElementById('err'); d.hidden = false;
      d.textContent = 'Some game files did not load (an old copy may be cached). Hard-refresh the page: Cmd+Shift+R (Mac) or Ctrl+Shift+R.';
      return;
    }
    window.SPRITES.build();
    resize(); addEventListener('resize', resize);
    cam.y = -0.62 * Hu;
    G.zone = -2;
    refreshStart();

    $('#startBtn').onclick = () => begin('daily');
    $('#sequelBtn').onclick = () => begin('sequel');
    const howDlg = $('#howDlg');
    $('#howBtn').onclick = () => howDlg.showModal();
    howDlg.addEventListener('click', (e) => { if (e.target === howDlg) howDlg.close(); });
    $('#answerBar').onsubmit = (e) => { e.preventDefault(); submit(false); };
    $('#answer').addEventListener('input', () => {
      if (G.pending && $('#answer').value.trim() !== G.pending.text) clearPending();   // editing the suggestion
      face.typeT = performance.now() / 1000; hop.v -= 22; SND.tick();
      emit({ x: alice.x + (rnd() - 0.5) * 16, y: alice.y - 10, vy: -30, vx: (rnd() - 0.5) * 30, g: 40, life: 0.6, c: pick(['#6fc7c1', '#f1c34a', '#ffffff']), k: 'spark' });
    });
    $('#startBtn').addEventListener('mouseenter', () => { face.hover = true; hop.v -= 50; });
    $('#startBtn').addEventListener('mouseleave', () => { face.hover = false; });
    $('#nextBtn').onclick = next;
    $('#hintBtn').onclick = useHint;
    $('#againBtn').onclick = () => begin('sequel');
    $('#buySequel').onclick = () => { if (hasSequel()) { $('#shopDlg').close(); begin('sequel'); } else buySequel(); };
    $('#meadowBtn').onclick = toMeadow;
    $('#shareBtn').onclick = openShare;
    const snd = $('#soundBtn');
    const paintSnd = () => {
      snd.classList.toggle('off', !SND.on); snd.title = SND.on ? 'Sound on' : 'Sound off'; snd.setAttribute('aria-pressed', String(SND.on));
      $('#setSound span').textContent = 'SOUND: ' + (SND.on ? 'ON' : 'OFF');
    };
    const toggleSnd = () => { SND.on = !SND.on; localStorage.setItem('bn.sound', SND.on ? '1' : '0'); paintSnd(); };
    snd.onclick = toggleSnd; $('#setSound').onclick = toggleSnd;
    paintSnd();
    // the icon buttons and their windows
    // Cosmetics: one card per outfit, showing Alice standing in it. Classic is free; the others cost Books
    // (R_.BOOKS.outfits) and are bought once on the account. Tap a locked outfit once to choose it, again to buy.
    let confirming = null, justOpened = null;
    const paintOutfits = (msg) => {
      const grid = $('#outfitGrid'), S = window.SPRITES; grid.innerHTML = '';
      $('#wardMsg').textContent = msg || '';
      for (const o of S.outfits) {
        // a gift-wrapped outfit (Christmas): a present until it's tapped, then it unwraps and it's theirs for free
        if (S.isWrapped(o.id) && S.giftOver(o.id)) {   // never opened, and the season's over: missed
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'outfit wrapped missed';
          b.setAttribute('aria-label', `${o.name}: this present could be opened until 5 January`);
          const img = S.outfitWrap[o.id][0].cloneNode(); img.alt = '';
          b.append(img);
          b.insertAdjacentHTML('beforeend', `<b>${o.name}</b><small>ENDED JAN 5</small>`);
          b.onclick = () => paintOutfits(`The Christmas present could be opened until 5 January.`);
          grid.append(b);
          continue;
        }
        if (S.isWrapped(o.id)) {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'outfit wrapped';
          b.setAttribute('aria-label', `A present: ${o.name}. Tap to open it, it's free until 5 January`);
          const img = S.outfitWrap[o.id][0].cloneNode(); img.alt = '';
          b.append(img);
          b.insertAdjacentHTML('beforeend', `<b>${o.name}</b><small>TAP TO OPEN</small><small class="until">UNTIL JAN 5</small>`);
          b.onclick = () => {
            if (b.classList.contains('opening')) return;
            confirming = null; b.classList.add('opening');
            SND.beep(440, 0.06); setTimeout(() => SND.beep(523, 0.06), 160); setTimeout(() => SND.beep(659, 0.06), 320);
            setTimeout(() => { img.src = S.outfitWrap[o.id][1].src; SND.pomf(3); }, 620);
            setTimeout(() => {
              S.unwrap(o.id); S.setOutfit(o.id); justOpened = o.id; SND.arp(7);
              paintOutfits(`Merry Christmas! ${o.name} is yours, free.`);
            }, 1050);
          };
          grid.append(b);
          continue;
        }
        const price = R_.BOOKS.outfits[o.id] || 0, mine = !price || ownedOutfits.has(o.id), on = S.outfit === o.id;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'outfit' + (on ? ' on' : '') + (mine ? '' : ' locked') + (confirming === o.id ? ' confirm' : '') + (justOpened === o.id ? ' unwrapped' : '');
        b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on));
        const img = S.outfitImgs[o.id].stand.cloneNode(); img.alt = '';
        b.append(img);
        const tag = on ? 'WEARING' : mine ? (o.free ? 'OBTAINED' : 'WEAR') : confirming === o.id ? `BUY \u00b7 ${fmt(price)}?`
          : `<img class="bkInline" src="assets/book.png" alt="">${fmt(price)}`;
        b.insertAdjacentHTML('beforeend', `<b>${o.name}</b><small>${tag}</small>`);
        b.setAttribute('aria-label', `${o.name}${mine ? '' : `, ${price} Books`}`);
        b.onclick = async () => {
          if (mine) { confirming = null; S.setOutfit(o.id); return paintOutfits(); }
          if (confirming !== o.id) { confirming = o.id; return paintOutfits(`Tap again to buy ${o.name} for ${fmt(price)} Books.`); }
          confirming = null;
          if (!window.BK_ACCOUNT) return paintOutfits('Outfits come with Books. Sign in to collect them.');
          paintOutfits('Buying\u2026');
          const r = await window.BK_ACCOUNT.buyOutfit(o.id);
          if (r.ok) { ownedOutfits.add(o.id); S.setOutfit(o.id); SND.arp(5); paintOutfits(`${o.name} is yours!`); }
          else paintOutfits(r.msg || '');
        };
        grid.append(b);
      }
      justOpened = null;
      grid.insertAdjacentHTML('beforeend', '<div class="outfit soonCard" aria-hidden="true"><span class="q">?</span><b>MORE OUTFITS</b><small>COMING SOON</small></div>');
    };
    G.repaintOutfits = () => { if ($('#wardrobeDlg').open) paintOutfits(); };
    const openDlg = (id) => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); $('#' + id).showModal(); };
    // Menu → back to the main menu (the meadow). Mid-fall the fall is parked, and the start button picks it up again.
    $('#homeBtn').onclick = () => {
      $('#menuDlg').close();
      if (G.state !== 'start') { pauseFall(); toMeadow(); }
    };
    $('#menuBtn').onclick = () => openDlg('menuDlg');
    $('#shopBtn').onclick = () => { paintShop(); openDlg('shopDlg'); };
    paintShop(); confirmSequel();
    for (const b of document.querySelectorAll('[data-pack]')) b.onclick = () => buyPack(b.dataset.pack);
    paintPacks(); confirmPack();
    $('#wardrobeBtn').onclick = () => { confirming = null; paintOutfits(); openDlg('wardrobeDlg'); };
    $('#settingsBtn').onclick = () => openDlg('settingsDlg');
    for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { if (b.dataset.open === 'wardrobeDlg') { confirming = null; paintOutfits(); } openDlg(b.dataset.open); };
    for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && G.state === 'result') { e.preventDefault(); next(); }
    });

    debugShot();
    // first frame drawn: show the page (it starts hidden, see index.html)
    requestAnimationFrame((t) => { frame(t); document.documentElement.classList.remove('boot'); });
  }

  // ?shot=play|result|end|surprise&miles=1234 — jump to a state (for screenshots)
  async function debugShot() {
    const q = new URLSearchParams(location.search);
    if (q.get('outfit') && isLocal) window.SPRITES.setOutfit(q.get('outfit'));   // screenshots: on this computer only
    const shot = q.get('shot'); if (!shot) return;
    if (shot === 'sequel') {   // ?shot=sequel&sequel=1[&it=2.6 to hold the intro at that moment]
      show($('#start'), false); await begin('sequel');
      if (q.get('it')) { G.introT = parseFloat(q.get('it')); G.introHold = true; }
      return;
    }
    const miles = parseFloat(q.get('miles') || '0');
    G.prompts = promptsFor('daily', G.day); G.mode = 'daily';
    await ensureLists(G.prompts);
    G.miles = G.milesShown = miles; G.i = parseInt(q.get('i') || '2', 10); phys.v = 0; prevBaseY = null;
    G.answers = G.prompts.slice(0, G.i).map((p, k) => ({ q: p.q, name: p.list[k * 3].name, pct: p.list[k * 3].pct, tier: tierFor(p.list[k * 3].pct) }));
    G.score = G.scoreShown = G.answers.reduce((s, a) => s + a.tier.pts, 0);
    show($('#start'), false);
    alice.x = 0; alice.y = W_.yOf(miles);
    if (shot === 'play') { startPrompt(); cam.y = alice.y - 0.6 * Hu; }
    if (shot === 'result') {
      const p = G.prompts[G.i], a = p.list[Math.min(p.list.length - 1, parseInt(q.get('pick') || '20', 10))];
      G.answers.push({ q: p.q, name: a.name, pct: a.pct, src: 'crowd', tier: tierFor(a.pct) });
      show($('#hud'), true); showResult(); cam.y = alice.y - 0.26 * Hu;
    }
    if (shot === 'end') { G.i = 7; G.answers = G.prompts.map((p, k) => ({ q: p.q, name: p.list[k * 4].name, pct: p.list[k * 4].pct, tier: tierFor(p.list[k * 4].pct) })); showEnd(); cam.y = alice.y - 0.2 * Hu; }
    if (shot === 'fall') { startPrompt(); setTimeout(() => land({ ok: true, name: 'Lud-in-the-Mist', pct: parseFloat(q.get('pct') || '0.03'), src: 'crowd' }, 'x'), parseInt(q.get('at') || '2000', 10)); }
    if (q.get('dlg')) setTimeout(() => (q.get('dlg') === 'wardrobeDlg' ? $('#wardrobeBtn').click() : q.get('dlg') === 'shareDlg' ? openShare() : $('#' + q.get('dlg')).showModal()), 300);
    if (q.get('toast')) setTimeout(() => toast('\u2014 ' + q.get('toast').toUpperCase() + ' \u2014'), 1200);
    if (shot === 'surprise') { G.state = 'result'; runSurprise({ name: 'Lud-in-the-Mist', tier: TIERS[7] }, () => {}); }
    G.zone = W_.zoneAtY(cam.y + Hu * 0.5);
  }

  window.addEventListener('error', (e) => {
    // only our own scripts: ad/consent scripts from other domains report a bare "Script error." with line 0
    if (!e.filename || !e.filename.startsWith(location.origin) || !e.lineno) return;
    const d = document.getElementById('err'); if (d) { d.hidden = false; d.textContent += e.message + ' @' + e.lineno + '\n'; }
  });
  // what js/account.js needs from the game
  window.BK_GAME = {
    day: () => G.day,
    store: () => store,
    promptIds: (mode, day, rec) => playedSet(mode, day, sameQs(rec && rec.answers)).map((p) => p.id),
    toast: (t) => toast(t),
    // what the signed-in account owns: { sequel: true | false, outfits: [ids] }
    // the server counted this fall's Books: remember them with the fall and show them on the end screen
    setBooks: (mode, day, n) => {
      const rec = results(mode)[day];
      if (rec) { rec.books = n; save(); }
      if (G.state === 'end' && G.mode === mode && G.day === day) paintEndBooks();
    },
    // falls the account finished on another device (or before this device's storage was cleared): kept here as if
    // played here, so the start screen offers to see them instead of a fresh fall the server would refuse to save
    setPlayed: async (rows) => {
      let added = false;
      for (const r of rows) {
        if ((r.mode !== 'daily' && r.mode !== 'sequel') || r.day !== G.day || doneToday(r.mode)) continue;
        if (G.state !== 'start' && G.state !== 'end' && G.mode === r.mode) continue;   // playing it right now: leave it be
        const prompts = playedSet(r.mode, r.day, (ps) => (r.answers || []).every((a, i) => !a || !a.p || (ps[i] && a.p === ps[i].id)));
        const had = results(r.mode)[r.day];
        if (had && prompts[0].id !== promptsFor(r.mode, r.day)[0].id) continue;   // both on the set that was replaced: keep this device's
        try { await ensureLists(prompts); } catch (e) { continue; }
        const answers = prompts.map((p, i) => {
          const a = (r.answers || [])[i] || {};
          if (!a.name) return { q: p.q, name: '\u2014', pct: null, src: null, tier: TIMEOUT.id };
          const hit = p.list.find((x) => x.name === a.name), pct = hit ? hit.pct : null;
          let t = pct == null ? TIERS[0] : tierFor(pct);
          if (a.h) t = R_.capHinted(t);
          return { q: p.q, name: a.name, pct, src: 'crowd', tier: t.id, ...(a.h ? { hint: true } : {}) };
        });
        results(r.mode)[r.day] = { miles: r.miles, score: r.score, answers, fromAccount: true };
        if (r.mode === 'daily') { store.best = Math.max(store.best || 0, r.miles); if ((store.lastDay || 0) < r.day) { store.streak = store.lastDay === r.day - 1 ? (store.streak || 0) + 1 : 1; store.lastDay = r.day; } }
        try { localStorage.removeItem(PAUSED + r.mode); } catch (e) { /* private mode */ }
        added = true;
      }
      if (added) { save(); if (G.state === 'start') refreshStart(); }
    },
    setOwned: (o) => {
      const had = hasSequel();
      ownedSequel = !!(o && (o.sequel === true || (Array.isArray(o.sequel) && o.sequel.length)));
      ownedOutfits.clear();
      for (const id of (o && o.outfits) || []) ownedOutfits.add(id);
      // wearing an outfit this account doesn't own (e.g. signed out): back to Classic
      const S = window.SPRITES;
      if ((R_.BOOKS.outfits[S.outfit] || 0) > 0 && !ownedOutfits.has(S.outfit)) S.setOutfit('classic');
      // the paid outfit worn last time on this device: back on, now the server says it's theirs
      const was = S.takePending && S.takePending();
      if (was && ownedOutfits.has(was)) S.setOutfit(was);
      if (G.repaintOutfits) G.repaintOutfits();
      paintShop();
      try { if (ownedSequel) localStorage.setItem('bookillion.sequel', 'owned'); else localStorage.removeItem('bookillion.sequel'); } catch (e) {}
      if (hasSequel()) goAdFree();
      else if (had) document.documentElement.classList.remove('ad-free');   // signed out: ads come back from the next page load
      if (!had && hasSequel() && G.state === 'start') toast('\u2726 Your Sequel Pack is unlocked on this device');
    },
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
