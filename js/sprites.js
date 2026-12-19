/* BOOKNILLION — characters & creatures, drawn procedurally with PIX. */
(function () {
  const { PX, ramp, hex } = window.PIX;

  /* ================================================================ palettes */
  const HAIR = ramp(['#a3621c', '#d39a2a', '#f2c443', '#f9dc6e', '#fff2b0']);
  const SKIN = ramp(['#c97b66', '#eaa98a', '#ffd9bd', '#ffe7d2', '#fff3e8']);
  const DRESS = ramp(['#1d4f9e', '#2c6fc9', '#3f8fe6', '#6fb3f5', '#a8d6ff']);
  const SLEEVE = ramp(['#2c6fc9', '#3f8fe6', '#6fb3f5', '#9fd0ff', '#d0ecff']);
  const APRON = ramp(['#8d9ab8', '#c2cde2', '#eef2f8', '#ffffff', '#ffffff']);
  const STOCK = ramp(['#9aa3bf', '#cdd4e6', '#f2f4fa', '#ffffff', '#ffffff']);
  const SHOE = ramp(['#120f1c', '#1d1a2c', '#2b2740', '#4a4566', '#8a86a8']);
  const CANOPY_A = ramp(['#7d1d34', '#b02e48', '#dd4a62', '#f2788a', '#ffb0bb']);
  const CANOPY_B = ramp(['#b89a8e', '#e5d2c6', '#fbeee4', '#fff8f2', '#ffffff']);
  const GOLD = ramp(['#8a5a14', '#c8901e', '#f1c34a', '#fbe07c', '#fff6c8']);

  const FACE = {
    k: '#2a2140', b: '#2f6fd0', d: '#1c3a7a', l: '#8ccfff', w: '#ffffff', y: '#ffd54a',
    t: '#a8e4ff', m: '#a8434f', r: '#d65a6a', p: '#f29aa4', h: '#9a5f1c',
  };
  // eye maps (top-left anchored), per expression
  const EYES = {
    calm:      ['.kk', 'kwb', 'bbd', '.ll'],
    blink:     ['...', '...', 'kkk', '...'],
    happy:     ['...', '.k.', 'k.k', '...'],
    surprised: ['kkk', 'wbb', 'bdb', 'lll'],
    sleepy:    ['...', '...', 'kkk', '.l.'],
    ecstatic:  ['.y.', 'ywy', '.y.', '...'],
    worried:   ['.kk', 'kwb', 'bbd', '.ll'],
    sad:       ['.kk', 'kwb', 'bbd', '.ll', 't..'],
    curious:   ['.kk', 'kbw', 'bbd', '.ll'],
    thinking:  ['...', 'kkk', 'bwd', '.l.'],
  };
  const BROWS = {
    worried:   [['..h', 'hh.'], ['h..', '.hh']],
    sad:       [['..h', 'hh.'], ['h..', '.hh']],
    surprised: [['hhh'], ['hhh']],
    thinking:  [['hh.', '..h'], ['.hh', 'h..']],
    curious:   [['...', 'hhh'], ['hhh', '...']],
  };
  const MOUTH = {
    calm: ['m..m', '.mm.'],
    happy: ['mmmm', 'mrrm', '.pp.'],
    ecstatic: ['mmmmm', 'mrrrm', '.rpr.'],
    surprised: ['.m.', 'mrm', '.m.'],
    worried: ['.mm.', 'm..m'],
    sad: ['.mm.', 'm..m'],
    sleepy: ['.m.'],
    thinking: ['mmm'],
    curious: ['..m', 'mm.'],
  };

  /* ================================================================ Alice */
  // o: { expr, blink, wind (0..1 air from below), t, armL (rad), armLLen, legs: 'stand'|'walk'|'dangle', phase,
  //      parasol: { inv (-1..1), open (0..1) } | null, crown }
  const AW = 64, AH = 104;
  const aliceCanvas = document.createElement('canvas');
  function renderAlice(o) {
    const w = Math.max(0, Math.min(1, o.wind || 0)), t = o.t || 0;
    const hx = 32, hy = 44;
    const L = () => new PX(AW, AH);
    const back = L(), legs = L(), skirt = L(), arms = L(), body = L(), head = L(), front = L(), bow = L(), para = L();

    /* ---- parasol (behind everything) */
    const sh = [hx + 7, hy + 10];                     // right shoulder
    const aR = -1.32 + Math.sin(t * 1.1) * 0.05 - (o.parasol && o.parasol.inv < 0 ? 0.15 : 0);
    const hand = [sh[0] + Math.cos(aR) * 10, sh[1] + Math.sin(aR) * 10];
    if (o.parasol) {
      const inv = o.parasol.inv, open = o.parasol.open == null ? 1 : o.parasol.open;
      const apex = [hand[0] + 2, hand[1] - 22];
      const rx = (8 + 9 * open) * (inv < 0 ? 0.88 : 1), ry = 10 * inv * open;
      // shaft + crook handle
      para.line(hand[0] + 1, hand[1] + 4, apex[0], apex[1], '#6b3f24', 1);
      para.set(hand[0], hand[1] + 5, '#6b3f24'); para.set(hand[0] - 1, hand[1] + 4, '#6b3f24');
      if (Math.abs(ry) < 1.2) {
        para.rect(apex[0] - rx, apex[1], rx * 2, 2, CANOPY_A[2]);
      } else {
        for (let x = -Math.floor(rx); x <= Math.floor(rx); x++) {
          const f = Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
          const yd = apex[1] + ry * (1 - f), rim = apex[1] + ry;
          const seg = Math.floor(((x + rx) / (2 * rx)) * 6);
          const R = seg % 2 ? CANOPY_B : CANOPY_A;
          const a = Math.min(yd, rim), b = Math.max(yd, rim);
          for (let y = Math.floor(a); y <= Math.ceil(b); y++) {
            const k = (y - a) / Math.max(1, b - a);              // 0 at top
            let s = inv > 0 ? (k < 0.25 ? 3 : k < 0.7 ? 2 : 1) : (k < 0.4 ? 1 : 2);
            if (x > rx * 0.45) s = Math.max(0, s - 1);
            if (x < -rx * 0.55 && inv > 0 && k < 0.5) s = 4;
            para.set(apex[0] + x, y, R[s]);
          }
          // scalloped rim
          if ((x + 40) % 3 === 0) para.set(apex[0] + x, rim + (inv > 0 ? 1 : -1), R[1]);
        }
        para.rect(apex[0] - 0.5, apex[1] - (inv > 0 ? 3 : -1), 1, 2, GOLD[2]);
      }
      para.outline(0.4);
    }

    /* ---- back hair: strands that react to the wind */
    back.ellipse(hx, hy - 1, 9.5, 9, HAIR);
    const N = 14;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1) - 0.5;
      let x = hx + f * 17, y = hy - 3 + Math.abs(f) * 7;
      const rest = Math.PI / 2 - f * 0.55;
      const up = f < 0 ? Math.PI * 1.5 + f * 1.5 : -Math.PI / 2 + f * 1.5;
      let a = rest + (up - rest) * w + Math.sin(t * 1.7 + i) * 0.04;
      const len = 23 - w * 5 + (i % 3) * 2;
      for (let s = 0; s < len; s++) {
        a += Math.sin(t * 11 + i * 0.8 + s * 0.35) * 0.05 * w + (f < 0 ? 0.012 : -0.012) * (1 - w);
        x += Math.cos(a); y += Math.sin(a);
        const sz = s > len - 4 ? 2 : 3;
        const c = s > len - 3 ? HAIR[1] : (i + (s >> 3)) % 3 === 0 ? HAIR[3] : HAIR[2];
        back.rect(Math.round(x - 1), Math.round(y - 1), sz, sz, c);
      }
    }
    back.outline(0.45);

    /* ---- legs */
    const hemY = hy + 31 - Math.round(w * 6);
    const legA = (k) => {
      if (o.legs === 'stand') return Math.PI / 2;
      if (o.legs === 'walk') return Math.PI / 2 + Math.sin((o.phase || 0) + k * Math.PI) * 0.45;
      const spread = (k ? -1 : 1) * 0.22 * w;
      return Math.PI / 2 + spread + Math.sin(t * (2 + w * 14) + k * Math.PI) * (0.08 + 0.42 * w);
    };
    for (let k = 0; k < 2; k++) {
      const x0 = hx + (k ? 3 : -3), y0 = hemY - 3, a = legA(k);
      const x1 = x0 + Math.cos(a) * 11, y1 = y0 + Math.sin(a) * 11;
      legs.line(x0, y0, x1, y1, STOCK[2], 3);
      legs.line(x0 + 1, y0, x1 + 1, y1, STOCK[1], 1);
      const fx = Math.round(x1), fy = Math.round(y1);
      legs.rect(fx - 2, fy, 5, 2, SHOE[2]); legs.rect(fx - 2, fy + 1, 5, 1, SHOE[1]);
      legs.set(fx - 1, fy, SHOE[4]);
    }
    legs.outline(0.45);

    /* ---- skirt with apron, billowing in the wind */
    const waist = hy + 17;
    for (let y = waist; y <= hemY + 2; y++) {
      const p = (y - waist) / (hemY - waist);
      const half = 5.5 + (8 + w * 7) * Math.pow(Math.min(1, p), 0.72);
      for (let x = Math.round(hx - half); x <= Math.round(hx + half); x++) {
        const wave = Math.round(Math.sin(t * (3 + w * 12) + x * 0.55) * (0.6 + w * 1.6));
        const hem = hemY + wave + ((x & 1) && w > 0.2 ? 1 : 0);
        if (y > hem) continue;
        const rel = (x - hx) / half;
        let c;
        if (Math.abs(rel) < 0.48 && y < hem - 2 && y > waist) {
          c = APRON[rel > 0.25 ? 1 : rel < -0.3 ? 3 : 2];
          if (y === hem - 3) c = APRON[1];
        } else {
          c = DRESS[rel < -0.6 ? 3 : rel > 0.55 ? 1 : 2];
          if ((x - hx + 40) % 5 === 0 && p > 0.2) c = DRESS[rel > 0 ? 0 : 1];
        }
        if (y >= hem - 1 && w > 0.15) c = APRON[(x & 1) ? 2 : 3]; // petticoat lace
        skirt.set(x, y, c);
      }
    }
    skirt.outline(0.45);

    /* ---- arms */
    const shL = [hx - 7, hy + 10];
    const aL = o.armL != null ? o.armL : 1.95, lenL = o.armLLen || 10;
    const handL = [shL[0] + Math.cos(aL) * lenL, shL[1] + Math.sin(aL) * lenL];
    arms.line(shL[0], shL[1], handL[0], handL[1], SKIN[2], 2);
    arms.rect(Math.round(handL[0] - 1), Math.round(handL[1] - 1), 3, 3, SKIN[3]);
    arms.line(sh[0], sh[1], hand[0], hand[1], SKIN[2], 2);
    arms.rect(Math.round(hand[0] - 1), Math.round(hand[1] - 1), 3, 3, SKIN[3]);
    arms.outline(0.45);

    /* ---- bodice, collar, sleeves */
    body.rect(hx - 1, hy + 7, 3, 2, SKIN[1]);
    for (let y = hy + 8; y < waist + 1; y++) for (let x = hx - 5; x <= hx + 5; x++) body.set(x, y, DRESS[x < hx - 2 ? 3 : x > hx + 2 ? 1 : 2]);
    body.rect(hx - 3, hy + 10, 7, 8, APRON[2]); body.rect(hx + 2, hy + 10, 2, 8, APRON[1]);
    body.rect(hx - 3, hy + 8, 7, 2, APRON[3]);
    body.rect(hx - 1, hy + 9, 3, 2, DRESS[2]); body.set(hx - 2, hy + 9, DRESS[3]); body.set(hx + 2, hy + 9, DRESS[1]);
    body.ellipse(hx - 6, hy + 10, 3.3, 2.8, SLEEVE);
    body.ellipse(hx + 6, hy + 10, 3.3, 2.8, SLEEVE);
    body.outline(0.45);

    /* ---- head */
    head.ellipse(hx, hy + 1, 7.4, 7.2, SKIN, { bias: 0.25 });
    head.outline(0.5);

    /* ---- bangs & side locks */
    front.ellipse(hx, hy - 3, 8.6, 6.8, HAIR, { clipY: hy - 4 });
    const fringe = [[-7, 4], [-4, 2], [-1, 3], [2, 2], [5, 3], [7, 5]];
    for (const [fx, fl] of fringe) for (let k = 0; k < fl; k++) front.rect(hx + fx - 1 + (k > 1 ? (fx < 0 ? 1 : 0) : 0), hy - 4 + k, k > 1 ? 1 : 3, 1, HAIR[k > 1 ? 1 : 2]);
    for (const side of [-1, 1]) {
      let x = hx + side * 7.5, y = hy - 2, a = Math.PI / 2 - side * 0.12;
      const up = side < 0 ? Math.PI * 1.35 : -Math.PI * 0.35;
      a = a + (up - a) * w * 0.85;
      for (let s = 0; s < 12 - w * 4; s++) {
        a += Math.sin(t * 9 + s * 0.4 + side) * 0.04 * w;
        x += Math.cos(a); y += Math.sin(a);
        front.rect(Math.round(x - 1), Math.round(y), 2, 1, s > 8 ? HAIR[1] : HAIR[2]);
      }
    }
    for (let x = -5; x <= 1; x++) front.set(hx + x, hy - 7 + (Math.abs(x + 2) > 2 ? 1 : 0), HAIR[4]); // shine
    front.outline(0.45);

    /* ---- bow or crown */
    if (o.crown) {
      bow.rect(hx - 5, hy - 10, 11, 3, GOLD[2]);
      for (const cx of [-5, -1, 3]) { bow.rect(hx + cx, hy - 13, 3, 3, GOLD[3]); bow.set(hx + cx + 1, hy - 14, GOLD[4]); }
      bow.set(hx, hy - 9, '#d9293f'); bow.set(hx - 3, hy - 9, '#2f78aa'); bow.set(hx + 3, hy - 9, '#2f78aa');
    } else {
      const by = hy - 10 + Math.round(Math.sin(t * 2) * 0.4);
      bow.ellipse(hx + 1, by, 2, 1.6, DRESS); bow.ellipse(hx + 5, by, 2, 1.6, DRESS);
      bow.rect(hx + 2, by - 1, 2, 2, DRESS[1]);
    }
    bow.outline(0.45);

    /* ---- composite */
    const out = L();
    out.over(para).over(back).over(legs).over(skirt).over(arms).over(body).over(head).over(front).over(bow);

    if (!o.crown) for (let x = -7; x <= 4; x++) out.set(hx + x, hy - 6 - Math.round(Math.sqrt(Math.max(0, 1 - (x / 9) ** 2)) * 3), DRESS[x < -2 ? 3 : 2]);

    /* ---- face */
    const ex = o.blink && !['happy', 'sleepy', 'ecstatic'].includes(o.expr) ? 'blink' : o.expr || 'calm';
    const E = EYES[ex] || EYES.calm;
        out.map(E, FACE, hx - 6, hy);
    out.map(E, FACE, hx + 3, hy);
    const B = BROWS[o.expr];
    if (B) { out.map(B[0], FACE, hx - 6, hy - 3 - (o.expr === 'surprised' ? 1 : 0)); out.map(B[1], FACE, hx + 3, hy - 3 - (o.expr === 'surprised' ? 1 : 0)); }
    const M = MOUTH[o.expr] || MOUTH.calm;
    out.map(M, FACE, hx - Math.floor(M[0].length / 2), hy + 6);
    const blush = ['happy', 'ecstatic', 'surprised'].includes(o.expr) ? 3 : 2;
    out.rect(hx - 7, hy + 4, blush, 1, '#f6a1a8'); out.rect(hx + 6 - (blush - 2), hy + 4, blush, 1, '#f6a1a8');

    out.canvas(aliceCanvas);
    return { canvas: aliceCanvas, pivotX: hx, pivotY: hy + 18, feetY: hemY + 10, hand };
  }

  /* ================================================================ White Rabbit */
  function makeRabbit() {
    const WHITE = ramp(['#8f93b0', '#c8cbe0', '#f3f3f8', '#ffffff', '#ffffff']);
    const PINK = ramp('#f2a0b4');
    const RED = ramp(['#6e1424', '#a3253a', '#d33e55', '#ec6b7e', '#ffa3b0']);
    const g = new PX(36, 50), body = new PX(36, 50), head = new PX(36, 50), ears = new PX(36, 50), extra = new PX(36, 50);
    ears.ellipse(13, 10, 2.6, 9, WHITE, { rot: -0.25 }); ears.ellipse(20, 9, 2.6, 9, WHITE, { rot: 0.18 });
    ears.ellipse(13.3, 11, 1, 6, PINK[2], { rot: -0.25 }); ears.ellipse(19.8, 10, 1, 6, PINK[2], { rot: 0.18 });
    ears.outline(0.45);
    body.ellipse(9, 37, 3.4, 3.4, WHITE); // tail
    body.ellipse(16, 34, 7.5, 9, WHITE);
    body.ellipse(12, 45, 4.5, 2.5, WHITE); body.ellipse(21, 45, 4.5, 2.5, WHITE);
    body.outline(0.45);
    extra.ellipse(18, 33, 5.2, 6.5, RED); // waistcoat
    extra.rect(18, 28, 2, 11, '#f3f3f8'); extra.set(19, 31, GOLD[3]); extra.set(19, 35, GOLD[3]);
    extra.ellipse(24, 31, 2.2, 3.6, WHITE, { rot: -0.6 });   // paw
    extra.ellipse(28, 30, 3.4, 3.4, GOLD);                    // pocket watch
    extra.ellipse(28, 30, 2, 2, '#fffbe8'); extra.set(28, 29, '#2a1a24'); extra.set(29, 30, '#2a1a24');
    extra.line(25, 31, 19, 34, GOLD[1], 1);
    extra.outline(0.45);
    head.ellipse(18, 21, 6.8, 6.2, WHITE, { bias: 0.15 });
    head.ellipse(23, 23, 3, 2.4, WHITE);
    head.outline(0.45);
    g.over(ears).over(body).over(extra).over(head);
    g.rect(20, 19, 2, 3, '#d13c5c'); g.set(20, 19, '#ffffff');      // eye
    g.set(26, 22, '#f2788a'); g.set(25, 23, '#f2788a');               // nose
    g.set(17, 23, '#f6b8c4'); g.set(16, 23, '#f6b8c4');               // cheek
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
    AW, AH,
    renderAlice,
    build() {
      this.rabbit = makeRabbit();
      this.tiers = {
        dormouse: dormouse().canvas(), card: card().canvas(), hare: hare().canvas(), caterpillar: caterpillar(0).canvas(),
        hatter: hatter().canvas(), cheshire: cheshire().canvas(), jabberwock: jabberwock().canvas(),
        booknillion: crown().canvas(), timeout: watch().canvas(),
      };
      this.caterpillarFrames = [0, 0.3, 0.6, 0.9, 1.2, 1.5].map((t) => caterpillar(t).canvas());
      // a still, crowned Alice for the Looking-Glass
      const q = renderAlice({ expr: 'ecstatic', crown: true, wind: 0, t: 0, legs: 'stand', armL: -2.2, parasol: null });
      const c = document.createElement('canvas'); c.width = AW; c.height = AH; c.getContext('2d').drawImage(q.canvas, 0, 0);
      this.aliceQueen = c;
    },
  };
})();
