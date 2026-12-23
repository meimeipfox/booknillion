/* BOOKILLION — characters & creatures, drawn procedurally with PIX. */
(function () {
  const { PX, ramp, hex } = window.PIX;

  /* ================================================================ palettes */
  const GOLD = ramp(['#8a5a14', '#c8901e', '#f1c34a', '#fbe07c', '#fff6c8']);

  /* ================================================================ Alice (artist's sprites) */
  const POSES = ['stand', 'walk', 'walk1', 'walk2', 'walk3', 'walk4', 'twirl', 'sit'];
  // Outfits (cosmetics). Classic is the artist's original; the others are recoloured/reshaped from it.
  const OUTFITS = [
    { id: 'classic', name: 'Classic Alice', note: 'Blue dress, white apron' },
    // free for Christmas 2026 (price 0 in rules.js); sprites drawn by tools/sprites/christmas.py.
    // His Santa hat and the present both fly off when he falls; sitting, he's got the present back on his knees.
    // wrapped: in Cosmetics he's a wrapped present until it's tapped open (once, remembered on this device)
    // until: the present can be opened until then (the end of 5 Jan 2027, midnight UTC like a new fall); opened ones are kept for good
    { id: 'christmas', name: 'Christmas Special 2026', note: 'Santa hat, curly shoes, a present', free: true, wrapped: true, until: Date.UTC(2027, 0, 6),
      props: [{ id: 'hat', at: { twirl: [20, 10], sit: [24.5, 5] } }, { id: 'gift', float: 'side', at: { twirl: [34, 19] } }] },
    { id: 'queen', name: 'Queen of Hearts', note: 'Black hair, golden crown, red & white' },
    { id: 'gothic', name: 'Emerald & Gold', note: 'Green hair, black & gold dress' },
    // a whole new character, Alice-sized with his own poses; his top hat flies off when he falls (drawn on its own, see props).
    // props: things that come off in a fall, each drawn from assets/alice-<outfit>-<id>.png.
    //   at: per pose, the spot it hangs around, [column, row] in sprite pixels (a hat: head centre column, head top row)
    //   float: how it drifts there: 'hat' bobs above the spot, 'side' tumbles beside it (a present just out of reach)
    { id: 'chocolatier', name: 'The Chocolatier', note: 'Top hat, golden cane, velvet coat', props: [{ id: 'hat', at: { twirl: [30, 9], sit: [24.5, 2] } }] },
    // Alice re-dressed as Anne of Green Gables (tools/sprites/anne.py): red braids, grey dress, freckles. Her little hat and her suitcase fly off in a fall.
    { id: 'anne', name: 'Anne of Green Gables', note: 'Red braids, grey dress, a little hat', props: [{ id: 'hat', at: { twirl: [21, 14], sit: [25, 1] } }, { id: 'case', float: 'side', at: { twirl: [34, 39] } }] },
    // Alice dressed for the ball (tools/sprites/cinderella.py): hair up in a bun, a blue ball gown, glass slippers. One comes off in a fall
    // and tumbles beside her bare foot; sitting at the bottom, it floats by that foot. Walking, she has both on.
    { id: 'cinderella', name: 'Cinderella', note: 'Blue ball gown, glass slippers', props: [{ id: 'slipper', float: 'side', at: { twirl: [4, 70], sit: [2, 42] } }] },
  ];
  const outfitImgs = {};
  for (const o of OUTFITS) {
    outfitImgs[o.id] = {};
    for (const p of POSES) {
      const im = new Image(); im.src = 'assets/alice-' + (o.id === 'classic' ? '' : o.id + '-') + p + '.png?v=37';
      outfitImgs[o.id][p] = im;
    }
  }
  const outfitProps = {};
  for (const o of OUTFITS) outfitProps[o.id] = (o.props || []).map((p) => { const im = new Image(); im.src = 'assets/alice-' + o.id + '-' + p.id + '.png?v=37'; return { ...p, im }; });
  // the wrapped present (shut, then with its lid flying off) for outfits that come gift-wrapped
  const outfitWrap = {};
  for (const o of OUTFITS) if (o.wrapped) outfitWrap[o.id] = ['present', 'present-open'].map((k) => { const im = new Image(); im.src = 'assets/alice-' + o.id + '-' + k + '.png?v=37'; return im; });
  const UKEY = 'bookillion.unwrapped';
  let unwrapped = [];
  try { unwrapped = JSON.parse(localStorage.getItem(UKEY) || '[]'); } catch (e) {}
  const OKEY = 'bookillion.outfit';
  let outfit = 'classic';
  const isWrapped = (id) => { const o = OUTFITS.find((x) => x.id === id); return !!(o && o.wrapped && !unwrapped.includes(id)); };
  // A paid outfit isn't put on from this device's memory alone: it waits (pending) until the server says the
  // account owns it (game.js setOwned). Free ones go straight on.
  let pending = null;
  try {
    const saved = localStorage.getItem(OKEY), price = (window.BK_RULES && window.BK_RULES.BOOKS.outfits[saved]) || 0;
    if (outfitImgs[saved] && !isWrapped(saved)) { if (price > 0) pending = saved; else outfit = saved; }
  } catch (e) {}
  const aliceImgs = outfitImgs[outfit];

  /* ---- emote bubbles: how Alice is feeling, without touching her face */
  const EMOTES = {
    surprised: { m: ['.r.', '.r.', '.r.', '...', '.r.'], p: { r: '#e0304a' } },
    curious:   { m: ['bbb.', '...b', '.bb.', '....', '.b..'], p: { b: '#2f6fd0' } },
    thinking:  { m: ['.....', '.....', 'k.k.k'], p: { k: '#2a2140' } },
    worried:   { m: ['..b', '.bb', 'bbb', 'bbb', '.b.'], p: { b: '#5ab3ef' } },
    happy:     { m: ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'], p: { r: '#e0405e' } },
    ecstatic:  { m: ['..y..', '.yyy.', 'yyyyy', '.yyy.', '..y..'], p: { y: '#f1b81c' } },
    sleepy:    { m: ['kkk..', '.k...', 'kkk..', '..kk.', '...kk'], p: { k: '#4a4a7a' } },
    sad:       { m: ['.ggg.', 'ggggg', '.....', 'b.b.b', '.b.b.'], p: { g: '#8a93a8', b: '#5ab3ef' } },
  };
  const emoteCache = {};
  function emote(kind) {
    if (!EMOTES[kind]) return null;
    if (emoteCache[kind]) return emoteCache[kind];
    const { m, p } = EMOTES[kind];
    const iw = m[0].length, ih = m.length, w = iw + 4, h = ih + 4;
    const b = new PX(w, h + 3);
    b.rect(1, 0, w - 2, h, '#ffffff'); b.rect(0, 1, w, h - 2, '#ffffff');
    b.rect(2, h, 2, 1, '#ffffff'); b.set(2, h + 1, '#ffffff');
    b.outline(0, '#2a1a24');
    b.map(m, p, 2, 2);
    return (emoteCache[kind] = b.canvas());
  }

  /* ================================================================ White Rabbit */
  function makeRabbit() {
    const WHITE = ramp(['#8f93b0', '#c8cbe0', '#f3f3f8', '#ffffff', '#ffffff']);
    const PINK = ramp('#f2a0b4');
    const RED = ramp(['#6e1424', '#a3253a', '#d33e55', '#ec6b7e', '#ffa3b0']);
    const N = () => new PX(26, 34);
    const g = N(), body = N(), head = N(), ears = N(), extra = N();
    ears.ellipse(9, 6.5, 1.8, 6, WHITE, { rot: -0.25 }); ears.ellipse(13.5, 6, 1.8, 6, WHITE, { rot: 0.2 });
    ears.ellipse(9.2, 7, 0.6, 4, PINK[2], { rot: -0.25 }); ears.ellipse(13.4, 6.5, 0.6, 4, PINK[2], { rot: 0.2 });
    ears.outline(0.45);
    body.ellipse(6, 24, 2.3, 2.3, WHITE);
    body.ellipse(11, 23, 5, 6.2, WHITE);
    body.ellipse(8, 30.5, 3, 1.6, WHITE); body.ellipse(14, 30.5, 3, 1.6, WHITE);
    body.outline(0.45);
    extra.ellipse(12, 22.5, 3.4, 4.2, RED);
    extra.rect(12, 19, 1, 7, '#f3f3f8'); extra.set(12, 21, GOLD[3]);
    extra.ellipse(16, 21, 1.4, 2.3, WHITE, { rot: -0.6 });
    extra.ellipse(18.5, 20.5, 2.3, 2.3, GOLD); extra.set(18, 20, '#fffbe8'); extra.set(19, 21, '#2a1a24');
    extra.outline(0.45);
    head.ellipse(12, 14, 4.6, 4.2, WHITE, { bias: 0.15 });
    head.ellipse(15.5, 15.5, 2, 1.6, WHITE);
    head.outline(0.45);
    g.over(ears).over(body).over(extra).over(head);
    g.rect(13, 13, 1, 2, '#d13c5c');
    g.set(18, 15, '#f2788a');
    g.set(11, 16, '#f6b8c4');
    return g.canvas();
  }

  /* ================================================================ creatures */
  const K = '#231f20';
  function caterpillar(t) {
    t = t || 0;
    const W = 48, H = 36;
    const LIME = ramp(['#6f8f1f', '#93b92c', '#c0d82f', '#d6e66a', '#eef4a8']);
    const GREEN = ramp(['#00562a', '#007f3d', '#00a651', '#2fbf73', '#7fe0a8']);
    const FEET = ramp('#6c6fb8');
    const out = new PX(W, H);
    const segs = [[42, 28, 3.4, 3.6, LIME], [37, 27, 4.2, 4.6, GREEN], [31, 26, 4.8, 5.6, LIME], [23, 24, 7.5, 7, GREEN]];
    segs.forEach(([x, y, rx, ry, R], i) => {
      const L = new PX(W, H), bob = Math.round(Math.sin(t * 5 - i * 0.9) * 1);
      L.rect(Math.round(x - rx * 0.6), 31, 3, 2, FEET[2]); L.rect(Math.round(x + rx * 0.2), 31, 3, 2, FEET[1]);
      L.ellipse(x, y + bob, rx, ry, R, { clipY: 31 });
      // flower spot
      const fx = Math.round(x - rx * 0.25), fy = Math.round(y - ry * 0.35) + bob;
      L.set(fx, fy, '#ed1c24'); L.set(fx - 1, fy, '#fff200'); L.set(fx + 1, fy, '#fff200'); L.set(fx, fy - 1, '#fff200'); L.set(fx, fy + 1, '#fff200');
      L.outline(0, K); out.over(L);
    });
    const hd = new PX(W, H), bob = Math.round(Math.sin(t * 5 + 0.9));
    hd.line(10, 8 + bob, 8, 3 + bob, K, 1); hd.line(16, 8 + bob, 17, 2 + bob, K, 1);
    hd.ellipse(12, 16 + bob, 9, 8.5, LIME);
    hd.outline(0, K);
    hd.ellipse(7, 3 + bob, 1.8, 1.6, '#ed1c24'); hd.ellipse(17.5, 2 + bob, 1.8, 1.6, '#ed1c24');
    out.over(hd);
    out.rect(9, 13 + bob, 1, 3, K); out.rect(14, 13 + bob, 1, 3, K);                // eyes
    out.rect(7, 17 + bob, 2, 1, '#e8e85a'); out.rect(15, 17 + bob, 2, 1, '#e8e85a'); // cheeks
    out.set(10, 19 + bob, K); out.rect(11, 20 + bob, 3, 1, K); out.set(14, 19 + bob, K); // smile
    return out;
  }
  function dormouse() {
    const FUR = ramp('#b07a50'), BELLY = ramp('#efd3ab'), PINK = ramp('#f2a0b4');
    const o = new PX(40, 32), tail = new PX(40, 32), b = new PX(40, 32), h = new PX(40, 32);
    for (let a = 0; a < 4.2; a += 0.1) tail.set(30 + Math.cos(a) * (6 - a), 22 + Math.sin(a) * (5 - a), FUR[1]);
    tail.outline(0.45);
    b.ellipse(21, 21, 11, 8, FUR); b.ellipse(19, 24, 7, 4, BELLY); b.outline(0.45);
    h.ellipse(11, 12, 3.4, 3.4, FUR); h.ellipse(11, 12, 1.6, 1.6, PINK[2]);
    h.ellipse(10, 19, 6.5, 5.6, FUR); h.ellipse(7, 21, 3, 2.4, BELLY);
    h.outline(0.45);
    o.over(tail).over(b).over(h);
    o.set(8, 18, '#3a2418'); o.set(9, 19, '#3a2418'); o.set(10, 19, '#3a2418'); o.set(11, 18, '#3a2418'); // closed eye
    o.rect(4, 21, 2, 1, '#e0688a');
    o.map(['wwww', '..w.', '.w..', 'wwww'], { w: '#ffffff' }, 27, 3);
    o.map(['www', '.w.', 'www'], { w: '#dfe6ff' }, 33, 9);
    return o;
  }
  function card() {
    const o = new PX(30, 38), c = new PX(30, 38), RED = ramp(['#7a1020', '#b01e33', '#e03a50', '#f06a7c', '#ffa6b2']);
    c.rect(3, 2, 24, 34, '#fbf8f2'); c.rect(20, 3, 7, 33, '#e8e2d8'); c.rect(3, 34, 24, 2, '#e1d9cd');
    c.outline(0.35);
    o.over(c);
    const h = new PX(30, 38);
    h.ellipse(11.5, 16, 4, 4, RED); h.ellipse(18.5, 16, 4, 4, RED); h.poly([[7.6, 17.5], [22.4, 17.5], [15, 27]], RED[2]);
    h.rect(10, 14, 2, 2, RED[4]);
    o.over(h);
    o.map(['.r.', 'r.r', 'rrr', 'r.r'], { r: '#d33a50' }, 5, 4);
    o.map(['r.r', 'rrr', 'r.r', '.r.'], { r: '#d33a50' }, 22, 29);
    return o;
  }
  function hare() {
    const FUR = ramp('#c89a6a'), CREAM = ramp('#f2e0c0'), PINK = ramp('#f2a0b4');
    const o = new PX(38, 40), e = new PX(38, 40), h = new PX(38, 40);
    e.ellipse(12, 10, 3.2, 10, FUR, { rot: -0.4 }); e.ellipse(25, 9, 3.2, 10, FUR, { rot: 0.5 });
    e.ellipse(12.3, 11, 1.3, 7, PINK[2], { rot: -0.4 }); e.ellipse(24.7, 10, 1.3, 7, PINK[2], { rot: 0.5 });
    e.outline(0.45);
    h.ellipse(18, 25, 10, 9, FUR); h.ellipse(18, 30, 5, 3.6, CREAM); h.outline(0.45);
    o.over(e).over(h);
    o.ellipse(13, 23, 3, 3, '#ffffff'); o.rect(13, 23, 2, 2, '#2a1a24');
    o.ellipse(23, 23, 2, 2, '#ffffff'); o.set(22, 23, '#2a1a24');
    o.rect(17, 28, 3, 1, '#d9708a'); o.rect(17, 31, 3, 3, '#ffffff'); o.set(18, 31, '#c9cfdc');
    for (const y of [29, 31]) { o.line(9, y, 4, y - 1, '#7a5638', 1); o.line(27, y, 32, y - 1, '#7a5638', 1); }
    return o;
  }
  function hatter() {
    const G = ramp(['#1f4a2a', '#2e6b3c', '#3f8a4f', '#5fae6a', '#94d49a']);
    const BAND = ramp('#c9405a');
    const o = new PX(36, 36), h = new PX(36, 36);
    h.ellipse(18, 29, 15, 3.6, G);
    for (let y = 6; y <= 28; y++) {
      const half = 7.5 + (28 - y) * 0.08;
      for (let x = Math.round(18 - half); x <= Math.round(18 + half); x++) {
        const r = (x - 18) / half;
        h.set(x, y, y >= 21 && y <= 24 ? BAND[r < -0.4 ? 3 : r > 0.5 ? 1 : 2] : G[r < -0.55 ? 3 : r > 0.5 ? 1 : 2]);
      }
    }
    h.ellipse(18, 6, 8.8, 2.2, G[1]);
    h.outline(0.45);
    o.over(h);
    o.rect(23, 12, 8, 7, '#fbf6e8'); o.rect(23, 18, 8, 1, '#d8ccb0');
    o.map(['k.k.k', 'kk.kk', 'k.k.k'], { k: '#2a1a24' }, 24, 14);
    o.rect(10, 9, 1, 10, G[4]);
    return o;
  }
  function cheshire() {
    const P = ramp(['#4a2466', '#6e3a8e', '#9a5cba', '#c286d8', '#ecbaf2']), STR = ramp('#d860b8');
    const o = new PX(40, 38), h = new PX(40, 38);
    h.poly([[6, 3], [3, 17], [15, 11]], P[2]); h.poly([[34, 3], [37, 17], [25, 11]], P[1]);
    h.poly([[7, 7], [5, 15], [12, 12]], '#f0a0c8'); h.poly([[33, 7], [35, 15], [28, 12]], '#c878a8');
    h.ellipse(20, 21, 15, 12, P);
    for (let y = 9; y < 34; y++) for (let x = 5; x < 36; x++) {
      if (!h.get(x, y)) continue;
      if (((y + Math.abs(x - 20) * 0.35) | 0) % 6 < 2) h.set(x, y, STR[x > 24 ? 1 : 2]);
    }
    h.outline(0.45);
    o.over(h);
    for (const ex of [13, 27]) { o.ellipse(ex, 17, 3.6, 2.6, ramp('#e7f05a')); o.rect(ex, 15, 1, 5, '#120a14'); }
    o.poly([[19, 21], [22, 21], [20.5, 23]], '#f070a0');
    for (let x = 8; x <= 32; x++) {
      const f = Math.sqrt(Math.max(0, 1 - ((x - 20) / 12.5) ** 2));
      const top = Math.round(25 + f * 2 - (1 - f) * 3), bot = Math.round(top + 1 + f * 4);
      for (let y = top; y <= bot; y++) o.set(x, y, (x - 8) % 3 === 2 ? '#c9c2d8' : '#ffffff');
      o.set(x, top - 1, '#2a1a24'); o.set(x, bot + 1, '#2a1a24');
    }
    return o;
  }
  function jabberwock() {
    const G = ramp(['#22361a', '#3b5a26', '#5f8a3a', '#86b052', '#bcd98a']), WING = ramp('#4a3a6a');
    const o = new PX(44, 40), w = new PX(44, 40), b = new PX(44, 40);
    w.poly([[4, 6], [18, 14], [14, 30], [9, 22], [3, 24], [5, 16]], WING[2]);
    w.poly([[40, 6], [27, 14], [30, 30], [35, 22], [41, 24], [39, 16]], WING[1]);
    w.line(18, 14, 5, 16, WING[0], 1); w.line(18, 14, 9, 22, WING[0], 1); w.line(27, 14, 39, 16, WING[0], 1); w.line(27, 14, 35, 22, WING[0], 1);
    w.outline(0.45);
    b.ellipse(22, 31, 8, 6, G);
    b.ellipse(21, 17, 8.5, 7, G); b.ellipse(27, 21, 6.5, 4, G);
    b.line(16, 12, 12, 3, '#e8dcc0', 2); b.line(25, 11, 29, 2, '#e8dcc0', 2);
    b.line(19, 11, 16, 1, '#c9a86a', 1); b.line(23, 11, 25, 0, '#c9a86a', 1); // antennae
    b.outline(0.45);
    o.over(w).over(b);
    o.ellipse(18, 16, 2.4, 2, ramp('#ffb02e')); o.rect(18, 15, 1, 3, '#2a0a0a');
    o.ellipse(25, 16, 2, 1.8, ramp('#ffb02e')); o.set(25, 16, '#2a0a0a');
    for (let x = 22; x <= 32; x += 2) o.set(x, 24, '#ffffff');
    o.set(31, 20, '#22361a'); o.set(32, 20, '#22361a');
    return o;
  }
  function crown() {
    const o = new PX(36, 28), c = new PX(36, 28);
    c.rect(4, 13, 28, 9, GOLD[2]); c.rect(4, 13, 28, 2, GOLD[3]); c.rect(4, 20, 28, 2, GOLD[1]);
    c.poly([[4, 14], [6, 4], [11, 14]], GOLD[3]); c.poly([[13, 14], [18, 1], [23, 14]], GOLD[2]); c.poly([[25, 14], [30, 4], [32, 14]], GOLD[1]);
    c.ellipse(6, 4, 1.8, 1.8, GOLD); c.ellipse(18, 1.5, 2, 2, GOLD); c.ellipse(30, 4, 1.8, 1.8, GOLD);
    c.outline(0.45);
    o.over(c);
    o.ellipse(18, 17, 2.4, 2.4, ramp('#e0304a')); o.ellipse(10, 17, 1.8, 1.8, ramp('#2f78d0')); o.ellipse(26, 17, 1.8, 1.8, ramp('#2f78d0'));
    o.rect(7, 14, 3, 1, GOLD[4]);
    return o;
  }
  function watch() {
    const o = new PX(34, 38), w = new PX(34, 38);
    w.ellipse(17, 6, 3, 3, GOLD); w.ellipse(17, 22, 13, 13, GOLD); w.outline(0.45);
    o.over(w);
    o.ellipse(17, 22, 10, 10, ramp('#fbf6e8'));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; o.set(17 + Math.cos(a) * 8.5, 22 + Math.sin(a) * 8.5, '#8a7a6a'); }
    o.line(17, 22, 17, 15, '#2a1a24', 1); o.line(17, 22, 22, 24, '#2a1a24', 1);
    o.set(6, 26, '#ffffff'); o.set(6, 27, '#ffffff');
    return o;
  }

  window.SPRITES = {
    alice: aliceImgs,
    outfits: OUTFITS,
    outfitImgs,
    get outfit() { return outfit; },
    // what the current outfit has come off in this pose (a hat, a present…): [{ im, at: [column, row], float, i }]
    propsFor(pose) {
      return (outfitProps[outfit] || []).map((p, i) => ({ im: p.im, at: p.at[pose], float: p.float || 'hat', i }))
        .filter((p) => p.at && p.im.complete && p.im.naturalWidth);
    },
    outfitWrap,
    // a gift-wrapped outfit that hasn't been opened yet
    isWrapped,
    // a gift-wrapped outfit whose time to open it is over (one already opened is still theirs)
    giftOver: (id) => { const o = OUTFITS.find((x) => x.id === id); return !!(o && o.until && Date.now() >= o.until); },
    unwrap(id) {
      if (!unwrapped.includes(id)) unwrapped.push(id);
      try { localStorage.setItem(UKEY, JSON.stringify(unwrapped)); } catch (e) {}
    },
    // the paid outfit last worn on this device, waiting for the server to confirm it's owned (taken once)
    takePending() { const p = pending; pending = null; return p; },
    setOutfit(id) {
      if (!outfitImgs[id] || isWrapped(id)) return;
      pending = null;
      outfit = id; this.alice = outfitImgs[id];
      try { localStorage.setItem(OKEY, id); } catch (e) {}
    },
    ready() { return POSES.every((p) => this.alice[p].complete && this.alice[p].naturalWidth); },
    emote,
    build() {
      this.rabbit = makeRabbit();
      this.tiers = {
        dormouse: dormouse().canvas(), card: card().canvas(), hare: hare().canvas(), caterpillar: caterpillar(0).canvas(),
        hatter: hatter().canvas(), cheshire: cheshire().canvas(), jabberwock: jabberwock().canvas(),
        booknillion: crown().canvas(), timeout: watch().canvas(),
      };
      this.caterpillarFrames = [0, 0.3, 0.6, 0.9, 1.2, 1.5].map((t) => caterpillar(t).canvas());
    },
  };
})();
