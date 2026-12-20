// POST /api/tebex/webhook  — Tebex webhook endpoint (Developers → Webhooks → Endpoints in the Tebex panel).
// Tebex asks for a validated endpoint when a package has no deliverable. The game itself unlocks the Sequel Pack by
// asking Tebex whether the basket was paid (functions/api/sequel/status.js), so this endpoint only has to:
//   • accept requests from Tebex's published IP addresses,
//   • check the X-Signature header with the endpoint's secret (Cloudflare secret TEBEX_WEBHOOK_SECRET),
//   • answer the validation.webhook handshake with the same id,
//   • acknowledge every other event (payment.completed, refunds, disputes…) with 200 so Tebex doesn't retry.
// Docs: https://docs.tebex.io/developers/webhooks/overview
const TEBEX_IPS = ['18.209.80.3', '54.87.231.232'];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Tebex: SHA-256 hash the raw JSON body (hex), then HMAC-SHA256 that hash with the webhook secret (hex).
async function signature(raw, secret) {
  const enc = new TextEncoder();
  const bodyHash = hex(await crypto.subtle.digest('SHA-256', enc.encode(raw)));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(bodyHash)));
}

function sameText(a, b) {                       // constant-time compare
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function onRequestPost({ request, env }) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!TEBEX_IPS.includes(ip)) return new Response('Not found', { status: 404 });

  const raw = await request.text();
  let event;
  try { event = JSON.parse(raw); } catch (e) { return json({ error: 'bad_json' }, 400); }

  const secret = env.TEBEX_WEBHOOK_SECRET;
  if (secret) {
    const sig = request.headers.get('X-Signature') || '';
    if (!sameText(sig.toLowerCase(), await signature(raw, secret))) return json({ error: 'bad_signature' }, 401);
  } else if (event.type !== 'validation.webhook') {
    // not set up yet: only the (harmless) validation handshake is answered
    return json({ error: 'not_configured' }, 503);
  }

  if (event.type === 'validation.webhook') return json({ id: event.id });
  return json({ received: true, type: event.type || null });
}
