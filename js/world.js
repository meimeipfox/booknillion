/* BOOKNILLION — the world down the rabbit hole.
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
    { name: 'The Queen\u2019s Rose Garden', from: 2700, to: 3400, r: 0.5,  top: '#2c5229', bot: '#1b3519' },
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


  /* ---------------------------------------------------------- textures */
  let TEX = null;
  const patCache = new Map();
  function textures() {
    if (TEX) return TEX;
    const { PX, ramp } = window.PIX;
    const S = 64, rnd = hash;
    // packed earth with shaded pebbles (tiles seamlessly)
    const dirt = new PX(S, S);
    dirt.rect(0, 0, S, S, '#7a3d2d');
    for (let i = 0; i < 70; i++) {
      const x = (rnd(i, 1, 1) * S) | 0, y = (rnd(i, 2, 1) * S) | 0, c = rnd(i, 3, 1) < 0.5 ? '#6c3427' : '#86463a';
      dirt.set(x, y, c);
      if (rnd(i, 4, 1) < 0.25) { dirt.set((x + 1) % S, y, c); dirt.set((x + S - 1) % S, y, c); dirt.set(x, (y + 1) % S, c); dirt.set(x, (y + S - 1) % S, c); }
    }
    const PEB = ramp(['#5a2a1d', '#9a5636', '#c27a4e', '#dc9862', '#f2b97c']);
    const placed = [];
    const wrapD = (a, b) => { const d = Math.abs(a - b); return Math.min(d, S - d); };
    for (let i = 0, n = 0; i < 400 && n < 15; i++) {
      const x = rnd(i, 5, 2) * S, y = rnd(i, 6, 2) * S, rx = 2.5 + rnd(i, 7, 2) * 4.5, ry = 1.8 + rnd(i, 8, 2) * 2.2, rot = rnd(i, 9, 2) * 3.14;
      if (placed.some((q) => Math.hypot(wrapD(q[0], x), wrapD(q[1], y)) < q[2] + rx + 1)) continue;
      placed.push([x, y, rx]); n++;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        dirt.ellipse(x + ox + 1, y + oy + 1.2, rx, ry, '#4a1f17', { rot });
        dirt.ellipse(x + ox, y + oy, rx, ry, PEB, { rot });
      }
    }
    for (let i = 0; i < 4; i++) { // twigs
      const x = rnd(i, 11, 3) * S, y = rnd(i, 12, 3) * S, a = rnd(i, 13, 3) * 3;
      for (let k = 0; k < 6; k++) { dirt.set((x + Math.cos(a) * k + S) % S, (y + Math.sin(a) * k + S) % S, '#a5673f'); dirt.set((x + Math.cos(a) * k + S) % S, (y + Math.sin(a) * k + 1 + S) % S, '#6c3427'); }
    }
    // meadow grass with tufts and daisies
    const grass = new PX(S, S);
    grass.rect(0, 0, S, S, '#62a03b');
    for (let i = 0; i < 90; i++) grass.set((rnd(i, 1, 5) * S) | 0, (rnd(i, 2, 5) * S) | 0, rnd(i, 3, 5) < 0.5 ? '#5a9636' : '#6aa843');
    const TUFTS = [['m...m', '.m.m.', '..D..'], ['m.m.m', '.mDm.', '..D..'], ['l.l', '.l.'], ['d..d', '.dd.', '.D..'], ['m.m', '.D.']];
    const tp = { m: '#4f8c31', D: '#2f5e1f', d: '#3f7a2a', l: '#8cc56a' };
    for (let i = 0; i < 22; i++) {
      const x = (rnd(i, 4, 5) * S) | 0, y = (rnd(i, 5, 5) * S) | 0, m = TUFTS[(rnd(i, 6, 5) * TUFTS.length) | 0];
      for (const ox of [-S, 0]) for (const oy of [-S, 0]) grass.map(m, tp, x + ox, y + oy);
    }
    for (let i = 0; i < 4; i++) {
      const x = 2 + ((rnd(i, 7, 5) * (S - 4)) | 0), y = 2 + ((rnd(i, 8, 5) * (S - 4)) | 0);
      grass.map(['.w.', 'wyw', '.w.'], { w: '#ffffff', y: '#ffd23f' }, x - 1, y - 1);
    }
    TEX = { dirt: dirt.canvas(), grass: grass.canvas() };
    return TEX;
  }
  function pattern(name) {
    const key = name;
    if (!patCache.has(key)) patCache.set(key, ctx.createPattern(textures()[name], 'repeat'));
    return patCache.get(key);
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
  // banded gradient with checkerboard dithering between bands
  function ditherGrad(x0, x1, ya, yb, cols) {
    const h = (yb - ya) / cols.length;
    for (let i = 0; i < cols.length; i++) {
      const y = ya + i * h;
      R(cols[i], x0, Math.floor(y), x1 - x0, Math.ceil(h) + 1);
      if (i < cols.length - 1) { ctx.fillStyle = dither(cols[i], cols[i + 1]); ctx.fillRect(x0, Math.floor(y + h) - 3, x1 - x0, 3); }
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
  function willow(tx, t) {
    // canopy shadow mass
    for (let k = 0; k < 9; k++) R(k % 2 ? '#3d4416' : '#4a4f18', tx - 44 + k * 10, -104 + Math.abs(k - 4) * 2.5, 12, 18);
    // trunk leaning toward the river
    for (let y = -80; y < -8; y++) {
      const f = (-8 - y) / 72, cx = tx + Math.pow(f, 1.6) * 12 - 3, w = 9 - f * 5;
      R('#2e1a0e', cx - w / 2, y, w, 1); R('#5a3a22', cx - w / 2, y, 2, 1); R('#3f2614', cx + w / 2 - 2, y, 2, 1);
    }
    R('#2e1a0e', tx - 11, -11, 16, 3); R('#2e1a0e', tx - 14, -9, 7, 2); R('#2e1a0e', tx + 3, -9, 6, 2);
    // drooping strands, golden where the sun catches them
    const cols = ['#3d4416', '#5d6b1e', '#8a8a24', '#c9a021', '#efbe3a', '#fbe39a'];
    for (let i = 0; i < 82; i++) {
      const sx = tx - 54 + i * 1.4 + hash(i, 1, 9) * 1.2;
      const d = (sx - (tx + 6)) / 56, topY = -104 + d * d * 26 + hash(i, 2, 9) * 4;
      const len = 30 + hash(i, 3, 9) * 30 + Math.abs(d) * 16;
      for (let s = 0; s < len; s += 3) {
        const k = s / len, off = Math.sin(t * 1.3 + i * 0.35) * k * k * 3.5;
        const L = 0.9 + hash(i, s, 4) * 2.3 + d * 1.8 - k * 1.1 + (k < 0.15 ? -0.6 : 0);
        R(cols[Math.max(0, Math.min(5, Math.round(L)))], sx + off, topY + s, 1.4, 3.3);
      }
    }
  }

  function drawSurface(x0, x1, y0, t, Wu) {
    const top = Math.min(y0, -260);
    R('#9ccbe0', x0, top, x1 - x0, -200 - top);
    ditherGrad(x0, x1, -200, -18, ['#9ccbe0', '#b5d8e2', '#cfe2dc', '#e6e6c8', '#f4e2b0', '#f8d696', '#f6c47c']);
    // low golden sun with soft rays
    const sx = x0 + (x1 - x0) * 0.74, sy = -36;
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90); sg.addColorStop(0, 'rgba(255,240,190,.75)'); sg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - 90, sy - 90, 180, 180);
    for (let k = 0; k < 6; k++) {
      const a = 2.0 + k * 0.28 + Math.sin(t * 0.3 + k) * 0.03;
      ctx.fillStyle = `rgba(255,236,180,${(0.07 + 0.03 * Math.sin(t + k)).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - 0.05) * 260, sy + Math.sin(a - 0.05) * 260); ctx.lineTo(sx + Math.cos(a + 0.05) * 260, sy + Math.sin(a + 0.05) * 260); ctx.fill();
    }
    for (let y = -11; y <= 11; y++) { const w = Math.round(Math.sqrt(121 - y * y)); R(Math.abs(y) < 7 && w > 6 ? '#fffdf0' : '#fff2c8', sx - w, sy + y, w * 2, 1); }
    // clouds, warm-lit
    for (let i = 0; i < 6; i++) {
      const w = 22 + hash(i, 1, 2) * 26, span = x1 - x0 + 80;
      const cx = x0 - 40 + ((hash(i, 2, 3) * span + t * (1.5 + i * 0.4)) % span), cy = -190 + hash(i, 3, 4) * 100;
      R('#fffaf0', cx, cy + 4, w, 5); R('#fffaf0', cx + w * 0.15, cy + 1, w * 0.4, 4); R('#fffaf0', cx + w * 0.45, cy - 2, w * 0.3, 6);
      R('#f6d9b0', cx + 2, cy + 8, w - 4, 1.5);
    }
    // hazy hills
    for (let x = Math.floor(x0 / 3) * 3; x < x1; x += 3) { const h = 18 + Math.sin(x * 0.03) * 7 + Math.sin(x * 0.011 + 2) * 9; R('#d9c48c', x, -h - 20, 3, h); }
    for (let x = Math.floor(x0 / 3) * 3; x < x1; x += 3) { const h = 9 + Math.sin(x * 0.05 + 1) * 4 + Math.sin(x * 0.017) * 4; R('#b4b066', x, -h - 20, 3, h); }
    // far bank & golden river
    R('#8f9a44', x0, -24, x1 - x0, 3);
    R('#e3c27c', x0, -21, x1 - x0, 6); R('#d0ae6a', x0, -16, x1 - x0, 1);
    for (let i = Math.floor(x0 / 14); i * 14 < x1; i++) {
      const h = hash(i, 3, 3); A(0.5 + 0.5 * Math.sin(t * 2 + i));
      R(h < 0.5 ? '#fff4c8' : '#f6d48a', i * 14 + ((t * 5 + h * 14) % 14), -20 + (h * 4 | 0), 4, 1); A(1);
    }
    // the meadow
    ctx.fillStyle = pattern('grass'); ctx.fillRect(x0, -15, x1 - x0, 15);
    const lg = ctx.createLinearGradient(0, -15, 0, 0); lg.addColorStop(0, 'rgba(255,210,120,.25)'); lg.addColorStop(1, 'rgba(255,210,120,0)');
    ctx.fillStyle = lg; ctx.fillRect(x0, -15, x1 - x0, 15);
    const tx = x0 + Math.max(40, (x1 - x0) * 0.17);
    willow(tx, t);
    // Alice's sister reading under the willow
    const qx = tx + 8;
    R('#8a6aa8', qx, -15, 10, 8); R('#6e5490', qx + 6, -15, 4, 8); R('#8a6aa8', qx - 2, -9, 15, 3);
    R('#f8d4b0', qx + 2, -21, 5, 5); R('#7a4a2a', qx + 1, -22, 7, 3); R('#7a4a2a', qx + 6, -20, 2, 7);
    R('#a8343f', qx + 7, -14, 5, 4); R('#f7f3ea', qx + 7.5, -13.5, 4, 3);
    // wildflowers in the golden grass
    const FL = ['#e88ad0', '#a35bc4', '#e8473a', '#f2a531', '#ffffff'];
    for (let i = Math.floor(x0 / 6); i * 6 < x1; i++) {
      const h = hash(i, 5, 61), x = i * 6 + h * 4;
      if (Math.abs(x) < 20 || h > 0.6) continue;
      const y = -2 - hash(i, 6, 61) * 11, c = FL[(hash(i, 7, 61) * FL.length) | 0], sw = Math.sin(t * 1.5 + i) * 0.5;
      R('#3f7a2a', x + sw * 0.5, y + 1, 1, 3);
      R(c, x - 1 + sw, y, 3, 1); R(c, x + sw, y - 1, 1, 3); R('#ffd23f', x + sw, y, 1, 1);
      if (h < 0.2) { R(FL[(h * 50 | 0) % 5], x + 3 + sw, y + 2, 2, 2); }
    }
    // rabbit hole mouth
    R('#4a2a1a', -16, -3, 32, 3); R('#120806', -12, -2, 24, 2);
    R('#3f7a2a', -19, -4, 4, 1.5); R('#3f7a2a', 15, -4, 4, 1.5);
  }

  function drawTunnel(x0, x1, t) {
    ctx.fillStyle = pattern('dirt'); ctx.fillRect(x0, 0, x1 - x0, B0);
    const g = ctx.createLinearGradient(0, 0, 0, B0); g.addColorStop(0, 'rgba(20,6,2,0)'); g.addColorStop(1, 'rgba(20,6,2,.45)');
    ctx.fillStyle = g; ctx.fillRect(x0, 0, x1 - x0, B0);
    // grass lip with tufts
    R('#4f8c31', x0, 0, x1 - x0, 3); R('#2f5e1f', x0, 3, x1 - x0, 1);
    for (let i = Math.floor(x0 / 3); i * 3 < x1; i++) { const h = hash(i, 8, 71); if (h < 0.45) R(h < 0.2 ? '#2f5e1f' : '#4f8c31', i * 3, 4, 1, 1 + h * 6); }
    // the shaft, opening out into the well
    for (let y = 0; y < B0; y += 1) {
      const f = Math.max(0, (y - 30) / (B0 - 30)), w = 12 + Math.pow(f, 2.2) * 90;
      R('#5a2a1d', -w - 1.5, y, 1.5, 1.05); R('#5a2a1d', w, y, 1.5, 1.05);
      R('#140906', -w, y, w * 2, 1.05);
    }
    for (let i = 0; i < 9; i++) { // roots dangling into the hole
      const x = -11 + hash(i, 1, 81) * 22, len = 6 + hash(i, 2, 81) * 18;
      for (let k = 0; k < len; k += 2) R('#4a2616', x + Math.sin(t + i + k * 0.2) * 1, k, 1, 2);
    }
  }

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
      PAT[i](x0, ya, x1, yb, B, t);
      if (i === 0) { // daylight from the hole above
        const lg = ctx.createLinearGradient(0, B, 0, B + 160);
        lg.addColorStop(0, 'rgba(255,220,160,.22)'); lg.addColorStop(1, 'rgba(255,220,160,0)');
        ctx.fillStyle = lg; ctx.fillRect(x0, ya, x1 - x0, yb - ya);
      }
      // curved walls of the well: darken the sides
      const wall = Math.min(46, Wu * 0.18);
      let wg = ctx.createLinearGradient(x0, 0, x0 + wall, 0);
      wg.addColorStop(0, 'rgba(0,0,0,.55)'); wg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wg; ctx.fillRect(x0, ya, wall, yb - ya);
      wg = ctx.createLinearGradient(x1, 0, x1 - wall, 0);
      wg.addColorStop(0, 'rgba(0,0,0,.55)'); wg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wg; ctx.fillRect(x1 - wall, ya, wall, yb - ya);
      // decor in slots
      const SL = 40, list = DECOR[i];
      const half = Wu / 2;
      for (let n = Math.floor((ya - B) / SL) - 2; n * SL + B < yb + 10; n++) {
        if (n < 0) continue;
        const side = hash(i, n, 1) < 0.5 ? -1 : 1;
        const inner = Math.min(46, half * 0.45);
        const x = side * (inner + hash(i, n, 2) * Math.max(4, half - inner - 22));
        const y = B + n * SL + hash(i, n, 4) * 14;
        const it = list[Math.floor(hash(i, n, 3) * list.length)];
        D[it](x, y, n + i * 7, t);
      }
      // seam between zones
      if (ya <= B + 4 && i > 0) { R('rgba(0,0,0,.35)', x0, B, x1 - x0, 3); R('rgba(255,255,255,.06)', x0, B + 3, x1 - x0, 1); }
      ctx.restore();
    }
  }

  window.WORLD = { ZONES, B0, ZH, yOf, milesOf, zoneAtY, zoneIndexForMiles, draw, hash };
})();
