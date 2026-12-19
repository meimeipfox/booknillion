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
  const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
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
      ctx.strokeStyle = 'rgba(200,245,255,.5)'; ctx.lineWidth = 0.8;
      for (let i = 0; i < 4; i++) {
        const yy = y + 20 - ((t * 6 + i * 9 + s * 3) % 36);
        ctx.beginPath(); ctx.arc(x + Math.sin(t + i) * 3 + i * 2, yy, 1.5 + i * 0.6, 0, 6.3); ctx.stroke();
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
      if (fr) ctx.drawImage(fr[Math.floor(t * 6) % fr.length], x - 15, y - 7, 48 * 0.6, 36 * 0.6);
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
    TEX = { dirt: dirt.canvas(), oak: makeOak(), mound: makeMound() };
    return TEX;
  }
  function makeOak() {
    const { PX, ramp } = window.PIX;
    const W = 120, H = 128, o = new PX(W, H);
    const LEAF_BACK = ramp(['#16300f', '#21421a', '#2d5a22', '#3d7230', '#4f8a3a']);
    const LEAF = ramp(['#1f3d14', '#2f5a1d', '#3f7a28', '#5c9a34', '#8cbf4a']);
    const BARK = ['#2a1708', '#4a2c16', '#6b4423', '#8a5a32', '#a87444'];
    // trunk with flared roots, light from the left
    const tr = new PX(W, H);
    for (let y = 52; y < H; y++) {
      const f = (y - 52) / (H - 52), cx = 72 - f * 6;
      let half = 7 + f * 4 + Math.pow(Math.max(0, f - 0.8) / 0.2, 2) * 12;
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
        const r = (x - cx) / half;
        let c = BARK[r < -0.55 ? 3 : r < 0 ? 2 : r < 0.6 ? 1 : 0];
        if (((x * 7 + ((y / 6) | 0) * 13) % 9 === 0) && Math.abs(r) < 0.8) c = BARK[0];
        if (((x * 5 + y) % 23 === 0) && r < -0.2) c = BARK[4];
        tr.set(x, y, c);
      }
    }
    const branch = (x0, y0, x1, y1, w) => { tr.line(x0, y0, x1, y1, BARK[1], w); tr.line(x0, y0 - 1, x1, y1 - 1, BARK[3], 1); };
    branch(70, 60, 30, 44, 5); branch(52, 52, 18, 52, 3); branch(74, 58, 96, 36, 5); branch(70, 56, 62, 26, 4); branch(84, 46, 112, 44, 3);
    tr.outline(0, '#1a0f06');
    // leaf clumps: back layer, then front layer, each outlined dark
    const back = new PX(W, H), front = new PX(W, H);
    const clumps = [[16, 40, 16, 11], [40, 22, 18, 12], [70, 12, 20, 12], [98, 22, 18, 12], [110, 46, 12, 10], [30, 50, 14, 9], [58, 34, 14, 9], [88, 52, 13, 9]];
    for (const [x, y, rx, ry] of clumps) back.ellipse(x, y, rx, ry, LEAF_BACK);
    const fr = [[10, 30, 12, 9], [28, 36, 13, 9], [46, 14, 14, 10], [62, 26, 13, 9], [80, 8, 14, 9], [94, 30, 14, 9], [112, 36, 10, 8], [44, 46, 10, 7], [76, 40, 11, 8], [104, 54, 9, 6], [20, 54, 10, 6]];
    for (const [x, y, rx, ry] of fr) front.ellipse(x, y, rx, ry, LEAF);
    const leafy = (L, R) => { // scalloped leafy texture
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = L.get(x, y); if (!c) continue;
        const h = hash(x, y, 77);
        if (h < 0.12) L.set(x, y, R[Math.max(0, R.indexOf(c) - 1)]);
        else if (h > 0.93) L.set(x, y, R[Math.min(4, R.indexOf(c) + 1)]);
        if (!L.get(x, y - 1) && h < 0.35) L.set(x, y, 0);
      }
    };
    leafy(back, LEAF_BACK); leafy(front, LEAF);
    back.outline(0, '#0f1f0a'); front.outline(0, '#10220b');
    o.over(back).over(tr).over(front);
    return o.canvas();
  }
  function makeMound() {
    const { PX } = window.PIX;
    const W = 40, H = 18, m = new PX(W, H);
    for (let y = 2; y < H; y++) {
      const f = (y - 2) / (H - 2), half = 6 + Math.sqrt(f) * 13 + (y > H - 4 ? 2 : 0);
      for (let x = Math.round(20 - half); x <= Math.round(20 + half); x++) {
        const h = hash(x, y, 33);
        m.set(x, y, y > H - 4 ? DIRT[5] : h < 0.15 ? DIRT[3] : h < 0.3 ? DIRT[2] : h < 0.36 ? DIRT[4] : h < 0.4 ? '#6e6866' : DIRT[1]);
      }
    }
    m.outline(0, '#3a2010');
    m.line(9, 9, 9, 6, '#3fae3a'); m.set(8, 5, '#3fae3a'); m.line(27, 8, 27, 5, '#3fae3a'); m.set(28, 4, '#3fae3a'); m.line(19, 14, 20, 11, '#3fae3a');
    return m.canvas();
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
      g.addColorStop(0, 'rgba(24,8,4,.25)'); g.addColorStop(1, 'rgba(14,4,2,.7)');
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
  function drawSurface(x0, x1, y0, t, Wu) {
    const top = Math.min(y0, -260);
    R('#8fc4e8', x0, top, x1 - x0, -190 - top);
    ditherGrad(x0, x1, -190, -26, ['#8fc4e8', '#a6d0ea', '#bedcec', '#d6e8ea', '#ebf0e2', '#f6f2d8']);
    for (let i = 0; i < 7; i++) {
      const w = 26 + hash(i, 1, 2) * 34, span = x1 - x0 + 120;
      cloud(x0 - 60 + ((hash(i, 2, 3) * span + t * (1.2 + i * 0.3)) % span), -175 + hash(i, 3, 4) * 120, w);
    }
    // the open meadow rolling to the horizon
    R('#b9d982', x0, -30, x1 - x0, 6); R('#a6cf6c', x0, -25, x1 - x0, 6); R('#93c45c', x0, -20, x1 - x0, 8);
    for (let i = Math.floor(x0 / 9); i * 9 < x1; i++) { // sunlit streaks
      const h = hash(i, 4, 7);
      R(h < 0.5 ? '#c8e28a' : '#7fb24a', i * 9 + h * 6, -28 + h * 14, 5 + h * 8, 1);
    }
    R('#7fb24a', x0, -12, x1 - x0, 12);
    blades(x0, x1, -12, 2, 5, ['#a6cf6c', '#c8e28a', '#6fa63e'], t, 11, 1.3);
    blades(x0, x1, -5, 2, 7, ['#5f9a38', '#7fb24a', '#a6cf6c', '#4a8a30'], t, 12, 1.1);
    // the oak, Alice's sister reading in its shade
    const oak = textures().oak, tx = x0 + Math.max(10, (x1 - x0) * 0.04);
    R('rgba(30,60,20,.28)', tx + 20, -9, 110, 5);
    ctx.drawImage(oak, Math.round(tx), -126);
    const qx = tx + 50;
    R('#8a6aa8', qx, -12, 10, 8); R('#6e5490', qx + 6, -12, 4, 8); R('#8a6aa8', qx - 2, -6, 15, 3);
    R('#f8d4b0', qx + 2, -18, 5, 5); R('#7a4a2a', qx + 1, -19, 7, 3); R('#7a4a2a', qx + 6, -17, 2, 7);
    R('#a8343f', qx + 7, -11, 5, 4); R('#f7f3ea', qx + 7.5, -10.5, 4, 3);
    // wildflowers
    for (let i = Math.floor(x0 / 7); i * 7 < x1; i++) {
      const h = hash(i, 5, 61), x = i * 7 + h * 5;
      if (Math.abs(x) < 20 || h > 0.4) continue;
      const y = -2 - hash(i, 6, 61) * 9, c = ['#e0402e', '#4a7ae0', '#f2c431', '#ffffff'][(hash(i, 7, 61) * 4) | 0], sw = Math.sin(t * 1.5 + i) * 0.5;
      R('#3f7a2a', x + sw * 0.5, y + 1, 1, 3); R(c, x - 0.5 + sw, y - 0.5, 2, 2);
    }
    blades(x0, x1, 1, 3, 9, ['#2f6b2a', '#3f8a34', '#4f9a3a', '#2a5a22'], t, 13, 1.6); // dark front blades
    // the rabbit hole and the heap of earth dug out of it
    R('#3a2010', -15, -3, 30, 3); R('#0e0604', -12, -2, 24, 3);
    ctx.drawImage(textures().mound, 16, -16);
  }

  function drawTunnel(x0, x1, t) {
    ctx.fillStyle = pattern('dirt'); ctx.fillRect(x0, 0, x1 - x0, B0);
    const g = ctx.createLinearGradient(0, 0, 0, B0); g.addColorStop(0, 'rgba(20,6,2,0)'); g.addColorStop(1, 'rgba(20,6,2,.4)');
    ctx.fillStyle = g; ctx.fillRect(x0, 0, x1 - x0, B0);
    R('#4a8a30', x0, 0, x1 - x0, 2); R('#2f5e1f', x0, 2, x1 - x0, 1);
    for (let i = Math.floor(x0 / 2); i * 2 < x1; i++) { const h = hash(i, 8, 71); if (h < 0.35) R(h < 0.15 ? '#2f5e1f' : '#3f7a2a', i * 2, 3, 1, 1 + h * 5); }
    for (let y = 0; y < B0; y += 1) {
      const f = Math.max(0, (y - 30) / (B0 - 30)), w = 12 + Math.pow(f, 2.2) * 90;
      R('#3a2010', -w - 1.5, y, 1.5, 1.05); R('#3a2010', w, y, 1.5, 1.05);
      R(`rgba(18,8,4,${(0.95 - f * 0.6).toFixed(3)})`, -w, y, w * 2, 1.05);
    }
    for (let i = 0; i < 9; i++) {
      const x = -11 + hash(i, 1, 81) * 22, len = 6 + hash(i, 2, 81) * 18;
      for (let k = 0; k < len; k += 2) R('#4a2616', x + Math.sin(t + i + k * 0.2) * 1, k, 1, 2);
    }
  }

  /* ---------------------------------------------------------- the dirt layers between worlds */
  function stratum(x0, x1, B, t) {
    const top = B - 16, bot = B + 16;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, bot);
    for (let x = Math.floor(x0 / 3) * 3; x <= x1 + 3; x += 3) ctx.lineTo(x, top + hash(x, B, 1) * 5);
    for (let x = Math.ceil(x1 / 3) * 3; x >= x0 - 3; x -= 3) ctx.lineTo(x, bot - hash(x, B, 2) * 5);
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = pattern('dirt'); ctx.fillRect(x0, top, x1 - x0, bot - top + 1);
    ctx.restore();
    for (let x = Math.floor(x0 / 3) * 3; x <= x1; x += 3) {
      R('#3a2010', x, top + hash(x, B, 1) * 5 - 1, 3, 1.4);
      R('#2a1408', x, bot - hash(x, B, 2) * 5 - 0.4, 3, 1.4);
      if (hash(x, B, 3) < 0.12) for (let k = 0; k < 4 + hash(x, B, 4) * 10; k++) R('#3a1d12', x + Math.sin(k * 0.6 + t) * 0.8, bot - hash(x, B, 2) * 5 + k, 1, 1); // roots
      if (hash(x, B, 5) < 0.05) { R('#3fae3a', x, top + hash(x, B, 1) * 5 - 3, 1, 2); R('#3fae3a', x + 1, top + hash(x, B, 1) * 5 - 4, 1, 1); }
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
    ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 0.6;
    const ly = Y(0.1);
    ctx.beginPath(); for (let x = x0; x <= x1; x += 4) { const p = ((x - x0) % 80) / 80; const yy = ly + Math.sin(p * Math.PI) * 8; x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke();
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
    const Y = (f) => top + f * Hs;
    ditherGrad(x0, x1, top, Y(0.44), ['#6cbce8', '#8acbee', '#a8daf2', '#c8e8f4']);
    for (let i = 0; i < 4; i++) cloud(x0 + ((hash(i, 1, 94) * (x1 - x0) + t * 2) % (x1 - x0)), Y(0.06 + hash(i, 2, 94) * 0.2), 24 + hash(i, 3, 94) * 20);
    R('#5f9e5a', x0, Y(0.38), x1 - x0, Hs * 0.08);
    for (let i = Math.floor(x0 / 8); i * 8 < x1; i++) { const h = hash(i, 4, 94), x = i * 8 + h * 4, hh = 5 + h * 7; for (let k = 0; k < hh; k++) R('#2f6b45', x - (k / hh) * 2, Y(0.4) - k, 1 + (k / hh) * 4, 1); }
    R('#a0583a', -4, Y(0.26), 8, Hs * 0.14); R('#7a3a2a', -6, Y(0.24), 12, 3); R('#f2c84a', -1, Y(0.3), 2, 2);
    const fg = ctx.createLinearGradient(0, Y(0.44), 0, Y(1)); fg.addColorStop(0, '#6fbe66'); fg.addColorStop(1, '#3f8f45');
    ctx.fillStyle = fg; ctx.fillRect(x0, Y(0.44), x1 - x0, Hs * 0.56 + 2);
    // white stone path winding toward us
    for (let k = 0; k < 14; k++) {
      const f = k / 13, y = Y(0.48 + f * 0.5), w = 4 + f * 22, x = Math.sin(f * 4) * 18 * f;
      R('#c8ccc0', x - w / 2, y + 1, w, 2 + f * 3); R('#eef0e8', x - w / 2, y, w, 1.5 + f * 2.5);
    }
    const hedge = (x, y, w, h, deco) => {
      R('rgba(10,50,20,.35)', x + 3, y + h - 2, w, 5);
      for (let j = 0; j < h; j++) { const ro = j < 6 ? 6 - Math.sqrt(36 - (6 - j) * (6 - j)) : 0; R('#123a1c', x + ro - 1, y + j, w - ro * 2 + 2, 1); R('#2f7a3a', x + ro, y + j, w - ro * 2, 1); }
      for (let j = 3; j < h - 2; j += 5) for (let i = 2; i < w - 2; i += 5) {
        const hh = hash(Math.round(x) + i, Math.round(y) + j, 95);
        disc(x + i + hh * 2, y + j + hh * 2, 2.2, hh < 0.45 ? '#46984a' : hh < 0.75 ? '#3a8a40' : '#25632f');
      }
      R('rgba(0,0,0,.15)', x + w * 0.65, y + 4, w * 0.35 - 1, h - 4);
      if (!deco) return;
      const cx = x + w / 2, cy = y + h * 0.32, kind = deco % 4;
      if (kind === 0) { disc(cx, cy, 7, '#c8901e'); disc(cx, cy, 6, '#f1c34a'); disc(cx, cy, 4.6, '#fbf6e8'); R('#2a1a24', cx - 0.5, cy - 4, 1, 4); R('#2a1a24', cx, cy - 0.5, 3, 1); }
      if (kind === 1) { disc(cx - 3, cy - 2, 4, '#e06a8a'); disc(cx + 3, cy - 2, 4, '#e06a8a'); for (let k = 0; k < 7; k++) R('#e06a8a', cx - 7 + k, cy - 1 + k, 14 - k * 2, 1); disc(cx - 2.5, cy - 2, 2.4, '#fbe0ea'); disc(cx + 2.5, cy - 2, 2.4, '#fbe0ea'); R('#d9293f', cx - 1, cy, 2, 2); }
      if (kind === 2) { for (let k = 0; k < 8; k++) { R('#3f6ac8', cx - k, cy - 8 + k, k * 2, 1); R('#3f6ac8', cx - k, cy + 8 - k, k * 2, 1); } for (let k = 0; k < 5; k++) { R('#eef2fb', cx - k, cy - 5 + k, k * 2, 1); R('#eef2fb', cx - k, cy + 5 - k, k * 2, 1); } }
      if (kind === 3) for (let k = 0; k < 6; k++) { const rx = x + 3 + hash(deco, k, 96) * (w - 6), ry = y + 6 + hash(deco, k, 97) * (h - 12); R(k % 2 ? '#d9293f' : '#f7f3ea', rx, ry, 3, 3); R('#8a1a2a', rx + 2, ry + 2, 1, 1); }
    };
    const W2 = (x1 - x0) / 2;
    hedge(-W2 * 0.55, Y(0.38), W2 * 0.3, Hs * 0.18, 0); hedge(W2 * 0.22, Y(0.38), W2 * 0.32, Hs * 0.17, 3);
    hedge(-W2 * 0.95, Y(0.3), W2 * 0.32, Hs * 0.4, 2); hedge(W2 * 0.62, Y(0.3), W2 * 0.3, Hs * 0.42, 1);
    hedge(x0 - 6, Y(0.08), W2 * 0.36, Hs * 0.92, 4); hedge(x1 - W2 * 0.34 + 6, Y(0.1), W2 * 0.36, Hs * 0.9, 5);
    // golden pocket-watch post
    const px = W2 * 0.48, py = Y(0.52);
    R('#8a5a14', px - 2, py, 4, Hs * 0.36); R('#f1c34a', px - 1, py, 1.5, Hs * 0.36); R('#c8901e', px - 6, py + Hs * 0.36, 12, 5);
    disc(px, py - 6, 8, '#c8901e'); disc(px, py - 6, 7, '#f1c34a'); disc(px, py - 6, 5.4, '#fbf6e8');
    R('#2a1a24', px - 0.5, py - 10.5, 1, 5); R('#2a1a24', px, py - 6.5, 3.5, 1); R('#f1c34a', px - 1.5, py - 16, 3, 3);
  };

  /* ---------------------------------------------------------- main draw */
  function draw(c, cam, k, Wu, Hu, t) {
    ctx = c;
    ctx.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k);
    const x0 = cam.x - 2, x1 = cam.x + Wu + 2, y0 = cam.y - 2, y1 = cam.y + Hu + 2;
    if (y0 < 0) drawSurface(x0, x1, y0, t, Wu);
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
        scene(x0, x1, Math.max(B + 10, cam.y - 10 - prog * 30), Hu + 50, t);
      } else PAT[i](x0, ya, x1, yb, B, t);
      if (i === 0) { // daylight from the hole above
        const lg = ctx.createLinearGradient(0, B, 0, B + 160);
        lg.addColorStop(0, 'rgba(255,220,160,.22)'); lg.addColorStop(1, 'rgba(255,220,160,0)');
        ctx.fillStyle = lg; ctx.fillRect(x0, ya, x1 - x0, yb - ya);
      }
      // curved walls of the well: darken the sides
      const wall = scene ? 0 : Math.min(46, Wu * 0.18);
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
        const it = list[Math.floor(hash(i, n, 3) * list.length)];
        D[it](x, y, n + i * 7, t);
      }
      ctx.restore();
    }
    for (let i = Math.max(1, first); i <= last + 1 && i < ZONES.length; i++) {
      const B = B0 + i * ZH;
      if (B + 20 > y0 && B - 20 < y1) stratum(x0, x1, B, t);
    }
  }

  window.WORLD = { ZONES, B0, ZH, yOf, milesOf, zoneAtY, zoneIndexForMiles, draw, hash };
})();
