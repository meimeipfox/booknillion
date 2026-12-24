// The Bookillion Worker. Static files (the game and its pages) are served straight from the site's assets;
// /api requests come here: the Sequel Pack purchase, the Tebex webhook, and accounts / leaderboards / friends.
import { onRequestPost as sequelCheckout } from './sequel-checkout.js';
import { onRequestGet as sequelStatus } from './sequel-status.js';
import { onRequestPost as tebexWebhook } from './tebex-webhook.js';
import { json, fail, HttpError } from './http.js';
import { googleSignIn, devSignIn, signOut } from './auth.js';
import { me, setNickname, submitResult, importResults, deleteAccount } from './account.js';
import { buyHint, hintQuote, buyOutfit } from './books.js';
import { board, friends, addFriend, acceptFriend, removeFriend, joinInvite, resetInvite } from './social.js';
import { onLookup } from './lookup.js';
import { checkout as booksCheckout, status as booksStatus } from './book-packs.js';
import { played } from './plays.js';
import { fallPage, fallImage, invitePage, inviteImage } from './og.js';

// public settings the page needs (the Google client id isn't a secret)
const config = ({ env }) => json({ googleClientId: env.GOOGLE_CLIENT_ID || null, accounts: !!env.DB });

const ROUTES = {
  'POST /api/sequel/checkout': sequelCheckout,
  'GET /api/sequel/status': sequelStatus,
  'POST /api/tebex/webhook': tebexWebhook,
  'POST /api/played': played,
  'POST /api/books/checkout': booksCheckout,
  'GET /api/books/status': booksStatus,
  'GET /api/config': config,
  'GET /api/now': () => json({ now: Date.now() }),   // the game takes the day from this, not the device's clock
  'POST /api/auth/google': googleSignIn,
  'POST /api/auth/dev': devSignIn,
  'POST /api/auth/logout': signOut,
  'GET /api/me': me,
  'POST /api/me/nickname': setNickname,
  'POST /api/me/delete': deleteAccount,
  'POST /api/results': submitResult,
  'POST /api/results/import': importResults,
  'POST /api/hint': buyHint,
  'GET /api/hint/quote': hintQuote,
  'POST /api/outfits/buy': buyOutfit,
  'GET /api/lookup': onLookup,
  'GET /api/board': board,
  'GET /api/friends': friends,
  'POST /api/friends/add': addFriend,
  'POST /api/friends/accept': acceptFriend,
  'POST /api/friends/remove': removeFriend,
  'POST /api/friends/invite': joinInvite,
  'POST /api/friends/invite/reset': resetInvite,
  // a shared fall: the game with a link preview of the result (worker/og.js)
  'GET /fall': fallPage,
  'GET /fall.png': fallImage,
  'GET /ads.txt': adsTxt,
  'HEAD /ads.txt': adsTxt,
  // an invite link: the game with a "NAME sent you a friend request" preview (worker/og.js)
  'GET /invite': invitePage,
  'GET /invite.png': inviteImage,
};
// ads.txt is managed by Ezoic (Ads.txt Manager), which includes our AdSense line: send buyers there.
function adsTxt() { return Response.redirect('https://srv.adstxtmanager.com/19390/bookillion.com', 301); }

const NEEDS_DB = /^\/api\/(auth|me|results|hint|outfits|board|friends)\b/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const handler = ROUTES[`${request.method} ${url.pathname}`];
    if (handler) {
      if (NEEDS_DB.test(url.pathname) && !env.DB) return fail('not_configured', 503);
      try {
        return await handler({ request, env, ctx });
      } catch (e) {
        if (e instanceof HttpError) return fail(e.code, e.status);
        console.error('api error', url.pathname, e && e.stack || e);
        return fail('server_error', 500);
      }
    }
    if (url.pathname.startsWith('/api/')) return fail('not_found', 404);
    return env.ASSETS.fetch(request);
  },
};
