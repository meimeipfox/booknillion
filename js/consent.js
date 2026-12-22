// Cookie consent for Google Analytics (Google Consent Mode v2).
// The defaults are set in each page's <head> before the Google tag loads: denied in the EEA, UK and Switzerland,
// granted elsewhere. Where Ezoic's consent message runs (the UK, the EU and nearby), its answer decides Google
// Analytics too, read through the standard TCF API, so players are asked once. If Ezoic's message hasn't loaded
// after a few seconds, our own banner asks instead, as before.
// Anything with [data-consent-open] reopens the choice (Ezoic's message, or our banner) at any time.
(function () {
  var KEY = 'bookillion.consent';
  var gtag = window.gtag || function () { (window.dataLayer = window.dataLayer || []).push(arguments); };

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  // Show the banner to players whose clock says Europe (Google's own region check enforces the defaults by IP).
  function inEurope() {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      return /^Europe\//.test(tz) ||
        /^(Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe|Faeroe)|Asia\/(Nicosia|Famagusta)|Arctic\/Longyearbyen)$/.test(tz);
    } catch (e) { return true; }
  }

  function apply(choice) {
    var v = choice === 'granted' ? 'granted' : 'denied';
    gtag('consent', 'update', { analytics_storage: v, ad_storage: v, ad_user_data: v, ad_personalization: v });
  }

  var css = '' +
    '#ckBanner{position:fixed;left:50%;bottom:calc(16px + var(--anchor, 0px));transform:translateX(-50%);z-index:9999;width:min(560px,calc(100vw - 24px));box-sizing:border-box;' +
    'background:rgba(26,16,34,.96);border:3px solid #f1c34a;box-shadow:6px 6px 0 rgba(0,0,0,.4);color:#fbeee4;padding:16px 18px 18px;' +
    'font:19px/1.35 "VT323",ui-monospace,monospace;text-align:left}' +
    '#ckBanner[hidden]{display:none}' +
    '#ckBanner h2{margin:0 0 6px;font:400 13px/1.3 "Silkscreen",monospace;letter-spacing:.16em;color:#f1c34a}' +
    '#ckBanner p{margin:0 0 12px}' +
    '#ckBanner a{color:#f1c34a;text-underline-offset:3px}' +
    '#ckBanner .ckRow{display:flex;gap:10px;flex-wrap:wrap}' +
    '#ckBanner button{flex:1 1 140px;cursor:pointer;padding:10px 12px;font:400 13px/1 "Silkscreen",monospace;letter-spacing:.16em;color:#fff;' +
    'background:#ab1c0e;border:2px solid #fbeee4;box-shadow:3px 3px 0 rgba(0,0,0,.4)}' +
    '#ckBanner button:hover,#ckBanner button:focus-visible{background:#c41e3a;outline:2px solid #f1c34a;outline-offset:2px}' +
    '@media (prefers-reduced-motion:no-preference){#ckBanner{animation:ckIn .25s ease-out}}' +
    '@keyframes ckIn{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}';

  var banner;
  function build() {
    if (banner) return banner;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    banner = document.createElement('section');
    banner.id = 'ckBanner'; banner.hidden = true;
    banner.setAttribute('role', 'dialog'); banner.setAttribute('aria-labelledby', 'ckTitle'); banner.setAttribute('aria-describedby', 'ckText');
    banner.innerHTML =
      '<h2 id="ckTitle">COOKIES?</h2>' +
      '<p id="ckText">We\u2019d like to use Google Analytics cookies to count visits and see how the game is played. ' +
      'If we show ads, they\u2019d also let Google personalize them. The game works the same either way. ' +
      '<a href="privacy.html#analytics">Privacy policy</a></p>' +
      '<div class="ckRow"><button type="button" data-ck="denied">REJECT</button><button type="button" data-ck="granted">ACCEPT</button></div>';
    banner.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ck]'); if (!b) return;
      var choice = b.getAttribute('data-ck');
      try { localStorage.setItem(KEY, choice); } catch (err) { /* private mode: applies to this visit only */ }
      apply(choice);
      banner.hidden = true;
    });
    document.body.appendChild(banner);
    return banner;
  }

  // Ezoic's consent message (TCF v2). Analytics counts a visit only with consent to storing information on the
  // device (purpose 1) and to measuring content (purpose 8), as on Herdict; the ad signals follow the ad purposes.
  var cmpRuns = false;
  function fromCmp(data, ok) {
    if (!ok || !data || !data.gdprApplies) return;
    cmpRuns = true;
    if (banner) banner.hidden = true;
    if (data.eventStatus !== 'tcloaded' && data.eventStatus !== 'useractioncomplete') return;
    var c = (data.purpose && data.purpose.consents) || {};
    var g = function (yes) { return yes ? 'granted' : 'denied'; };
    var analytics = !!(c[1] && c[8]);
    gtag('consent', 'update', {
      analytics_storage: g(analytics), ad_storage: g(c[1]), ad_user_data: g(c[1] && c[7]), ad_personalization: g(c[3] && c[4])
    });
    try { localStorage.setItem(KEY, analytics ? 'granted' : 'denied'); } catch (e) { /* this visit only */ }
    if (!analytics) {
      // said no (or changed their mind): take away the cookies Analytics already set
      document.cookie.split(';').forEach(function (ck) {
        var name = ck.split('=')[0].trim();
        if (/^_ga/.test(name)) ['', '; domain=.' + location.hostname].forEach(function (d) {
          document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
        });
      });
    }
  }
  (function listen(tries) {
    if (typeof window.__tcfapi === 'function') { try { window.__tcfapi('addEventListener', 2, fromCmp); } catch (e) {} }
    else if (tries < 40) setTimeout(function () { listen(tries + 1); }, 100);
  })(0);

  function open(ev) {
    if (cmpRuns && window.ezCMP && typeof window.ezCMP.generateCMPFromPrivacyCenter === 'function') {
      try { window.ezCMP.generateCMPFromPrivacyCenter(ev); return; } catch (e) { /* fall back to our banner */ }
    }
    // close any open modal first, or its backdrop would cover the banner
    var dl = document.querySelectorAll('dialog[open]');
    for (var i = 0; i < dl.length; i++) dl[i].close();
    build().hidden = false;
    var first = banner.querySelector('button'); if (first) first.focus();
  }

  window.bkConsent = { open: open };
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-consent-open]');
    if (t) { e.preventDefault(); open(e); return; }
    // starting a fall without choosing: step aside so it doesn't cover the answer box (nothing is saved,
    // so the default stays and we ask again next visit)
    if (banner && !banner.hidden && e.target.closest && e.target.closest('#startBtn, #sequelBtn')) banner.hidden = true;
  });

  function init() {
    // give Ezoic's message a few seconds to load; only without it does our own banner ask
    setTimeout(function () {
      var c = saved();
      if (!cmpRuns && c !== 'granted' && c !== 'denied' && inEurope()) { build().hidden = false; }
    }, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
