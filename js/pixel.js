/* BOOKNILLION — tiny pixel-art engine.
 * Draw into an integer pixel buffer with shaded shapes, then give every
 * layer a "sel-out" outline (a darker version of the colour it borders),
 * the way hand-made pixel art is usually outlined.
 */
(function () {
  const cache = new Map();
  function hex(h) {
    if (typeof h === 'number') return h;
    let c = cache.get(h);
    if (c !== undefined) return c;
    let s = h.replace('#', '');
    if (s.length === 3) s = s.split('').map((x) => x + x).join('');
    const n = parseInt(s, 16);
    c = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
    cache.set(h, c);
    return c;
  }
  const rgbOf = (c) => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255];
  const pack = (r, g, b) => ((255 << 24) | (Math.max(0, Math.min(255, b | 0)) << 16) | (Math.max(0, Math.min(255, g | 0)) << 8) | Math.max(0, Math.min(255, r | 0))) >>> 0;
  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function fromHsl(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
    if (!s) return pack(l * 255, l * 255, l * 255);
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return pack(f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255);
  }
  const toward = (h, target, amt) => { let d = ((target - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), amt); };

  // 5-step hue-shifted ramp: [deep shadow, shadow, base, light, highlight]
  function ramp(base) {
    if (Array.isArray(base)) return base.map(hex);
    let [h, s, l] = toHsl(...rgbOf(hex(base)));
    if (s < 0.08) { h = 225; }
    return [
      fromHsl(toward(h, 255, 24), Math.max(s, 0.18) + 0.05, l - 0.3),
      fromHsl(toward(h, 255, 12), Math.max(s, 0.12), l - 0.15),
      hex(base),
      fromHsl(toward(h, 55, 8), s, l + 0.1),
      fromHsl(toward(h, 55, 16), s - 0.05, l + 0.2),
    ];
  }
  function darken(c, f) { const [r, g, b] = rgbOf(c); return pack(r * f + 12 * (1 - f), g * f + 4 * (1 - f), b * f + 22 * (1 - f)); }

  class PX {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = hex(c); }
    get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return this.d[y * this.w + x]; }
    rect(x, y, w, h, c) { c = hex(c); for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) this.set(i, j, c); }
    // shaded ellipse; shades: ramp array or one colour; rot in radians
    ellipse(cx, cy, rx, ry, shades, o) {
      o = o || {};
      const R = Array.isArray(shades) ? shades : [hex(shades)];
      const rot = o.rot || 0, cs = Math.cos(rot), sn = Math.sin(rot);
      const lx = o.lx != null ? o.lx : -0.55, ly = o.ly != null ? o.ly : -0.8;
      const m = Math.ceil(Math.max(rx, ry)) + 1;
      for (let y = Math.floor(cy - m); y <= Math.ceil(cy + m); y++) {
        if (o.clipY != null && y > o.clipY) continue;
        for (let x = Math.floor(cx - m); x <= Math.ceil(cx + m); x++) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
          const ex = dx * cs + dy * sn, ey = -dx * sn + dy * cs;
          const u = ex / rx, v = ey / ry, q = u * u + v * v;
          if (q > 1) continue;
          let c;
          if (R.length < 5) c = R[0];
          else {
            const nz = Math.sqrt(1 - q);
            const I = -(u * lx + v * ly) * 0.55 + nz * 0.55 - 0.2 + (o.bias || 0);
            c = R[I > 0.72 ? 4 : I > 0.32 ? 3 : I > -0.08 ? 2 : I > -0.42 ? 1 : 0];
          }
          this.set(x, y, c);
        }
      }
    }
    // thick line made of square stamps
    line(x0, y0, x1, y1, c, w) {
      w = w || 1; c = hex(c);
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
        this.rect(Math.round(x - (w - 1) / 2), Math.round(y - (w - 1) / 2), w, w, c);
      }
    }
    poly(pts, c) {
      c = hex(c);
      let y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        const xs = [], yy = y + 0.5;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, c);
      }
    }
    // stamp a character map; '.' is transparent
    map(rows, pal, ox, oy) {
      for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
        const ch = rows[j][i]; if (ch === '.' || ch === ' ') continue;
        if (pal[ch] != null) this.set(ox + i, oy + j, pal[ch]);
      }
    }
    // sel-out: every empty pixel touching a filled one becomes a darker copy of it
    outline(f, fixed) {
      f = f || 0.42;
      const { w, h, d } = this, out = new Uint32Array(d);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (d[y * w + x]) continue;
        const n = (x > 0 && d[y * w + x - 1]) || (x < w - 1 && d[y * w + x + 1]) || (y > 0 && d[(y - 1) * w + x]) || (y < h - 1 && d[(y + 1) * w + x]);
        if (n) out[y * w + x] = fixed ? hex(fixed) : darken(n, f);
      }
      this.d = out;
      return this;
    }
    over(o, ox, oy) {
      ox = ox || 0; oy = oy || 0;
      for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const c = o.d[y * o.w + x]; if (c) { const X = x + ox, Y = y + oy; if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = c; } }
      return this;
    }
    canvas(cv) {
      cv = cv || document.createElement('canvas');
      if (cv.width !== this.w || cv.height !== this.h) { cv.width = this.w; cv.height = this.h; }
      const c = cv.getContext('2d'), img = c.createImageData(this.w, this.h);
      new Uint32Array(img.data.buffer).set(this.d);
      c.putImageData(img, 0, 0);
      return cv;
    }
  }

  window.PIX = { PX, hex, ramp, darken, rgbOf, pack };
})();
