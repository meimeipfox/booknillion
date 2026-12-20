// The Bookillion Worker. Static files (the game and its pages) are served straight from the site's assets;
// only requests that don't match a file reach this script, which handles the three /api routes below.
import { onRequestPost as sequelCheckout } from './sequel-checkout.js';
import { onRequestGet as sequelStatus } from './sequel-status.js';
import { onRequestPost as tebexWebhook } from './tebex-webhook.js';

const ROUTES = {
  'POST /api/sequel/checkout': sequelCheckout,
  'GET /api/sequel/status': sequelStatus,
  'POST /api/tebex/webhook': tebexWebhook,
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const handler = ROUTES[`${request.method} ${url.pathname}`];
    if (handler) return handler({ request, env, ctx });
    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    }
    return env.ASSETS.fetch(request);
  },
};
