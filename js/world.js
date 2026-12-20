/* BOOKILLION — the world down the rabbit hole.
 * Everything here is drawn in "world units" (≈ one art pixel at density 1).
 * y grows downward; y = 0 is the meadow surface; x = 0 is the rabbit hole.
 */
(function () {
  const B0 = 70;     // where the tunnel opens into the hole proper
  const ZH = 520;    // height of each zone band

  // r = pixel size of the zone relative to the base art grid
  //   (<1 finer, >1 chunkier): every depth has its own pixel dimension
  const ZONES = [
    { name: 'The Rabbit Hole',          from: 0,    to: 300,  r: 1.0,  top: '#2c1b12', bot: '#22140d' },
    { name: 'The Hall of Doors',        from: 300,  to: 800,  r: 0.75, top: '#3a2550', bot: '#2a1a3c' },
    { name: 'The Pool of Tears',        from: 800,  to: 1400, r: 1.25, top: '#1f5d70', bot: '#103447' },
    { name: 'The Caterpillar\u2019s Wood', from: 1400, to: 2000, r: 0.6,  top: '#163a33', bot: '#0a1f1a' },
    { name: 'The Mad Tea Party',        from: 2000, to: 2700, r: 1.0,  top: '#56406b', bot: '#3a2a4c' },
    { name: 'The Queen\u2019s Garden', from: 2700, to: 3400, r: 0.75,  top: '#2c5229', bot: '#1b3519' },
    { name: 'The Court of Hearts',      from: 3400, to: 4000, r: 1.5,  top: '#4a0f1c', bot: '#2a0810' },
    { name: 'Through the Looking-Glass', from: 4000, to: 6000, r: 0.75, top: '#151033', bot: '#05030f', secret: true },
  ];

  function zoneIndexForMiles(m) {
    for (let i = 0; i < ZONES.length; i++) if (m < ZONES[i].to) return i;
    return ZONES.length - 1;
  }
  function yOf(m) {
    m = Math.max(0, m);
    const i = zoneIndexForMiles(m);
    const z = ZONES[i];
    const f = Math.min(1, (m - z.from) / (z.to - z.from));
    return B0 + i * ZH + f * ZH;
  }
  function milesOf(y) {
    if (y < B0) return 0;
    const i = Math.min(ZONES.length - 1, Math.floor((y - B0) / ZH));
    const z = ZONES[i];
    const f = (y - B0 - i * ZH) / ZH;
    return z.from + f * (z.to - z.from);
  }
  function zoneAtY(y) {
    if (y < B0) return -1;
    return Math.min(ZONES.length - 1, Math.floor((y - B0) / ZH));
  }

  // deterministic hash → [0,1)
  function hash(a, b, c) {
    let h = (a * 374761393 + b * 668265263 + (c || 0) * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return ((h >>> 0) % 100000) / 100000;
  }

  let ctx = null;
  // every rect lands on whole background pixels, so nothing is soft or blurry
  let K = 1;
  const R = (c, x, y, w, h) => {
    if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
    if (!(w > 0 && h > 0)) return;
    const X0 = Math.round(x * K), Y0 = Math.round(y * K);
    let X1 = Math.round((x + w) * K), Y1 = Math.round((y + h) * K);
    if (X1 <= X0) X1 = X0 + 1; if (Y1 <= Y0) Y1 = Y0 + 1;
    ctx.fillStyle = c; ctx.fillRect(X0 / K, Y0 / K, (X1 - X0) / K, (Y1 - Y0) / K);
  };
  const A = (a) => { ctx.globalAlpha = a; };

  /* ---------------------------------------------------------- decor */
  const BOOK_COLS = ['#a8343f', '#2f5a93', '#3f7d4f', '#c78b2c', '#6a3f86', '#2b6f74', '#8a4a2a', '#d7c39a'];
  const D = {
    // — rabbit hole —
    cupboard(x, y, s) {
      R('#3a2414', x - 13, y - 1, 26, 25); R('#7a5030', x - 12, y, 24, 23); R('#5b3a22', x - 11, y + 1, 22, 21);
      R('#7a5030', x - 11, y + 8, 22, 1.5); R('#7a5030', x - 11, y + 15, 22, 1.5);
      for (let i = 0; i < 5; i++) { R(i % 2 ? '#e7a23b' : '#b8d0d8', x - 10 + i * 4.3, y + 3.5, 3, 4.5); }
      R('#e8873a', x - 9, y + 10, 5, 5); R('#f6efe0', x - 8.5, y + 11.5, 4, 1.6); // marmalade
      for (let i = 0; i < 3; i++) R(BOOK_COLS[(s + i) % 8], x + 1 + i * 3, y + 10, 2.4, 5);
      R('#c9b89a', x - 8, y + 17, 16, 4);
    },
    shelf(x, y, s) {
      R('#4a2e1a', x - 16, y + 12, 32, 2.5); R('#2c1a10', x - 14, y + 14.5, 2, 4); R('#2c1a10', x + 12, y + 14.5, 2, 4);
      let cx = x - 15;
      for (let i = 0; cx < x + 14; i++) {
        const w = 2 + hash(s, i, 7) * 2.5, h = 7 + hash(s, i, 8) * 5;
        R(BOOK_COLS[Math.floor(hash(s, i, 9) * 8)], cx, y + 12 - h, w, h);
        R('rgba(255,240,200,.35)', cx, y + 12 - h + 1.5, w, 0.8);
        cx += w + 0.4;
      }
    },
    frame(x, y, s) {
      R('#8a6420', x - 10, y, 20, 15); R('#e2b54a', x - 9, y + 1, 18, 13);
      R('#9fd0e6', x - 7.5, y + 2.5, 15, 6); R('#6aa35a', x - 7.5, y + 8.5, 15, 4);
      R('#f7f3ea', x - 3, y + 4, 5, 2); R('#2a1a24', x - 0.5, y - 4, 1, 4);
    },
    map(x, y, s) {
      R('#b79a6a', x - 11, y, 22, 15); R('#ead9b1', x - 10, y + 1, 20, 13);
      R('#7aa4b8', x - 8, y + 3, 6, 4); R('#8fb07a', x + 1, y + 6, 6, 5); R('#c0392b', x + 3, y + 8, 1.5, 1.5);
      R('#a68b5a', x - 8, y + 10, 10, 0.8);
    },
    lamp(x, y, s, t) {
      const g = ctx.createRadialGradient(x, y + 6, 0, x, y + 6, 22);
      g.addColorStop(0, 'rgba(255,200,110,.35)'); g.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 22, y - 16, 44, 44);
      R('#2a1a24', x - 5, y - 2, 10, 1.5); R('#2a1a24', x - 0.5, y - 6, 1, 4);
      R('#f7d27a', x - 3, y, 6, 8); R('#fff3c4', x - 1.5, y + 2, 3, 3 + Math.sin(t * 8 + s) * 0.6);
      R('#6e4429', x - 4, y + 8, 8, 2);
    },
    clock(x, y, s, t) {
      R('#6e4429', x - 7, y, 14, 14); R('#f4ecd8', x - 5.5, y + 1.5, 11, 11);
      R('#2a1a24', x - 0.5, y + 3, 1, 4.5);
      const a = t * 0.7 + s; R('#a8343f', x - 0.5 + Math.cos(a) * 3, y + 7 + Math.sin(a) * 3, 1, 1);
      R('#e2b54a', x - 1, y + 14, 2, 6); R('#e2b54a', x - 2.5, y + 19 + Math.sin(t * 2 + s) * 1, 5, 3);
    },
    // — hall of doors —
    door(x, y, s) {
      const w = 12 + (s % 3) * 4, h = 22 + (s % 2) * 6;
      R('#2a1a24', x - w / 2 - 1, y - 1, w + 2, h + 2);
      R(['#7a4a2a', '#4a6b8a', '#8a3a4a'][s % 3], x - w / 2, y, w, h);
      R('rgba(0,0,0,.18)', x - w / 2 + 2, y + 2, w - 4, h / 2 - 3); R('rgba(0,0,0,.18)', x - w / 2 + 2, y + h / 2 + 1, w - 4, h / 2 - 3);
      R('#f1c34a', x + w / 2 - 3, y + h / 2, 1.8, 1.8);
    },
    tinyDoor(x, y, s) {
      R('#b6364f', x - 9, y, 18, 4); R('#8a2a3e', x - 9, y + 4, 4, 12); R('#8a2a3e', x + 5, y + 4, 4, 12);
      R('#2a1a24', x - 3.5, y + 7, 7, 9); R('#c8a06a', x - 3, y + 7.5, 6, 8.5); R('#f1c34a', x + 1.5, y + 11, 1, 1);
    },
    table(x, y, s) {
      R('rgba(190,230,255,.55)', x - 12, y + 6, 24, 2); R('rgba(190,230,255,.35)', x - 10, y + 8, 1.5, 12); R('rgba(190,230,255,.35)', x + 8.5, y + 8, 1.5, 12);
      R('#f1c34a', x - 3, y + 4, 4, 1.4); R('#f1c34a', x - 4, y + 3.2, 2, 3); // golden key
    },
    bottle(x, y, s) {
      R('#2a1a24', x - 4, y + 2, 8, 13); R('#4fa7c9', x - 3, y + 3, 6, 11); R('#8fd2ea', x - 2, y + 4, 1.5, 7);
      R('#d9c9a8', x - 1.5, y - 1, 3, 3); R('#f7f3ea', x + 1, y + 6, 6, 4); R('#2a1a24', x + 2, y + 7.5, 4, 0.8);
    },
    cake(x, y, s) {
      R('#f7f3ea', x - 6, y + 6, 12, 2); R('#d9a35a', x - 5, y + 2, 10, 5); R('#f19a9e', x - 5, y + 1, 10, 1.6);
      R('#d9455f', x - 1, y - 1, 2, 2); R('#3a7a34', x - 1, y + 4, 2, 1); // "EAT ME" currants
    },
    // — pool of tears —
    tear(x, y, s, t) {
      const b = Math.sin(t * 1.5 + s) * 2;
      R('rgba(190,240,255,.55)', x - 1, y + b, 2, 2); R('rgba(190,240,255,.55)', x - 2.5, y + 2 + b, 5, 3);
      R('rgba(190,240,255,.55)', x - 3.5, y + 5 + b, 7, 5); R('rgba(190,240,255,.55)', x - 2.5, y + 10 + b, 5, 1.5);
      R('rgba(255,255,255,.7)', x - 2, y + 5 + b, 1.2, 2);
    },
    mouse(x, y, s, t) {
      const b = Math.sin(t * 2 + s) * 1.2;
      R('#8a8a96', x - 6, y + b, 10, 5); R('#8a8a96', x + 3, y - 2 + b, 5, 5); R('#f09a9e', x + 4, y - 3.5 + b, 2, 2);
      R('#2a1a24', x + 6, y - 1 + b, 1, 1); R('#8a8a96', x - 10, y + 2 + b, 4, 1);
      R('rgba(255,255,255,.4)', x - 9, y + 5 + b, 20, 1);
    },
    dodo(x, y, s, t) {
      const b = Math.sin(t * 1.2 + s) * 1;
      R('#7a7f9a', x - 7, y + 3 + b, 13, 9); R('#7a7f9a', x + 3, y - 3 + b, 6, 7); R('#f1c34a', x + 8, y - 1 + b, 5, 2.4);
      R('#2a1a24', x + 6, y - 1 + b, 1, 1); R('#f7f3ea', x - 8, y + 2 + b, 3, 3); R('#e2b54a', x - 3, y + 12 + b, 1.5, 3); R('#e2b54a', x + 1, y + 12 + b, 1.5, 3);
    },
    bubbleCluster(x, y, s, t) {
      const ring = ['.##.', '#..#', '#..#', '.##.'];
      for (let i = 0; i < 3; i++) {
        const ph = ((t * 0.35 + i / 3 + s * 0.13) % 1), yy = y + 22 - ph * 36;
        const xx = x + Math.round(Math.sin(ph * Math.PI * 2 + i) * 1.5);
        A(Math.min(1, ph * 5, (1 - ph) * 5) * 0.75);
        for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) if (ring[r][q] === '#') R('#c8f5ff', xx + q, yy + r, 1, 1);
        R('#ffffff', xx + 1, yy + 1, 1, 1);
        A(1);
      }
    },
    // — caterpillar's wood —
    mushroom(x, y, s) {
      const cols = [['#c0392b', '#f7f3ea'], ['#7a59b8', '#e1d3ff'], ['#d07a2a', '#fde3b0'], ['#3f8fa8', '#d7f3ff']][s % 4];
      const w = 18 + (s % 3) * 6;
      R('#e8dcc0', x - 3, y + 7, 6, 16); R('#c8b898', x + 1, y + 7, 2, 16);
      R('#2a1a24', x - w / 2 - 1, y + 3, w + 2, 6); R(cols[0], x - w / 2, y + 2, w, 6); R(cols[0], x - w / 2 + 3, y - 1, w - 6, 3);
      R(cols[1], x - w / 4, y + 1, 2.5, 2); R(cols[1], x + w / 5, y + 3, 2, 2); R(cols[1], x - 1, y - 0.5, 2, 1.5);
    },
    caterpillar(x, y, s, t) {
      this.mushroom(x, y + 14, 2);
      const fr = window.SPRITES.caterpillarFrames;
      // whole background pixels per sprite pixel, so no row of the face (or an eye) is dropped
      const sc = Math.max(1, Math.round(0.6 * K)) / K, sn = (v) => Math.round(v * K) / K;
      if (fr) ctx.drawImage(fr[Math.floor(t * 6) % fr.length], sn(x - 15), sn(y + 14.6 - 36 * sc), 48 * sc, 36 * sc);
    },
    fern(x, y, s) {
      for (let i = 0; i < 6; i++) { R('#3f7d4f', x - 0.5, y + i * 3, 1, 3); R('#5fa36d', x - 1 - (6 - i), y + i * 3, 6 - i, 1.2); R('#5fa36d', x + 1, y + i * 3 + 1.5, 6 - i, 1.2); }
    },
    butterfly(x, y, s, t) {
      const f = Math.abs(Math.sin(t * 6 + s)) * 3 + 1;
      x += Math.sin(t * 0.8 + s) * 8; y += Math.cos(t * 1.1 + s) * 4;
      R('#e4c48a', x - f - 1, y, f, 4); R('#e4c48a', x + 1, y, f, 4); R('#b98a4a', x - f - 1, y, f, 0.8); R('#b98a4a', x + 1, y, f, 0.8); // bread wings
      R('#2a1a24', x - 0.5, y - 1, 1, 5);
    },
    // — mad tea party —
    teacup(x, y, s, t) {
      const r = Math.sin(t + s) * 1.5;
      R('#2a1a24', x - 6, y + 2 + r, 12, 7); R('#f7f3ea', x - 5, y + 2 + r, 10, 6); R('#f19a9e', x - 5, y + 4 + r, 10, 1.4);
      R('#f7f3ea', x + 5, y + 3 + r, 3, 1.2); R('#f7f3ea', x + 7, y + 3 + r, 1.2, 3); R('#f7f3ea', x - 8, y + 9 + r, 16, 1.5);
      R('#8a5a3a', x - 4.5, y + 2 + r, 9, 1);
    },
    teapot(x, y, s, t) {
      const r = Math.cos(t * 0.9 + s) * 1.5;
      R('#2a1a24', x - 9, y + 2 + r, 18, 13); R(['#5ab3d9', '#e2b54a', '#f19a9e'][s % 3], x - 8, y + 3 + r, 16, 11);
      R('#f7f3ea', x - 8, y + 7 + r, 16, 1.5); R('#2a1a24', x - 3, y - 1 + r, 6, 3); R('#2a1a24', x + 8, y + 5 + r, 5, 2); R('#2a1a24', x + 12, y + 3 + r, 2, 3);
      R('#2a1a24', x - 12, y + 5 + r, 3, 6);
      if (s % 3 === 0) { R('#a77b55', x - 2, y - 4 + r, 4, 3); R('#2a1a24', x + 1, y - 3 + r, 0.8, 0.8); } // dormouse peeking
    },
    tophat(x, y, s, t) {
      const r = Math.sin(t * 0.7 + s) * 2;
      R('#2a1a24', x - 6, y + r, 12, 13); R('#3f7d4f', x - 5, y + 1 + r, 10, 11); R('#d7a63c', x - 5, y + 8 + r, 10, 2);
      R('#2a1a24', x - 9, y + 12 + r, 18, 2); R('#f7f3ea', x + 2, y + 4 + r, 4, 4); R('#2a1a24', x + 3, y + 5.5 + r, 2, 0.8);
    },
    lanterns(x, y, s, t) {
      ctx.strokeStyle = 'rgba(40,20,40,.8)'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.quadraticCurveTo(x, y + 12, x + 30, y); ctx.stroke();
      const cols = ['#f1c34a', '#f19a9e', '#9fd0e6', '#c8f08a'];
      for (let i = 0; i < 5; i++) {
        const px = x - 24 + i * 12, py = y + 12 * (1 - Math.pow((px - x) / 30, 2)) * 0.5 + 2;
        const g = ctx.createRadialGradient(px, py + 3, 0, px, py + 3, 9);
        g.addColorStop(0, 'rgba(255,220,140,.35)'); g.addColorStop(1, 'rgba(255,220,140,0)');
        ctx.fillStyle = g; ctx.fillRect(px - 9, py - 6, 18, 18);
        R(cols[(i + s) % 4], px - 2, py, 4, 5 + Math.sin(t * 3 + i) * 0.3);
      }
    },
    table2(x, y, s) {
      R('#f7f3ea', x - 30, y + 10, 60, 3); R('#e8d0d8', x - 30, y + 13, 60, 5);
      for (let i = 0; i < 6; i++) R(i % 2 ? '#f19a9e' : '#f7f3ea', x - 30 + i * 10, y + 18, 10, 2);
      R('#5a3a22', x - 26, y + 20, 2, 10); R('#5a3a22', x + 24, y + 20, 2, 10);
      R('#f7f3ea', x - 20, y + 6, 6, 4); R('#e2b54a', x - 4, y + 4, 8, 6); R('#f7f3ea', x + 12, y + 6, 6, 4);
    },
    // — rose garden —
    rosebush(x, y, s, t) {
      R('#1e3d1c', x - 13, y + 2, 26, 20); R('#2f5a2c', x - 12, y, 24, 20); R('#3d6e36', x - 10, y + 2, 8, 6); R('#3d6e36', x + 2, y + 8, 8, 6);
      for (let i = 0; i < 6; i++) {
        const rx = x - 9 + hash(s, i, 1) * 18, ry = y + 2 + hash(s, i, 2) * 14;
        const painted = hash(s, i, 3) < 0.55;
        R(painted ? '#d9293f' : '#f7f3ea', rx, ry, 3, 3); R(painted ? '#9e1a2e' : '#d8d2c8', rx + 1, ry + 1, 1, 1);
      }
    },
    paintpot(x, y, s, t) {
      R('#2a1a24', x - 5, y + 4, 10, 9); R('#9aa3ad', x - 4, y + 5, 8, 7); R('#d9293f', x - 4, y + 4, 8, 2);
      R('#d9293f', x + 2, y + 6, 1.5, 3 + Math.sin(t * 2 + s)); R('#6e4429', x - 1, y - 6, 1.5, 10); R('#d9293f', x - 1.5, y - 8, 2.5, 3);
    },
    gardener(x, y, s, t) {
      R('#2a1a24', x - 6, y, 12, 17); R('#f7f3ea', x - 5, y + 1, 10, 15);
      const suit = s % 2 ? '♠' : '♣';
      R('#2a1a24', x - 2, y + 6, 4, 4); R('#2a1a24', x - 1, y + 5, 2, 1);
      R('#f8d4b0', x - 2.5, y - 5, 5, 5); R('#2a1a24', x - 1.5, y - 3, 1, 1); R('#2a1a24', x + 0.5, y - 3, 1, 1);
      R('#2a1a24', x - 4, y + 17, 1.5, 4); R('#2a1a24', x + 2.5, y + 17, 1.5, 4);
      R('#6e4429', x + 6, y + 4 + Math.sin(t * 4 + s) * 2, 6, 1); R('#d9293f', x + 11, y + 3 + Math.sin(t * 4 + s) * 2, 2, 3);
    },
    flamingo(x, y, s, t) {
      R('#f08aa8', x - 5, y + 6, 10, 6); R('#f08aa8', x + 3, y - 4, 2, 11); R('#f08aa8', x + 3, y - 6, 5, 3);
      R('#2a1a24', x + 7, y - 5, 2, 2); R('#f08aa8', x - 1, y + 12, 1, 10); R('#f08aa8', x + 1, y + 12, 1, 10);
      R('#c25a7a', x - 5, y + 7, 4, 3);
    },
    // — court of hearts —
    heart(x, y, s, t) {
      const b = Math.sin(t * 2 + s) * 1.5;
      R('#d9293f', x - 6, y + b, 5, 4); R('#d9293f', x + 1, y + b, 5, 4); R('#d9293f', x - 7, y + 2 + b, 14, 4);
      R('#d9293f', x - 5, y + 6 + b, 10, 2); R('#d9293f', x - 3, y + 8 + b, 6, 2); R('#d9293f', x - 1, y + 10 + b, 2, 1.5);
      R('rgba(255,255,255,.5)', x - 5, y + 1 + b, 2, 2);
    },
    tart(x, y, s, t) {
      const b = Math.cos(t * 1.4 + s) * 1.5;
      R('#2a1a24', x - 7, y + 3 + b, 14, 5); R('#d9a35a', x - 6, y + 3 + b, 12, 4); R('#c0392b', x - 5, y + 2 + b, 10, 2);
      R('#f7f3ea', x - 8, y + 8 + b, 16, 1.4);
    },
    guard(x, y, s, t) {
      R('#2a1a24', x - 7, y, 14, 20); R('#f7f3ea', x - 6, y + 1, 12, 18);
      this.heart(x, y + 6, 0, 0);
      R('#f8d4b0', x - 2.5, y - 5, 5, 5); R('#d9293f', x - 3, y - 7, 6, 2.5);
      R('#8a8a96', x + 9, y - 10, 1, 32); R('#c9cfdc', x + 8, y - 13, 3, 4);
      R('#2a1a24', x - 4, y + 20, 1.5, 4); R('#2a1a24', x + 2.5, y + 20, 1.5, 4);
    },
    crown(x, y, s, t) {
      const b = Math.sin(t + s) * 1.5;
      R('#f1c34a', x - 7, y + 4 + b, 14, 6); R('#f1c34a', x - 7, y + b, 2.5, 4); R('#f1c34a', x - 1.2, y - 1 + b, 2.5, 5); R('#f1c34a', x + 4.5, y + b, 2.5, 4);
      R('#d9293f', x - 1, y + 6 + b, 2, 2); R('#2f78aa', x - 5, y + 6 + b, 1.5, 1.5); R('#2f78aa', x + 3.5, y + 6 + b, 1.5, 1.5);
    },
    // — looking-glass —
    chess(x, y, s, t) {
      const c = s % 2 ? '#f7f3ea' : '#d9293f', b = Math.sin(t * 0.8 + s) * 3;
      R(c, x - 6, y + 14 + b, 12, 3); R(c, x - 4, y + 6 + b, 8, 8); R(c, x - 3, y + b, 6, 6);
      if (s % 3 === 0) { R(c, x - 1, y - 4 + b, 2, 4); R(c, x - 2.5, y - 3 + b, 5, 1.5); }
      else R(c, x - 2, y - 2 + b, 4, 2);
    },
    mirror(x, y, s, t) {
      ctx.fillStyle = '#e2b54a'; ctx.beginPath(); ctx.ellipse(x, y + 12, 10, 14, 0, 0, 6.3); ctx.fill();
      const g = ctx.createLinearGradient(x - 8, y, x + 8, y + 24); g.addColorStop(0, '#d7f3ff'); g.addColorStop(1, '#6a7fb8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y + 12, 8, 12, 0, 0, 6.3); ctx.fill();
      R('rgba(255,255,255,.7)', x - 4, y + 4, 1.5, 8);
    },
    flybook(x, y, s, t) {
      const f = Math.sin(t * 5 + s) * 4;
      x += Math.sin(t * 0.5 + s) * 10; y += Math.cos(t * 0.7 + s) * 5;
      R(BOOK_COLS[s % 8], x - 1, y, 2, 7);
      R('#f7f3ea', x - 8, y + f * 0.3, 7, 6 - Math.abs(f) * 0.3); R('#f7f3ea', x + 1, y + f * 0.3, 7, 6 - Math.abs(f) * 0.3);
      R('#c9cfdc', x - 7, y + 2 + f * 0.3, 5, 0.6); R('#c9cfdc', x + 2, y + 2 + f * 0.3, 5, 0.6);
    },
  };

  const DECOR = [
    ['cupboard', 'shelf', 'frame', 'map', 'lamp', 'clock', 'shelf'],
    ['door', 'door', 'tinyDoor', 'table', 'bottle', 'cake', 'clock'],
    ['tear', 'mouse', 'dodo', 'bubbleCluster', 'bottle', 'tear'],
    ['mushroom', 'mushroom', 'caterpillar', 'fern', 'butterfly', 'butterfly'],
    ['teacup', 'teapot', 'tophat', 'lanterns', 'table2', 'teacup', 'clock'],
    ['rosebush', 'rosebush', 'paintpot', 'gardener', 'flamingo'],
    ['heart', 'tart', 'guard', 'crown', 'heart'],
    ['chess', 'mirror', 'flybook', 'chess', 'flybook'],
  ];


  /* ---------------------------------------------------------- textures & sprites */
  let TEX = null;
  const patCache = new Map();
  const DIRT = ['#7a4a2a', '#8a5632', '#6a3e22', '#9a6438', '#b07a3c', '#4e2c18'];
  function textures() {
    if (TEX) return TEX;
    const { PX, ramp } = window.PIX;
    const S = 64;
    // mottled earth with grey stones (after the dirt-mound reference)
    const dirt = new PX(S, S);
    dirt.rect(0, 0, S, S, DIRT[0]);
    const blob = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!((i === 0 || i === w - 1) && (j === 0 || j === h - 1))) dirt.set((x + i + S) % S, (y + j + S) % S, c); };
    for (let i = 0; i < 110; i++) blob((hash(i, 1, 1) * S) | 0, (hash(i, 2, 1) * S) | 0, 2 + ((hash(i, 3, 1) * 3) | 0), 1 + ((hash(i, 4, 1) * 3) | 0), [DIRT[1], DIRT[2], DIRT[3], DIRT[1]][(hash(i, 5, 1) * 4) | 0]);
    for (let i = 0; i < 40; i++) dirt.set((hash(i, 6, 1) * S) | 0, (hash(i, 7, 1) * S) | 0, hash(i, 8, 1) < 0.5 ? DIRT[4] : DIRT[5]);
    for (let i = 0; i < 9; i++) { // stones
      const x = (hash(i, 9, 2) * S) | 0, y = (hash(i, 10, 2) * S) | 0, w = 2 + ((hash(i, 11, 2) * 3) | 0), h = 1 + ((hash(i, 12, 2) * 2) | 0);
      blob(x, y, w, h + 1, '#5e5856'); blob(x, y, w, h, '#77716e'); dirt.set((x + 1) % S, y, '#9a9490'); blob(x, y + h, w, 1, '#3e3634');
    }
    TEX = { dirt: dirt.canvas() };
    return TEX;
  }
  function pattern(name) {
    if (!patCache.has(name)) patCache.set(name, ctx.createPattern(textures()[name], 'repeat'));
    return patCache.get(name);
  }
  function dither(a, b) {
    const key = 'd' + a + b;
    if (!patCache.has(key)) {
      const c = document.createElement('canvas'); c.width = c.height = 2;
      const x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 2, 2); x.fillStyle = b; x.fillRect(0, 0, 1, 1); x.fillRect(1, 1, 1, 1);
      patCache.set(key, ctx.createPattern(c, 'repeat'));
    }
    return patCache.get(key);
  }
  function ditherGrad(x0, x1, ya, yb, cols) {
    const h = (yb - ya) / cols.length;
    for (let i = 0; i < cols.length; i++) {
      const y = ya + i * h;
      R(cols[i], x0, Math.floor(y), x1 - x0, Math.ceil(h) + 1);
      if (i < cols.length - 1) { ctx.fillStyle = dither(cols[i], cols[i + 1]); ctx.fillRect(x0, Math.floor(y + h) - 3, x1 - x0, 3); }
    }
  }
  function disc(cx, cy, r, c) { for (let dy = -r; dy <= r; dy++) { const w = Math.sqrt(Math.max(0, r * r - dy * dy)); R(c, cx - w, cy + dy, w * 2, 1); } }
  function cloud(x, y, w) {
    const r = w / 5;
    disc(x + r * 1.2, y + r * 0.4, r * 1.0, '#e4eef4'); disc(x + r * 2.6, y - r * 0.2, r * 1.4, '#e4eef4'); disc(x + r * 3.9, y + r * 0.4, r * 0.9, '#e4eef4');
    disc(x + r * 1.2, y, r * 1.0, '#ffffff'); disc(x + r * 2.6, y - r * 0.6, r * 1.4, '#ffffff'); disc(x + r * 3.9, y, r * 0.9, '#ffffff');
    R('#e4eef4', x + r * 0.4, y + r * 0.6, w - r * 0.6, r * 0.6);
  }
  const TUFT = [
    ['#...#', '.#.#.', '..#..'],
    ['#..#..', '##.##.', '.####.'],
    ['#.#', '.#.'],
    ['.#..#.', '#.##.#', '.####.'],
  ];
  function meadow(x0, x1, ya, yb, t, front) {
    const step = 9;
    for (let j = Math.floor(ya / 5); j * 5 < yb; j++) {
      for (let i = Math.floor(x0 / step) - 1; i * step < x1; i++) {
        const h = hash(i, j, 41); if (front ? h > 0.12 : h > 0.42) continue;
        const x = Math.round(i * step + hash(i, j, 42) * step), y = j * 5 + Math.round(hash(i, j, 43) * 4);
        if (y > yb - 2 || Math.abs(x) < 16 && y > -4) continue;
        const kind = hash(i, j, 44);
        if (kind < 0.16) { // a daisy
          const n = 0, w = kind < 0.11;
          R(w ? '#ffffff' : '#d8d8c0', x + 1, y - 2, 1, 1); R(w ? '#ffffff' : '#d8d8c0', x, y - 1, 3, 1); R(w ? '#ffffff' : '#d8d8c0', x + 1, y, 1, 1);
          R(w ? '#e8b83a' : '#c8a040', x + 1 + n, y - 1, 1, 1);
          continue;
        }
        const m = TUFT[(hash(i, j, 45) * TUFT.length) | 0], c = kind < 0.36 ? '#a3d07e' : kind < 0.55 ? '#6e9c50' : '#4b7335';
        const sway = Math.round(Math.sin(t * 1.8 - x * 0.06 + j * 0.3) * 1.2); // the top row leans with the wind
        for (let r = 0; r < m.length; r++) for (let q = 0; q < m[r].length; q++)
          if (m[r][q] === '#') R(c, x + q + (r === 0 ? sway : 0), y - m.length + r, 1, 1);
      }
    }
  }
  // tufted grass blades, swaying
  function blades(x0, x1, yBase, hMin, hMax, cols, t, seed, step) {
    for (let i = Math.floor(x0 / step); i * step < x1; i++) {
      const h = hash(i, seed, 5), x = i * step + h * step;
      const len = hMin + h * (hMax - hMin), sw = Math.sin(t * 1.6 + i * 0.4) * len * 0.08;
      const c = cols[(hash(i, seed, 6) * cols.length) | 0];
      for (let k = 0; k < len; k += 1) R(c, x + sw * (k / len) * (k / len) * 3, yBase - k, 1, 1.05);
    }
  }

  /* ---------------------------------------------------------- wall patterns */
  const PAT = [
    function earth(x0, y0, x1, y1, B, t) { // the dirt of the rabbit hole
      ctx.fillStyle = pattern('dirt'); ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      const g = ctx.createLinearGradient(0, B, 0, B + ZH);
      g.addColorStop(0, 'rgba(24,8,4,0)'); g.addColorStop(1, 'rgba(14,4,2,.55)');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let i = Math.floor(x0 / 18) - 1; i * 18 < x1; i++) { // hanging roots
        for (let j = Math.floor((y0 - B) / 90) - 1; j * 90 + B < y1; j++) {
          const h = hash(i, j, 21); if (h > 0.25) continue;
          const x = i * 18 + h * 40, y = B + j * 90 + h * 30, len = 10 + h * 60;
          for (let k = 0; k < len; k += 2) R(k % 6 ? '#3a1d12' : '#5a2f1c', x + Math.sin(k * 0.3 + i + t * 0.8) * 1.5, y + k, 1, 2);
        }
      }
    },
    function wallpaper(x0, y0, x1, y1, B, t) {
      const tw = 16, th = 16;
      for (let j = Math.floor((y0 - B) / th) - 1; j * th + B < y1; j++)
        for (let i = Math.floor(x0 / tw) - 1; i * tw < x1; i++) {
          const x = i * tw + (j % 2) * 8, y = B + j * th;
          R('#4b3366', x + 6, y + 4, 4, 8); R('#4b3366', x + 4, y + 6, 8, 4);
          R('#c8a24a', x + 7.5, y + 7.5, 1, 1);
        }
    },
    function water(x0, y0, x1, y1, B, t) {
      for (let j = Math.floor((y0 - B) / 12) - 1; j * 12 + B < y1; j++)
        for (let i = Math.floor(x0 / 30) - 1; i * 30 < x1; i++) {
          const x = i * 30 + (j % 3) * 10 + Math.sin(t * 0.8 + j) * 4, y = B + j * 12;
          R('rgba(160,230,240,.10)', x, y, 12, 1);
          const h = hash(i, j, 31);
          if (h < 0.08) { A(0.35 + 0.65 * Math.abs(Math.sin(t * 2.5 + h * 90))); R(h < 0.04 ? '#f6d45a' : '#fff2b8', x + 6, y + 4, 4 + h * 30, 1); A(1); }
          if (h > 0.985) { // lily pad
            const lx = x + 10, ly = y + 5 + Math.sin(t + i) * 1;
            R('#2f6b3a', lx - 6, ly, 12, 3); R('#3f8a4a', lx - 5, ly - 1, 10, 3); R('#1e3d28', lx, ly - 1, 3, 2);
            R('#f2a0c8', lx - 2, ly - 3, 3, 2); R('#ffd0e8', lx - 1, ly - 4, 1, 1);
          }
        }
      for (let k = -3; k <= 3; k++) {
        const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(180,240,255,.07)'); g.addColorStop(1, 'rgba(180,240,255,0)');
        ctx.fillStyle = g; ctx.fillRect(k * 40 + Math.sin(t * 0.3 + k) * 6, y0, 12, y1 - y0);
      }
    },
    function forest(x0, y0, x1, y1, B, t) { // tall trunks & shafts of light
      for (let i = Math.floor(x0 / 46) - 1; i * 46 < x1; i++) {
        const w = 10 + hash(i, 1, 13) * 16, x = i * 46 + hash(i, 2, 13) * 18;
        R('#10221a', x, y0, w, y1 - y0); R('#1d3a2b', x, y0, 2, y1 - y0); R('#2a4f37', x + 2, y0, 1, y1 - y0); R('#08130e', x + w - 2, y0, 2, y1 - y0);
        for (let j = Math.floor((y0 - B) / 9) - 1; j * 9 + B < y1; j++) {
          const h = hash(i, j, 14);
          if (h < 0.3) R('#0a1610', x + 3 + ((h * 97) % Math.max(1, w - 6)), B + j * 9, 1, 5);
          if (h > 0.88) { R('#3f7a3a', x + 1, B + j * 9, 4, 2); R('#5fa04a', x + 1, B + j * 9, 2, 1); }
        }
      }
      for (let j = Math.floor((y0 - B) / 10) - 1; j * 10 + B < y1; j++)
        for (let i = Math.floor(x0 / 12) - 1; i * 12 < x1; i++) {
          const h = hash(i, j, 5); if (h > 0.12) continue;
          R(h < 0.05 ? '#2c5a3a' : '#24492f', i * 12 + h * 10, B + j * 10, 5, 3);
        }
      const P = 170;
      for (let p = Math.floor((y0 - B) / P) - 1; p * P + B < y1; p++) {
        const yt = B + p * P;
        for (let k = -4; k <= 4; k++) {
          const a = 0.06 + 0.04 * Math.sin(t * 0.7 + k * 1.7 + p);
          ctx.fillStyle = `rgba(210,255,160,${a.toFixed(3)})`;
          const xa = k * 52 + hash(p, k, 41) * 30, wd = 8 + hash(p, k, 42) * 14, dx = -0.5 * (P + 40);
          ctx.beginPath(); ctx.moveTo(xa, yt); ctx.lineTo(xa + wd, yt); ctx.lineTo(xa + wd + dx, yt + P + 40); ctx.lineTo(xa + dx, yt + P + 40); ctx.fill();
        }
      }
      for (let i = 0; i < 24; i++) { // glowing motes
        const x = x0 + ((hash(i, 1, 51) * (x1 - x0) + Math.sin(t * 0.5 + i) * 10 + (x1 - x0)) % (x1 - x0));
        const y = y0 + ((hash(i, 2, 51) * (y1 - y0) - t * 4 + 1000 * (y1 - y0)) % (y1 - y0));
        A(0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i))); R(i % 3 ? '#d8ffb0' : '#fff3a0', x, y, 1, 1); A(1);
      }
    },
    function stripes(x0, y0, x1, y1, B, t) {
      for (let i = Math.floor(x0 / 14) - 1; i * 14 < x1; i++) R(i % 2 ? '#614a78' : '#5a4470', i * 14, y0, 7, y1 - y0);
      for (let j = Math.floor((y0 - B) / 60); j * 60 + B < y1; j++) { // bunting
        const y = B + j * 60 + 20;
        for (let i = Math.floor(x0 / 10) - 1; i * 10 < x1; i++) {
          const c = ['#f1c34a', '#f19a9e', '#9fd0e6'][((i % 3) + 3) % 3];
          R(c, i * 10 + 1, y, 6, 2); R(c, i * 10 + 2, y + 2, 4, 2); R(c, i * 10 + 3, y + 4, 2, 2);
        }
      }
    },
    function hedge(x0, y0, x1, y1, B, t) {
      for (let j = Math.floor((y0 - B) / 4) - 1; j * 4 + B < y1; j++)
        for (let i = Math.floor(x0 / 4) - 1; i * 4 < x1; i++) {
          const h = hash(i, j, 9);
          if (h < 0.3) R('#3a6a33', i * 4, B + j * 4, 2, 2);
          else if (h < 0.36) R('#24461f', i * 4 + 1, B + j * 4 + 1, 2, 2);
          else if (h < 0.365) R(hash(i, j, 3) < 0.5 ? '#d9293f' : '#f7f3ea', i * 4, B + j * 4, 1.5, 1.5);
        }
    },
    function checker(x0, y0, x1, y1, B, t) {
      const s = 24;
      for (let j = Math.floor((y0 - B) / s) - 1; j * s + B < y1; j++)
        for (let i = Math.floor(x0 / s) - 1; i * s < x1; i++)
          if ((i + j) % 2 === 0) R('#2a0a12', i * s, B + j * s, s, s);
    },
    function stars(x0, y0, x1, y1, B, t) {
      for (let j = Math.floor((y0 - B) / 8) - 1; j * 8 + B < y1; j++)
        for (let i = Math.floor(x0 / 8) - 1; i * 8 < x1; i++) {
          const h = hash(i, j, 11); if (h > 0.05) continue;
          A(0.4 + 0.6 * Math.abs(Math.sin(t * 2 + h * 100)));
          R(h < 0.01 ? '#f1c34a' : '#e8e4ff', i * 8 + h * 80, B + j * 8, 1, 1);
          A(1);
        }
      // faint chessboard receding
      ctx.globalAlpha = 0.08;
      for (let j = Math.floor((y0 - B) / 30) - 1; j * 30 + B < y1; j++)
        for (let i = Math.floor(x0 / 30) - 1; i * 30 < x1; i++) if ((i + j) % 2 === 0) R('#d7f3ff', i * 30, B + j * 30, 30, 30);
      ctx.globalAlpha = 1;
    },
  ];

  /* ---------------------------------------------------------- surface */
  // leafy clumps, lit from the bright sky in the middle (after the artist's forest-clearing picture)
  const LEAF = ['#101924', '#183a37', '#2c6146', '#4f8f45', '#7cbf4a', '#a9d96c', '#d8e860'];
  function foliage(cx, cy, rx, ry, lx, ly, seed, t, deep) {
    // dark mass first, then clumps from back to front
    for (let y = Math.floor(cy - ry); y <= cy + ry; y += 2) for (let x = Math.floor(cx - rx); x <= cx + rx; x += 2) {
      const u = (x - cx) / rx, v = (y - cy) / ry, e = u * u + v * v + (hash(x, y, seed) - 0.5) * 0.35;
      if (e < 1) R(LEAF[deep ? 0 : 1], x, y, 2, 2);
    }
    for (let j = Math.floor((cy - ry) / 3); j * 3 <= cy + ry; j++) for (let i = Math.floor((cx - rx) / 4); i * 4 <= cx + rx; i++) {
      const h = hash(i, j, seed + 1), x = i * 4 + Math.round(h * 3), y = j * 3;
      const u = (x - cx) / rx, v = (y - cy) / ry, e = u * u + v * v;
      if (e > 0.95 + (h - 0.5) * 0.3) continue;
      const lit = (u * lx + v * ly) / Math.hypot(lx, ly) * 0.55 + (1 - e) * 0.25 + (h - 0.5) * 0.5;
      const k = Math.max(1, Math.min(6, Math.round(2.6 + lit * 4.2) - (deep ? 1 : 0)));
      const sway = e > 0.6 ? Math.round(Math.sin(t * 0.9 + i * 0.5 + seed) * 0.6) : 0;
      const X = x + sway;
      R(LEAF[k - 1], X, y + 1, 4, 2); R(LEAF[k], X + 1, y, 3, 2); if (k >= 5) R(LEAF[Math.min(6, k + 1)], X + 1, y, 1, 1);
    }
  }
  function trunk(xb, yb, xt, yt, w0, w1) {
    for (let y = Math.floor(yt); y < yb; y++) {
      const f = (y - yt) / (yb - yt), x = xt + (xb - xt) * f, w = w1 + (w0 - w1) * f + (f > 0.88 ? (f - 0.88) * 40 : 0);
      R('#101924', x - w / 2, y, w, 1); R('#2a2418', x - w / 2 + 1, y, w * 0.55, 1); R('#3e3422', x + w * 0.05, y, Math.max(1, w * 0.2), 1);
      if (hash(0, y, 61) < 0.18) R('#101924', x - w / 4, y, w / 3, 1);
    }
  }
  function drawSurface(x0, x1, y0, t, Wu, Hu) {
    const top = Math.min(y0, -260), sTop = -0.62 * Hu, W = x1 - x0, mid = (x0 + x1) / 2;
    // a bright summer sky
    R('#4fb4ec', x0, top, W, -180 - top);
    ditherGrad(x0, x1, -180, -30, ['#4fb4ec', '#62c0f0', '#7accf2', '#94d8f4', '#b2e2f2', '#cdeaf0']);
    // shafts of sunlight fanning down from the top
    for (let k = -4; k <= 4; k++) {
      const a = k * 0.16 + Math.sin(t * 0.25 + k) * 0.01, wTop = 3 + Math.abs(k) % 3 * 2;
      A(0.09 + 0.05 * Math.sin(t * 0.6 + k * 1.7));
      for (let y = Math.floor(sTop); y < -30; y += 2) { const d = y - sTop; R('#ffffff', mid + a * d * 1.4 - (wTop + d * 0.06) / 2, y, wTop + d * 0.06, 2); }
      A(1);
    }
    cloud(mid + W * 0.08 + Math.sin(t * 0.05) * 4, -78, 44); cloud(mid - W * 0.12 + Math.sin(t * 0.04 + 1) * 4, -60, 30);
    // the far wood along the horizon
    for (let i = Math.floor(x0 / 10) - 2; i * 10 < x1 + 10; i++) {
      const h = hash(i, 0, 71), x = i * 10, hh = 8 + h * 8;
      foliage(x + 5, -33 - hh * 0.3, 8, hh * 0.5, 0, -1, 300 + i, t, true);
    }
    R('#2c6146', x0, -36, W, 4);
    // the meadow: flat green with dark tufts and daisies (after the artist's grass), swaying in waves of wind
    R('#9ccf78', x0, -34, W, 2); R('#88bd66', x0, -32, W, 32);
    meadow(x0, x1, -31, 0, t);
    // On narrow (phone) screens the scenery keeps its desktop proportions: sizes come from a width of at least
    // 200 units, and the edge trees are pushed outward so they are cropped by the screen instead of squeezed.
    const Wh = Math.max(W, 200), g = Math.min(1, Wh / 288), sh = (Wh - W) * 0.05;
    const L = x0 - sh, Rr = x1 + sh, cTop = sTop - 10;
    // two smaller trees set back in the meadow, between the edge trees and the title (only where there is room)
    if (W >= 200) for (const [fx, sd] of [[0.2, 1], [0.8, -1]]) {
      const tx = x0 + W * fx;
      trunk(tx, -24, tx - sd * 2, -62, 7, 4);
      foliage(tx, -78, Wh * 0.06, 20, sd, 0.5, 31 + fx * 10, t);
      foliage(tx - sd * Wh * 0.035, -64, Wh * 0.035, 12, sd, 0.2, 33 + fx * 10, t);
      foliage(tx + sd * Wh * 0.03, -66, Wh * 0.03, 11, sd, 0.2, 35 + fx * 10, t);
    }
    // a few tall flowers at the edges, like the clearing's poppies
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1, x = side < 0 ? L + Wh * 0.035 + 16 + hash(i, 1, 81) * Wh * 0.12 : Rr - Wh * 0.02 - 12 - hash(i, 1, 81) * Wh * 0.12;
      const ht = 6 + hash(i, 2, 81) * 10, sw = Math.round(Math.sin(t * 1.3 + i) * 0.7), y = -1 - hash(i, 3, 81) * 3;
      R('#2c6146', x, y - ht, 1, ht); const c = ['#e0402e', '#f2c431', '#f07a8a'][i % 3];
      R(c, x - 1 + sw, y - ht - 2, 3, 2); R(c, x + sw, y - ht - 3, 1, 1); R('#ffffff', x + sw, y - ht - 2, 1, 1);
    }
    meadow(x0, x1, -6, 0, t, true);
    // trees framing the clearing, drawn last so the grass never sits on top of them
    trunk(L + Wh * 0.035, 0, L + Wh * 0.05, cTop + 20, 13, 9);
    trunk(Rr - Wh * 0.02, -6, Rr - Wh * 0.07, cTop + 10, 8, 4);
    foliage(L + Wh * 0.06, cTop + 26, Wh * 0.17, 40 * g, 1, 0.6, 11, t);
    foliage(L - Wh * 0.02, cTop + 26 + 26 * g, Wh * 0.07, 24 * g, 1, -0.3, 12, t);
    foliage(Rr - Wh * 0.05, cTop + 22, Wh * 0.18, 38 * g, -1, 0.6, 13, t);
    foliage(Rr + Wh * 0.02, cTop + 22 + 28 * g, Wh * 0.07, 22 * g, -1, -0.3, 14, t);
    rabbitHole(t);
  }

  // The rabbit hole: a lumpy mound of turned earth around a dark pit, with a few weeds, pebbles and loose clods.
  // It sits on the meadow (y <= 0); the pit's mouth meets the tunnel below at x = -9..9.
  function rabbitHole(t) {
    const O = '#3e2312', D1 = '#5e341b', D2 = '#8a5230', D3 = '#a5673b', D4 = '#c3864f', PIT = '#140904';
    const oval = (cx, cy, rx, ry, c) => { for (let y = -ry; y < ry; y++) { const w = rx * Math.sqrt(Math.max(0, 1 - ((y + 0.5) / ry) ** 2)); if (w > 0.3) R(c, Math.round(cx - w), cy + y, Math.round(2 * w) || 1, 1); } };
    // loose clods scattered on the grass
    for (const [x, y, rx] of [[-27, -1, 2], [25, -1, 2], [28, -6, 1], [-3, -11, 1]]) { oval(x, y, rx + 1, 1, O); R(D2, x - rx, y - 1, rx * 2, 1); }
    // a low mound: an outline, then clumps around the rim, each lit from above
    const clumps = [[-11, -6, 6, 2], [0, -7, 6, 2], [11, -6, 6, 2], [-18, -3, 4, 2], [18, -3, 4, 2]];
    oval(0, -4, 22, 4, O); oval(0, -4, 21, 3, D1);
    for (const [x, y, rx, ry] of clumps) {           // back to front, each with its own dark edge
      oval(x, y + 1, rx + 1, ry + 1, O); oval(x, y, rx, ry, D2);
      R(D3, x - rx + 2, y - ry, rx * 2 - 4, 1); R(D4, x - 2, y - ry, 3, 1);
    }
    // the pit: a back wall of earth streaked with roots, falling into the dark
    oval(0, -3, 11, 3, O);
    R(D2, -10, -6, 20, 3); R(D3, -9, -6, 18, 1);
    for (let x = -9; x < 9; x += 3) R(D1, x + (hash(x, 1, 97) * 2 | 0), -5, 1, 2 + (hash(x, 3, 97) * 2 | 0));
    oval(0, -1, 9, 2, PIT); R(PIT, -9, -2, 18, 2);
    R(D3, -16, -1, 7, 1); R(D3, 9, -1, 7, 1);       // the front lip, either side of the mouth
    // pebbles
    for (const [x, y] of [[-9, -8], [9, -8]]) { R('#5d5550', x, y, 2, 2); R('#a89a90', x, y, 1, 1); }
    // weeds, swaying a little
    for (const [x, y, k] of [[-15, -6, 0], [16, -5, 1], [-22, -2, 3]]) {
      const sw = Math.round(Math.sin(t * 1.4 + k) * 0.6);
      R('#2f6a26', x, y - 1, 1, 2);
      R('#4f9a3a', x - 2 + sw, y - 2, 2, 1); R('#4f9a3a', x + 1 + sw, y - 2, 2, 1);
      R('#6fbf4a', x - 1 + sw, y - 3, 1, 1); R('#6fbf4a', x + 1 + sw, y - 3, 1, 1); R('#8fd860', x + sw, y - 4, 1, 2);
    }
  }


  /* ---------------------------------------------------------- the drawing room (the Sequel Pack: through the looking-glass) */
  // An original Victorian drawing room: teal walls, gilded panels, a marble fireplace and the looking-glass above it.
  // ROOM.ripple (0..1) is set by the game while Alice passes through the glass.
  const ROOM = { ripple: 0 };
  const SCENE_TOP = { room: false };   // which world sits on top: the meadow (daily) or the drawing room (sequel)
  const GILT = ['#6e4a12', '#a8771f', '#d7a83a', '#f3d98a'];
  function giltFrame(x, y, w, h, b) {          // a gilded frame b units thick, lit from the top left
    R(GILT[1], x, y, w, h);
    R(GILT[3], x, y, w, 1); R(GILT[3], x, y, 1, h); R(GILT[0], x, y + h - 1, w, 1); R(GILT[0], x + w - 1, y, 1, h);
    R(GILT[2], x + 1, y + 1, w - 2, b - 1); R(GILT[2], x + 1, y + 1, b - 1, h - 2);
    for (let i = 0; i < w; i += 3) R(GILT[3], x + i, y + Math.floor(b / 2), 1, 1);   // beading
    for (let i = 0; i < h; i += 3) R(GILT[0], x + w - Math.ceil(b / 2), y + i, 1, 1);
  }
  function drawRoom(x0, x1, y0, t, Wu, Hu) {
    const top = Math.min(y0, -260), W = x1 - x0;
    const Wh = Math.max(W, 200), L = x0 - (Wh - W) * 0.05, Rr = x1 + (Wh - W) * 0.05;
    // walls: deep teal, darker towards the ceiling, with a faint damask diamond
    R('#0c2427', x0, top, W, -150 - top);
    ditherGrad(x0, x1, -150, -10, ['#0c2427', '#10302f', '#143a38', '#184440', '#1b4b45', '#1d5049']);
    A(0.18);
    for (let y = -146; y < -12; y += 8) for (let x = Math.floor(x0 / 8) * 8 + ((y / 8) & 1) * 4; x < x1; x += 8) { R('#3f7d70', x, y, 1, 1); R('#3f7d70', x - 1, y + 1, 3, 1); R('#3f7d70', x, y + 2, 1, 1); }
    A(1);
    // a soft pool of firelight and lamplight around the hearth
    for (let r = 70; r > 0; r -= 10) { A(0.035); disc(0, -20, r, '#e8c37a'); }
    A(1);
    // gilded pilasters with damask strips, framing the room
    for (const px of [L + Wh * 0.17, Rr - Wh * 0.17]) {
      R('#0a1d20', px - 5, -150, 10, 140);
      R(GILT[1], px - 4, -150, 1, 140); R(GILT[1], px + 3, -150, 1, 140);
      for (let y = -148; y < -12; y += 4) { R('#2b5a50', px - 2, y, 4, 2); R(GILT[2], px - 1, y + 1, 2, 1); R('#16362f', px - 2, y + 2, 4, 2); }
      const tas = Math.sin(t * 0.7 + px) * 0.6;   // a bell-pull tassel
      R(GILT[2], px + 6, -110, 1, 70); R(GILT[1], px + 5 + tas, -40, 3, 4); R(GILT[3], px + 6 + tas, -41, 1, 2);
    }
    // a dark old painting on the left wall, a tall window with heavy curtains on the right
    if (W >= 150) {
      const pxL = L + Wh * 0.05;
      giltFrame(pxL - 2, -108, 34, 44, 3);
      ditherGrad(pxL + 1, pxL + 29, -105, -67, ['#1d2a2c', '#263532', '#2d3b33', '#203027']);
      disc(pxL + 15, -86, 6, '#3a4a40'); R('#4a5a48', pxL + 9, -80, 12, 12); R('#c9b98a', pxL + 13, -90, 4, 4);   // a faint portrait
      const wx = Rr - Wh * 0.1;
      R('#2b4f63', wx - 12, -120, 24, 88); ditherGrad(wx - 11, wx + 11, -119, -33, ['#33607a', '#2b5269', '#244458', '#1d3747']);
      R('#173040', wx - 1, -119, 2, 86); R('#173040', wx - 11, -78, 22, 2);
      A(0.25 + Math.sin(t * 0.4) * 0.05); R('#a8d8e6', wx - 8, -116, 5, 30); A(1);
      for (const s of [-1, 1]) {   // curtains, swaying a little
        const cx = wx + s * 13, sw = Math.sin(t * 0.6 + s) * 0.8;
        R('#5a1a24', cx - 5, -124, 10, 98); R('#7a2632', cx - 3 + sw, -124, 3, 98); R('#3d0f17', cx + 3, -124, 2, 98);
        R(GILT[2], cx - 5, -62, 10, 2);
      }
      R(GILT[2], wx - 20, -126, 40, 3);
    }
    // the chandelier hangs from the ceiling, a little out of focus in front of everything
    { const cx = (L + Wh * 0.3), cy = -100 + Math.sin(t * 0.5) * 0.5;
      R(GILT[1], cx, -170, 1, 170 + cy);
      R(GILT[2], cx - 14, cy, 29, 2); R(GILT[1], cx - 9, cy + 3, 19, 2); R(GILT[2], cx - 2, cy - 4, 5, 10);
      for (const dx of [-14, -7, 7, 14, 0]) {
        R(GILT[2], cx + dx - 1, cy - 3, 3, 3); R('#f3ead2', cx + dx, cy - 7, 1, 4);
        const f = 0.6 + Math.sin(t * 9 + dx) * 0.25; A(f); R('#ffd77a', cx + dx, cy - 9, 1, 2); A(0.12 * f); disc(cx + dx, cy - 9, 5, '#ffe2a0'); A(1);
      }
      for (let i = 0; i < 6; i++) { R('#bfe6e2', cx - 12 + i * 5, cy + 5 + (i % 2) * 2, 1, 3); }   // crystal drops
    }
    // the looking-glass over the mantel
    const mw = 44, mh = 58, mx = -mw / 2, my = -35 - mh;
    giltFrame(mx - 4, my - 4, mw + 8, mh + 8, 4);
    R(GILT[2], -8, my - 9, 16, 5); R(GILT[3], -3, my - 12, 6, 3); R(GILT[1], -12, my - 6, 24, 2);   // the crest
    ditherGrad(mx, mx + mw, my, my + mh, ['#4f8f8a', '#3f7c78', '#336a68', '#2b5d5c', '#255152']);
    // what the glass shows: the room again, dim and backwards (the chandelier, the far wall)
    A(0.35); R('#1b4741', mx, my + mh - 16, mw, 16); R(GILT[1], mx + 30, my + 4, 1, 10); R(GILT[2], mx + 24, my + 14, 13, 1);
    R('#5a1a24', mx + 2, my + 10, 6, 40); A(1);
    // sheen
    A(0.22); for (let i = 0; i < 3; i++) R('#e8fbf6', mx + 6 + i * 9 + Math.sin(t * 0.3) * 2, my + 4 + i * 2, 2, mh - 12 - i * 4); A(1);
    // ripples while Alice steps through
    if (ROOM.ripple > 0) {
      const p = ROOM.ripple;
      for (let k = 0; k < 4; k++) {
        const r = ((t * 22 + k * 7) % 28) * (0.4 + p), a = Math.max(0, 0.55 - r / 40) * Math.min(1, p * 3);
        A(a);
        for (let ang = 0; ang < Math.PI * 2; ang += 0.09) {
          const x = Math.cos(ang) * r, y = Math.sin(ang) * r * 1.25;
          if (Math.abs(x) < mw / 2 - 1 && Math.abs(y + 0) < mh / 2 - 1) R('#e8fbf6', x, my + mh / 2 + y, 1, 1);
        }
      }
      A(p * 0.5); R('#bdeee6', mx, my, mw, mh); A(1);
    }
    // the mantelpiece and marble fireplace
    R('#e9e6df', -30, -34, 60, 3); R('#ffffff', -30, -34, 60, 1); R('#b8b4ab', -29, -31, 58, 2);
    R('#dcd8cf', -26, -29, 52, 29);
    R('#c9c4ba', -26, -29, 3, 29); R('#c9c4ba', 23, -29, 3, 29);
    for (let i = 0; i < 9; i++) R('#b9b3a6', -24 + hash(i, 3, 91) * 48, -28 + hash(i, 4, 91) * 26, 2 + hash(i, 5, 91) * 4, 1);   // marble veins
    // painted tiles around the opening
    for (let i = 0; i < 8; i++) { const x = -20 + i * 5; R('#efe9dc', x, -26, 4, 4); R(['#3f7d70', '#c27a3a', '#8a2a35'][i % 3], x + 1, -25, 2, 2); }
    for (let j = 0; j < 4; j++) for (const x of [-21, 17]) { R('#efe9dc', x, -21 + j * 5, 4, 4); R('#3f7d70', x + 1, -20 + j * 5, 2, 2); }
    // the grate: dark, with a low fire
    R('#14100e', -16, -21, 32, 21);
    for (let i = 0; i < 7; i++) { const h = 3 + Math.abs(Math.sin(t * 6 + i * 1.7)) * 4; R(i % 2 ? '#f2a33a' : '#d9532c', -9 + i * 3, -3 - h, 2, h); }
    R('#3a2a20', -12, -3, 24, 2); for (let i = 0; i < 6; i++) R('#2a2420', -14 + i * 5, -13, 1, 11);   // fire guard bars
    R('#6e6a66', -15, -13, 30, 1);
    // on the mantel: a red vase (left) and a clock under a glass dome (right)
    { const vx = -22; R('#8a1d1d', vx - 3, -46, 6, 10); R('#a82a24', vx - 2, -46, 2, 9); R('#5a1010', vx - 1, -49, 2, 3); R(GILT[2], vx - 3, -37, 6, 2); R(GILT[1], vx - 4, -36, 8, 2); R('#e6c06a', vx, -43, 1, 3); }
    { const cx = 19; A(0.35); R('#d8f2ee', cx - 5, -48, 10, 13); A(1); R('#e8fbf6', cx - 4, -49, 8, 1); R('#e8fbf6', cx - 5, -48, 1, 13);
      disc(cx, -41, 3, GILT[2]); R('#f6f0dc', cx - 1, -42, 2, 2); R('#2a1a10', cx, -42 + (Math.floor(t) % 2), 1, 1); R('#efe9dc', cx - 5, -36, 10, 1); }
    // a brass fire-iron stand to the side, a velvet footstool
    R(GILT[1], -38, -24, 1, 24); R(GILT[2], -40, -26, 5, 2); R(GILT[1], -41, -16, 7, 1); R('#8a8a82', -40, -12, 1, 12);
    R('#5a1a24', 30, -8, 16, 6); R('#7a2632', 30, -8, 16, 2); R(GILT[1], 31, -2, 1, 2); R(GILT[1], 44, -2, 1, 2);
    // the skirting board and the floor: dark boards and a patterned rug
    R('#0a1a1c', x0, -10, W, 2); R('#e2ddd2', x0, -10, W, 1);
    R('#3a2416', x0, -8, W, 8);
    for (let i = Math.floor(x0 / 14) - 1; i * 14 < x1; i++) R('#2e1c10', i * 14 + (hash(i, 1, 93) * 4 | 0), -8, 1, 8);
    R('#4a2e1c', x0, -8, W, 1);
    R('#6a1c24', -46, -6, 92, 6); R('#8a2a32', -45, -6, 90, 1);
    for (let i = 0; i < 15; i++) { const x = -42 + i * 6; R(i % 2 ? '#c99a4a' : '#2b5a50', x, -4, 3, 2); }
    R('#3d0f17', -46, -1, 92, 1);
  }

  function drawTunnel(x0, x1, t) {
    ctx.fillStyle = pattern('dirt'); ctx.fillRect(x0, 0, x1 - x0, B0);
    if (SCENE_TOP.room) { R('#2a1a10', x0, 0, x1 - x0, 3); R('#1a0f08', x0, 3, x1 - x0, 1); }
    else {
      R('#4a8a30', x0, 0, x1 - x0, 2); R('#2f5e1f', x0, 2, x1 - x0, 1);
      for (let i = Math.floor(x0 / 2); i * 2 < x1; i++) { const h = hash(i, 8, 71); if (h < 0.35) R(h < 0.15 ? '#2f5e1f' : '#3f7a2a', i * 2, 3, 1, 1 + h * 5); }
    }
    if (!SCENE_TOP.room) for (let y = 0; y < 40; y += 1) { // the hole itself, fading into the dark below
      const a = Math.max(0, 0.92 - y / 40);
      R(`rgba(18,8,4,${a.toFixed(2)})`, -9, y, 18, 1); R(`rgba(58,32,16,${a.toFixed(2)})`, -10, y, 1, 1); R(`rgba(58,32,16,${a.toFixed(2)})`, 9, y, 1, 1);
    }
    if (!SCENE_TOP.room) for (let i = 0; i < 9; i++) {
      const x = -8 + hash(i, 1, 81) * 16, len = 6 + hash(i, 2, 81) * 18;
      for (let k = 0; k < len; k += 2) R('#4a2616', x + Math.sin(t + i + k * 0.2) * 1, k, 1, 2);
    }
  }

  /* ---------------------------------------------------------- the dirt layers between worlds */
  function stratum(x0, x1, B, t) {
    const top = B - 16, bot = B + 16, dirt = pattern('dirt');
    for (let x = Math.floor(x0 / 3) * 3; x <= x1; x += 3) {
      const yt = top + Math.round(hash(x, B, 1) * 5), yb = bot - Math.round(hash(x, B, 2) * 5);
      R(dirt, x, yt, 3, yb - yt);
      R('#3a2010', x, yt - 1, 3, 1); R('#2a1408', x, yb, 3, 1);
      if (hash(x, B, 3) < 0.12) for (let k = 0; k < 4 + hash(x, B, 4) * 10; k++) R('#3a1d12', x + Math.round(Math.sin(k * 0.6 + t) * 0.8), yb + k, 1, 1); // roots
      if (hash(x, B, 5) < 0.05) { R('#3fae3a', x, yt - 3, 1, 2); R('#3fae3a', x + 1, yt - 4, 1, 1); }
    }
  }

  /* ---------------------------------------------------------- scenes */
  const SCENE = {};
  // the Mad Tea Party: a garden under paper lanterns, a long pink table, mismatched chairs
  SCENE[4] = function (x0, x1, top, Hs, t) {
    const Y = (f) => top + f * Hs, half = Math.min((x1 - x0) * 0.42, 130);
    const g = ctx.createLinearGradient(0, top, 0, Y(0.6)); g.addColorStop(0, '#173d24'); g.addColorStop(1, '#3a7d42');
    ctx.fillStyle = g; ctx.fillRect(x0, top, x1 - x0, Hs);
    for (let i = Math.floor(x0 / 12) - 1; i * 12 < x1; i++) for (let j = 0; j < 7; j++) { const h = hash(i, j, 91); disc(i * 12 + h * 10, Y(0.04 + j * 0.075) + h * 6, 3 + h * 5, h < 0.5 ? '#245a30' : '#2f6c38'); }
    for (let k = 0; k < 5; k++) { // trees
      const tx = x0 + (x1 - x0) * (0.06 + k * 0.22) + hash(k, 1, 92) * 14;
      R('#2e2016', tx, Y(0), 5, Y(0.6) - Y(0)); R('#4a3626', tx, Y(0), 2, Y(0.6) - Y(0));
      for (let b = 0; b < 3; b++) { const by = Y(0.12 + b * 0.12), dir = (b + k) % 2 ? 1 : -1; for (let s = 0; s < 14; s++) R('#2e2016', tx + 2 + dir * s, by - s * 0.5, 2, 2); }
    }
    R('#4f9a3e', x0, Y(0.6), x1 - x0, Hs * 0.3);
    for (let j = 0; j < 5; j++) R(j % 2 ? '#56a344' : '#4a933a', x0, Y(0.6) + j * Hs * 0.06, x1 - x0, Hs * 0.03);
    // stone path
    R('#7f8a86', x0, Y(0.87), x1 - x0, Hs * 0.13 + 2);
    const ST = ['#c9d2d0', '#b8c4c8', '#d9d6c6', '#a9b8c0', '#c2bcc8'];
    for (let r = 0; r < 3; r++) for (let i = Math.floor(x0 / 14) - 1; i * 14 < x1; i++) {
      const h = hash(i, r, 93), x = i * 14 + (r % 2) * 7, y = Y(0.88) + r * 7;
      R(ST[(h * 5) | 0], x + 1, y + 1, 11 + h * 2, 5); R('rgba(255,255,255,.35)', x + 2, y + 1, 8, 1);
    }
    // lanterns on a sagging string
    const ly = Y(0.1);
    for (let x = Math.floor(x0); x <= x1; x += 1) { const p = ((x - x0) % 80) / 80; R('#2a2018', x, ly + Math.sin(p * Math.PI) * 8, 1, 1); }
    const LC = ['#f0a040', '#f4d040', '#f080b0', '#60b0e0', '#c070d0'];
    for (let x = Math.floor(x0 / 20) * 20 + 10; x < x1; x += 20) {
      const p = ((x - x0) % 80) / 80, yy = ly + Math.sin(p * Math.PI) * 8 + 2, sw = Math.sin(t * 1.4 + x) * 0.8, c = LC[((x / 20) | 0) % 5 < 0 ? 0 : ((x / 20) | 0) % 5];
      const gl = ctx.createRadialGradient(x, yy + 6, 0, x, yy + 6, 14); gl.addColorStop(0, 'rgba(255,220,150,.35)'); gl.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = gl; ctx.fillRect(x - 14, yy - 8, 28, 28);
      R('#2a2018', x - 1.5 + sw, yy, 3, 1.5); R(c, x - 3.5 + sw, yy + 1.5, 7, 9); R(c, x - 2.5 + sw, yy + 0.8, 5, 10.5);
      for (let k = 0; k < 4; k++) R('rgba(0,0,0,.15)', x - 3.5 + sw, yy + 3 + k * 2, 7, 0.6);
      R('rgba(255,255,255,.4)', x - 2.5 + sw, yy + 2.5, 1, 6); R('#2a2018', x - 1.5 + sw, yy + 10.5, 3, 1.2);
    }
    // chairs behind the table
    const CH = [['#d94f8c', 'wing'], ['#e0a040', 'fan'], ['#9cc060', 'stripe'], ['#7a68b8', 'fan'], ['#8a5a32', 'slat'], ['#e06a6a', 'wing'], ['#5aa0c8', 'stripe']];
    const tableY = Y(0.58);
    for (let k = 0, x = -half + 6; x < half - 10; x += 30, k++) {
      const [c, kind] = CH[k % CH.length], h = kind === 'wing' ? 26 : 18, w = kind === 'wing' ? 18 : 12;
      R('#2a1a14', x - 1, tableY - h - 1, w + 2, h + 2); R(c, x, tableY - h, w, h);
      if (kind === 'wing') { disc(x + w / 2, tableY - h, w / 2, c); for (let s = 2; s < w; s += 4) R('rgba(0,0,0,.15)', x + s, tableY - h - 4, 1, h); }
      if (kind === 'stripe') for (let s = 1; s < w; s += 3) R('rgba(255,255,255,.35)', x + s, tableY - h, 1, h);
      if (kind === 'slat') { R('#2a1a14', x + 2, tableY - h + 3, w - 4, h - 3); for (let s = 3; s < w - 2; s += 3) R(c, x + s, tableY - h + 3, 1.5, h - 3); }
      if (kind === 'fan') { disc(x + w / 2, tableY - h, w / 2 + 1, c); R('rgba(255,255,255,.25)', x + 2, tableY - h, 2, h); }
    }
    // the table: pink cloth, scalloped drape, shadow
    R('rgba(10,40,10,.35)', -half - 6, Y(0.78), half * 2 + 16, 6);
    R('#f8c6cf', -half, tableY, half * 2, Hs * 0.05); R('#fbd8de', -half, tableY, half * 2, 1.5);
    R('#e88fa2', -half - 2, tableY + Hs * 0.05, half * 2 + 4, Hs * 0.12);
    for (let x = -half - 2; x < half + 2; x += 6) { disc(x + 3, tableY + Hs * 0.17, 3, '#e88fa2'); R('rgba(0,0,0,.08)', x, tableY + Hs * 0.05, 1, Hs * 0.12); }
    // things on the table
    const items = ['teapot', 'teacup', 'cake', 'teacup', 'teapot', 'stack', 'teacup', 'teapot', 'plate'];
    for (let k = 0, x = -half + 14; x < half - 10; x += 24, k++) {
      const it = items[k % items.length], y = tableY - 2;
      const PC = [['#f7f3ea', '#3f8fd0'], ['#f2c84a', '#c8901e'], ['#f19ab0', '#c8547a'], ['#9fd0e6', '#3f7fb0'], ['#b8e0a0', '#5a9a48']][k % 5];
      if (it === 'teapot') {
        const st = Math.sin(t * 2 + k);
        disc(x, y - 6, 6, '#2a1a24'); disc(x, y - 6, 5, PC[0]); R(PC[1], x - 5, y - 6, 10, 1.4); R('rgba(255,255,255,.6)', x - 3, y - 9, 2, 2);
        R('#2a1a24', x - 3, y - 12, 6, 2); R(PC[1], x - 2, y - 12, 4, 1.4); R('#2a1a24', x - 0.75, y - 14, 1.5, 2);
        for (let q = 0; q < 5; q++) R(PC[0], x + 5 + q, y - 6 - q * 0.9, 1.4, 1.4);                     // spout
        R('#2a1a24', x - 9, y - 9, 1.4, 6); R('#2a1a24', x - 9, y - 9, 3, 1.4); R('#2a1a24', x - 9, y - 4, 3, 1.4); // handle
        for (let q = 0; q < 3; q++) R('rgba(255,255,255,.35)', x + 10 + Math.sin(t * 3 + q + k) * 1.2, y - 12 - q * 3 - st, 1, 1.4);
      } else if (it === 'teacup') {
        R('#2a1a24', x - 6, y - 1, 12, 1.5); R('#f7f3ea', x - 5, y - 1.2, 10, 1);
        R('#2a1a24', x - 4, y - 6, 8, 5.5); R(PC[0], x - 3, y - 6, 6, 4.5); R(PC[1], x - 3, y - 4, 6, 1); R('#8a5a32', x - 3, y - 6, 6, 1);
        R('#2a1a24', x + 4, y - 5, 2, 1); R('#2a1a24', x + 5, y - 5, 1, 3);
      } else if (it === 'cake') {
        R('#2a1a24', x - 6, y - 1, 12, 1.5);
        R('#2a1a24', x - 5, y - 8, 10, 7.5); R('#f2c890', x - 4, y - 7, 8, 6); R('#f7f3ea', x - 4, y - 8, 8, 2); R('#f19ab0', x - 4, y - 4, 8, 1);
        R('#d9293f', x - 1, y - 10, 2, 2); R('#f7f3ea', x - 6, y - 0.5, 12, 0.5); }
      else if (it === 'stack') { for (let s = 0; s < 4; s++) { R('#f7f3ea', x - 4, y - 6 - s * 5, 8, 4); R('#9fd0e6', x - 4, y - 5 - s * 5, 8, 1); } }
      else { R('#f7f3ea', x - 7, y - 2, 14, 2); for (let s = 0; s < 5; s++) disc(x - 4 + s * 2, y - 3, 1.4, '#c98a4a'); }
    }
    // chairs in front, backs to us
    for (let k = 0, x = -half + 18; x < half - 16; x += 36, k++) {
      const c = ['#6e4a2e', '#7a68b8', '#a8a040', '#8a5a32'][k % 4], fy = Y(0.74);
      R('#2a1a14', x - 1, fy - 1, 14, 16); R(c, x, fy, 12, 14); R('rgba(0,0,0,.2)', x + 2, fy + 2, 8, 10);
      R(c, x, fy + 14, 2, 8); R(c, x + 10, fy + 14, 2, 8);
    }
  };
  // the Queen's garden: a hedge maze hung with clocks and card-shaped frames
  SCENE[5] = function (x0, x1, top, Hs, t) {
    const Y = (f) => Math.round(top + f * Hs), W2 = (x1 - x0) / 2;
    // sky, two slow clouds
    ditherGrad(x0, x1, top, Y(0.4), ['#7cc4ea', '#9ad2ee', '#b8e0f2', '#d4ecf2']);
    cloud(x0 + W2 * 0.25 + Math.sin(t * 0.05) * 6, Y(0.1), 30); cloud(x0 + W2 * 1.45 + Math.sin(t * 0.04 + 2) * 6, Y(0.2), 24);
    // far topiary on a soft hill
    R('#8cc47a', x0, Y(0.36), x1 - x0, Y(0.42) - Y(0.36));
    for (let i = Math.floor(x0 / 22) - 1; i * 22 < x1; i++) {
      const x = i * 22 + 6, by = Y(0.38);
      R('#5e9a5a', x + 2, by - 10, 6, 10); R('#5e9a5a', x, by - 8, 10, 6); R('#76b06a', x + 2, by - 10, 3, 2); R('#4f8a4c', x + 4, by - 1, 2, 2);
    }
    // the lawn, in the same tufts-and-daisies style as the meadow
    R('#88bd66', x0, Y(0.4), x1 - x0, Hs);
    meadow(x0, x1, Y(0.42), Y(1), t);
    // the white path
    for (let y = Y(0.42); y < Y(1); y++) {
      const f = (y - Y(0.42)) / (Y(1) - Y(0.42)), w = 6 + f * 40;
      R('#e9ebe2', -w / 2, y, w, 1); R('#c8ccc0', -w / 2, y, 1, 1); R('#c8ccc0', w / 2 - 1, y, 1, 1);
      if (Math.floor(f * 14 * (1 + f)) !== Math.floor(((y - 1 - Y(0.42)) / (Y(1) - Y(0.42))) * 14 * (1 + f))) R('#d2d6ca', -w / 2, y, w, 1);
    }
    // two tall hedge walls
    const hedge = (x, y, w, h) => {
      R('#1a4d24', x - 1, y - 1, w + 2, h + 2);
      R('#2f7a3a', x, y, w, h); R('#46984a', x, y, w, 2); R('#3a8a42', x, y + 2, w, 1); R('#245f2e', x, y + h - 3, w, 3);
      for (let j = 0; j * 7 < h - 8; j++) for (let i = 0; i * 8 < w - 4; i++) {
        const hh = hash(i + Math.round(x), j, 97); if (hh > 0.45) continue;
        const px = x + 2 + i * 8 + Math.round(hh * 4), py = y + 6 + j * 7;
        const c = hh < 0.2 ? '#245f2e' : '#46984a';
        R(c, px, py, 1, 1); R(c, px + 2, py, 1, 1); R(c, px + 1, py + 1, 1, 1);
      }
    };
    const hw = Math.max(30, W2 * 0.34);
    hedge(x0 - 2, Y(0.12), hw, Y(1) - Y(0.12)); hedge(x1 - hw + 2, Y(0.12), hw, Y(1) - Y(0.12));
    // a heart card frame on the left wall
    const hx = x0 - 2 + hw / 2, hy = Y(0.36);
    R('#f7f3ea', hx - 9, hy - 12, 18, 24); R('#d9293f', hx - 9, hy - 12, 18, 1); R('#d9293f', hx - 9, hy + 11, 18, 1); R('#d9293f', hx - 9, hy - 12, 1, 24); R('#d9293f', hx + 8, hy - 12, 1, 24);
    R('#d9293f', hx - 5, hy - 4, 4, 3); R('#d9293f', hx + 1, hy - 4, 4, 3); R('#d9293f', hx - 5, hy - 2, 10, 2); R('#d9293f', hx - 4, hy, 8, 1); R('#d9293f', hx - 3, hy + 1, 6, 1); R('#d9293f', hx - 2, hy + 2, 4, 1); R('#d9293f', hx - 1, hy + 3, 2, 1);
    // a clock on the right wall, its hand ticking
    const cx = x1 + 2 - hw / 2, cy = Y(0.36), a = Math.floor(t) * (Math.PI / 30);
    R('#c8901e', cx - 8, cy - 7, 16, 14); R('#c8901e', cx - 7, cy - 8, 14, 16); R('#fbf6e8', cx - 6, cy - 6, 12, 12); R('#fbf6e8', cx - 7, cy - 4, 14, 8);
    R('#2a1a24', cx, cy - 5, 1, 5); R('#2a1a24', cx + Math.round(Math.sin(a) * 4), cy - Math.round(Math.cos(a) * 4), 1, 1); R('#d9293f', cx, cy, 1, 1);
    // a few roses at the foot of each wall
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const rx = (side < 0 ? x0 + hw + 2 : x1 - hw - 6) + side * -k * 5, ry = Y(0.9) - (k % 2) * 4;
      R('#2f6b2a', rx, ry, 4, 3); R(k % 3 ? '#d9293f' : '#f7f3ea', rx, ry - 3, 3, 3); R('#8a1a2a', rx + 2, ry - 1, 1, 1);
    }
  };

  /* ---------------------------------------------------------- main draw */
  function draw(c, cam, k, Wu, Hu, t) {
    ctx = c;
    K = k;
    ctx.setTransform(k, 0, 0, k, Math.round(-cam.x * k), Math.round(-cam.y * k));
    const x0 = cam.x - 2, x1 = cam.x + Wu + 2, y0 = cam.y - 2, y1 = cam.y + Hu + 2;
    if (y0 < 0) (SCENE_TOP.room ? drawRoom : drawSurface)(x0, x1, y0, t, Wu, Hu);
    if (y0 < B0 && y1 > 0) drawTunnel(x0, x1, t);
    const first = Math.max(0, Math.floor((y0 - B0) / ZH));
    const last = Math.min(ZONES.length - 1, Math.floor((y1 - B0) / ZH));
    for (let i = first; i <= last; i++) {
      const z = ZONES[i];
      const B = B0 + i * ZH;
      const ya = Math.max(y0, B), yb = Math.min(y1, B + ZH);
      if (yb <= ya) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, ya, x1 - x0, yb - ya); ctx.clip();
      const g = ctx.createLinearGradient(0, B, 0, B + ZH);
      g.addColorStop(0, z.top); g.addColorStop(1, z.bot);
      ctx.fillStyle = g; ctx.fillRect(x0, ya, x1 - x0, yb - ya);
      const scene = SCENE[i];
      if (scene) {
        const prog = Math.max(0, Math.min(1, (cam.y - B) / Math.max(1, ZH - Hu)));
        // the scene drifts gently with the view, but its ground always rests on the dirt layer at the
        // bottom of its world and its top hangs from the layer above; it never runs into either
        const Hs = Hu + 50, lo = B + 16, hi = Math.max(lo, B + ZH - 16 - Hs);
        scene(x0, x1, Math.min(hi, Math.max(lo, cam.y - 10 - prog * 30)), Hs, t);
      } else PAT[i](x0, ya, x1, yb, B, t);
      // curved walls of the well: darken the sides
      const wall = scene || i === 0 ? 0 : Math.min(46, Wu * 0.18);
      let wg = ctx.createLinearGradient(x0, 0, x0 + wall, 0);
      wg.addColorStop(0, 'rgba(0,0,0,.55)'); wg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wg; ctx.fillRect(x0, ya, wall, yb - ya);
      wg = ctx.createLinearGradient(x1, 0, x1 - wall, 0);
      wg.addColorStop(0, 'rgba(0,0,0,.55)'); wg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wg; ctx.fillRect(x1 - wall, ya, wall, yb - ya);
      // decor in slots
      const SL = 40, list = scene ? [] : DECOR[i];
      const half = Wu / 2;
      for (let n = Math.floor((ya - B) / SL) - 2; n * SL + B < yb + 10; n++) {
        if (n < 0 || !list.length) break;
        const side = hash(i, n, 1) < 0.5 ? -1 : 1;
        const inner = Math.min(46, half * 0.45);
        const x = side * (inner + hash(i, n, 2) * Math.max(4, half - inner - 22));
        const y = B + n * SL + hash(i, n, 4) * 14;
        let it = list[Math.floor(hash(i, n, 3) * list.length)];
        if (it === 'caterpillar' && n % 6 !== 3) it = 'mushroom';   // one caterpillar at a time, well apart
        if (i === 3 && n % 6 === 3) it = 'caterpillar';
        D[it](x, y, n + i * 7, t);
      }
      ctx.restore();
    }
    for (let i = Math.max(1, first); i <= last + 1 && i < ZONES.length; i++) {
      const B = B0 + i * ZH;
      if (B + 20 > y0 && B - 20 < y1) stratum(x0, x1, B, t);
    }
  }

  window.WORLD = { ZONES, B0, ZH, yOf, milesOf, zoneAtY, zoneIndexForMiles, draw, hash, ROOM, SCENE_TOP };
})();
