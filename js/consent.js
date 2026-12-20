// Cookie consent for Google Analytics (Google Consent Mode v2).
// The defaults are set in each page's <head> before the Google tag loads: denied in the EEA, UK and Switzerland,
// granted elsewhere. This file shows the banner, saves the player's choice and passes it to Google.
// Anything with [data-consent-open] reopens the banner so the choice can be changed at any time.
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
    '#ckBanner{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;width:min(560px,calc(100vw - 24px));box-sizing:border-box;' +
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

  function open() {
    // close any open modal first, or its backdrop would cover the banner
    var dl = document.querySelectorAll('dialog[open]');
    for (var i = 0; i < dl.length; i++) dl[i].close();
    build().hidden = false;
    var first = banner.querySelector('button'); if (first) first.focus();
  }

  window.bkConsent = { open: open };
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-consent-open]');
    if (t) { e.preventDefault(); open(); return; }
    // starting a fall without choosing: step aside so it doesn't cover the answer box (nothing is saved,
    // so the default stays and we ask again next visit)
    if (banner && !banner.hidden && e.target.closest && e.target.closest('#startBtn, #sequelBtn')) banner.hidden = true;
  });

  function init() {
    var c = saved();
    if (c !== 'granted' && c !== 'denied' && inEurope()) { build().hidden = false; }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
