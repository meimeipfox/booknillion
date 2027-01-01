/* Bookillion accounts: Sign in with Google, a public nickname, falls saved to the account, today's leaderboard
 * (worldwide and friends) and friends by code or invite link. The server side lives in worker/ (account.js, social.js).
 * Playing never needs an account: everything here is optional. */
(function () {
  const $ = (s) => document.querySelector(s);
  const G = () => window.BK_GAME;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');
  const SITE = location.origin;
  const IMPORTED = 'bookillion.imported';        // which signed-in account this device's old falls were copied to
  const INVITE = 'bookillion.invite';           // an invite link ({ t: 'invite' | 'code', v }), waiting for sign-in
  const ON_ACCOUNT = 'bookillion.onAccount';     // "mode:day" of falls whose Books went to an account
  const GUEST_OUTFITS = 'bookillion.guestOutfits'; // outfits bought with guest Books on this device
  const GUEST_HINTS = 'bookillion.guestHints';   // "mode:day:prompt" of hints bought with guest Books on this device
  const books1 = (n) => (n === 1 ? '1 Book' : `${fmt(n)} Books`);
  const ls = {
    get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  const S = { cfg: null, user: undefined, stats: null, scope: 'world', gisReady: null, msg: '' };

  async function api(path, body) {
    const opt = body === undefined ? { credentials: 'same-origin' }
      : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    let r;
    try { r = await fetch(path, opt); } catch (e) { return { ok: false, status: 0, data: { error: 'offline', message: 'You seem to be offline.' } }; }
    let data = {};
    try { data = await r.json(); } catch (e) { /* not JSON */ }
    return { ok: r.ok, status: r.status, data };
  }
  const renameWait = (ms) => { const d = Math.ceil(ms / 86400000);
    return `You can change your nickname once every 7 days. Next change in ${d === 1 ? '1 day' : d + ' days'}.`; };
  const nicePlease = (d, fallback) => (d && d.message) || fallback || 'Something went wrong. Please try again.';

  function openDlg(id) {
    for (const d of document.querySelectorAll('dialog[open]')) if (d.id !== id) d.close();
    const d = document.getElementById(id);
    if (!d.open) d.showModal();
  }

  /* ------------------------------------------------------------ session */
  async function config() {
    if (S.cfg) return S.cfg;
    const r = await api('/api/config');
    S.cfg = r.ok ? r.data : { googleClientId: null, accounts: false };
    return S.cfg;
  }
  async function refreshMe() {
    const r = await api('/api/me?day=' + G().day());
    if (r.ok) {
      S.user = r.data.user; S.stats = r.data.stats || null;
      // signed in, the guest wallet starts over: signing out later is like a new guest (7 starter Books, nothing spent)
      if (S.user && guestHints().length) ls.set(GUEST_HINTS, []);
      // purchases follow the account to every device; signed out, this device's guest outfits
      if (G().setOwned) G().setOwned(S.user ? (r.data.owned || {}) : { outfits: guestOutfits() });
      if (S.user && r.data.played && r.data.played.length && G().setPlayed) G().setPlayed(r.data.played);
    }
    else if (S.user === undefined) S.user = null;
    return S.user;
  }

  function loadGoogle() {
    if (S.gisReady) return S.gisReady;
    S.gisReady = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => ok(window.google);
      s.onerror = () => { S.gisReady = null; fail(new Error('google')); };
      document.head.append(s);
    });
    return S.gisReady;
  }

  async function onGoogleCredential(resp) {
    S.msg = 'Signing in\u2026'; renderAccount();
    const r = await api('/api/auth/google', { credential: resp.credential });
    if (!r.ok) { S.msg = nicePlease(r.data, 'Sign-in didn\u2019t work. Please try again.'); renderAccount(); return; }
    S.msg = '';
    await afterSignIn();
    if (r.data.welcome && G()) G().toast(`\u2726 Welcome to Bookillion! +${r.data.welcome} Books to start`);
  }

  async function afterSignIn() {
    await refreshMe();
    await importLocal();
    await moveGuestOutfits();
    await refreshMe();
    renderAccount();
    if (S.user && S.user.nickname) await useInvite();
  }

  // copy falls already played on this device into the account, once per account
  async function importLocal() {
    if (!S.user) return;
    const done = onAccount(), results = [];
    for (const { mode, day, rec } of playedKeys()) {
      if (done.has(`${mode}:${day}`)) continue;
      const ids = G().promptIds(mode, day, rec);
      results.push({ mode, day, answers: rec.answers.map((a, i) => ({ p: ids[i], name: a.tier === 'timeout' || a.name === '\u2014' ? null : a.name, ...(a.hint ? { h: true } : {}) })) });
    }
    if (results.length) {
      const r = await api('/api/results/import', { results });
      if (!r.ok) return;                       // try again next sign-in; the guest Books stay put meanwhile
      markOnAccount(results);
      if (r.data.earned) S.msg = `Your ${fmt(r.data.saved)} earlier fall${r.data.saved === 1 ? '' : 's'} earned ${fmt(r.data.earned)} Books!`;
    }
    try { localStorage.setItem(IMPORTED, S.user.code); } catch (e) { /* private mode */ }
  }

  /* ------------------------------------------------------------ guest Books
   * Playing signed out earns Books too, counted here from the falls saved on this device (the same rules as the
   * server's), less what was spent on outfits. Signing in moves them to the account: the falls are imported and
   * paid there, and the outfits are bought there with them. Until then they live only on this device. */
  function playedKeys() {
    const st = G().store(), out = [];
    for (const [mode, key] of [['daily', 'days'], ['sequel', 'seq']])
      for (const [d, rec] of Object.entries(st[key] || {}))
        if (rec && Array.isArray(rec.answers) && rec.answers.length === 7) out.push({ mode, day: parseInt(d, 10), rec });
    return out;
  }
  function onAccount() {
    let keys = ls.get(ON_ACCOUNT, null);
    if (!Array.isArray(keys)) {
      // devices that signed in before guest Books existed: everything played until now already went to an account
      let imported = null;
      try { imported = localStorage.getItem(IMPORTED); } catch (e) { /* private mode */ }
      keys = imported ? playedKeys().map((f) => `${f.mode}:${f.day}`) : [];
      ls.set(ON_ACCOUNT, keys);
    }
    return new Set(keys);
  }
  const markOnAccount = (list) => { const k = onAccount(); for (const f of list) k.add(`${f.mode}:${f.day}`); ls.set(ON_ACCOUNT, [...k]); };
  function guestFallBooks(mode, day, rec) {
    const days = G().store().days || {};
    let streak = 0;
    if (mode === 'daily') while (days[day - streak]) streak++;
    return window.BK_RULES.booksFor(rec.answers.map((a) => a.tier), mode, streak);
  }
  const guestOutfits = () => ls.get(GUEST_OUTFITS, []).filter((id) => (window.BK_RULES.BOOKS.outfits[id] || 0) > 0);
  const guestHints = () => ls.get(GUEST_HINTS, []);
  // what a guest has: the starter gift and their falls not yet on an account, less what they spent as a guest.
  // A signed-out account's Books stay on the account; the device starts fresh, like a new guest.
  function guestBooks() {
    const done = onAccount(), B = window.BK_RULES.BOOKS, O = B.outfits;
    const earned = (B.starter || 0) + playedKeys().filter((f) => !done.has(`${f.mode}:${f.day}`)).reduce((s, f) => s + guestFallBooks(f.mode, f.day, f.rec), 0);
    return Math.max(0, earned - guestOutfits().reduce((s, id) => s + O[id], 0) - guestHints().length * B.hint);
  }
  // what one fall earned as a guest (0 once it went to an account)
  function guestBooksFor(mode, day) {
    const rec = G().store()[mode === 'sequel' ? 'seq' : 'days'][day];
    if (!rec || onAccount().has(`${mode}:${day}`)) return 0;
    return guestFallBooks(mode, day, rec);
  }
  // after signing in: buy the guest outfits on the account with the Books the imported falls just paid
  async function moveGuestOutfits() {
    const ids = guestOutfits();
    if (!S.user || !ids.length) return;
    const kept = [];
    for (const id of ids) { const r = await api('/api/outfits/buy', { id }); if (!r.ok) kept.push(id); }
    ls.set(GUEST_OUTFITS, kept);
  }

  /* ------------------------------------------------------------ after each fall */
  async function onFall(mode, day, ids, names, hints = []) {
    const box = $('#eAcct');
    await refreshMe();                        // they may have signed in or out in another tab
    if (!S.user) {
      // a guest: their Books stay on this device, so tempt them to sign in
      const cfg = await config();
      if (box) box.innerHTML = cfg.accounts
        ? `<button type="button" class="link" data-acct-open>SIGN IN WITH GOOGLE</button> for <b>+${fmt(window.BK_RULES.BOOKS.welcome)}</b> free Books<span class="eWhy">keep your Books, outfits &amp; streak on every device</span>`
        : '';
      if (G().setBooks) G().setBooks(mode, day, null);
      return;
    }
    const r = await api('/api/results', { mode, day, answers: ids.map((p, i) => ({ p, name: names[i], ...(hints[i] ? { h: true } : {}) })) });
    if (r.ok) markOnAccount([{ mode, day }]);
    if (!box) return;
    if (!r.ok) { box.textContent = r.data && r.data.error === 'unknown_answer' ? 'This fall couldn\u2019t be checked, so it isn\u2019t on the leaderboard.' : 'Couldn\u2019t save this fall to your account.'; return; }
    if (r.data.earned && G()) G().setBooks(mode, day, r.data.earned);
    const earned = '';   // Books earned have their own line under the miles (BK_GAME.setBooks)
    if (!S.user.nickname) { box.innerHTML = `Saved${earned}! <button type="button" class="link" data-acct-open>PICK A NICKNAME</button> to appear on the leaderboard.`; return; }
    const b = await api(`/api/board?day=${day}&scope=world&mode=${mode === 'sequel' ? 'sequel' : 'daily'}`);
    const m = b.ok && b.data.mine;
    box.innerHTML = (m ? `Saved \u00b7 <b>#${fmt(m.rank)}</b> of ${fmt(b.data.total)} ${mode === 'sequel' ? 'on the Sequel board' : 'worldwide'} today` : 'Saved to your account') + earned;
  }

  /* ------------------------------------------------------------ account dialog */
  async function renderAccount() {
    const el = $('#acctBody');
    const cfg = await config();
    if (!cfg.accounts || !cfg.googleClientId) {
      el.innerHTML = '<p class="dlgNote">Accounts are coming soon. Your falls are saved on this device in the meantime.</p>';
      return;
    }
    if (S.user === undefined) { el.innerHTML = '<p class="dlgNote">Loading\u2026</p>'; await refreshMe(); }
    const msg = S.msg ? `<p class="acctMsg" role="status">${esc(S.msg)}</p>` : '';
    if (!S.user) {
      el.innerHTML = `
        <p class="acctLede">Sign in to save your falls, collect Books, keep your streak on every device, add friends and join today\u2019s leaderboard.</p>
        <div id="gBtn" class="gBtn"></div>${msg}
        <p class="dlgNote small">We only use your Google account to sign you in. Other players see just the nickname you pick, never your name or email. <a href="privacy.html#accounts">Privacy</a></p>`;
      try {
        const google = await loadGoogle();
        google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: onGoogleCredential, ux_mode: 'popup', context: 'signin' });
        google.accounts.id.renderButton($('#gBtn'), { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'rectangular', logo_alignment: 'left', width: 260 });
      } catch (e) {
        $('#gBtn').innerHTML = '<p class="acctMsg">Google sign-in couldn\u2019t load. Check your connection or ad blocker, then try again.</p>';
      }
      return;
    }
    if (!S.user.nickname) { renderNickname(el, msg, true); return; }
    const st = S.stats || { streak: 0, best: 0, falls: 0 };
    el.innerHTML = `
      <div class="who"><span class="whoName">${esc(S.user.nickname)}</span><button type="button" class="link" id="acctRename">CHANGE</button></div>
      <div class="statGrid">
        <div><b>${fmt(st.streak)}</b><label>STREAK</label></div>
        <div><b>${fmt(st.best)}</b><label>BEST (MI)</label></div>
        <div><b>${fmt(st.falls)}</b><label>FALLS</label></div>
        <div><b>${fmt(S.user.books)}</b><label>BOOKS</label></div>
      </div>
      <div class="codeRow"><label>YOUR FRIEND CODE</label><span class="code">BK-${esc(S.user.code)}</span></div>
      ${msg}
      <div class="acctBtns">
        <button type="button" class="big small" data-open-dlg="friendsDlg">\u2665 FRIENDS</button>
        <button type="button" class="big small" data-open-dlg="boardDlg">\u265b LEADERBOARD</button>
      </div>
      <div class="acctFoot">
        <button type="button" class="link" id="acctOut">SIGN OUT</button>
        <button type="button" class="link danger" id="acctDelete">DELETE ACCOUNT</button>
      </div>`;
    $('#acctRename').onclick = () => {
      const left = (S.user.renameAt || 0) - Date.now();
      if (left > 0) { S.msg = renameWait(left); renderAccount(); return; }
      renderNickname(el, '', false);
    };
    $('#acctOut').onclick = async () => {
      await api('/api/auth/logout', {});
      S.user = null; S.stats = null; S.msg = 'Signed out. Your falls and purchases stay saved to your account.';
      if (G().setOwned) G().setOwned({ outfits: guestOutfits() });   // the Sequel Pack and the account's outfits lock until you sign back in
      renderWallet().catch(() => {});                                // and the account's Books leave with it
      try { if (window.google) google.accounts.id.disableAutoSelect(); } catch (e) { /* not loaded */ }
      renderAccount();
    };
    $('#acctDelete').onclick = () => renderDelete(el);
  }

  function renderNickname(el, msg, first) {
    el.innerHTML = `
      <form class="nickForm" id="nickForm">
        <p class="acctLede">${first ? 'Welcome! ' : ''}Pick a nickname. It\u2019s what other players see on the leaderboard and in friend lists.</p>
        <input id="nickInput" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="e.g. MadHatter42"
          value="${esc((S.user && S.user.nickname) || '')}" aria-label="Nickname" pattern="[A-Za-z0-9_]{3,16}">
        <p class="dlgNote small">3\u201316 letters, numbers or _. Please keep it friendly.${first ? ' You can change it later, once every 7 days.' : ' After this you can\u2019t change it again for 7 days.'}</p>
        <p class="acctMsg" id="nickMsg" role="status">${esc(msg ? S.msg : '')}</p>
        <div class="acctBtns">
          <button class="big small" type="submit">SAVE</button>
          ${first ? '' : '<button class="chip" type="button" id="nickCancel">CANCEL</button>'}
        </div>
      </form>`;
    const input = $('#nickInput'); input.focus();
    if (!first) $('#nickCancel').onclick = () => renderAccount();
    $('#nickForm').onsubmit = async (e) => {
      e.preventDefault();
      const r = await api('/api/me/nickname', { nickname: input.value.trim() });
      if (!r.ok) { $('#nickMsg').textContent = nicePlease(r.data); return; }
      S.user.nickname = r.data.nickname; S.user.renameAt = r.data.renameAt || 0; S.msg = '';
      renderAccount();
      useInvite();
    };
  }

  function renderDelete(el) {
    el.innerHTML = `
      <p class="acctLede">Delete your account? This removes your nickname, saved falls, leaderboard places and friends for good. Falls saved on this device stay here.</p>
      <p class="dlgNote small">Type DELETE to confirm.</p>
      <input id="delInput" autocomplete="off" aria-label="Type DELETE to confirm">
      <p class="acctMsg" id="delMsg" role="status"></p>
      <div class="acctBtns"><button class="big small danger" type="button" id="delGo">DELETE FOREVER</button><button class="chip" type="button" id="delCancel">CANCEL</button></div>`;
    $('#delCancel').onclick = () => renderAccount();
    $('#delGo').onclick = async () => {
      if ($('#delInput').value.trim() !== 'DELETE') { $('#delMsg').textContent = 'Type DELETE to confirm.'; return; }
      const r = await api('/api/me/delete', { confirm: 'DELETE' });
      if (!r.ok) { $('#delMsg').textContent = nicePlease(r.data); return; }
      try { localStorage.removeItem(IMPORTED); } catch (e) { /* private mode */ }
      S.user = null; S.stats = null; S.msg = 'Your account has been deleted.';
      renderAccount();
    };
  }

  /* ------------------------------------------------------------ friends dialog */
  async function renderFriends() {
    const el = $('#friendsBody');
    const cfg = await config();
    if (!cfg.accounts) { el.innerHTML = '<p class="dlgNote">Friends are coming soon.</p>'; return; }
    if (S.user === undefined) { el.innerHTML = '<p class="dlgNote">Loading\u2026</p>'; await refreshMe(); }
    if (!S.user) { el.innerHTML = signInPrompt('Sign in to add friends and see how deep they fell today.'); return; }
    if (!S.user.nickname) { el.innerHTML = '<p class="acctLede">Pick a nickname first, so your friends know it\u2019s you.</p><div class="acctBtns"><button type="button" class="big small" data-acct-open>PICK A NICKNAME</button></div>'; return; }
    const r = await api('/api/friends?day=' + G().day());
    if (!r.ok) { el.innerHTML = `<p class="acctMsg">${esc(nicePlease(r.data))}</p>`; return; }
    // an invite link makes friends straight away; until the server has invite tokens, fall back to the request link
    const f = r.data, link = f.invite ? `${SITE}/invite?t=${f.invite}` : `${SITE}/?friend=${f.code}`;
    const row = (x, btns) => `<li><span class="fName">${esc(x.nickname)}</span><span class="fMi">${x.today != null ? fmt(x.today) + ' mi today' : ''}</span>${btns}</li>`;
    el.innerHTML = `
      <div class="codeRow"><label>YOUR USERNAME</label><span class="code">${esc(f.nickname)}</span></div>
      <div class="acctBtns"><button type="button" class="big small" id="frInvite">\u2709 SHARE INVITE LINK</button></div>
      <p class="dlgNote small">Anyone who opens your link becomes your friend straight away.${f.invite ? ' <button type="button" class="link" id="frNewLink">NEW LINK</button>' : ''}</p>
      <p class="acctMsg" id="frMsg" role="status">${esc(S.msg)}</p>
      <form class="addForm" id="frAdd"><input id="frCode" placeholder="Find a username" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Username"><button class="chip" type="submit">ADD</button></form>
      <p class="dlgNote small">Adding by username sends a request for them to accept.</p>
      ${f.incoming.length ? `<h3 class="fHead">REQUESTS</h3><ul class="fList">${f.incoming.map((x) => row(x, `<span class="fBtns"><button type="button" class="chip" data-accept="${esc(x.code)}">ACCEPT</button><button type="button" class="chip" data-remove="${esc(x.code)}">DECLINE</button></span>`)).join('')}</ul>` : ''}
      <h3 class="fHead">FRIENDS${f.friends.length ? ` (${f.friends.length})` : ''}</h3>
      ${f.friends.length ? `<ul class="fList">${f.friends.map((x) => row(x, `<span class="fBtns"><button type="button" class="chip" data-remove="${esc(x.code)}" data-confirm="Unfriend ${esc(x.nickname)}?" data-done="You and ${esc(x.nickname)} are no longer friends.">UNFRIEND</button></span>`)).join('')}</ul>`
        : '<p class="dlgNote small">No friends yet. Share your invite link, or find someone by username above.</p>'}
      ${f.outgoing.length ? `<h3 class="fHead">WAITING FOR</h3><ul class="fList">${f.outgoing.map((x) => row(x, `<span class="fBtns"><button type="button" class="chip" data-remove="${esc(x.code)}">CANCEL</button></span>`)).join('')}</ul>` : ''}`;
    S.msg = '';
    $('#frInvite').onclick = async () => {
      // the link goes in once: share sheets add `url` themselves, so it isn't repeated in the text
      const text = `${f.nickname} sent you a friend request on Bookillion! Tap to accept:`;
      try { if (navigator.share) { await navigator.share({ title: 'Bookillion', text, url: link }); return; } } catch (e) { return; }
      try { await navigator.clipboard.writeText(`${text} ${link}`); $('#frMsg').textContent = 'Invite link copied!'; }
      catch (e) { $('#frMsg').textContent = link; }
    };
    $('#frAdd').onsubmit = async (e) => {
      e.preventDefault();
      const r2 = await api('/api/friends/add', { name: $('#frCode').value.trim() });
      S.msg = r2.ok ? (r2.data.status === 'friends' ? `You and ${r2.data.nickname} are now friends!` : `Request sent to ${r2.data.nickname}.`) : nicePlease(r2.data);
      renderFriends();
    };
    for (const b of el.querySelectorAll('[data-accept]')) b.onclick = async () => { const r2 = await api('/api/friends/accept', { code: b.dataset.accept }); S.msg = r2.ok ? 'Friend added!' : nicePlease(r2.data); renderFriends(); };
    for (const b of el.querySelectorAll('[data-remove]')) b.onclick = async () => {
      if (b.dataset.confirm && !confirm(b.dataset.confirm)) return;
      const r2 = await api('/api/friends/remove', { code: b.dataset.remove }); S.msg = r2.ok ? (b.dataset.done || '') : nicePlease(r2.data); renderFriends();
    };
    if ($('#frNewLink')) $('#frNewLink').onclick = async () => {
      if (!confirm('Make a new invite link? Your old link will stop working. Friends you already have stay friends.')) return;
      const r2 = await api('/api/friends/invite/reset', {});
      S.msg = r2.ok ? 'New invite link made. Share it again to invite people.' : nicePlease(r2.data); renderFriends();
    };
  }

  // an invite link, waiting for sign-in and a nickname: ?invite=TOKEN makes friends straight away;
  // an old ?friend=CODE link (from before invite tokens) sends a request
  async function useInvite() {
    let inv = null;
    try { inv = JSON.parse(sessionStorage.getItem(INVITE)); } catch (e) { /* private mode, or nothing saved */ }
    if (!inv || !inv.v || !S.user || !S.user.nickname) return;
    try { sessionStorage.removeItem(INVITE); } catch (e) { /* private mode */ }
    if (inv.t === 'code' && inv.v === S.user.code) return;
    const r = inv.t === 'invite' ? await api('/api/friends/invite', { token: inv.v }) : await api('/api/friends/add', { name: inv.v });
    if (r.ok && r.data.status === 'self') return;               // opened their own link
    S.msg = !r.ok ? nicePlease(r.data)
      : r.data.status === 'friends' ? `You and ${r.data.nickname} are now friends!` : `Friend request sent to ${r.data.nickname}.`;
    openDlg('friendsDlg'); renderFriends();
  }

  /* ------------------------------------------------------------ leaderboard dialog */
  // Two boards side by side: today's daily fall and today's Sequel (each its own top 25, or friends).
  async function renderBoard() {
    const el = $('#boardBody');
    for (const t of document.querySelectorAll('#boardDlg .tab')) t.setAttribute('aria-selected', String(t.dataset.scope === S.scope));
    const cfg = await config();
    if (!cfg.accounts) { el.innerHTML = '<p class="dlgNote">The leaderboard is coming soon.</p>'; return; }
    if (S.user === undefined) await refreshMe();
    if (S.scope === 'friends' && !S.user) { el.innerHTML = signInPrompt('Sign in to compare today\u2019s falls with your friends.'); return; }
    el.innerHTML = '<p class="dlgNote">Loading\u2026</p>';
    const day = G().day();
    $('#boardSub').textContent = `TODAY \u00b7 #${day}`;
    const [daily, sequel] = await Promise.all(['daily', 'sequel'].map((m) => api(`/api/board?day=${day}&scope=${S.scope}&mode=${m}`)));
    if (!daily.ok) { el.innerHTML = `<p class="acctMsg">${esc(nicePlease(daily.data))}</p>`; return; }
    const row = (t) => `<li class="${t.me ? 'me' : ''}"><span class="bRank">${t.rank}</span><span class="bName">${esc(t.nickname)}</span><span class="bMi">${fmt(t.miles)}<small> mi</small></span></li>`;
    const col = (mode, r) => {
      const seq = mode === 'sequel', b = r.ok ? r.data : { top: [], mine: null };
      const head = seq ? '<img src="assets/butterfly.png" alt="">THE SEQUEL' : '<img src="assets/book.png" alt="">DAILY FALL';
      const rows = b.top.map(row).join('');
      let foot = '';
      if (S.user && S.user.nickname) {
        if (b.mine && !b.top.some((t) => t.me)) foot = `<ol class="board">${row({ ...b.mine, me: true })}</ol>`;
        else if (!b.mine) foot = `<p class="dlgNote small">${seq ? 'Play today\u2019s Sequel to get on this board.' : 'Play today\u2019s fall to get on this board.'}</p>`;
      }
      const empty = S.scope === 'friends' ? `None of your friends have played ${seq ? 'the Sequel' : 'today'} yet.` : `Nobody has ${seq ? 'played the Sequel' : 'fallen'} today yet. Be the first!`;
      return `<section class="boardCol${seq ? ' seq' : ''}"><h3 class="boardHead">${head}</h3>`
        + (!r.ok ? `<p class="dlgNote small">${esc(nicePlease(r.data))}</p>` : rows ? `<ol class="board">${rows}</ol>` : `<p class="dlgNote small">${empty}</p>`)
        + foot + '</section>';
    };
    let foot = '';
    if (!S.user) foot = `<div class="boardFoot">${signInPrompt('Sign in to put your falls on the boards.')}</div>`;
    else if (!S.user.nickname) foot = '<div class="boardFoot"><button type="button" class="link" data-acct-open>PICK A NICKNAME TO APPEAR HERE</button></div>';
    el.innerHTML = `<div class="boardCols">${col('daily', daily)}${col('sequel', sequel)}</div>` + foot;
    // past the top 10 a list scrolls: it's exactly 10 rows tall, and opens on your own row if you're further down
    // (measured once the dialog is laid out; until then, and if it can't be measured, the CSS cap of 10 rows holds)
    for (const list of el.querySelectorAll('.boardCol > ol.board:first-of-type')) {
      const li = list.children;
      if (li.length <= 10) continue;
      list.classList.add('scroll');
      requestAnimationFrame(() => {
        const top = li[0].getBoundingClientRect().top, h = li[10].getBoundingClientRect().top - top || li[0].getBoundingClientRect().height * 10;
        if (h > 0) list.style.maxHeight = h + 'px';
        const mine = list.querySelector('li.me');
        if (mine) { const y = mine.getBoundingClientRect().top - top; if (y >= list.clientHeight) list.scrollTop = y - list.clientHeight / 2; }
      });
    }
  }

  /* ------------------------------------------------------------ Books: the shop's wallet, and hints */
  async function renderWallet() {
    const els = document.querySelectorAll('.walletText');
    const cfg = await config();
    if (cfg.accounts) await refreshMe();
    const html = !cfg.accounts ? 'BOOKS ARE COMING SOON'
      : S.user ? `<b>${fmt(S.user.books)}</b> BOOKS`
      : `<b>${fmt(guestBooks())}</b> BOOKS \u00b7 <button type="button" class="link" data-acct-open>SIGN IN TO KEEP THEM</button>`;
    for (const el of els) el.innerHTML = html;
  }

  // Buy one of Alice's outfits with Books. → { ok, msg }
  async function buyOutfit(id) {
    const cfg = await config();
    if (cfg.accounts) await refreshMe();
    if (!S.user) {
      // no sign-in needed: a guest spends the Books earned on this device; signing in later moves the outfit to the account
      const price = window.BK_RULES.BOOKS.outfits[id] || 0, have = guestBooks();
      if (price <= 0) return { ok: false, msg: '' };
      if (have < price) return { ok: false, msg: `You need ${fmt(price - have)} more Books. Every fall earns more!` };
      ls.set(GUEST_OUTFITS, [...new Set([...guestOutfits(), id])]);
      renderWallet();
      return { ok: true };
    }
    const r = await api('/api/outfits/buy', { id });
    if (r.ok) { S.user.books = r.data.books; renderWallet(); return { ok: true }; }
    return { ok: false, msg: nicePlease(r.data, 'That didn\u2019t work. Please try again.') };
  }

  // What the next hint costs this account, from the server: { freeLeft, cost, books }, or null (signed out, offline…).
  async function hintQuote(mode, day) {
    const cfg = await config();
    if (!cfg.accounts || !S.user) return null;
    const r = await api(`/api/hint/quote?mode=${encodeURIComponent(mode)}&day=${encodeURIComponent(day)}`);
    if (r.ok && Number.isInteger(r.data.cost)) { S.user.books = r.data.books; return r.data; }
    if (r.status === 401) S.user = null;
    return null;
  }

  // The game asks for a hint. free: a guest still has this device's free hint. maxCost: the price on the button,
  // the most the server may take (Books cost real money, so a player is never charged more than they were shown).
  // → { ok, cost, books } or { ok: false, msg, quote } (quote: the real price, when the server sent it)
  async function hint(mode, day, p, free, maxCost) {
    const cfg = await config();
    if (cfg.accounts && !S.user) await refreshMe();          // they may have signed in since the page loaded
    if (!cfg.accounts || !S.user) {
      if (free) return { ok: true, cost: 0 };
      // a guest pays with the Books on this device
      const cost = window.BK_RULES.BOOKS.hint, ref = `${mode}:${day}:${p}`;
      if (guestHints().includes(ref)) return { ok: true, cost: 0, books: guestBooks() };
      const have = guestBooks();
      if (have < cost) return { ok: false, msg: `A reveal costs ${books1(cost)}, and you have ${fmt(have)}. Every fall earns more!` + (cfg.accounts ? ` <button type="button" class="link" data-acct-open>SIGN IN</button> for ${fmt(window.BK_RULES.BOOKS.welcome)} free Books.` : '') };
      ls.set(GUEST_HINTS, [...guestHints(), ref]);
      return { ok: true, cost, books: guestBooks() };
    }
    const r = await api('/api/hint', { mode, day, p, maxCost: maxCost || 0 });
    if (r.ok) { S.user.books = r.data.books; return { ok: true, cost: r.data.cost, books: r.data.books }; }
    if (r.status === 401) {
      S.user = null;
      return { ok: false, msg: 'You were signed out. <button type="button" class="link" data-acct-open>SIGN IN</button> again to use your reveals.' };
    }
    const d = r.data || {};
    const quote = Number.isInteger(d.cost) ? { cost: d.cost, books: d.books, freeLeft: d.freeLeft || 0 } : null;
    if (quote) S.user.books = d.books;
    if (d.error === 'price_changed')
      return { ok: false, quote, msg: `No free reveals left today: this one costs ${books1(d.cost)} (you have ${fmt(d.books)}). Nothing was taken.` };
    if (d.error === 'not_enough_books')
      return { ok: false, quote, msg: `A reveal costs ${books1(d.cost)}, and you have ${fmt(d.books)}. Nothing was taken. Every fall earns more!` };
    return { ok: false, msg: esc(nicePlease(d, 'The reveal couldn\u2019t load. Nothing was taken. Try again.')) };
  }

  // Shop purchases need an account. Resolves true when signed in; otherwise opens the sign-in screen.
  async function needSignIn(why) {
    const cfg = await config();
    if (cfg.accounts) await refreshMe();
    if (S.user) return true;
    S.msg = cfg.accounts ? why : 'Accounts are coming soon. You\u2019ll be able to buy once they open.';
    openDlg('accountDlg'); renderAccount();
    return false;
  }

  const signInPrompt = (why) => `<p class="acctLede">${esc(why)}</p><div class="acctBtns"><button type="button" class="big small" data-acct-open>SIGN IN</button></div>`;

  /* ------------------------------------------------------------ wiring */
  function wire() {
    document.addEventListener('click', (e) => {
      const t = e.target.closest && e.target.closest('[data-open], [data-open-dlg], [data-acct-open]');
      if (!t) return;
      const id = t.dataset.openDlg || (t.hasAttribute('data-acct-open') ? 'accountDlg' : t.dataset.open);
      if (t.dataset.openDlg || t.hasAttribute('data-acct-open')) openDlg(id);
      if (!['accountDlg', 'friendsDlg', 'boardDlg'].includes(id)) return;
      // always show fresh info: they may have signed in elsewhere, or just finished a fall
      const go = () => (id === 'accountDlg' ? renderAccount() : id === 'friendsDlg' ? renderFriends() : renderBoard());
      config().then((c) => (c.accounts ? refreshMe() : null)).then(go, go);
    });
    // the shop shows your Books whenever it opens, however it was opened
    for (const d of document.querySelectorAll('#shopDlg, #wardrobeDlg'))
      new MutationObserver(() => { if (d.open) renderWallet(); }).observe(d, { attributes: true, attributeFilter: ['open'] });
    for (const t of document.querySelectorAll('#boardDlg .tab')) t.onclick = () => { S.scope = t.dataset.scope; renderBoard(); };

    // invite links: bookillion.com/invite?t=TOKEN (friends straight away), or an old bookillion.com/?friend=CODE (a request)
    const q = new URLSearchParams(location.search), code = q.get('friend');
    const token = location.pathname === '/invite' ? q.get('t') : q.get('invite');
    const inv = token && /^[A-Za-z0-9_-]{10,40}$/.test(token) ? { t: 'invite', v: token }
      : code && /^[A-Za-z0-9-]{6,9}$/.test(code) ? { t: 'code', v: code.toUpperCase().replace(/^BK-?/, '') } : null;
    if (inv) {
      try { sessionStorage.setItem(INVITE, JSON.stringify(inv)); } catch (e) { /* private mode */ }
      q.delete('invite'); q.delete('friend'); q.delete('t');
      history.replaceState(null, '', (location.pathname === '/invite' ? '/' : location.pathname) + (q.toString() ? '?' + q : ''));
      setTimeout(async () => {
        await refreshMe();
        if (S.user && S.user.nickname) useInvite();
        else { S.msg = 'Sign in to add your friend.'; openDlg('accountDlg'); renderAccount(); }
      }, 900);
    } else {
      // quietly check whether this browser is signed in (no Google script needed), and send any fall that didn't
      // reach the account (a network or server error when it ended): the server skips falls it already has
      config().then(async (c) => {
        if (!c.accounts) return;
        await refreshMe();
        if (S.user && playedKeys().some(({ mode, day }) => !onAccount().has(`${mode}:${day}`))) { await importLocal(); await refreshMe(); renderWallet().catch(() => {}); }
      });
    }
  }

  window.BK_ACCOUNT = { onFall: (...a) => { onFall(...a).catch(() => {}); }, signedIn: () => !!S.user, guestBooks: () => { try { return guestBooks(); } catch (e) { return 0; } }, guestBooksFor: (m, d) => { try { return guestBooksFor(m, d); } catch (e) { return 0; } }, needSignIn: (why) => needSignIn(why).catch(() => false), buyOutfit: (id) => buyOutfit(id).catch(() => ({ ok: false, msg: 'That didn\u2019t work. Please try again.' })), hint: (...a) => hint(...a).catch(() => ({ ok: false, msg: 'The reveal couldn\u2019t load. Nothing was taken. Try again.' })), hintQuote: (...a) => hintQuote(...a).catch(() => null), refreshWallet: () => renderWallet().catch(() => {}) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
