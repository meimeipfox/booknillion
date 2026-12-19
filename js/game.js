/* BOOKILLION — the daily fall. */
(function () {
  const $ = (s) => document.querySelector(s);
  const W_ = window.WORLD;

  /* ------------------------------------------------------------ tiers */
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

  /* ------------------------------------------------------------ text matching */
  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/&/g, ' and ').replace(/['\u2019`".]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/^(the|a|an) /, '');
  }
  function lev(a, b) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > 3) return 99;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  const tol = (n) => (n <= 4 ? 0 : n <= 8 ? 1 : n <= 14 ? 2 : 3);
  const close = (n, k) => n === k || lev(n, k) <= tol(Math.min(n.length, k.length)) ||
    (k.length >= 5 && n.startsWith(k + ' ')) || (n.length >= 8 && n.split(' ').length >= 2 && k.startsWith(n + ' '));

  for (const p of window.PROMPTS) {
    p.list = p.a.split(';').map((e) => e.trim()).filter(Boolean).map((e) => {
      const i = e.lastIndexOf(':');
      const names = e.slice(0, i).split('|');
      return { name: names[0], pct: parseFloat(e.slice(i + 1)), keys: names.map(norm) };
    });
  }

  function matchCurated(p, raw) {
    const tries = [norm(raw)];
    const noBy = tries[0].replace(/ by .*$/, '');
    if (noBy !== tries[0] && noBy.length > 1) tries.push(noBy);
    for (const n of tries) for (const a of p.list) if (a.keys.includes(n)) return a;
    for (const n of tries) {
      let best = null, bd = 999;
      for (const a of p.list) for (const k of a.keys) {
        if (!close(n, k)) continue;
        const d = lev(n, k);
        if (d < bd) { bd = d; best = a; }
      }
      if (best) return best;
    }
    return null;
  }

  /* ------------------------------------------------------------ live lookups */
  async function fetchJSON(url, ms) {
    const ac = new AbortController();
    const to = setTimeout(() => ac.abort(), ms || 7000);
    try {
      const r = await fetch(url, { signal: ac.signal });
      if (!r.ok) throw new Error('http ' + r.status);
      return await r.json();
    } finally { clearTimeout(to); }
  }
  const OL_SCALE = [[30000, 4], [8000, 1.5], [2000, 0.5], [500, 0.15], [100, 0.04], [20, 0.012], [0, 0.005]];
  const WIKI_SCALE = [[200000, 4], [60000, 1.5], [20000, 0.5], [6000, 0.15], [1500, 0.04], [300, 0.012], [0, 0.005]];
  const popToPct = (v, sc) => sc.find(([min]) => v >= min)[1];

  async function olLookup(raw, p) {
    const url = 'https://openlibrary.org/search.json?limit=10&fields=title,author_name,readinglog_count,edition_count,first_publish_year,subject&q=' + encodeURIComponent(raw);
    const j = await fetchJSON(url);
    const n = norm(raw).replace(/ by .*$/, '');
    let best = null;
    for (const d of j.docs || []) {
      const tn = norm(d.title);
      if (!tn || !(close(n, tn) || (tn.length >= 4 && n.startsWith(tn + ' ')))) continue;
      if (p.check && !p.check(d)) continue;
      const pop = d.readinglog_count != null ? d.readinglog_count : (d.edition_count || 1) * 10;
      if (!best || pop > best.pop) best = { name: d.title + (d.author_name ? ' \u2014 ' + d.author_name[0] : ''), pop };
    }
    return best && { name: best.name, pct: popToPct(best.pop, OL_SCALE), pop: best.pop };
  }

  function lastMonth() {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
    const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0');
    const end = new Date(y, d.getMonth() + 1, 0).getDate();
    return [`${y}${m}01`, `${y}${m}${end}`];
  }
  async function pageviews(title) {
    const [a, b] = lastMonth();
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/${encodeURIComponent(title.replace(/ /g, '_'))}/monthly/${a}/${b}`;
    const j = await fetchJSON(url);
    return (j.items || []).reduce((s, i) => s + i.views, 0);
  }
  async function wikiLookup(raw, p) {
    const n = norm(raw);
    const q = 'https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=6&format=json&origin=*&srsearch=' + encodeURIComponent(raw + ' ' + (p.hint || ''));
    const s = await fetchJSON(q);
    for (const h of (s.query && s.query.search) || []) {
      const tn = norm(h.title.replace(/\s*\(.*\)\s*$/, ''));
      const ok = close(n, tn) || (n.length >= 4 && tn.endsWith(' ' + n)) || (tn.length >= 4 && n.startsWith(tn + ' '));
      if (!ok) continue;
      const sum = await fetchJSON('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(h.title.replace(/ /g, '_')));
      const text = (sum.description || '') + ' ' + (sum.extract || '');
      if (!p.re.test(text)) continue;
      let views = null;
      try { views = await pageviews(sum.titles ? sum.titles.canonical : h.title); } catch (e) { /* ignore */ }
      return { name: sum.title || h.title, pct: views == null ? 0.5 : popToPct(views, WIKI_SCALE), pop: views };
    }
    return null;
  }

  async function judge(p, raw) {
    const hit = matchCurated(p, raw);
    if (hit) return { ok: true, name: hit.name, pct: hit.pct, src: 'crowd' };
    try {
      const r = p.kind === 'book' ? await olLookup(raw, p) : await wikiLookup(raw, p);
      if (r) return { ok: true, name: r.name, pct: r.pct, src: 'library' };
      return { ok: false };
    } catch (e) {
      // the library is closed (offline) — be generous
      return { ok: true, name: raw.trim(), pct: 0.5, src: 'offline' };
    }
  }

  /* ------------------------------------------------------------ daily */
  const LAUNCH = new Date(2026, 11, 19);
  function dayNo(d) {
    d = d || new Date();
    const a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.round((a - LAUNCH) / 86400000) + 1;
  }
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pickPrompts(seed) {
    const r = rng(seed * 9973 + 7);
    const idx = window.PROMPTS.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx.slice(0, 7).map((i) => window.PROMPTS[i]);
  }
  const STORE_KEY = 'bookillion.v1';
  const store = (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; } })();
  store.days = store.days || {};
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
    miles: 0, milesShown: 0, score: 0, scoreShown: 0, answers: [], timeLeft: 25, checking: false,
    fall: null, introT: 0, surpriseShown: false, zone: -1,
  };
  const cam = { x: 0, y: 0 };
  let W = 0, H = 0, U = 4, Wu = 0, Hu = 0, dpr = 1;
  const bg = $('#bg'), fg = $('#fg');
  const bctx = bg.getContext('2d'), fctx = fg.getContext('2d');
  let rEff = 1, rPulse = 0, bufKey = '';
  const alice = { x: -34, y: -10 };
  const rabbit = { x: -14, y: 0, a: 1 };

  function resize() {
    W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
    U = Math.max(2.4, Math.min(H / 180, W / 110));
    Wu = W / U; Hu = H / U;
    cam.x = -Wu / 2;
    fg.width = Math.round(W * dpr); fg.height = Math.round(H * dpr);
    bufKey = '';
  }

  /* ------------------------------------------------------------ UI helpers */
  const show = (el, on) => { el.hidden = !on; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  function setHUD() {
    const n = G.prompts.length || 7;
    $('#progLabel').textContent = `PROMPT ${Math.min(G.i + 1, n)} OF ${n}`;
    const pips = $('#pips');
    if (pips.children.length !== n) pips.innerHTML = '<i></i>'.repeat(n);
    [...pips.children].forEach((el, k) => {
      const a = G.answers[k];
      el.className = a ? 'done' : k === G.i ? 'cur' : '';
      el.style.background = a ? a.tier.color : '';
    });
  }
  function pctText(pct, src) {
    if (src === 'offline') return 'the library is closed \u2014 counted as uncommon';
    if (pct >= 1) return `${pct % 1 ? pct.toFixed(1) : pct}% of readers said this`;
    const one = Math.round(100 / pct);
    return `about 1 in ${fmt(one)} readers said this`;
  }
  let toastTimer = 0;
  function toast(text) {
    const el = $('#zoneToast');
    el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
  }

  /* ------------------------------------------------------------ flow */
  function refreshStart() {
    const done = store.days[G.day];
    $('#fallNo').textContent = `FALL #${G.day} \u00b7 STREAK ${store.streak || 0}`;
    $('#startBtn').innerHTML = done ? '\u25bc SEE TODAY\u2019S FALL \u25bc' : '\u25bc FOLLOW THE WHITE RABBIT \u25bc';
  }

  function begin(mode) {
    SND.beep(880, 0.1);
    G.mode = mode;
    if (mode === 'daily' && store.days[G.day]) return showStoredEnd();
    G.prompts = mode === 'daily' ? pickPrompts(G.day) : pickPrompts(Math.floor(Math.random() * 1e9));
    G.i = 0; G.miles = 0; G.milesShown = 0; G.score = 0; G.scoreShown = 0; G.answers = []; phys.v = 0; phys.phase = 'idle'; G.surpriseShown = false; G.zone = -1;
    show($('#start'), false); show($('#end'), false);
    G.state = 'intro'; G.introT = 0; prevBaseY = null;
    rabbit.a = 1;
  }

  function startPrompt() {
    const p = G.prompts[G.i];
    G.state = 'prompt'; G.timeLeft = 25; G.checking = false; G.lastTick = 25;
    $('#pKicker').textContent = `PROMPT ${G.i + 1} OF ${G.prompts.length}`;
    $('#pText').textContent = p.q;
    $('#pMsg').textContent = '';
    const inp = $('#answer'); inp.value = ''; inp.disabled = false;
    $('#drinkBtn').disabled = false; $('#drinkBtn').textContent = 'DRINK ME';
    show($('#hud'), true); show($('#promptCard'), true); show($('#answerBar'), true); show($('#result'), false);
    setHUD();
    setTimeout(() => inp.focus(), 60);
  }

  async function submit(fromTimeout) {
    if (G.state !== 'prompt' || G.checking) return;
    const raw = $('#answer').value.trim();
    if (!raw) { if (fromTimeout) return land(null); return; }
    G.checking = true;
    $('#answer').disabled = true; $('#drinkBtn').disabled = true; $('#drinkBtn').textContent = '\u2026';
    $('#pMsg').textContent = 'consulting the library\u2026';
    SND.beep(440, 0.06);
    const res = await judge(G.prompts[G.i], raw);
    G.checking = false;
    if (res.ok) return land(res, raw);
    if (G.timeLeft <= 0 || fromTimeout) return land(null);
    $('#pMsg').innerHTML = '\u201cWho\u2026 are\u2026 YOU?\u201d \u2014 the Caterpillar has never heard of that. Try another!';
    SND.beep(180, 0.2, 'sawtooth', 0.03);
    face.over = 'worried'; face.until = performance.now() / 1000 + 1.8; tilt.v += 9; shake = 4;
    const inp = $('#answer'); inp.disabled = false; inp.value = ''; inp.focus();
    $('#drinkBtn').disabled = false; $('#drinkBtn').textContent = 'DRINK ME';
    const bar = $('#answerBar'); bar.classList.remove('shake'); void bar.offsetWidth; bar.classList.add('shake');
  }

  function land(res, raw) {
    const tier = res ? tierFor(res.pct) : TIMEOUT;
    const entry = { q: G.prompts[G.i].q, raw: raw || '', name: res ? res.name : '\u2014', pct: res ? res.pct : null, src: res ? res.src : null, tier };
    G.answers.push(entry);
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
  }

  function showResult() {
    const e = G.answers[G.answers.length - 1];
    G.state = 'result';
    drawTierArt($('#tierArt'), e.tier.id);
    { const ta = $('#tierArt'); ta.classList.remove('pop'); void ta.offsetWidth; ta.classList.add('pop'); }
    $('#tierArt').style.filter = `drop-shadow(0 0 18px ${e.tier.color})`;
    $('#rTier').textContent = e.tier.name; $('#rTier').style.color = e.tier.color;
    $('#rAnswer').textContent = e.tier.id === 'timeout' ? 'no answer' : `\u201c${e.name}\u201d`;
    $('#rPts').innerHTML = `<b>+${e.tier.pts} PTS</b> \u00b7 fell ${fmt(e.tier.mi)} mi`;
    $('#rQuote').textContent = e.tier.quote;
    $('#rPct').textContent = e.pct != null ? pctText(e.pct, e.src) + (e.src === 'library' ? ' \u00b7 found in the library' : '') : '';
    $('#nextBtn').innerHTML = G.i + 1 >= G.prompts.length ? 'LAND \u25bc' : 'KEEP FALLING \u25bc';
    show($('#result'), true);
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
    const zi = W_.zoneIndexForMiles(G.miles);
    if (zi === W_.ZONES.length - 1 && !G.surpriseShown) {
      return runSurprise({ name: 'the centre of the earth', tier: TIERS[7], centre: true }, finish);
    }
    if (G.mode === 'daily' && !store.days[G.day]) {
      store.streak = store.lastDay === G.day - 1 ? (store.streak || 0) + 1 : 1;
      store.lastDay = G.day;
      store.best = Math.max(store.best || 0, G.miles);
      store.days[G.day] = { miles: G.miles, score: G.score, answers: G.answers.map((a) => ({ q: a.q, name: a.name, pct: a.pct, src: a.src, tier: a.tier.id })) };
      save();
    }
    showEnd();
  }

  function showStoredEnd() {
    const d = store.days[G.day];
    G.miles = G.milesShown = d.miles; G.score = G.scoreShown = d.score; phys.v = 0; phys.phase = 'idle'; prevBaseY = null;
    G.answers = d.answers.map((a) => ({ ...a, tier: TIERS.find((t) => t.id === a.tier) || TIMEOUT }));
    G.prompts = pickPrompts(G.day); G.i = G.prompts.length;
    show($('#start'), false);
    alice.x = 0; cam.y = W_.yOf(G.miles) - 0.22 * Hu;
    showEnd();
  }

  function shareText() {
    const zi = W_.zoneIndexForMiles(G.miles);
    const head = G.mode === 'daily' ? `BOOKILLION #${G.day}` : 'BOOKILLION \u221e';
    return `${head} \u00b7 ${fmt(G.miles)} mi \u00b7 ${fmt(G.score)} pts\n${G.answers.map((a) => a.tier.emoji).join('')}\nLanded: ${W_.ZONES[zi].name}`;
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
      `<li><span class="em">${a.tier.emoji}</span><span class="eq">${esc(a.q)}</span><span class="ea">${esc(a.name)}</span><span class="et" style="color:${a.tier.color}">${a.tier.name}</span></li>`).join('');
    $('#eNext').textContent = G.mode === 'daily' ? 'next fall at midnight' : 'unlimited mode \u2014 not counted toward your streak';
    show($('#end'), true);
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function toMeadow() {
    show($('#end'), false); show($('#hud'), false); show($('#result'), false);
    show($('#promptCard'), false); show($('#answerBar'), false);
    G.state = 'start'; G.miles = G.milesShown = 0; phys.v = 0; phys.phase = 'idle'; G.fall = null; prevBaseY = null;
    alice.x = -34; rabbit.x = -14; rabbit.a = 1;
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
    const VW = 200, VH = 112; cv.width = VW; cv.height = VH;
    show(box, true); btn.hidden = true; txt.innerHTML = ''; txt.className = 'sText';
    const t0 = performance.now() / 1000;
    const cards = Array.from({ length: 70 }, (_, i) => ({ a: Math.random() * 6.28, v: 40 + Math.random() * 110, s: Math.random() * 10 - 5, red: i % 2 }));
    const notes = [392, 523, 659, 784, 1047, 1319, 1568];
    notes.forEach((f, i) => SND.beep(f, 0.3, 'triangle', 0.04, 0.9 + i * 0.12));
    let shownTitle = false, phase = '';

    function grin(p, q, r) { // p: teeth, q: eyes, r: face
      const cx = VW / 2, cy = 52;
      if (r > 0) {
        c.globalAlpha = r * 0.55;
        for (let y = -34; y < 34; y++) {
          const w = Math.sqrt(Math.max(0, 1 - (y / 34) ** 2)) * 50;
          c.fillStyle = (Math.floor((y + 34) / 5) % 2) ? '#8e55aa' : '#e18fd0';
          c.fillRect(Math.round(cx - w), cy + y, Math.round(w * 2), 1);
        }
        c.fillStyle = '#8e55aa';
        c.fillRect(cx - 46, cy - 44, 10, 14); c.fillRect(cx + 36, cy - 44, 10, 14);
        c.globalAlpha = 1;
      }
      if (q > 0) {
        c.globalAlpha = q;
        for (const ex of [cx - 22, cx + 22]) {
          for (let y = -5; y <= 5; y++) {
            const w = Math.round(Math.sqrt(1 - (y / 5.5) ** 2) * 9);
            c.fillStyle = '#e7f05a'; c.fillRect(ex - w, cy - 14 + y, w * 2, 1);
          }
          c.fillStyle = '#120a14'; c.fillRect(ex - 1, cy - 19, 2, 11);
        }
        c.globalAlpha = 1;
      }
      if (p > 0) {
        const span = Math.round(36 * Math.min(1, p));
        for (let x = -span; x <= span; x++) {
          const f = Math.sqrt(Math.max(0, 1 - (x / 37) ** 2));
          const outer = cy + 4 + f * 18, inner = outer - Math.max(2, f * 9);
          c.fillStyle = '#ffffff'; c.fillRect(cx + x, Math.round(inner), 1, Math.round(outer - inner));
          if ((x + 40) % 5 === 0) { c.fillStyle = '#b9b2c8'; c.fillRect(cx + x, Math.round(inner), 1, Math.round(outer - inner)); }
        }
      }
    }
    function chess(t) {
      const g = c.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, '#1a1240'); g.addColorStop(1, '#e88ab8');
      c.fillStyle = g; c.fillRect(0, 0, VW, 60);
      for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i))) + ')'; c.fillRect((i * 37) % VW, (i * 13) % 40, 1, 1); }
      for (let j = 0; j < 10; j++) {
        const ya = 60 + 52 * Math.pow(j / 10, 1.6), yb = 60 + 52 * Math.pow((j + 1) / 10, 1.6);
        const sc = 0.35 + (j + 1) / 10;
        for (let i = -24; i < 24; i++) {
          c.fillStyle = (i + j) % 2 ? '#f7f3ea' : '#d9293f';
          const xa = VW / 2 + i * 14 * sc, xb = VW / 2 + (i + 1) * 14 * sc;
          c.fillRect(Math.floor(xa), Math.floor(ya), Math.ceil(xb - xa), Math.ceil(yb - ya));
        }
      }
      const q = window.SPRITES.alice.stand, qx = Math.round(VW / 2 - 14), qy = Math.round(98 - 53 + Math.sin(t * 2) * 1.5);
      c.save(); c.translate(qx + 29, qy); c.scale(-1, 1); c.drawImage(q, 0, 0); c.restore();
      c.fillStyle = '#8a5a14'; c.fillRect(qx + 10, qy - 2, 11, 4);
      c.fillStyle = '#f1c34a'; c.fillRect(qx + 11, qy - 2, 9, 3); c.fillRect(qx + 11, qy - 5, 1, 3); c.fillRect(qx + 15, qy - 6, 1, 4); c.fillRect(qx + 19, qy - 5, 1, 3);
      c.fillStyle = '#d9293f'; c.fillRect(qx + 15, qy - 1, 1, 1);
      for (let i = 0; i < 16; i++) {
        const a = t * 0.8 + i * 0.39, rr = 30 + (i % 3) * 6;
        c.fillStyle = i % 2 ? '#f1c34a' : '#ffffff';
        c.fillRect(Math.round(VW / 2 + Math.cos(a) * rr), Math.round(62 + Math.sin(a) * rr * 0.5), 1, 1);
      }
    }
    function burst(p) {
      for (const k of cards) {
        const d = k.v * p;
        c.save(); c.translate(VW / 2 + Math.cos(k.a) * d, 56 + Math.sin(k.a) * d + p * p * 40); c.rotate(k.s * p);
        c.fillStyle = '#ffffff'; c.fillRect(-3, -4, 6, 8); c.fillStyle = k.red ? '#d9293f' : '#120a14'; c.fillRect(-1, -1, 2, 2);
        c.restore();
      }
    }
    function step() {
      const t = performance.now() / 1000 - t0;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = '#05030a'; c.fillRect(0, 0, VW, VH);
      box.style.background = `rgba(5,3,10,${Math.min(1, t / 0.8)})`;
      if (t < 3.6) {
        grin((t - 0.8) / 0.8, Math.min(1, Math.max(0, (t - 1.6) / 0.5)), Math.min(1, Math.max(0, (t - 2.2) / 0.6)));
        if (t > 2.8) burst((t - 2.8) / 1.2);
        if (phase !== 'grin' && t > 1.0) { phase = 'grin'; txt.innerHTML = '<span class="whisper">\u201cWe\u2019re all mad here.\u201d</span>'; }
      } else if (t < 4.6) {
        const p = (t - 3.6) / 1.0, sy = Math.cos(Math.PI * p);
        c.setTransform(1, 0, 0, Math.max(0.02, Math.abs(sy)), 0, (VH / 2) * (1 - Math.abs(sy)));
        if (sy > 0) { grin(1, 1, 1); burst(0.8 + p); } else chess(t);
        if (phase !== 'flip') { phase = 'flip'; txt.innerHTML = '<span class="whisper mirror">\u201cCuriouser and curiouser!\u201d</span>'; }
      } else {
        chess(t);
        if (!shownTitle) {
          shownTitle = true;
          const sub = entry.centre
            ? 'You fell clean through the centre of the earth and out the other side of the looking-glass.'
            : `Nobody else said \u201c${esc(entry.name)}\u201d. You\u2019ve reached the Eighth Square \u2014 Queen Alice.`;
          txt.innerHTML = `<div class="sTitle">ONE IN A<br>BOOKILLION</div><div class="sSub">${sub}</div>`;
          txt.className = 'sText final';
          btn.hidden = false; btn.focus();
          SND.arp(7);
        }
      }
      if (G.state === 'surprise') requestAnimationFrame(step);
    }
    btn.onclick = () => {
      show(box, false); G.state = prev; cb();
    };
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
    d.style.left = (alice.x - cam.x) * U + 'px'; d.style.top = (alice.y - cam.y) * U - 60 + 'px';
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
    if (G.state === 'intro') {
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
    else if (G.state === 'intro') target = Math.max(-0.62 * Hu, alice.y - 0.62 * Hu);
    else if (G.state === 'result') target = alice.y - 0.28 * Hu;
    else if (G.state === 'end') target = alice.y - 0.2 * Hu;
    else if (G.state === 'falling') target = alice.y - 0.42 * Hu;
    else target = alice.y - 0.6 * Hu;
    cam.y += (target - cam.y) * Math.min(1, dt * (G.state === 'falling' || G.state === 'intro' ? 7 : 3.5));

    // HUD numbers roll
    G.scoreShown += (G.score - G.scoreShown) * Math.min(1, dt * 5);
    if (Math.abs(G.score - G.scoreShown) < 0.5) G.scoreShown = G.score;
    $('#depthVal').textContent = fmt(Math.max(0, G.milesShown)) + ' mi';
    $('#scoreVal').textContent = fmt(G.scoreShown);

    // timer
    if (G.state === 'prompt' && !G.checking) {
      G.timeLeft = Math.max(0, G.timeLeft - dt);
      const s = Math.ceil(G.timeLeft);
      if (s !== G.lastTick) { G.lastTick = s; if (s <= 5 && s > 0) SND.beep(1200, 0.03, 'square', 0.025); }
      $('#timeVal').textContent = s;
      $('#watch').style.setProperty('--p', (G.timeLeft / 25).toFixed(3));
      $('#watch').classList.toggle('late', G.timeLeft <= 5);
      if (G.timeLeft <= 0) submit(true);
    }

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

  function render(t) {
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
    if ((G.state === 'start' || G.state === 'intro') && rabbit.a > 0) {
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
      if (G.state === 'intro' && G.introT < 1.9) { pose = G.introT > 0.5 && G.introT < 1.6 && Math.floor(t * 7) % 2 ? 'walk' : 'stand'; flip = -1; }
      if (G.state === 'result' || (G.state === 'prompt' && G.checking)) pose = 'sit';
      if (G.state === 'end') pose = 'stand';
      const im = window.SPRITES.alice[pose], w = im.naturalWidth, h = im.naturalHeight;
      const breathe = pose === 'stand' ? Math.sin(t * 2.2) * 0.012 : 0;
      const sY = 1 + wind * 0.08 + squash.s * 0.06 + breathe, sX = 1 - wind * 0.05 - squash.s * 0.045;
      let fx = Math.cos(spin.a); if (Math.abs(fx) < 0.15) fx = fx < 0 ? -0.15 : 0.15;
      c.save();
      c.translate(Math.round(sx(alice.x)), Math.round(sy(alice.y)));
      c.rotate(tilt.a);
      c.scale(sX * flip * fx, sY);
      c.drawImage(im, Math.round(-w * S / 2), Math.round(-h * PIV * S), w * S, h * S);
      c.restore();
      // feelings pop up in a little bubble over her head
      const expr = expressFor(G.state, t);
      const kind = expr === 'calm' ? null : expr;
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
  function init() {
    if (!window.PIX || !window.SPRITES || !window.WORLD) {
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
    $('#unlimitedBtn').onclick = () => begin('unlimited');
    $('#howBtn').onclick = () => { const h = $('#howto'); h.hidden = !h.hidden; $('#howBtn').textContent = (h.hidden ? '\u25b8' : '\u25be') + ' HOW TO PLAY'; };
    $('#answerBar').onsubmit = (e) => { e.preventDefault(); submit(false); };
    $('#answer').addEventListener('input', () => {
      face.typeT = performance.now() / 1000; hop.v -= 22; SND.tick();
      emit({ x: alice.x + (rnd() - 0.5) * 16, y: alice.y - 10, vy: -30, vx: (rnd() - 0.5) * 30, g: 40, life: 0.6, c: pick(['#6fc7c1', '#f1c34a', '#ffffff']), k: 'spark' });
    });
    $('#startBtn').addEventListener('mouseenter', () => { face.hover = true; hop.v -= 50; });
    $('#startBtn').addEventListener('mouseleave', () => { face.hover = false; });
    $('#nextBtn').onclick = next;
    $('#againBtn').onclick = () => begin('unlimited');
    $('#meadowBtn').onclick = toMeadow;
    $('#shareBtn').onclick = async () => {
      const txt = shareText();
      try { await navigator.clipboard.writeText(txt); $('#shareBtn').textContent = 'COPIED!'; }
      catch (e) { prompt('Copy your fall:', txt); }
      setTimeout(() => ($('#shareBtn').textContent = 'SHARE'), 1600);
    };
    const snd = $('#soundBtn');
    const paintSnd = () => { snd.textContent = SND.on ? '\u266b' : '\u00d7'; snd.title = SND.on ? 'Sound on' : 'Sound off'; };
    snd.onclick = () => { SND.on = !SND.on; localStorage.setItem('bn.sound', SND.on ? '1' : '0'); paintSnd(); };
    paintSnd();
    addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && G.state === 'result') { e.preventDefault(); next(); }
    });

    debugShot();
    requestAnimationFrame(frame);
  }

  // ?shot=play|result|end|surprise&miles=1234 — jump to a state (for screenshots)
  function debugShot() {
    const q = new URLSearchParams(location.search);
    const shot = q.get('shot'); if (!shot) return;
    const miles = parseFloat(q.get('miles') || '0');
    G.prompts = pickPrompts(G.day); G.mode = 'daily';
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
    if (shot === 'fall') { startPrompt(); setTimeout(() => land({ ok: true, name: 'Lud-in-the-Mist', pct: parseFloat(q.get('pct') || '0.03'), src: 'library' }, 'x'), parseInt(q.get('at') || '2000', 10)); }
    if (shot === 'surprise') { G.state = 'result'; runSurprise({ name: 'Lud-in-the-Mist', tier: TIERS[7] }, () => {}); }
    G.zone = W_.zoneAtY(cam.y + Hu * 0.5);
  }

  window.addEventListener('error', (e) => {
    const d = document.getElementById('err'); if (d) { d.hidden = false; d.textContent += e.message + ' @' + e.lineno + '\n'; }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
