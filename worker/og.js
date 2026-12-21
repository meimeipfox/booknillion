// Shared falls: bookillion.com/fall?n=3&m=d&h=0012304&mi=1290&p=165
//  · GET /fall      the game itself, with its link-preview tags pointing at this fall's card (Messages, WhatsApp…)
//  · GET /fall.png  the card: the title, seven hearts, the miles and points and where Alice landed
// The card is put together from pieces drawn ahead of time by tools/og-card (worker/og/*), so nothing is drawn here:
// the pieces are pasted into the card and the result written out as a PNG. Every value is checked and bounded, so a
// link can only ever produce a Bookillion card. Cards are cached, so each one is made once.
import META from './og/meta.js';
import CARD_D from './og/card-d.bin';
import CARD_S from './og/card-s.bin';
import CARD_I from './og/card-i.bin';

const ZONES = [[300, 'The Rabbit Hole'], [800, 'The Hall of Doors'], [1400, 'The Pool of Tears'], [2000, 'The Caterpillar\u2019s Wood'],
  [2700, 'The Mad Tea Party'], [3400, 'The Queen\u2019s Garden'], [4000, 'The Court of Hearts'], [Infinity, 'Through the Looking-Glass']];
const zoneOf = (mi) => ZONES.findIndex(([to]) => mi < to);
const fmt = (n) => n.toLocaleString('en-US');

// the fall in a link, checked: → { n, m, h: [tier indexes], mi, p } or null
function readFall(url) {
  const q = url.searchParams, int = (k, max) => { const s = q.get(k); return s && /^\d{1,9}$/.test(s) && +s <= max ? +s : null; };
  const n = int('n', 99999), mi = int('mi', 99999), p = int('p', 99999), m = q.get('m') === 's' ? 's' : 'd', hs = q.get('h') || '';
  const tiers = META.tiers.length;
  if (n === null || mi === null || p === null || !/^\d{1,7}$/.test(hs) || [...hs].some((c) => +c >= tiers)) return null;
  return { n, m, h: [...hs].map(Number), mi, p };
}
const canonical = (f) => `n=${f.n}&m=${f.m}&h=${f.h.join('')}&mi=${f.mi}&p=${f.p}`;

/* ------------------------------------------------------------ the card */
function compose(f) {
  const meta = META[f.m], src = new Uint8Array(f.m === 's' ? CARD_S : CARD_D), W = meta.w, H = meta.h;
  const img = src.slice(768, 768 + W * H);                      // the card without its numbers
  const paste = (row) => {                                       // a row of pieces, centred
    const ps = row.map((k) => meta.pieces[k]).filter(Boolean);
    let x = Math.round((W - ps.reduce((s, p) => s + p[1], 0)) / 2);
    for (const [off, w, h, top] of ps) {
      for (let y = 0; y < h; y++) img.set(src.subarray(off + y * w, off + (y + 1) * w), (top + y) * W + x);
      x += w;
    }
  };
  const digits = (pre, n) => [...fmt(n)].map((c) => pre + c);
  paste(['label', ...[...String(f.n)].map((d) => 'l' + d)]);
  paste(f.h.flatMap((t, i) => (i ? ['hgap', 'h' + t] : ['h' + t])));
  paste([...digits('m', f.mi), 'mTail', 'dot', ...digits('p', f.p), 'pTail']);
  paste(['landed', 'z' + zoneOf(f.mi)]);
  return { img, W, H, palette: src.subarray(0, 768) };
}

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (bytes) => { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
  dv.setUint32(0, data.length); out.set(new TextEncoder().encode(type), 4); out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
async function png({ img, W, H, palette }) {
  const raw = new Uint8Array((W + 1) * H);                      // each row: filter 0, then its palette indexes
  for (let y = 0; y < H; y++) raw.set(img.subarray(y * W, (y + 1) * W), y * (W + 1) + 1);
  const zipped = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W); dv.setUint32(4, H); ihdr[8] = 8; ihdr[9] = 3;   // 8-bit, palette colour
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', palette), chunk('IDAT', zipped), chunk('IEND', new Uint8Array(0))];
  return new Blob(parts, { type: 'image/png' });
}

