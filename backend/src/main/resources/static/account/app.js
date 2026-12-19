{
/* swipe account: sign in, create an account (keeps the guest's data), sign out. */
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const back = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
let MODE = new URLSearchParams(location.search).get('mode') === 'signin' ? 'signin' : 'register';
const next = () => { const n = new URLSearchParams(location.search).get('next') || '/'; return n.startsWith('/') && !n.startsWith('//') ? n : '/'; };
const field = (id, label, type, ac, hint='') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" class="inp" type="${type}" autocomplete="${ac}"${id === 'username' ? ' maxlength="30" autocapitalize="none" autocorrect="off" spellcheck="false"' : ''} aria-describedby="${id}Err${hint ? ' ' + id + 'Hint' : ''}">${hint ? `<span class="hint" id="${id}Hint">${hint}</span>` : ''}<p class="err" id="${id}Err" hidden></p></div>`;
const showErr = (id, msg) => { const e = $(id + 'Err'), i = $(id); if (!e) return; e.textContent = msg || ''; e.hidden = !msg; if (i) msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); };
const bar = t => `<div class="bar"><a class="ic" href="${esc(next())}" aria-label="Back">${back}</a><h1 id="h1" tabindex="-1">${t}</h1></div>`;

const render = () => { const me = API.me();
  if (me && !me.guest) { $('view').innerHTML = bar('Your account') + `<div class="pad"><h2 class="h">Signed in</h2><p class="body">${esc(me.name)} · ${esc(me.username)}</p>
    <p class="body">Your orders, SwipeFinance balance and investments are saved to this account and follow you to any device.</p>
    <div style="display:grid;gap:8px;margin-top:16px"><a class="btn primary" href="${esc(next())}">Continue</a><button type="button" class="btn secondary" id="out">Sign out</button></div></div>`;
    $('out').addEventListener('click', () => { API.signOut(); API.toast('Signed out'); render(); }); return; }
  const reg = MODE === 'register';
  $('view').innerHTML = bar(reg ? 'Create your account' : 'Sign in') + `<div class="pad">
    <div class="seg" role="group" aria-label="Account" style="margin-top:16px"><button type="button" data-mode="register" aria-pressed="${reg}">Create account</button><button type="button" data-mode="signin" aria-pressed="${!reg}">Sign in</button></div>
    <p class="body" style="margin-top:16px">${reg ? 'You are using swipe as a guest. Create an account to keep your orders, balance and investments on every device. Nothing you did so far is lost.' : 'Sign in to see your orders, balance and investments.'}</p>
    <form id="f" novalidate>${reg ? field('name', 'Full name', 'text', 'name') : ''}${field('username', 'Username', 'text', 'username', reg ? '3 to 30 letters (a-z), numbers, dots or underscores.' : '')}${field('password', 'Password', 'password', reg ? 'new-password' : 'current-password', reg ? 'At least 8 characters.' : '')}
    <button type="submit" class="btn primary full" id="go" style="margin-top:8px">${reg ? 'Create account' : 'Sign in'}</button></form></div>
    <p class="note">Design sample: accounts are stored on the swipe server; money shown in the apps is sample money.</p>`;
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { MODE = b.dataset.mode; render(); }));
  $('f').addEventListener('submit', async e => { e.preventDefault(); ['name', 'username', 'password'].forEach(k => showErr(k, ''));
    const name = $('name')?.value.trim(), username = $('username').value.trim(), pw = $('password').value; let bad = '';
    if (reg && !name) { showErr('name', 'Enter your name.'); bad = bad || 'name'; }
    if (reg ? !/^[A-Za-z0-9._]{3,30}$/.test(username) : !username) { showErr('username', !username ? (reg ? 'Enter a username.' : 'Enter your username.') : 'Use 3 to 30 letters (a-z), numbers, dots or underscores.'); bad = bad || 'username'; }
    if (reg ? pw.length < 8 : !pw) { showErr('password', reg ? 'Use at least 8 characters.' : 'Enter your password.'); bad = bad || 'password'; }
    if (bad) return $(bad).focus();
    const go = $('go'); go.disabled = true;
    try { await (reg ? API.register(name, username, pw) : API.signIn(username, pw)); API.toast(reg ? 'Account created' : 'Signed in'); location.href = next(); }
    catch (er) { go.disabled = false; if (er.field && $(er.field + 'Err')) { showErr(er.field, er.message); $(er.field).focus(); } else API.toast(er.message); } });
  $('h1').focus(); };
render();
}
}