export async function fallImage({ request, ctx }) {
  const url = new URL(request.url), f = readFall(url);
  if (!f) return new Response('Not found', { status: 404 });
  const key = new Request(`${url.origin}/fall.png?${canonical(f)}`);
  const hit = await caches.default.match(key);
  if (hit) return hit;
  const res = new Response(await png(compose(f)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return res;
}

/* ------------------------------------------------------------ the page */
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export async function fallPage({ request, env }) {
  const url = new URL(request.url), f = readFall(url);
  const page = await env.ASSETS.fetch(new Request(`${url.origin}/`, request));
  if (!f) return page;                                           // a broken link still opens the game
  const zone = ZONES[zoneOf(f.mi)][1];
  const head = f.m === 's' ? `Bookillion #${f.n} \u00b7 Through the Looking-Glass` : `Bookillion #${f.n}`;
  const title = `${head} \u00b7 ${fmt(f.mi)} mi down`;
  const desc = `Alice fell ${fmt(f.mi)} miles (${fmt(f.p)} pts) and landed in ${zone}. Can you fall deeper? Play today\u2019s Bookillion.`;
  const image = `${url.origin}/fall.png?${canonical(f)}`, here = `${url.origin}/fall?${canonical(f)}`;
  const set = (sel, value) => ({ element: (el) => el.setAttribute('content', value) });
  const res = new HTMLRewriter()
    .on('meta[property="og:title"]', set(0, title)).on('meta[name="twitter:title"]', set(0, title))
    .on('meta[property="og:description"]', set(0, desc)).on('meta[name="twitter:description"]', set(0, desc))
    .on('meta[property="og:image"]', set(0, image)).on('meta[name="twitter:image"]', set(0, image))
    .on('meta[property="og:image:alt"]', set(0, `${title}, landed in ${zone}`)).on('meta[name="twitter:image:alt"]', set(0, `${title}, landed in ${zone}`))
    .on('meta[property="og:url"]', set(0, here))
    .on('meta[name="robots"]', set(0, 'noindex, follow'))
    .transform(page);
  const out = new Response(res.body, res);
  out.headers.set('X-Robots-Tag', 'noindex');
  out.headers.set('Cache-Control', 'public, max-age=300');
  return out;
}

/* ------------------------------------------------------------ invite links: bookillion.com/invite?t=TOKEN
 * The game, with a link preview that says who it's from: the normal Bookillion picture with a banner,
 * "NAME sent you a friend request · CLICK TO ACCEPT". Opening it (and signing in) makes you friends (js/account.js). */
const inviteName = async (env, url) => {
  const t = url.searchParams.get('t') || '';
  if (!env.DB || !/^[A-Za-z0-9_-]{10,40}$/.test(t)) return null;
  try {
    const u = await env.DB.prepare('SELECT nickname FROM users WHERE invite_token = ?').bind(t).first();
    return u && /^[A-Za-z0-9_]{3,16}$/.test(u.nickname || '') ? u.nickname : null;
  } catch (e) { return null; }                                  // before migrations/0004_invites.sql
};

function composeInvite(name) {
  const meta = META.i, src = new Uint8Array(CARD_I), W = meta.w, H = meta.h;
  const img = src.slice(768, 768 + W * H);
  const ps = [...name].map((ch) => meta.pieces['n' + ch]).concat([meta.pieces.tail]).filter(Boolean);
  let x = Math.round((W - ps.reduce((s, p) => s + p[1], 0)) / 2);
  for (const [off, w, h, top] of ps) {
    for (let y = 0; y < h; y++) img.set(src.subarray(off + y * w, off + (y + 1) * w), (top + y) * W + x);
    x += w;
  }
  return { img, W, H, palette: src.subarray(0, 768) };
}

export async function inviteImage({ request, env, ctx }) {
  const url = new URL(request.url), name = await inviteName(env, url);
  if (!name) return env.ASSETS.fetch(new Request(`${url.origin}/assets/og-image.png`));   // an old or broken link: the normal picture
  const key = new Request(`${url.origin}/invite.png?n=${name}`);                         // the card depends only on the name
  const hit = await caches.default.match(key);
  if (hit) return hit;
  const res = new Response(await png(composeInvite(name)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return res;
}

export async function invitePage({ request, env }) {
  const url = new URL(request.url), name = await inviteName(env, url);
  const page = await env.ASSETS.fetch(new Request(`${url.origin}/`, request));
  if (!name) return page;                                        // the game still opens, and says if the link no longer works
  const t = url.searchParams.get('t');
  const title = `${name} sent you a friend request on Bookillion`;
  const desc = `Click to accept and fall down the rabbit hole together. Bookillion is the daily trivia game for books, films and pop culture.`;
  const image = `${url.origin}/invite.png?t=${t}`, here = `${url.origin}/invite?t=${t}`;
  const set = (value) => ({ element: (el) => el.setAttribute('content', value) });
  const res = new HTMLRewriter()
    .on('title', { element: (el) => el.setInnerContent(title) })
    .on('meta[property="og:title"]', set(title)).on('meta[name="twitter:title"]', set(title))
    .on('meta[property="og:description"]', set(desc)).on('meta[name="twitter:description"]', set(desc))
    .on('meta[property="og:image"]', set(image)).on('meta[name="twitter:image"]', set(image))
    .on('meta[property="og:image:alt"]', set(`${name} sent you a friend request. Click to accept.`))
    .on('meta[name="twitter:image:alt"]', set(`${name} sent you a friend request. Click to accept.`))
    .on('meta[property="og:url"]', set(here))
    .on('meta[name="robots"]', set('noindex, nofollow'))
    .transform(page);
  const out = new Response(res.body, res);
  out.headers.set('X-Robots-Tag', 'noindex');
  out.headers.set('Cache-Control', 'private, max-age=0');
  return out;
}
