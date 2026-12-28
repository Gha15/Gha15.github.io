/* =====================================================================
   matixthemathclub.com (Nov 2026)
   - Home: an ad for the Matix app.
       Google Play button, set by the owner at /site/playstore:
         link (default) → "Get it on Google Play"
         soon → 🔒 coming soon
       App Store button, set by the owner at /site/appstore:
         link → App Store, testflight → TestFlight, nothing → 🔒 coming soon
   - Accounts are the app's accounts (same database, same password
     scrambling via matix-crypt.js, same email system):
       sign in with username OR email, create an account with an email,
       6-digit email codes (verify, forgot password, change email; the app
       sends 8-character codes since 1.2.5 and both are accepted here),
       sent with the club's EmailJS settings (/config/emailjs).
   - Signed in → top menu: Interactive games (at home / in class: pick the
     class (grade), two teams take turns), Download app,
     and 👑 Owner for the owner only (it is never added for anyone else):
       user upgrading, email sending settings, store buttons.
   - 🍎 Teachers (the "I'm a teacher" box when creating an account, or
     My account → Teacher tools) get the Teacher tab: quizzes played live
     with 🎯 Matix Present (assets/matix-present.js). Students join at
     /join with the Game PIN, no account needed.
   - Every page has its own link (sent through 404.html for clean paths):
       /games/<game id>        open that game straight away
       /teacher                Teacher tab        /live/<PIN>  the board
       /present/<user>/<set>   a slideshow (diaporama), open to anybody
       /join                   join a Matix Present game
   - The previous site (/temp) was removed in Dec 2026.
   ===================================================================== */
(function () {
'use strict';
var D = document, W = window;
var FB = 'https://matix-1d538-default-rtdb.firebaseio.com';
W.FB = FB; /* the arcade uses it to sync best scores */
var PLAY_TEST_DEFAULT = 'https://play.google.com/apps/testing/com.matixmathclubappandroid.app';
var PLAY = 'https://play.google.com/store/apps/details?id=com.matixmathclubappandroid.app';
var OWNERS = ['ghadi', 'yara', 'marwan']; /* forever owners: always owners, can never be removed or deleted */
var CODE_MIN = 15, MAX_TRIES = 5, RESEND_MS = 45000;
function $(id) { return D.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function enc(s) { return encodeURIComponent(s); }
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } }
function toast(msg, kind) {
  var t = D.createElement('div'); t.className = 'toast' + (kind === 'err' ? ' err' : ''); t.setAttribute('role', 'status'); t.textContent = msg;
  D.body.appendChild(t); setTimeout(function () { t.remove(); }, 2800);
}

/* ---------------- database (same scrambling as the app) ---------------- */
function xf(path, data, dir) { try { return typeof W.mxCryptXform === 'function' ? W.mxCryptXform(FB, path, data, dir) : data; } catch (e) { return data; } }
/* Firebase Auth (MAT-22, assets/matix-auth.js): every call carries the signed-in member's token.
   tok = another account's token (a teacher writing a new student's own records). */
function dbUrl(path, tok) {
  var u = FB + path + '.json';
  if (tok) return Promise.resolve(u + (u.indexOf('?') < 0 ? '?' : '&') + 'auth=' + enc(tok));
  return W.mxDbUrl ? W.mxDbUrl(u) : Promise.resolve(u);
}
function req(path, method, data, raw, tok) {
  var o = { method: method || 'GET' };
  if (data !== undefined) { o.headers = { 'Content-Type': 'application/json' }; o.body = JSON.stringify(raw ? data : xf(path, data, 'enc')); }
  return dbUrl(path, tok).then(function (u) { return fetch(u, o); }).then(function (r) { if (!r.ok) throw new Error('db ' + r.status); return r.json(); })
    .then(function (d) { return raw || method === 'DELETE' ? d : xf(path, d, 'dec'); });
}
function fbGet(path, raw) { return req(path, 'GET', undefined, raw); }
function fbPut(path, data, raw, tok) { return req(path, 'PUT', data, raw, tok); }
function fbPatch(path, data) { return req(path, 'PATCH', data); }
function fbDel(path) { return req(path, 'DELETE'); }
function fbPost(path, data) { return req(path, 'POST', data, true); }

/* ---------------- email helpers (same as the app) ---------------- */
function normU(u) { return String(u || '').toLowerCase().replace(/[^a-z0-9_]/g, ''); }
function normE(e) { return String(e || '').trim().toLowerCase(); }
function validEmail(e) { return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(e) && e.length <= 120; }
function maskEmail(e) { e = String(e || ''); var i = e.indexOf('@'); if (i < 1) return e; var n = e.slice(0, i); return n.slice(0, Math.min(2, n.length)) + '•••' + e.slice(i); }
function sha(s) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
function emailKey(e) { return sha('matix-email:' + normE(e)); }
function newCode() { var a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1000000).padStart(6, '0'); }
var CFG = null;
function loadCfg(force) {
  if (CFG && !force && emailReady()) return Promise.resolve(CFG); /* "off" is never remembered */
  return fbGet('/config/emailjs', true).then(function (v) { v = v || {}; CFG = { serviceId: v.serviceId || '', templateId: v.templateId || '', publicKey: v.publicKey || '' }; return CFG; })
    .catch(function () { CFG = CFG || {}; return CFG; });
}
function emailReady() { return !!(CFG && CFG.serviceId && CFG.templateId && CFG.publicKey); }
/* the subject is "<code> " + this text: with the code first, Gmail and phones can show their own Copy code button */
var PURPOSE = {
  verify: { subject: 'is your Matix code', message: 'Use this code to verify your email for Matix.' },
  reset: { subject: 'is your Matix password reset code', message: 'Use this code to reset your Matix password. If you did not ask for this, you can ignore this email.' },
  change: { subject: 'is your code to confirm your new Matix email', message: 'Use this code to confirm this new email address for your Matix account.' },
  signin: { subject: 'is your Matix sign-in code', message: 'Use this code for two-step sign-in on Matix. If you did not try to sign in, ignore this email and change your password.' },
  alias: { subject: 'is your code to confirm your Matix backup email', message: 'Use this code to add this address as the backup email of your Matix account.' },
  test: { subject: 'is your Matix test code', message: 'Email sending works. This is a test code.' }
};
/* MAT-21: "purpose" (verify / reset / change / signin / alias / test) lets the EmailJS template use fixed text per purpose;
   subject and message are still sent so the current template and store apps keep working. */
function sendMail(to, user, code, purpose) {
  return loadCfg().then(function () {
    if (!emailReady()) throw new Error('noservice');
    var p = PURPOSE[purpose] || PURPOSE.verify;
    return fetch('https://api.emailjs.com/api/v1.0/email/send', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_id: CFG.serviceId, template_id: CFG.templateId, user_id: CFG.publicKey,
        template_params: { purpose: PURPOSE[purpose] ? purpose : 'verify', to_email: to, email: to, to_name: user, username: user, code: code, passcode: code, subject: code + ' ' + p.subject, message: p.message, expires: String(CODE_MIN), app_name: 'Matix' } }) })
      .then(function (r) { if (!r.ok) throw new Error('send ' + r.status); return true; });
  });
}
function issueCode(u, purpose, to, extra) {
  var path = '/authCodes/' + enc(u);
  return fbGet(path).catch(function () { return null; }).then(function (cur) {
    if (cur && cur.purpose === purpose && cur.sentAt && Date.now() - cur.sentAt < RESEND_MS && (!extra || !extra.email || cur.email === extra.email))
      throw new Error('wait:' + Math.ceil((RESEND_MS - (Date.now() - cur.sentAt)) / 1000));
    /* MAT-33: no old app can use a sign-in code, so it gets the stronger v:2 record (8 characters, PBKDF2) the app writes */
    var v2 = purpose === 'signin' || purpose === 'alias', code = v2 ? newCode8() : newCode(), salt = v2 ? randHex() : '';
    return (v2 ? codeHash2(normCode(code), u, purpose, salt) : sha(code + ':' + u + ':' + purpose)).then(function (h) {
      var rec = { purpose: purpose, exp: Date.now() + CODE_MIN * 60000, sentAt: Date.now(), tries: 0 };
      if (v2) { rec.v = 2; rec.salt = salt; rec.it = 150000; rec.h2 = h; } else rec.h = h;
      if (extra) for (var k in extra) rec[k] = extra[k];
      return fbPut(path, rec).then(function () { return sendMail(to, u, code, purpose).catch(function (e) { return fbDel(path).catch(function () {}).then(function () { throw e; }); }); });
    });
  });
}
/* MAT-16: the app (1.2.5) writes v:2 records: an 8-character code (ABCD-EFGH, no look-alike characters) stored as
   PBKDF2-SHA256 with a random salt in h2. The website still issues the old 6-digit records (h) so store apps 1.2.4
   and older can read a code the website sent; checkCode accepts both. */
var CODE_ABC_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;
function normCode(c) { return String(c || '').toUpperCase().replace(/[\s\-\u2010-\u2015]/g, ''); }
function unhex(h) { var a = new Uint8Array((h || '').length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
function codeHash2(code, u, purpose, saltHex, iter) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(code + ':' + u + ':' + purpose), 'PBKDF2', false, ['deriveBits'])
    .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: iter || 150000 }, k, 256); })
    .then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
}
function codeMatches(c, u, purpose, code) {
  if (c.v === 2 && c.salt && c.h2) {
    var k = normCode(code);
    if (!CODE_ABC_RE.test(k)) return Promise.resolve(false);
    return codeHash2(k, u, purpose, c.salt, c.it).then(function (h) { return h === c.h2; });
  }
  var d = String(code || '').replace(/\D/g, '');
  if (!c.h || d.length !== 6) return Promise.resolve(false);
  return sha(d + ':' + u + ':' + purpose).then(function (h) { return h === c.h; });
}
function checkCode(u, purpose, code) {
  var path = '/authCodes/' + enc(u);
  return fbGet(path).then(function (c) {
    if (!c || c.purpose !== purpose) return { err: 'none' };
    if (Date.now() > c.exp) return fbDel(path).then(function () { return { err: 'expired' }; });
    if ((c.tries || 0) >= MAX_TRIES) return { err: 'locked' };
    return codeMatches(c, u, purpose, code).then(function (ok) {
      if (!ok) return fbPatch(path, { tries: (c.tries || 0) + 1 }).then(function () { return { err: 'wrong', left: MAX_TRIES - (c.tries || 0) - 1 }; });
      return fbDel(path).then(function () { return { ok: true, rec: c }; });
    });
  });
}
function codeErr(r) { return r.err === 'expired' ? 'That code expired. Send a new one.' : r.err === 'locked' ? 'Too many wrong tries. Send a new code.' : r.err === 'none' ? 'No active code. Send a new one.' : 'Wrong code.' + (r.left > 0 ? ' Tries left: ' + r.left : ''); }
/* the password reset service (assets/matix-auth.js mxReset, api/reset on Vercel) */
function resetSvc() { var off = function () { return Promise.resolve({ err: 'off' }); }; return W.mxReset || { start: off, finish: off, setFor: off }; }
function resetErr(r) {
  var e = r && r.err;
  if (e === 'off') return 'Resetting a password needs the club’s help for now. Ask the owner (or your teacher) for a new password.';
  if (e === 'busy') return 'Too many tries. Wait a little and try again.';
  if (e === 'short') return 'Password too short (min 6).';
  if (e === 'input') return 'Type your username and a real email address.';
  if (e === 'denied') return 'You can’t set a new password for this account.';
  if (e === 'wrong') return 'Wrong code.' + (r.left > 0 ? ' Tries left: ' + r.left : '');
  if (e === 'expired' || e === 'locked' || e === 'none') return codeErr(r);
  return 'Something went wrong. Try again.';
}
W.mxResetErr = resetErr;
function sendErr(e) {
  var m = String(e && e.message || e);
  if (m.indexOf('wait:') === 0) return 'Wait a moment before asking for another code (' + m.slice(5) + 's).';
  if (m === 'noservice') return 'Email sending is not set up yet. Ask the owner.';
  return 'Could not send the email. Check your connection and try again.';
}
/* One email can be on many accounts (the same data as the app):
   /emailIndex/<hash> = one username (store apps 1.2.5 and older read only this: the first account that verified the email).
   /emailAccounts/<hash>/<user> = true: every account with this email, as main or as backup email. */
async function emailUsers(e) {
  var k = await emailKey(e);
  var r = await Promise.all([fbGet('/emailIndex/' + k, true), fbGet('/emailAccounts/' + k, true).catch(function () { return null; })]);
  var o = typeof r[0] === 'string' ? [r[0]] : [];
  Object.keys(r[1] || {}).forEach(function (u) { if (r[1][u] && o.indexOf(u) < 0) o.push(u); });
  return o.slice(0, 40);
}
async function linkEmail(u, e) {
  var k = await emailKey(e), v = {}; v[u] = true;
  if (typeof await fbGet('/emailIndex/' + k, true) !== 'string') await fbPut('/emailIndex/' + k, u, true);
  try { await fbPatch('/emailAccounts/' + k, v); } catch (x) {} /* refused: the email still works, only the list of accounts on it misses this one */
}
async function unlinkEmail(u, e) {
  try {
    var k = await emailKey(e), v = {}; v[u] = null; await fbPatch('/emailAccounts/' + k, v);
    if (await fbGet('/emailIndex/' + k, true) !== u) return;
    var next = (await emailUsers(e)).filter(function (x) { return x !== u; })[0];
    if (next) await fbPut('/emailIndex/' + k, next, true); else await fbDel('/emailIndex/' + k);
  } catch (x) {}
}
/* the backup email is stored scrambled like the main one */
function mail2(m) { var v = m && m.email2; return typeof v === 'string' && v ? normE(W.mxDec ? W.mxDec(v) : v) : ''; }
async function attachEmail(u, e) {
  e = normE(e);
  var m = await fbGet('/members/' + enc(u)) || {}, old = m.email ? normE(m.email) : '', two = mail2(m);
  if (old && old !== e && old !== two) await unlinkEmail(u, old);
  await linkEmail(u, e);
  var rec = { email: e, emailVerified: true, emailVerifiedAt: Date.now() }; if (two === e) rec.email2 = null;
  await fbPatch('/members/' + enc(u), rec);
}
async function attachBackup(u, e) {
  e = normE(e); var old = mail2(await fbGet('/members/' + enc(u)));
  if (old && old !== e) await unlinkEmail(u, old);
  await linkEmail(u, e);
  await fbPatch('/members/' + enc(u), { email2: W.mxEnc ? W.mxEnc(e) : e });
}

/* ---------------- account state ---------------- */
var ME = null, ROLE = 'user', TEACH = false, TEACH_OK = false, STUDENT = null, ADMIN = false;
function getUser() { return ss('mx_user') || ls('mx_site_user') || null; }
function setUser(u, keep) {
  ss('mx_user', u); ss('matix_auth_user', u);
  if (keep) ls('mx_site_user', u); else ls('mx_site_user', null);
  ME = u; ROLE = 'user'; TEACH = false; STUDENT = null; ADMIN = false; loadRole().then(paintAuth);
}
function signOut() { try { if (W.mxAuth) W.mxAuth.signOut(ME || getUser()); } catch (e) {} ss('mx_user', null); ss('matix_auth_user', null); ls('mx_site_user', null); ME = null; ROLE = 'user'; TEACH = false; STUDENT = null; ADMIN = false; paintAuth(); location.hash = '#/'; }
function isOwner() { return !!ME && (OWNERS.indexOf(ME) > -1 || ROLE === 'owner'); }
function isTeacher() { return !!ME && (TEACH || isOwner()); }
function isAdmin() { return !!ME && (ADMIN || isOwner()); }
function loadRole() {
  if (!ME) return Promise.resolve('user');
  TEACH_OK = false;
  fbGet('/school_admins/' + enc(ME), true).then(function (a) { var was = ADMIN; ADMIN = !!a; if (was !== ADMIN) paintAuth(); }).catch(function () {});
  fbGet('/student_of/' + enc(ME), true).then(function (st) { var was = !!STUDENT; STUDENT = st || null; if (was !== !!STUDENT) paintAuth(); }).catch(function () {});
  fbGet('/teachers/' + enc(ME), true).then(function (t) { var was = TEACH; TEACH = !!t || TEACH; TEACH_OK = true; if (was !== TEACH || /^#\/(teacher|live)/.test(location.hash)) paintAuth(); }).catch(function () { TEACH_OK = true; });
  return fbGet('/roles/' + enc(ME), true).then(function (r) { ROLE = String(r || '').toLowerCase() || 'user'; if (OWNERS.indexOf(ME) > -1) ROLE = 'owner'; return ROLE; })
    .catch(function () { return ROLE; });
}
function setTeacher(on) {
  return Promise.all([fbPut('/teachers/' + enc(ME), on ? true : null, true), fbPatch('/members/' + enc(ME), { teacher: !!on })]).then(function () { TEACH = !!on; paintAuth(); });
}
/* Passwords: the app (1.2.5) keeps passHash = SHA-256('matix:' + user + ':' + password) (mxPassHash in app.html, copied exactly).
   Older app versions in the stores only read the plain "password" field, so when the website sets a password it writes BOTH:
   the new hash (so the new app accepts it) and "password" (so older apps do). */
function passHash(u, p) { return sha('matix:' + u + ':' + p); }
/* MAT-18: flip to false (one line) once sign-in moves to Firebase Auth and store app 1.2.4 is gone; then the plain
   password is removed on the next password write (null deletes it on a PATCH and is skipped on a PUT). */
var MX_KEEP_PLAIN_PASSWORD = true;
/* /config/legacyOpen (FIREBASE_LOCKDOWN_PLAN.md): old apps are allowed unless it is exactly false. Then the plain password
   is no longer written and the old password check stops. Missing, unreadable or offline = still allowed. */
var LEGACY = null;
function legacy() {
  if (LEGACY) return LEGACY;
  LEGACY = fbGet('/config/legacyOpen', true).then(function (v) { var open = v !== false; MX_KEEP_PLAIN_PASSWORD = open; return open; }, function () { LEGACY = null; return true; });
  return LEGACY;
}
function A() { return W.mxAuth && W.mxAuth.on ? W.mxAuth : null; }
function passFields(u, p, extra) { return legacy().then(function () { return passHash(u, p); }).then(function (h) { var o = { password: MX_KEEP_PLAIN_PASSWORD ? p : null, passHash: h }; for (var k in (extra || {})) o[k] = extra[k]; return o; }); }
function passOk(u, p) {
  return fbGet('/members/' + enc(u)).then(function (m) {
    if (!m || !p) return false;
    if (m.passHash) return passHash(u, p).then(function (h) { return h === m.passHash; });
    return !!(m.password && m.password === p);
  });
}
/* one account: Firebase Auth first; only when it says "no" (not moved yet, or a password changed since the last import)
   the old check, and only while old apps are allowed */
function passTry(u, pass) {
  var a = A();
  if (!a) return passOk(u, pass);
  return a.signIn(u, pass).then(function (res) {
    if (res === 'ok') return true;
    return legacy().then(function (open) {
      if (!open) return false;
      return passOk(u, pass).then(function (ok) { if (ok && res === 'no') a.link(u, pass); return ok; });
    });
  });
}
function signIn(id, pass) {
  id = String(id || '').trim();
  if (!id || !pass) return Promise.resolve('Enter your username (or email) and password.');
  /* by email: only the accounts on it that this password opens; more than one = { pick } */
  var mail = id.indexOf('@') > 0;
  var who = mail ? emailUsers(id) : Promise.resolve([id.toLowerCase().replace(/\s+/g, '')]);
  return who.then(function (l) {
    if (!l.length) return 'No account uses that email.';
    return Promise.all(l.map(function (u) { return passTry(u, pass); })).then(function (good) {
      l = l.filter(function (u, i) { return good[i]; });
      if (!l.length) return 'Wrong username/email or password.';
      if (l.length > 1) return { pick: { list: l, pass: pass } };
      var u = l[0];
      return fbGet('/bans/' + enc(u), true).then(function (b) {
        if (b) { if (A()) A().signOut(u); return 'This account has been suspended by the owner.'; }
        /* MAT-33: two-step sign-in. { two } = ask for the code first, nobody is signed in yet */
        return tfNeeded(u).then(function (t) { return t ? { two: t } : { ok: u }; });
      });
    });
  }).catch(function () { return 'Could not reach Matix. Check your connection.'; });
}
function join(rawU, email, pass, teacher, admin) {
  var u = normU(rawU); email = normE(email);
  if (u.length < 2) return Promise.resolve('Pick a username with at least 2 letters or numbers.');
  if (!validEmail(email)) return Promise.resolve('Enter a real email address.');
  if (!pass || pass.length < 6) return Promise.resolve('Use a password with at least 6 characters.'); /* MAT-22: Firebase Auth needs 6 */
  return Promise.all([fbGet('/members/' + enc(u), true).catch(function () { return null; }), fbGet('/directory/' + enc(u), true).catch(function () { return null; })]).then(function (r) {
    if (r[0] || r[1]) return 'That username is taken.';
    return (A() ? A().create(u, pass) : Promise.resolve('off')).then(function (c) {
      if (c === 'taken') throw { taken: 1 };
      if (c === 'weak') throw { weak: 1 };
      return passFields(u, pass, { joinedAt: Date.now(), testUser: true, email: email, emailVerified: false }).then(function (rec) {
      if (teacher || admin) rec.teacher = true;
      if (admin) rec.schoolAdmin = true;
      return fbPut('/members/' + enc(u), rec);
      }).then(function () {
        fbPut('/directory/' + enc(u), { joinedAt: Date.now(), testUser: true }, true).catch(function () {});
        fbPut('/profiles/' + enc(u), { displayName: u, bio: '', updatedAt: Date.now() }).catch(function () {});
        if (teacher || admin) { TEACH = true; fbPut('/teachers/' + enc(u), true, true).catch(function () {}); }
        if (admin) { ADMIN = true; fbPut('/school_admins/' + enc(u) + '/_', true, true).catch(function () {}); }
        return { ok: u, email: email };
      });
    });
  }).catch(function (x) {
    if (x && x.taken) return 'That username is taken.';
    if (x && x.weak) return 'Use a password with at least 6 characters.';
    return 'Could not reach Matix. Check your connection.';
  });
}

/* ---------------- two-step sign-in (MAT-33), opt-in: the same rules and the same data as the app (js/matix-account.js) ----------------
   /members/<u>/twoFactor = { on: true, since, backup: [{ salt, h }], totp: { s, at, last, fails, failAt } }, always PATCHed.
   totp = an authenticator app (assets/matix-totp.js): its code is asked first, and no email is sent unless the member asks. After the password and the ban check,
   a code is emailed (purpose "signin") or a backup code is used; a right code is remembered on this device for 30 days.
   Email sending off: nobody can turn it on, and members who have it are let in with a warning.
   While the database is open (MAT-15) anyone who can write to it can remove the field, and store apps 1.2.4 / 1.2.5 don't ask. */
var TF_DAYS = 30, TF_CODES = 8, TF_FAILS = 0, CODE_ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function randHex() { return Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
function newCode8() {
  var out = '', b = new Uint8Array(1), n = CODE_ABC.length, lim = 256 - (256 % n);
  while (out.length < 8) { crypto.getRandomValues(b); if (b[0] < lim) out += CODE_ABC.charAt(b[0] % n); }
  return out.slice(0, 4) + '-' + out.slice(4);
}
function tfKey(u) { return 'mx_2fa_ok_' + u; }
function tfRemember(u, since) { ls(tfKey(u), JSON.stringify({ until: Date.now() + TF_DAYS * 86400000, since: since || 0 })); }
function tfRemembered(u, tf) {
  try { var v = JSON.parse(ls(tfKey(u)) || 'null'); return !!v && v.since === (tf.since || 0) && v.until > Date.now() && v.until <= Date.now() + TF_DAYS * 86400000; } catch (e) { return false; }
}
function tfLeft(tf) { var b = tf && tf.backup; return b ? Object.keys(b).filter(function (k) { return b[k]; }).length : 0; }
async function tfMakeBackup(u) {
  var codes = [], list = [];
  for (var i = 0; i < TF_CODES; i++) { var c = newCode8(), salt = randHex(); codes.push(c); list.push({ salt: salt, h: await codeHash2(normCode(c), u, 'backup', salt) }); }
  return { codes: codes, list: list };
}
/* a backup code works once; wrong tries count on the same record as the emailed code */
async function tfUseBackup(u, code) {
  var cp = '/authCodes/' + enc(u), bp = '/members/' + enc(u) + '/twoFactor/backup', rec = await fbGet(cp);
  if (rec && rec.purpose !== 'signin') rec = null;
  if (TF_FAILS >= MAX_TRIES || (rec && (rec.tries || 0) >= MAX_TRIES)) return { err: 'locked' };
  var k = normCode(code), b = await fbGet(bp, true) || {}, hit = null;
  if (CODE_ABC_RE.test(k)) for (var i in b) { if (b[i] && b[i].salt && await codeHash2(k, u, 'backup', b[i].salt) === b[i].h) { hit = i; break; } }
  if (hit === null) {
    TF_FAILS++;
    if (rec) await fbPatch(cp, { tries: (rec.tries || 0) + 1 });
    return { err: 'wrong', left: MAX_TRIES - Math.max(TF_FAILS, rec ? (rec.tries || 0) + 1 : 0) };
  }
  await fbPut(bp + '/' + hit, null, true);
  if (rec) { try { await fbDel(cp); } catch (e) {} }
  return { ok: true, left: tfLeft({ backup: b }) - 1 };
}
/* is a code needed now? null = no; a failed read rejects, so it never lets anyone skip the code */
async function tfNeeded(u) {
  var m = await fbGet('/members/' + enc(u)) || {}, tf = m.twoFactor;
  if (!tf || tf.on !== true || tfRemembered(u, tf)) return null;
  var c = await fbGet('/config/emailjs', true) || {};
  CFG = { serviceId: c.serviceId || '', templateId: c.templateId || '', publicKey: c.publicKey || '' }; /* sendMail uses the fresh settings too */
  if (!emailReady() && !tf.totp) { toast('Two-step sign-in is on, but Matix cannot send emails right now. You were let in with your password only.', 'err'); return null; }
  return { u: u, since: tf.since || 0, ways: tfWays(m, true) };
}
/* the authenticator code file is only loaded when it is needed */
function totpLib() {
  if (W.mxTotp) return Promise.resolve(W.mxTotp);
  return new Promise(function (ok, no) { var s = D.createElement('script'); s.src = '/assets/matix-totp.js?v=1'; s.onload = function () { ok(W.mxTotp); }; s.onerror = function () { no(new Error('load')); }; D.head.appendChild(s); });
}
/* a 6-digit code from the authenticator app. A code works once; 5 wrong ones = wait 15 minutes (or use another way). */
async function tfUseApp(u, code) {
  var lib = await totpLib(), p = '/members/' + enc(u) + '/twoFactor/totp', t = await fbGet(p); if (!t || !t.s) return { err: 'none' };
  var n = t.failAt && Date.now() - t.failAt < CODE_MIN * 60000 ? t.fails || 0 : 0;
  if (n >= MAX_TRIES) return { err: 'applocked' };
  var step = await lib.check(W.mxDec ? W.mxDec(t.s) : t.s, code, t.last);
  if (!step) { await fbPatch(p, { fails: n + 1, failAt: Date.now() }); return { err: 'wrong', left: MAX_TRIES - n - 1 }; }
  await fbPatch(p, { last: step, fails: null, failAt: null }); return { ok: true };
}
/* which ways this member has */
function tfWays(m, withBackup) {
  var tf = m.twoFactor || {}, to = [];
  if (emailReady()) { if (m.email && (m.emailVerified || !tf.totp)) to.push(normE(m.email)); if (mail2(m)) to.push(mail2(m)); }
  return { app: !!tf.totp, to: to, backup: withBackup };
}
/* the code form, shared by the sign-in dialog and My account */
function tfForm(go) {
  return '<form id="tfF"><p class="sub" id="tfSub">Sending…</p><label><span id="tfLab">8-character code</span><input id="tfC" class="code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="11" placeholder="ABCD-EFGH"></label>'
    + '<div class="err" id="tfE" role="alert"></div><button class="btn pri wide" id="tfGo">' + esc(go) + '</button></form><p class="swap" id="tfAlt"></p>';
}
function tfWire(u, o, onOk) {
  var way = o.app ? 'app' : 'mail', to = o.to[0] || '', sent = '';
  function link(id, txt, fn) {
    var b = D.createElement('button'), alt = $('tfAlt'); b.type = 'button'; b.className = 'link'; b.id = id; b.textContent = txt;
    b.onclick = function () { $('tfE').textContent = ''; $('tfC').value = ''; fn(); };
    if (alt.childNodes.length) alt.appendChild(D.createTextNode(' · ')); alt.appendChild(b);
  }
  function go2(w) { way = w; paint(); $('tfC').focus(); }
  function mailTo(a) { to = a; way = 'mail'; if (sent === a) go2('mail'); else send(true); }
  function paint() {
    if (!$('tfSub')) return;
    $('tfSub').innerHTML = way === 'app' ? 'Type the 6-digit code your authenticator app shows for Matix.' : way === 'bk' ? 'Type one of the 8 backup codes you saved. Each one works once.'
      : sent === to && to ? 'We emailed a code to <b>' + esc(maskEmail(to)) + '</b>. It works for 15 minutes.' : 'We could not email a code. Try again, or use a backup code.';
    $('tfLab').textContent = way === 'bk' ? 'Backup code' : way === 'app' ? '6-digit code' : '8-character code';
    $('tfC').placeholder = way === 'app' ? '123456' : 'ABCD-EFGH'; $('tfC').inputMode = way === 'app' ? 'numeric' : 'text';
    $('tfAlt').innerHTML = '';
    if (way === 'mail' && to) link('tfResend', 'Send a new code', function () { send(false); });
    if (o.app && way !== 'app') link('tfApp', 'Use your authenticator app', function () { go2('app'); });
    if (o.to[0] && (way !== 'mail' || to !== o.to[0])) link('tfMail', o.app ? 'Email me a code' : 'Use the emailed code', function () { mailTo(o.to[0]); });
    if (o.to[1] && (way !== 'mail' || to !== o.to[1])) link('tfMail2', 'Send it to my backup email', function () { mailTo(o.to[1]); });
    if (o.backup && way !== 'bk') link('tfBk', 'Use a backup code', function () { go2('bk'); });
  }
  function send(first) {
    if (!to) { paint(); return; }
    var a = to; if ($('tfSub')) $('tfSub').textContent = 'Sending…';
    issueCode(u, 'signin', a, { email: a }).then(function () { sent = a; TF_FAILS = 0; paint(); if (!first) toast('📬 New code sent'); }, function (x) {
      /* asked again within 45 seconds: the code from before still works */
      if (first && String(x && x.message).indexOf('wait:') === 0) { sent = a; paint(); return; }
      paint(); if ($('tfE')) $('tfE').textContent = sendErr(x);
    });
  }
  $('tfC').focus();
  $('tfF').onsubmit = async function (e) {
    e.preventDefault();
    var go = $('tfGo'), er = $('tfE'), v = $('tfC').value, w = way; er.textContent = ''; if (!v) return;
    go.disabled = true;
    try {
      var r = w === 'app' ? await tfUseApp(u, v) : w === 'bk' ? await tfUseBackup(u, v) : await checkCode(u, 'signin', v);
      if (r.ok) { TF_FAILS = 0; await onOk(w === 'bk' ? r.left : null); return; }
      er.textContent = r.err === 'applocked' ? 'Too many wrong tries. Wait 15 minutes, or use another way.' : codeErr(r);
    } catch (x) { er.textContent = 'Something went wrong. Try again.'; }
    go.disabled = false;
  };
  if (way === 'mail') send(true); else paint();
}
/* My account → Two-step sign-in. Student accounts made by a teacher don't get it. */
function tfSection(m) {
  var tf = m.twoFactor, on = !!(tf && tf.on === true), app = on && !!tf.totp, why = '', P = '<p class="sub" style="margin:6px 0 0">';
  if (!on) { if (!m.email || !m.emailVerified) why = 'For email codes, connect and verify an email first.'; else if (!emailReady()) why = 'Email sending is off right now, so email codes cannot be turned on.'; }
  /* the app can be removed only when email codes are left to use */
  var canApp = !on || !app || (m.email && m.emailVerified && emailReady());
  return '<div class="kv teachrow"><span>🛡️ Two-step sign-in</span><b id="tfState">' + (on ? 'On' : 'Off') + '</b></div>'
    + P + 'Asks for a code from your email or an authenticator app when you sign in on the website and in the newest app. Older versions of the app still only ask for your password.</p>'
    + (on ? P + '<span>Authenticator app</span>: <b>' + (app ? 'On' : 'Off') + '</b></p>' + P + '<span>Backup codes left:</span> <b>' + tfLeft(tf) + '</b></p>' + P + 'For new backup codes, turn it off and on again.</p>'
      : isTeacher() || isAdmin() ? P + '⭐ You look after other people’s accounts, so we suggest turning this on.</p>' : '')
    + (why ? P + why + '</p>' : '')
    + '<div class="row-btns">' + (canApp ? '<button type="button" class="btn ' + (on ? 'ghost' : 'pri') + '" id="acTfA">📱 <span>' + (!on ? 'Use an authenticator app' : app ? 'Remove the authenticator app' : 'Add an authenticator app') + '</span></button>' : '')
    + '<button type="button" class="btn ghost" id="acTf"' + (why ? ' disabled' : '') + '>' + (on ? 'Turn off' : 'Use email codes') + '</button></div><div id="tfStep" class="mini"></div>';
}
/* asks for the current password inside `step`, then goes on */
function askPass(step, next) {
  step.innerHTML = '<form id="tfPF" class="mini">' + fld('Current password', 'tfP', 'password', 'current-password') + '<button class="btn pri" id="tfNext">Continue</button><div class="err" id="tfPE" role="alert"></div></form>';
  $('tfP').focus();
  $('tfPF').onsubmit = function (e) {
    e.preventDefault(); $('tfPE').textContent = '';
    passOk(ME, $('tfP').value).then(function (ok) { if (!ok) { $('tfPE').textContent = 'Wrong password.'; return; } return next(); })
      .catch(function () { if ($('tfPE')) $('tfPE').textContent = 'Something went wrong. Try again.'; });
  };
}
function tfWireSection(m, again) {
  var b = $('acTf'), a = $('acTfA'), step = $('tfStep'), u = ME, on = !!(m.twoFactor && m.twoFactor.on === true); if (!b) return;
  /* saves twoFactor (totp = the authenticator app, if that is how it was turned on) and shows the backup codes once */
  async function start(totp) {
    var k = await tfMakeBackup(u), since = Date.now(), tf = { on: true, since: since, backup: k.list }; if (totp) tf.totp = totp;
    await fbPatch('/members/' + enc(u), { twoFactor: tf });
    tfRemember(u, since); $('tfState').textContent = 'On'; b.disabled = true; if (a) a.disabled = true;
    step.innerHTML = '<p class="sub"><b>Two-step sign-in is on</b></p><p class="sub">Save these 8 backup codes now. They are shown only once. Each one signs you in one time if you cannot get a code.</p>'
      + '<pre id="tfCodes" data-mx-mask translate="no" style="font:700 1.05rem/1.9 ui-monospace,monospace;text-align:center;user-select:all;-webkit-user-select:all">' + k.codes.map(esc).join('\n') + '</pre>'
      + '<div class="row-btns"><button type="button" class="btn ghost" id="tfCopy">📋 Copy</button><button type="button" class="btn pri" id="tfDone">I saved them</button></div>';
    $('tfCopy').onclick = function () { copy(k.codes.join('\n')); };
    $('tfDone').onclick = again;
  }
  function copy(t) { try { navigator.clipboard.writeText(t).then(function () { toast('Copied'); }, function () {}); } catch (x) {} }
  b.onclick = function () {
    if (!on) { step.innerHTML = tfForm('Turn on'); tfWire(u, { app: false, to: [normE(m.email)], backup: false }, function () { return start(null); }); return; }
    askPass(step, function () {
      step.innerHTML = tfForm('Turn off');
      tfWire(u, tfWays(m, true), async function () { await fbPatch('/members/' + enc(u), { twoFactor: null }); ls(tfKey(u), null); toast('Two-step sign-in is off'); again(); });
    });
  };
  if (a) a.onclick = function () {
    askPass(step, async function () {
      if (on && m.twoFactor.totp) {
        step.innerHTML = tfForm('Remove');
        tfWire(u, tfWays(m, true), async function () { await fbPatch('/members/' + enc(u) + '/twoFactor', { totp: null }); toast('Authenticator app removed'); again(); });
        return;
      }
      /* password → QR code and setup key → a code from the app */
      var lib = await totpLib(), s = lib.newSecret(), url = lib.uri(u, s);
      step.innerHTML = '<p class="sub">Open any authenticator app or browser extension and scan this code.</p>'
        + '<div id="tfQr" data-mx-private style="width:190px;height:190px;margin:12px auto;background:#fff;border-radius:12px;overflow:hidden"></div>'
        + '<p class="sub">Cannot scan it? Type this setup key in the app instead:</p>'
        + '<pre id="tfKey" data-mx-mask translate="no" style="font:700 .95rem/1.7 ui-monospace,monospace;text-align:center;white-space:pre-wrap;user-select:all;-webkit-user-select:all">' + esc(lib.pretty(s)) + '</pre>'
        + '<div class="row-btns" style="justify-content:center"><button type="button" class="btn ghost" id="tfKeyCopy">📋 <span>Copy setup key</span></button><a class="btn ghost" id="tfOpen" data-mx-mask href="' + esc(url) + '">Open in an app on this device</a></div>'
        + '<form id="tfAF" class="mini"><label><span>6-digit code from the app</span><input id="tfA" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"></label><div class="err" id="tfAE" role="alert"></div><button class="btn pri wide" id="tfAGo">Turn on</button></form>';
      lib.qr($('tfQr'), url);
      $('tfKeyCopy').onclick = function () { copy(s); };
      $('tfAF').onsubmit = async function (e) {
        e.preventDefault(); var er = $('tfAE'), go = $('tfAGo'); er.textContent = ''; go.disabled = true;
        try {
          var n = await lib.check(s, $('tfA').value, 0);
          if (!n) { er.textContent = 'That code is not right. Check that the clock on your phone is set to automatic, then type the newest code.'; go.disabled = false; return; }
          var rec = { s: W.mxEnc ? W.mxEnc(s) : s, at: Date.now(), last: n };
          if (on) { await fbPatch('/members/' + enc(u) + '/twoFactor', { totp: rec }); toast('Authenticator app added'); again(); } else await start(rec);
        } catch (x) { er.textContent = 'Something went wrong. Try again.'; go.disabled = false; }
      };
    });
  };
}

/* ---------------- sign-in / join / verify / forgot (one dialog, several steps) ---------------- */
var lastFocus = null, KEEP = true;
function openAuth(view, arg) { lastFocus = D.activeElement; $('authModal').hidden = false; showView(view || 'signin', arg); }
/* emptied too: the code form has the same ids as the one in My account */
function closeAuth() { $('authModal').hidden = true; $('authBody').innerHTML = ''; if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {} }
function fld(label, id, type, ac, ph) { return '<label>' + esc(label) + '<input id="' + id + '" type="' + (type || 'text') + '"' + (ac ? ' autocomplete="' + ac + '"' : '') + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (type === 'text' || !type ? ' autocapitalize="none" spellcheck="false"' : '') + '></label>'; }
function codeFld(id) { return '<label>6-digit code<input id="' + id + '" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="11" placeholder="••••••"></label>'; }
function showView(v, arg) {
  var b = $('authBody'), h = '';
  if (v === 'signin') {
    h = '<h2 id="authTitle">Sign in to Matix</h2><p class="sub">Use your username or email, and the same password as the app.</p><form id="af">'
      + fld('Username or email', 'aU', 'text', 'username') + fld('Password', 'aP', 'password', 'current-password')
      + '<label class="check"><input type="checkbox" id="aK"' + (KEEP ? ' checked' : '') + '> Keep me signed in on this device</label>'
      + '<div class="err" id="aE" role="alert"></div><button class="btn pri wide" id="aGo">Sign in</button></form>'
      + '<p class="legal">By signing in or creating an account you agree to our <a href="/privacy/#privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>'
      + '<p class="swap"><button type="button" class="link" id="aForgot">Forgot your password?</button></p>'
      + '<p class="swap">New to Matix? <button type="button" class="link" id="aJoin">Create an account</button></p>'
      + '<p class="swap"><button type="button" class="btn ghost" id="aKid">🎒 I’m a student</button></p>';
  } else if (v === 'kid') {
    h = '<h2 id="authTitle">🎒 I’m a student</h2><p class="sub">Your teacher made your account. Type the username and password your teacher gave you.</p><form id="af">'
      + fld('Username', 'aU', 'text', 'username', 'e.g. lina245') + fld('Password', 'aP', 'password', 'current-password')
      + '<label class="check"><input type="checkbox" id="aK"' + (KEEP ? ' checked' : '') + '> Keep me signed in on this device</label>'
      + '<div class="err" id="aE" role="alert"></div><button class="btn pri wide" id="aGo">Sign in</button></form>'
      + '<p class="swap">Forgot your password? Ask your teacher for a new one.</p><p class="swap"><button type="button" class="link" id="aIn">← Back to sign in</button></p>';
  } else if (v === 'join') {
    h = '<h2 id="authTitle">Create your Matix account</h2><p class="sub">It works in the app too. We send a code to your email to check it is yours.</p><form id="af">'
      + fld('Username', 'aU', 'text', 'username', 'yourname') + fld('Email', 'aM', 'email', 'email', 'you@example.com') + fld('Password', 'aP', 'password', 'new-password')
      + '<label class="check teach"><input type="checkbox" id="aT"> 🍎 I’m a teacher (make quizzes and run Matix Present in class)</label>'
      + '<label class="check teach"><input type="checkbox" id="aA"> 🏫 I’m a school administrator (I make the school and add its teachers)</label>'
      + '<label class="check"><input type="checkbox" id="aK"' + (KEEP ? ' checked' : '') + '> Keep me signed in on this device</label>'
      + '<div class="err" id="aE" role="alert"></div><button class="btn pri wide" id="aGo">Create account</button></form>'
      + '<p class="legal">By signing in or creating an account you agree to our <a href="/privacy/#privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>'
      + '<p class="swap">Already have an account? <button type="button" class="link" id="aIn">Sign in</button></p>';
  } else if (v === 'two') {
    h = '<h2 id="authTitle">🛡️ Two-step sign-in</h2>' + tfForm('Sign in')
      + '<p class="swap">None of these work for you? Ask the owner to turn two-step sign-in off.</p><p class="swap"><button type="button" class="link" id="aIn">← Back to sign in</button></p>';
  } else if (v === 'pick') {
    h = '<h2 id="authTitle">👥 Which account?</h2><p class="sub">This email has more than one account. Pick the one to open.</p>'
      + arg.list.map(function (u, i) { return '<button type="button" class="btn pri wide" data-pk="' + i + '" style="margin-top:8px" translate="no">@' + esc(u) + '</button>'; }).join('')
      + '<div class="err" id="aE" role="alert"></div><p class="swap"><button type="button" class="link" id="aIn">← Back to sign in</button></p>';
  } else if (v === 'verify') {
    h = '<h2 id="authTitle">📬 Check your email</h2><p class="sub">We sent a 6-digit code to <b>' + esc(maskEmail(arg.email)) + '</b>. It works for 15 minutes.</p><form id="af">'
      + codeFld('aC') + '<div class="err" id="aE" role="alert"></div><button class="btn pri wide" id="aGo">Verify my email</button></form>'
      + '<p class="swap"><button type="button" class="link" id="aResend">Send a new code</button> · <button type="button" class="link" id="aLater">Later</button></p>';
  } else if (v === 'forgot') {
    h = '<h2 id="authTitle">🔑 Forgot your password?</h2><p class="sub">Type your username and the email on your account. We will email you an 8-character code.</p><form id="af">'
      + fld('Username', 'aU', 'text', 'username') + fld('Email', 'aM', 'email', 'email') + '<div class="err" id="aE" role="alert"></div><button class="btn pri wide" id="aGo">Send reset code</button></form>'
      + '<p class="swap"><button type="button" class="link" id="aIn">← Back to sign in</button></p>';
  } else if (v === 'reset') {
    h = '<h2 id="authTitle">📬 Check your email</h2><p class="sub">If the username and email match, we sent an 8-character code to <b>' + esc(maskEmail(arg.email)) + '</b>. It works for 15 minutes.</p><form id="af">'
      + '<label>8-character code<input id="aC" class="code" autocomplete="one-time-code" autocapitalize="characters" maxlength="11" placeholder="ABCD-EFGH"></label>' + fld('New password', 'aP', 'password', 'new-password') + fld('Repeat new password', 'aP2', 'password', 'new-password')
      + '<div class="err" id="aE" role="alert"></div><button class="btn pri wide" id="aGo">Change password</button></form>'
      + '<p class="swap"><button type="button" class="link" id="aResend">Send a new code</button> · <button type="button" class="link" id="aIn">Back to sign in</button></p>';
  }
  b.innerHTML = h;
  var f = b.querySelector('input'); if (f) f.focus();
  function on(id, fn) { var n = $(id); if (n) n.onclick = fn; }
  on('aJoin', function () { showView('join'); }); on('aKid', function () { showView('kid'); }); on('aIn', function () { showView('signin'); }); on('aForgot', function () { showView('forgot'); });
  on('aLater', function () { closeAuth(); toast('You can verify your email any time from your account.'); });
  if (v === 'reset') on('aResend', function () { resetSvc().start(arg.u, arg.email).then(function (r) { if (r.ok) toast('📬 New code sent'); else if ($('aE')) $('aE').textContent = resetErr(r); }); });
  else on('aResend', function () { issueCode(arg.u, v === 'reset' ? 'reset' : 'verify', arg.email, v === 'verify' ? { email: arg.email } : undefined).then(function () { toast('📬 New code sent'); }, function (x) { if ($('aE')) $('aE').textContent = sendErr(x); }); });
  if (v === 'two') {
    tfWire(arg.u, arg.ways, function (left) {
      tfRemember(arg.u, arg.since); closeAuth(); setUser(arg.u, arg.keep); toast('👋 Signed in as @' + arg.u);
      if (left !== null) toast('Backup codes left: ' + left, left < 3 ? 'err' : '');
    });
    return;
  }
  /* what signIn() answered: a code is needed, pick an account, signed in, or an error text */
  function after(r, keep) {
    if (r && r.two) { r.two.keep = keep; showView('two', r.two); } else if (r && r.pick) { r.pick.keep = keep; showView('pick', r.pick); }
    else if (r && r.ok) { closeAuth(); setUser(r.ok, keep); toast('👋 Signed in as @' + r.ok); } else if ($('aE')) $('aE').textContent = r;
  }
  if (v === 'pick') {
    b.querySelectorAll('[data-pk]').forEach(function (n) { n.onclick = function () { n.disabled = true; signIn(arg.list[+n.dataset.pk], arg.pass).then(function (r) { n.disabled = false; after(r, arg.keep); }); }; });
    return;
  }
  $('af').onsubmit = function (e) {
    e.preventDefault();
    var go = $('aGo'), er = $('aE'); er.textContent = ''; go.disabled = true;
    var done = function () { go.disabled = false; };
    var keep = $('aK') ? $('aK').checked : KEEP; KEEP = keep;
    if (v === 'signin' || v === 'kid') {
      signIn($('aU').value, $('aP').value).then(function (r) { done(); after(r, keep); });
    } else if (v === 'join') {
      var asT = $('aT') && $('aT').checked, asA = $('aA') && $('aA').checked;
      join($('aU').value, $('aM').value, $('aP').value, asT, asA).then(function (r) {
        done(); if (!(r && r.ok)) { er.textContent = r; return; }
        setUser(r.ok, keep); if (asT || asA) TEACH = true; if (asA) { ADMIN = true; location.hash = '#/school'; } toast('🎉 Welcome to Matix, @' + r.ok + '!');
        loadCfg().then(function () {
          if (!emailReady()) { closeAuth(); return; }
          issueCode(r.ok, 'verify', r.email, { email: r.email }).then(function () { showView('verify', { u: r.ok, email: r.email }); }, function () { closeAuth(); toast('We could not send the code now. Verify later from your account.'); });
        });
      });
    } else if (v === 'verify') {
      checkCode(arg.u, 'verify', $('aC').value).then(function (r) {
        done(); if (!r.ok) { er.textContent = codeErr(r); return; }
        return attachEmail(arg.u, r.rec.email || arg.email).then(function () { closeAuth(); toast('✅ Email verified'); route(); });
      }).catch(function () { done(); er.textContent = 'Something went wrong. Try again.'; });
    } else if (v === 'forgot') {
      var u = normU($('aU').value), em = normE($('aM').value);
      if (!u || !validEmail(em)) { done(); er.textContent = 'Type your username and a real email address.'; return; }
      /* the club's reset service checks the email and sends the code (signed out, the database cannot be read) */
      resetSvc().start(u, em).then(function (r) { done(); if (r.ok) showView('reset', { u: u, email: em }); else er.textContent = resetErr(r); });
    } else if (v === 'reset') {
      var p1 = $('aP').value, p2 = $('aP2').value;
      if (!p1 || p1.length < 6) { done(); er.textContent = 'Password too short (min 6).'; return; }
      if (p1 !== p2) { done(); er.textContent = 'The two passwords are different.'; return; }
      /* the service checks the code, sets the new password (Firebase Auth and /members) and signs every device out */
      resetSvc().finish(arg.u, $('aC').value, p1).then(function (r) {
        done(); if (!r.ok) { er.textContent = resetErr(r); return; }
        showView('signin'); $('aU').value = arg.u; $('aP').focus(); toast('🔑 Password changed. Sign in with your new password.');
      });
    }
  };
}
function wireModal() {
  var m = $('authModal');
  m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('[data-close]')) closeAuth(); });
  m.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAuth(); });
}

/* your own avatar picture in the header (same avatar as the app, saved in /profiles/<you>) */
function paintPfp(n) {
  var el = D.querySelector('#who .av'), A = W.mxAvatar3D;
  if (!ME || !el) return;
  if (!A || !A.snapshot) { if (n < 8) setTimeout(function () { paintPfp(n + 1); }, 700); return; }
  fbGet('/profiles/' + enc(ME)).then(function (pr) {
    /* the picture the member chose in the app (My User → Profile picture) comes first */
    var cfg3 = Object.assign({}, A.DEF, (pr && pr.avatar3d) || {}), src = (pr && (pr.profileImage || pr.photo)) || (A.portrait ? A.portrait(cfg3, 96) : A.snapshot(cfg3));   /* MAT-55: head and shoulders, with the hat and extras */
    var e2 = D.querySelector('#who .av');
    if (src && e2) e2.innerHTML = '<img alt="" src="' + src + '">';
  }).catch(function () {});
}
function paintAuth() {
  W.mxUser = ME; /* the arcade syncs best scores for the signed-in player */
  var who = $('who'), menu = $('menu');
  /* the menu: Join is always there (students need no account) */
  /* 1.2.2 menu: Home, the games (or My class), roles, Join a game, Get the app; Sign in when signed out */
  menu.innerHTML = '<a href="#/" data-r="home">🏠 <span>Home</span></a>'
    + (ME ? (STUDENT ? '<a href="#/games" data-r="games">🎒 <span>My class</span></a>' : '<a href="#/games" data-r="games">🎮 <span>Games</span></a>') : '')
    + (isTeacher() ? '<a href="#/teacher" data-r="teacher">🍎 <span>Teacher</span></a>' : '')
    + (isAdmin() ? '<a href="#/school" data-r="school">🏫 <span>School</span></a>' : '')
    + '<a href="/join/" data-r="join">🎯 <span>Join a game</span></a>'
    + (ME ? '' : '<a href="/sign-in/" class="menu-signin">🔑 <span>Sign in</span></a>');
  menu.hidden = false;
  if (ME) {
    who.innerHTML = '<a class="chip" href="#/account" title="My account"><span class="av" aria-hidden="true">' + esc(ME.charAt(0).toUpperCase()) + '</span><span class="nm">@' + esc(ME) + '</span>'
      + (ROLE && ROLE !== 'user' ? '<span class="role">' + esc(ROLE) + '</span>' : '') + '</a><button type="button" class="btn ghost" id="signOutBtn">Sign out</button>';
    $('signOutBtn').onclick = signOut;
    paintPfp(0);
    /* the owner tab is only ever created for the owner */
    if (isOwner()) {
      var a = D.createElement('a'); a.id = 'menuOwner'; a.href = '#/owner'; a.dataset.r = 'owner'; a.innerHTML = '👑 <span>Owner</span>';
      menu.appendChild(a);
    }
  } else {
    who.innerHTML = '<button type="button" class="btn ghost" id="signInBtn">Sign in</button>';
    $('signInBtn').onclick = function () { location.href='/sign-in/'; };
  }
  route();
}

/* ---------------- store buttons ---------------- */
var STORE = {}, PLAYCFG = {};
function loadStores() {
  return Promise.all([fbGet('/site/appstore', true), fbGet('/site/playstore', true)]).then(function (r) { STORE = r[0] || {}; PLAYCFG = r[1] || {}; })
    .catch(function () { STORE = {}; PLAYCFG = {}; });
}
function tfUrl(v) { v = String(v || '').trim(); if (!v) return ''; if (/^https?:\/\//i.test(v)) return v; return 'https://testflight.apple.com/join/' + v.replace(/[^A-Za-z0-9]/g, ''); }
function playMode() { return PLAYCFG.mode === 'soon' ? 'soon' : 'link'; }
var ICON_PLAY = '<svg width="28" height="30" viewBox="0 0 28 30" aria-hidden="true"><path d="M2 2l14 13L2 28z" fill="#34d399"/><path d="M2 2l19 10.5-5 2.5z" fill="#38bdf8"/><path d="M2 28l14-13 5 2.5z" fill="#f43f5e"/><path d="M21 12.5l5 2.5-5 2.5-5-2.5z" fill="#fbbf24"/></svg>';
var ICON_APPLE = '<svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true"><path fill="currentColor" d="M21.4 15.9c0-3.6 3-5.3 3.1-5.4-1.7-2.5-4.3-2.8-5.2-2.9-2.2-.2-4.3 1.3-5.4 1.3-1.1 0-2.8-1.3-4.7-1.2-2.4 0-4.6 1.4-5.8 3.6-2.5 4.3-.6 10.7 1.8 14.2 1.2 1.7 2.6 3.6 4.4 3.5 1.8-.1 2.4-1.1 4.6-1.1 2.1 0 2.7 1.1 4.6 1.1 1.9 0 3.1-1.7 4.2-3.4 1.3-2 1.9-3.9 1.9-4-.1 0-3.5-1.4-3.5-5.7zM17.9 5.4c1-1.2 1.6-2.8 1.4-4.4-1.4.1-3.1.9-4.1 2.1-.9 1-1.7 2.7-1.5 4.3 1.6.1 3.2-.8 4.2-2z"/></svg>';
function storeButtons() {
  var playLink = PLAYCFG.link || PLAY, s = STORE, apple, play;
  if (playMode() === 'soon') play = '<span class="store locked" role="img" aria-label="Google Play: coming soon">' + ICON_PLAY + '<span><small>🔒 Google Play</small><b>Coming soon</b></span></span>';
  else {
    play = '<a class="store" href="' + esc(playLink) + '" target="_blank" rel="noopener">' + ICON_PLAY + '<span><small>Get it on</small><b>Google Play</b></span></a>';
    /* open testing: for people who want new versions before everyone else */
    if (PLAYCFG.beta !== false) play += '<a class="store testing" href="' + esc(PLAYCFG.testLink || PLAY_TEST_DEFAULT) + '" target="_blank" rel="noopener">' + ICON_PLAY + '<span><small>Pre-releases on Google Play</small><b>Join the beta</b></span></a>';
  }
  if (s.link) apple = '<a class="store" href="' + esc(s.link) + '" target="_blank" rel="noopener">' + ICON_APPLE + '<span><small>Download on the</small><b>App Store</b></span></a>';
  else if (s.testflight) apple = '<a class="store" href="' + esc(tfUrl(s.testflight)) + '" target="_blank" rel="noopener">' + ICON_APPLE + '<span><small>iPhone beta on</small><b>TestFlight</b></span></a>';
  else apple = '<span class="store locked" role="img" aria-label="App Store: coming soon">' + ICON_APPLE + '<span><small>🔒 App Store</small><b>Coming soon</b></span></span>';
  return '<div class="stores">' + play + apple + '</div>'
    + (s.testflight && !s.link ? '<p class="store-note">iPhone: install TestFlight, then use code <b>' + esc(String(s.testflight).replace(/^https?:\/\/testflight\.apple\.com\/join\//i, '')) + '</b>.</p>' : '')
    + (isOwner() ? '<div class="owner-edit"><a class="btn ghost" href="#/owner/stores">✏️ Edit the store buttons</a></div>' : '');
}

/* ---------------- pages ---------------- */
/* MAT-78: the games are on the home page too; each card opens the game (visitors are asked to sign in) */
function gamesRow() {
  var R = W.mxRunner, L = (R && R.list) || []; if (!L.length) return '';
  return '<section class="sec" id="homeGames"><h2>🎮 Games <a class="gall" href="#/games">All games ›</a></h2><p class="sub">' + L.length + ' story games: 10 rounds, 3 hearts, and you pick the grade.</p><div class="strip hgames">'
    + L.map(function (g) {
      var t = (R.themes || {})[g.topic] || {}, k = t.sky || ['#333', '#555'];
      return '<a class="hgame" href="#/games/' + enc(g.id) + '" style="background:linear-gradient(160deg,' + k[0] + ',' + k[1] + ')"><span aria-hidden="true">' + (g.img ? '<img alt="" src="' + esc(g.img) + '">' : g.icon) + '</span><b>' + esc(typeof W.tr === 'function' ? W.tr(g.name) : g.name) + '</b></a>';
    }).join('') + '</div></section>';
}
/* On a second visit the page is ready before the database has answered. So the page remembers how much room the event
   banners took last time (same screen width, last 3 days) and keeps it free until they are here. */
var HOLD_KEY = 'mx_ban_room', HOLD_MO = null;
function holdBanners(c) {
  var hero = c.querySelector('.hero'), top = $('top'), s = null, d;
  if (HOLD_MO) { HOLD_MO.disconnect(); HOLD_MO = null; }
  if (!hero || !top) return;
  try { s = JSON.parse(localStorage.getItem(HOLD_KEY) || 'null'); } catch (e) {}
  var want = s && s.w === W.innerWidth && Date.now() - s.t < 3 * 86400000 ? Number(s.h) || 0 : 0, room = 0;
  d = D.createElement('div'); d.setAttribute('aria-hidden', 'true'); c.insertBefore(d, hero);
  function used() { return Math.round(hero.getBoundingClientRect().top + W.pageYOffset - top.offsetHeight - room); }
  function fit() { var r = Math.max(0, want - used()); if (r !== room) { room = r; d.style.height = r + 'px'; } }
  if (want) { fit(); if (W.MutationObserver) { HOLD_MO = new MutationObserver(fit); HOLD_MO.observe(c, { childList: true, subtree: true }); } }
  var mo = HOLD_MO;
  EARLY_DONE.then(function () {
    if (!d.isConnected) return;
    if (mo) mo.disconnect();
    want = 0; fit();
    try { localStorage.setItem(HOLD_KEY, JSON.stringify({ h: used(), w: W.innerWidth, t: Date.now() })); } catch (e) {}
  });
}
function home(c) {
  /* the event banners (matix-season.js, matix-xmas.js) stay when the page is drawn again, so it does not jump */
  var bans = [].filter.call(c.children, function (x) { return x.id === 'xmBan' || x.id === 'nyBan'; });
  c.innerHTML =
    '<section class="hero"><div class="hero-in"><div>'
    + '<img class="hero-logo" src="/assets/matix-logo-light.svg" alt="MATIX" height="44">'
    + '<span class="eyebrow">📲 The Matix app</span>'
    + '<h1>Math you can <em>watch, play</em> and share.</h1>'
    + '<p class="lead">Find your level, then follow a real course: units, chapters and small lessons, with a game for every chapter, 103 one-minute videos made for phones, encrypted chat and friends. Made by and for the Matix math club.</p>'
    + storeButtons()
    + '</div>'
    + '<div class="phone"><div class="scr shot"><img src="/assets/shots/home.jpg?v=3" alt="The Matix app Home screen"></div></div>'
    + '</div></section>'
    + '<section class="sec adsec" id="ad"><h2>Matix in 45 seconds</h2><p class="sub">Turn the sound on for a quick tour of the app.</p>'
    + '<div class="adbox"><video id="mxAd" controls playsinline preload="none"></video></div>'
    + '<p class="adlink"><a class="btn ghost" href="/video/">▶️ Watch the video on its own page</a></p></section>'
    + gamesRow()
    + '<section class="sec"><h2>Everything in one app</h2><p class="sub">Free, made for students, and it works offline once installed.</p><div class="feats">'
    + feat('/assets/posters/fractions_intro.jpg', '', '🧭 A real math course', 'Start with Find your level. Then follow 4 units, chapters and 274 small steps: lessons, practice, a 20-second timer, Blitz rounds and chapter tests. Every answer says correct or incorrect.')
    + feat('/arcade/img/bg_space.jpg', '/arcade/img/ship.png', '🎮 A game for every chapter', 'Banana Catch, Pizza Maker, Cash Register, Thermometer, Path Runner, Balance Scale, Grid Builder, Lava Jump and Asteroid Blaster, each made for its topic.')
    + feat('/assets/posters/add_intro.jpg', '', '🎬 103 videos for phones', 'One-minute lessons from Grade 1 to college that fill a phone screen, and switch when you unfold a foldable like the Galaxy Z Fold.')
    + feat('', '', '🔒 Encrypted Math Chat', 'Chat with friends, send equations and stickers, and get a notification when a friend writes. Messages are end-to-end encrypted: only you and your friend can read them.', '💬')
    + feat('/arcade/img/bg_sky.jpg', '/arcade/img/owl0.png', '🤝 Friends & points', 'Add friends, earn points, climb the leaderboard and send your ideas to the owners.')
    + feat('', '', '♿ Easy for everyone', 'Bigger text, high contrast, bigger buttons, dark mode and reduced motion, plus Arabic, French and Spanish.', '🧭')
    + feat('/assets/posters/matrices.jpg', '', '🆘 Need help?', 'Stuck in a lesson? A Need help? button drops in. Tap Help in steps for the method in words, not the answer.')
    + '</div></section>'
    + '<section class="sec"><h2>See the real app</h2><p class="sub">Screenshots from Matix on a phone.</p><div class="strip shots">'
    + [['home', 'Home'], ['level', 'Find your level'], ['answer', 'Every answer explained'], ['video', 'Full-screen video lessons']]
      .map(function (p) { return '<figure><img loading="lazy" src="/assets/shots/' + p[0] + '.jpg?v=3" alt="' + esc(p[1]) + ' screen"><figcaption>' + esc(p[1]) + '</figcaption></figure>'; }).join('')
    + '</div></section>'
    + '<section class="sec"><h2>From counting to calculus</h2><p class="sub">A peek at the video course.</p><div class="strip">'
    + [['count_10', 'Grade 1 · Counting to 10'], ['times_6_7', 'Grade 4 · 6 and 7 times tables'], ['probability', 'Grade 7 · Probability'], ['slope', 'Grade 8 · Slope'], ['unit_circle', 'Grade 11 · The unit circle'], ['integral', 'Grade 12 · The integral'], ['matrices', 'College · Matrices']]
      .map(function (p) { return '<figure><img loading="lazy" src="/assets/posters/' + p[0] + '.jpg" alt="' + esc(p[1]) + ' lesson"><figcaption>' + esc(p[1]) + '</figcaption></figure>'; }).join('')
    + '</div></section>'
    + '<section class="cta"><h2>Get Matix</h2><p class="sub" style="margin:0 auto">Install it and start with any grade.</p>' + storeButtons() + '</section>';
  adVideo();
  bans.reverse().forEach(function (b) { c.insertBefore(b, c.firstChild); });
  holdBanners(c);
}
/* pause the ad before the page changes: iPhone Safari reports an error when a video that is still
   loading or playing is taken off the page */
function stopAd() { try { var v = $('mxAd'); if (v && !v.paused) v.pause(); } catch (e) {} }
W.addEventListener('pagehide', stopAd);
/* the 45-second ad: one video per screen shape (phone, tablet, foldable, laptop) */
function adVideo() {
  var v = $('mxAd'); if (!v) return;
  var cur = '';
  function pick() {
    var r = W.innerWidth / W.innerHeight;
    return r < 0.7 ? ['phone-9x16', '9/16'] : r < 0.9 ? ['tablet-portrait-3x4', '3/4'] : r < 1.15 ? ['foldable-1x1', '1/1'] : r < 1.5 ? ['tablet-landscape-4x3', '4/3'] : ['laptop-16x9', '16/9'];
  }
  function load() {
    if (!D.body.contains(v)) { W.removeEventListener('resize', onR); return; }
    var p = pick(); if (p[0] === cur) return;
    var t = v.currentTime || 0, playing = !v.paused; cur = p[0];
    v.parentNode.style.setProperty('--ar', p[1]);
    v.poster = '/assets/ad/matix-ad-' + p[0] + '.jpg';
    v.src = '/assets/ad/matix-ad-' + p[0] + '.mp4?v=1';
    if (t || playing) v.addEventListener('loadedmetadata', function f() { v.removeEventListener('loadedmetadata', f); if (t) v.currentTime = t; if (playing && D.body.contains(v)) v.play().catch(function () {}); });
  }
  var tm; function onR() { clearTimeout(tm); tm = setTimeout(load, 300); }
  W.addEventListener('resize', onR);
  load();
}
function feat(bg, img, title, text, emoji) {
  return '<article class="feat"><div class="art" style="' + (bg ? 'background-image:url(' + bg + ')' : 'background:linear-gradient(135deg,#3b2a8a,#121326)') + '">'
    + (img ? '<img src="' + img + '" alt="">' : (emoji ? '<span aria-hidden="true">' + emoji + '</span>' : '')) + '</div>'
    + '<div class="tx"><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div></article>';
}
function needSignIn(c, what) {
  c.innerHTML = '<div class="gate"><div style="font-size:3rem">🔐</div><h1>You are not signed in</h1><p class="sub">Sign in to use ' + esc(what) + '. Use your Matix account, or create one in a few seconds.</p><button type="button" class="btn pri" id="gateIn">Sign in</button></div>';
  $('gateIn').onclick = function () { location.href='/sign-in/'; };
}

/* ---------- my account: email + password ---------- */
function account(c) {
  c.innerHTML = '<div class="page"><h1>👤 My account</h1><p class="sub">Your email and password. Your email is private: nobody else can see it.</p><div id="acBody" class="card">Loading…</div></div>';
  /* MAT-39: points come from /points/<user>, the same total the apps show (Points tab, Home, leaderboard) */
  Promise.all([fbGet('/members/' + enc(ME)), loadCfg(true), fbGet('/points/' + enc(ME)).catch(function () { return null; })]).then(function (res) {
    var m = res[0] || {}, pv = res[2];
    var pts = typeof pv === 'number' ? pv : (pv && typeof pv === 'object' ? Number(pv.total || pv.points || pv.score) || 0 : 0);
    var em = m.email || '', ver = !!m.emailVerified;
    $('acBody').innerHTML = '<div class="kv"><span>Username</span><b>@' + esc(ME) + '</b></div>'
      + '<div class="kv"><span>⭐ Points</span><b id="acPts">' + esc(String(Math.max(0, Math.round(pts)))) + '</b></div>'
      + '<div class="kv"><span>Email</span><b id="acEm">' + (em ? esc(maskEmail(em)) : '<i>not connected</i>') + '</b>' + (em ? '<button type="button" class="link" id="acShow">Show</button>' : '')
      + '<span class="pill ' + (ver ? 'ok' : 'no') + '">' + (ver ? 'Verified' : 'Not verified') + '</span></div>'
      + (em && ver && !(m.student || STUDENT) ? '<div class="kv"><span>Backup email</span><b>' + (mail2(m) ? esc(maskEmail(mail2(m))) : '<i>not connected</i>') + '</b><button type="button" class="link" id="acBe">' + (mail2(m) ? 'Change' : 'Add') + '</button>'
        + (mail2(m) ? '<button type="button" class="link" id="acBeX">Remove</button>' : '') + '</div><p class="sub" style="margin:6px 0 0">For sign-in and password reset codes when you cannot open your main email.</p>' : '')
      + '<div class="row-btns">' + (em && !ver ? '<button type="button" class="btn pri" id="acVerify">✅ Verify my email</button>' : '')
      + '<button type="button" class="btn ghost" id="acEmail">✉️ ' + (em ? 'Change email' : 'Connect email') + '</button>'
      + '<button type="button" class="btn ghost" id="acPw">🔑 Change password</button></div><div id="acStep"></div><div class="err" id="acErr" role="alert"></div>'
      + (m.student || STUDENT ? '' : tfSection(m))
      + '<div class="kv teachrow"><span>🍎 Teacher tools</span><b>' + (isTeacher() ? 'On' : 'Off') + '</b>' + (TEACH && !isOwner() ? '<button type="button" class="btn ghost" id="acTeach">Turn off</button>' : '') + '</div>'
      + '<p class="sub" style="margin:6px 0 0">' + (isTeacher() ? 'Teachers get the Teacher tab: make quizzes and run them live in class with Matix Present.' : 'Are you a teacher? Ask the club owner to turn on teacher mode for your account.') + '</p>';
    tfWireSection(m, function () { account(c); });
    if ($('acTeach')) $('acTeach').onclick = function () { if (!confirm('Turn off teacher mode? Only the owner can turn it back on.')) return; var b = this; b.disabled = true; setTeacher(false).then(function () { toast(TEACH ? '🍎 Teacher tools are on' : 'Teacher tools are off'); account(c); }, function () { b.disabled = false; toast('Could not save. Check your connection.', 'err'); }); };
    if ($('acShow')) $('acShow').onclick = function () { var s = this.textContent === 'Show'; $('acEm').textContent = s ? em : maskEmail(em); this.textContent = s ? 'Hide' : 'Show'; };
    var er = $('acErr'), step = $('acStep');
    function codeStep(purpose, email) {
      step.innerHTML = '<form id="acF" class="mini"><p class="sub">' + (purpose === 'alias' ? 'We emailed a code to' : 'We sent a 6-digit code to') + ' <b>' + esc(maskEmail(email)) + '</b>.</p>' + (purpose === 'alias' ? '<label><span>8-character code</span><input id="acC" class="code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="11" placeholder="ABCD-EFGH"></label>' : codeFld('acC')) + '<button class="btn pri" id="acGo">Confirm</button></form>';
      $('acC').focus();
      $('acF').onsubmit = function (e) {
        e.preventDefault(); er.textContent = '';
        checkCode(ME, purpose, $('acC').value).then(function (r) {
          if (!r.ok) { er.textContent = codeErr(r); return; }
          if (purpose === 'alias') return attachBackup(ME, r.rec.email || email).then(function () { toast('Backup email saved'); account(c); });
          return attachEmail(ME, r.rec.email || email).then(function () { toast(purpose === 'verify' ? '✅ Email verified' : '✅ Email changed'); account(c); });
        }).catch(function () { er.textContent = 'Something went wrong. Try again.'; });
      };
    }
    if ($('acVerify')) $('acVerify').onclick = function () { er.textContent = ''; issueCode(ME, 'verify', em, { email: em }).then(function () { codeStep('verify', em); }, function (x) { er.textContent = sendErr(x); }); };
    if ($('acBe')) $('acBe').onclick = function () {
      er.textContent = '';
      askPass(step, function () {
        step.innerHTML = '<form id="acF" class="mini">' + fld('Backup email', 'acM', 'email', 'email', 'you@example.com') + '<button class="btn pri" id="acGo">Send code</button></form>';
        $('acM').focus();
        $('acF').onsubmit = function (e) {
          e.preventDefault(); er.textContent = '';
          var ne = normE($('acM').value);
          if (!validEmail(ne)) { er.textContent = 'Enter a real email address.'; return; }
          if (ne === normE(em)) { er.textContent = 'That is already your email.'; return; }
          issueCode(ME, 'alias', ne, { email: ne }).then(function () { codeStep('alias', ne); }, function (x) { er.textContent = sendErr(x); });
        };
      });
    };
    if ($('acBeX')) $('acBeX').onclick = function () {
      er.textContent = '';
      askPass(step, function () { return fbPatch('/members/' + enc(ME), { email2: null }).then(function () { return unlinkEmail(ME, mail2(m)); }).then(function () { toast('Backup email removed'); account(c); }); });
    };
    $('acEmail').onclick = function () {
      er.textContent = '';
      step.innerHTML = '<form id="acF" class="mini">' + (em ? fld('Current password', 'acP', 'password', 'current-password') : '') + fld('New email', 'acM', 'email', 'email', 'you@example.com') + '<button class="btn pri" id="acGo">Send code</button></form>';
      step.querySelector('input').focus();
      $('acF').onsubmit = function (e) {
        e.preventDefault(); er.textContent = '';
        var ne = normE($('acM').value);
        if (!validEmail(ne)) { er.textContent = 'Enter a real email address.'; return; }
        (em ? passOk(ME, $('acP').value) : Promise.resolve(true)).then(function (ok) {
          if (!ok) { er.textContent = 'Wrong password.'; return; }
          return issueCode(ME, 'change', ne, { email: ne }).then(function () { codeStep('change', ne); });
        }).catch(function (x) { er.textContent = sendErr(x); });
      };
    };
    $('acPw').onclick = function () {
      er.textContent = '';
      step.innerHTML = '<form id="acF" class="mini">' + fld('Current password', 'acP', 'password', 'current-password') + fld('New password', 'acN', 'password', 'new-password') + fld('Repeat new password', 'acN2', 'password', 'new-password') + '<button class="btn pri" id="acGo">Change password</button></form>';
      $('acP').focus();
      $('acF').onsubmit = function (e) {
        e.preventDefault(); er.textContent = '';
        var n1 = $('acN').value, n2 = $('acN2').value;
        if (!n1 || n1.length < 6) { er.textContent = 'Password too short (min 6).'; return; }
        if (n1 !== n2) { er.textContent = 'The two passwords are different.'; return; }
        passOk(ME, $('acP').value).then(function (ok) {
          if (!ok) { er.textContent = 'Wrong password.'; return; }
          var rev = Date.now();
          return passFields(ME, n1, { passwordChangedAt: rev, sessionRev: rev }).then(function (rec) { return fbPatch('/members/' + enc(ME), rec); }).then(function (x) { if (A()) A().changePassword(ME, n1); return x; }).then(function () { toast('🔑 Password changed. Other devices were signed out.'); account(c); });
        }).catch(function () { er.textContent = 'Something went wrong. Try again.'; });
      };
    };
  }).catch(function () { $('acBody').textContent = 'Could not load your account. Check your connection.'; });
}

/* ---------- games ---------- */
function games(c) { if (typeof W.renderGames === 'function') W.renderGames(c); else c.innerHTML = '<div class="page"><p>Games could not load.</p></div>'; }

/* ---------- 👑 owner tab: users, email sending, store buttons ---------- */
var LADDER = ['user', 'member', 'admin', 'manager'], RICON = { user: '🙂', member: '🎓', admin: '⭐', manager: '🛡️', owner: '👑' };
function owner(c, sub) {
  if (!isOwner()) { home(c); return; }
  sub = ['users', 'schools', 'deleted', 'email', 'stores'].indexOf(sub) > -1 ? sub : 'users';
  c.innerHTML = '<div class="page"><h1>👑 Owner</h1><p class="sub">Only owners can see this tab.</p>'
    + '<div class="tabs" role="tablist">' + [['users', '⬆️ User upgrading'], ['schools', '🏫 Schools'], ['deleted', '♻️ Deleted users'], ['email', '📮 Email sending'], ['stores', '🛒 Store buttons']].map(function (t) {
      return '<a role="tab" class="tab" href="#/owner/' + t[0] + '" aria-selected="' + (sub === t[0]) + '">' + t[1] + '</a>';
    }).join('') + '</div><div id="owBody"></div></div>';
  ({ users: ownerUsers, schools: function (b) { if (W.mxSchool) W.mxSchool.owner(b); else b.textContent = 'Schools could not load.'; }, deleted: ownerDeleted, email: ownerEmail, stores: ownerStores })[sub]($('owBody'));
}
/* the button groups in User upgrading: [key, label, shown at first] */
var BTN_GROUPS = [['teach', '🍎 Teacher', true], ['promote', '⬆⬇ Promote / demote', true], ['owner', '👑 Owner', false], ['del', '🗑 Delete', true]];
function ownerUsers(box) {
  box.innerHTML = '<p class="sub">Promote members step by step (user → member → admin → manager), turn 🍎 Teacher mode on or off, add another 👑 owner (you stay an owner), or delete an account. Deleting keeps a backup, so you can undo it from ♻️ Deleted users.</p>'
    + '<input class="search" id="uQ" type="search" placeholder="Search users…" aria-label="Search users">'
    + '<fieldset class="showbtns" id="uShow"><legend>Show buttons</legend>' + BTN_GROUPS.map(function (g) { return '<label class="radio"><input type="checkbox" data-g="' + g[0] + '"> ' + g[1] + '</label>'; }).join('') + '</fieldset>'
    + '<div class="ulist" id="uList"><p class="sub">Loading…</p></div>';
  Promise.all([fbGet('/members', true), fbGet('/roles', true), fbGet('/teachers', true), fbGet('/site_prefs/' + enc(ME) + '/ownerButtons', true).catch(function () { return null; }), fbGet('/school_admins', true).catch(function () { return null; })]).then(function (r) {
    var mem = r[0] || {}, names = Object.keys(mem).sort(), roles = r[1] || {}, teach = r[2] || {}, adm = r[4] || {}, q = '';
    /* which buttons to show: saved on the owner's account, so it is the same on every device */
    var show = {}; BTN_GROUPS.forEach(function (g) { show[g[0]] = g[2]; });
    if (r[3] && typeof r[3] === 'object') { for (var k in show) { if (typeof r[3][k] === 'boolean') show[k] = r[3][k]; } }
    else if (ls('mx_show_owner_btns') === '1') { show.owner = true; } /* the old one-device setting */
    box.querySelectorAll('#uShow [data-g]').forEach(function (cb) {
      cb.checked = show[cb.dataset.g];
      cb.onchange = function () { show[cb.dataset.g] = cb.checked; draw();
        fbPut('/site_prefs/' + enc(ME) + '/ownerButtons', show, true).catch(function () { toast('Could not save your button settings. Check your connection.', 'err'); }); };
    });
    function roleOf(u) { if (OWNERS.indexOf(u) > -1 || roles[u] === 'owner') return 'owner'; var x = String(roles[u] || '').toLowerCase(); return LADDER.indexOf(x) > -1 ? x : 'user'; }
    function draw() {
      var list = names.filter(function (u) { return !q || u.indexOf(q) > -1; });
      $('uList').innerHTML = list.map(function (u) {
        var r0 = roleOf(u), i = LADDER.indexOf(r0), locked = r0 === 'owner' || u === ME;
        return '<div class="urow"><span class="nm">@' + esc(u) + '</span><span class="rl">' + RICON[r0] + ' ' + esc(r0) + '</span>'
          + (r0 === 'owner' ? '' : (teach[u] ? '<span class="rl tch">🍎 Teacher</span>' : '') + (adm[u] ? '<span class="rl tch">🏫 School admin</span>' : '') + (show.teach ? '<button type="button" data-u="' + esc(u) + '" data-a="teach">' + (teach[u] ? '✕ Not a teacher' : '🍎 Make teacher') + '</button><button type="button" data-u="' + esc(u) + '" data-a="adm">' + (adm[u] ? '✕ Not a school admin' : '🏫 Make school admin') + '</button>' : ''))
          + (locked ? '' : (show.promote && i < LADDER.length - 1 ? '<button type="button" data-u="' + esc(u) + '" data-a="up">⬆ Promote to ' + LADDER[i + 1] + '</button>' : '')
            + (show.promote && i > 0 ? '<button type="button" data-u="' + esc(u) + '" data-a="down">⬇ ' + LADDER[i - 1] + '</button>' : '')
            + (show.owner ? '<button type="button" class="own" data-u="' + esc(u) + '" data-a="own">👑 Make owner</button>' : '')
            + (show.del ? '<button type="button" class="del" data-u="' + esc(u) + '" data-a="del">🗑 Delete</button>' : ''))
          /* MAT-33: the way out for a member who lost their email and their backup codes */
          + (mem[u] && mem[u].twoFactor && mem[u].twoFactor.on === true ? '<button type="button" data-u="' + esc(u) + '" data-a="tfoff">🛡️ Turn off two-step sign-in</button>' : '')
          /* the built-in owner can never be removed; added owners can be */
          + (r0 === 'owner' && OWNERS.indexOf(u) > -1 ? '<span class="rl">🔒 Forever owner</span>' : '')
          + (show.owner && r0 === 'owner' && OWNERS.indexOf(u) < 0 && u !== ME ? '<button type="button" data-u="' + esc(u) + '" data-a="unown">✕ Remove owner</button>' : '') + '</div>';
      }).join('') || '<p class="sub">Nobody matches that.</p>';
    }
    $('uQ').oninput = function () { q = this.value.toLowerCase().trim(); draw(); };
    $('uList').onclick = function (e) {
      var b = e.target.closest('button[data-a]'); if (!b) return;
      var u = b.dataset.u, a = b.dataset.a, i = LADDER.indexOf(roleOf(u));
      if (a === 'tfoff') {
        if (!confirm('Turn off two-step sign-in for @' + u + '? They will sign in with only their password. Make sure it is really them asking.')) return;
        b.disabled = true;
        fbPatch('/members/' + enc(u), { twoFactor: null }).then(function () {
          delete mem[u].twoFactor; draw(); toast('🛡️ Two-step sign-in is off for @' + u);
          fbPost('/notifications/' + enc(u), { type: 'role', title: '🛡️ Two-step sign-in was turned off', body: '@' + ME + ' turned it off for your account. You can turn it on again in My account.', at: Date.now(), from: ME }).catch(function () {});
        }).catch(function () { b.disabled = false; toast('Could not save. Check your connection.', 'err'); });
        return;
      }
      if (a === 'own' || a === 'unown') {
        var mk = a === 'own';
        if (!confirm(mk ? 'Make @' + u + ' an owner too? They get the 👑 Owner tab with full control (users, email, store buttons), the same as you. You stay an owner.' : 'Remove @' + u + ' as owner? They go back to a normal user.')) return;
        b.disabled = true;
        fbPut('/roles/' + enc(u), mk ? 'owner' : null, true).then(function () {
          if (mk) roles[u] = 'owner'; else delete roles[u]; draw(); toast(mk ? '👑 @' + u + ' is now an owner' : '@' + u + ' is no longer an owner');
          fbPost('/notifications/' + enc(u), { type: 'role', title: mk ? '👑 You are now an owner' : 'You are no longer an owner', body: '@' + ME + ' changed your role in the club.', at: Date.now(), from: ME }).catch(function () {});
        }).catch(function () { b.disabled = false; toast('Could not save. Check your connection.', 'err'); });
        return;
      }
      if (a === 'adm') {
        var on2 = !adm[u]; if (!confirm(on2 ? 'Make @' + u + ' a school administrator? They can make a school, add its teachers and see everything in it.' : 'Remove school administrator from @' + u + '? Their schools stay.')) return;
        b.disabled = true;
        (on2 ? fbPut('/school_admins/' + enc(u) + '/_', true, true) : fbGet('/school_admins/' + enc(u), true).then(function (o) { var keep = {}; Object.keys(o || {}).forEach(function (k) { if (k !== '_') keep[k] = null; }); return fbPut('/school_admins/' + enc(u), null, true); }))
          .then(function () { if (on2) adm[u] = { _: true }; else delete adm[u]; draw(); toast(on2 ? '🏫 @' + u + ' is a school administrator' : '@' + u + ' is no longer a school administrator'); }, function () { b.disabled = false; toast('Could not save. Check your connection.', 'err'); });
        return;
      }
      if (a === 'teach') {
        var on = !teach[u];
        if (!confirm(on ? 'Make @' + u + ' a teacher? They get the Teacher tab, Matix Present and classes.' : 'Turn teacher mode off for @' + u + '? They lose the Teacher tab (their quizzes and classes are kept).')) return;
        b.disabled = true;
        Promise.all([fbPut('/teachers/' + enc(u), on ? true : null, true), fbPatch('/members/' + enc(u), { teacher: on })]).then(function () {
          if (on) teach[u] = true; else delete teach[u]; draw(); toast(on ? '🍎 @' + u + ' is now a teacher' : '@' + u + ' is no longer a teacher');
          fbPost('/notifications/' + enc(u), { type: 'role', title: on ? '🍎 Teacher mode is on' : 'Teacher mode is off', body: on ? 'You now have the Teacher tab on matixthemathclub.com: make quizzes and run them live with Matix Present.' : 'Teacher mode was turned off for your account.', at: Date.now(), from: ME }).catch(function () {});
        }).catch(function () { b.disabled = false; toast('Could not save. Check your connection.', 'err'); });
        return;
      }
      if (a === 'up' || a === 'down') {
        var nr = LADDER[i + (a === 'up' ? 1 : -1)];
        if (!confirm((a === 'up' ? 'Promote' : 'Demote') + ' @' + u + ' to ' + nr + '?')) return;
        b.disabled = true;
        fbPut('/roles/' + enc(u), nr, true).then(function () {
          roles[u] = nr; draw(); toast(RICON[nr] + ' @' + u + ' is now ' + nr);
          fbPost('/notifications/' + enc(u), { type: 'role', title: RICON[nr] + ' You are now ' + (nr === 'admin' ? 'an ' : 'a ') + nr, body: '@' + ME + ' changed your role in the club.', at: Date.now(), from: ME }).catch(function () {});
        }).catch(function () { b.disabled = false; toast('Could not save. Check your connection.', 'err'); });
      } else if (a === 'del') {
        if (!confirm('Delete @' + u + '? Their account, profile, role, comments and follows are removed. A backup is kept so you can undo it from Owner → ♻️ Deleted users.')) return;
        b.disabled = true; b.textContent = 'Deleting…';
        deleteAccount(u).then(function () { names = names.filter(function (x) { return x !== u; }); delete roles[u]; draw(); toast('🗑 @' + u + ' deleted'); })
          .catch(function () { b.disabled = false; b.textContent = '🗑 Delete'; toast('Could not delete. Check your connection.', 'err'); });
      }
    };
    draw();
  }).catch(function () { $('uList').innerHTML = '<p class="sub">Could not load users. Check your connection.</p>'; });
}
/* delete an account (a backup is kept for ♻️ Deleted users) */
function deleteAccount(u) {
  return Promise.all(['/members/', '/profiles/', '/roles/', '/profile_comments/', '/follows/'].map(function (p) { return fbGet(p + enc(u), true); })).then(function (d) {
    return fbPut('/deletion_backups/' + enc(u), { member: d[0], profile: d[1], role: d[2], comments: d[3], follows: d[4], at: Date.now(), by: ME }, true);
  }).then(function () {
    return Promise.all([fbPut('/deletions/' + enc(u), { at: Date.now(), by: ME }, true)].concat(['/members/', '/profiles/', '/roles/', '/profile_comments/', '/follows/', '/friends/'].map(function (p) { return fbPut(p + enc(u), null, true); })));
  }).then(function () { return wipeArcade(u); });
}
/* deleting an account also removes that player's arcade scores (and their top-score entries) and saved exercise sets */
function wipeArcade(u) {
  var k = enc(u);
  return fbGet('/arcade/best/' + k, true).then(function (o) {
    var jobs = Object.keys(o || {}).map(function (g) { return fbPut('/arcade/top/' + g + '/' + k, null, true).catch(function () {}); });
    jobs.push(fbPut('/arcade/best/' + k, null, true), fbPut('/arcade/decks/' + k, null, true));
    return Promise.all(jobs);
  }).catch(function () {});
}
/* ♻️ bring back an account that was deleted by mistake, from the backup kept when it was deleted */
function ownerDeleted(box) {
  box.innerHTML = '<p class="sub">Accounts deleted from the Owner tab are kept as a backup. Restore brings back the account (same password), profile, role, profile comments and follows. Friends, game scores and exercise sets are not in the backup.</p><div class="ulist" id="dList"><p class="sub">Loading…</p></div>';
  fbGet('/deletion_backups', true).then(function (o) {
    o = o || {};
    var names = Object.keys(o).filter(function (u) { return o[u] && typeof o[u] === 'object'; }).sort(function (a, b) { return (o[b].at || 0) - (o[a].at || 0); });
    function draw() {
      $('dList').innerHTML = names.length ? names.map(function (u) {
        var d = o[u], role = String(d.role || 'user');
        return '<div class="urow"><span class="nm">@' + esc(u) + '<small>Deleted ' + (d.at ? esc(new Date(d.at).toLocaleString()) : '') + (d.by ? ' by @' + esc(d.by) : '') + '</small></span>'
          + '<span class="rl">' + (RICON[role] || '🙂') + ' ' + esc(role) + '</span>'
          + (d.member ? '<button type="button" class="own" data-u="' + esc(u) + '">♻️ Restore</button>' : '<span class="rl">No account data</span>') + '</div>';
      }).join('') : '<p class="sub">No deleted accounts. 🎉</p>';
    }
    $('dList').onclick = function (e) {
      var b = e.target.closest('button[data-u]'); if (!b) return;
      var u = b.dataset.u, d = o[u];
      if (!confirm('Restore @' + u + '? Their account comes back with the same password' + (d.role ? ' and the role ' + d.role : '') + '.')) return;
      b.disabled = true; b.textContent = 'Restoring…';
      fbGet('/members/' + enc(u), true).then(function (cur) {
        if (cur) { toast('Someone made a new account called @' + u + ' since. It cannot be restored.', 'err'); b.disabled = false; b.textContent = '♻️ Restore'; return; }
        /* the backup holds the account exactly as stored (password still scrambled), so it is written back as it is */
        var jobs = [fbPut('/members/' + enc(u), d.member, true)];
        if (d.profile) jobs.push(fbPut('/profiles/' + enc(u), d.profile, true));
        if (d.role) jobs.push(fbPut('/roles/' + enc(u), d.role, true));
        if (d.comments) jobs.push(fbPut('/profile_comments/' + enc(u), d.comments, true));
        if (d.follows) jobs.push(fbPut('/follows/' + enc(u), d.follows, true));
        return Promise.all(jobs).then(function () { return Promise.all([fbPut('/deletions/' + enc(u), null, true), fbPut('/deletion_backups/' + enc(u), null, true)]); }).then(function () {
          names = names.filter(function (x) { return x !== u; }); delete o[u]; draw(); toast('♻️ @' + u + ' is back');
          fbPost('/notifications/' + enc(u), { type: 'role', title: '♻️ Your account was restored', body: '@' + ME + ' brought your Matix account back.', at: Date.now(), from: ME }).catch(function () {});
        });
      }).catch(function () { b.disabled = false; b.textContent = '♻️ Restore'; toast('Could not restore. Check your connection.', 'err'); });
    };
    draw();
  }).catch(function () { $('dList').innerHTML = '<p class="sub">Could not load deleted accounts. Check your connection.</p>'; });
}
function ownerEmail(box) {
  loadCfg(true).then(function () {
    if (!box || !box.isConnected) return; /* MAT-35: the owner left this tab while the settings were loading */
    var c = CFG || {};
    box.innerHTML = '<div class="card"><h2 class="h2">📮 Email sending <span class="pill ' + (emailReady() ? 'ok' : 'no') + '">' + (emailReady() ? 'On' : 'Off') + '</span></h2>'
      + '<p class="sub">Verification and password-reset codes (in the app and on this site) are emailed through your free EmailJS account. Paste its Service ID, Template ID and Public key. Until this is set, nobody is asked to verify.</p>'
      + '<form id="mjF" class="grid3">' + fld('Service ID', 'mjS', 'text', 'off', 'service_xxxxxxx') + fld('Template ID', 'mjT', 'text', 'off', 'template_xxxxxxx') + fld('Public key', 'mjK', 'text', 'off', 'xxxxxxxxxxxxxxx') + '</form>'
      + '<div class="row-btns"><button type="button" class="btn pri" id="mjSave">Save</button><button type="button" class="btn ghost" id="mjTest">Send me a test email</button></div><div class="err" id="mjErr" role="alert"></div></div>';
    if (!$('mjS')) return;
    $('mjS').value = c.serviceId || ''; $('mjT').value = c.templateId || ''; $('mjK').value = c.publicKey || '';
    $('mjSave').onclick = function () {
      var v = { serviceId: $('mjS').value.trim(), templateId: $('mjT').value.trim(), publicKey: $('mjK').value.trim(), updatedAt: Date.now(), by: ME };
      fbPut('/config/emailjs', v, true).then(function () { return loadCfg(true); }).then(function () { toast('✅ Saved'); ownerEmail(box); }).catch(function () { if ($('mjErr')) $('mjErr').textContent = 'Could not save. Check your connection.'; });
    };
    $('mjTest').onclick = function () {
      var b = this; b.disabled = true; $('mjErr').textContent = '';
      fbGet('/members/' + enc(ME)).then(function (m) {
        if (!m || !m.email) throw new Error('noemail');
        return sendMail(m.email, ME, newCode(), 'test').then(function () { toast('📬 Test email sent to ' + maskEmail(m.email)); });
      }).catch(function (x) { if ($('mjErr')) $('mjErr').textContent = String(x.message) === 'noemail' ? 'Connect your own email first (My account → Connect email).' : sendErr(x); })
        .then(function () { b.disabled = false; });
    };
  });
}
function ownerStores(box) {
  loadStores().then(function () {
    var pm = playMode(), s = STORE;
    box.innerHTML = '<div class="card"><h2 class="h2">Google Play</h2>'
      + '<fieldset class="radios"><legend>Button</legend>'
      + [['link', '✅ Link: “Get it on Google Play”'], ['soon', '🔒 Coming soon (locked)']].map(function (o) {
        return '<label class="radio"><input type="radio" name="pm" value="' + o[0] + '"' + (pm === o[0] ? ' checked' : '') + '> ' + o[1] + '</label>';
      }).join('') + '</fieldset>'
      + fld('Play Store link (normal release)', 'psL', 'url', 'off', PLAY)
      + '<label class="radio"><input type="checkbox" id="psBeta"' + (PLAYCFG.beta === false ? '' : ' checked') + '> 🧪 Show the “Join the beta” button (open testing)</label>'
      + fld('Open testing link (pre-releases)', 'psT', 'url', 'off', PLAY_TEST_DEFAULT)
      + '<div class="row-btns"><button type="button" class="btn pri" id="psSave">Save Google Play</button></div><div class="err" id="psErr" role="alert"></div></div>'
      + '<div class="card" style="margin-top:16px"><h2 class="h2">App Store</h2><p class="sub">Fill in ONE of these. Leave both empty for 🔒 Coming soon.</p>'
      + fld('App Store link', 'stL', 'url', 'off', 'https://apps.apple.com/app/…') + fld('TestFlight code or link', 'stT', 'text', 'off', 'ABCD1234 or https://testflight.apple.com/join/ABCD1234')
      + '<div class="row-btns"><button type="button" class="btn ghost" id="stLock">🔒 Coming soon</button><button type="button" class="btn pri" id="stSave">Save App Store</button></div><div class="err" id="stErr" role="alert"></div></div>'
      + '<p class="sub" style="margin-top:14px"><a href="#/">See how the home page looks →</a></p>';
    $('psL').value = PLAYCFG.link || ''; $('psT').value = PLAYCFG.testLink || ''; $('stL').value = s.link || ''; $('stT').value = s.testflight || '';
    $('psSave').onclick = function () {
      var mode = (box.querySelector('input[name=pm]:checked') || {}).value || 'link', l = $('psL').value.trim(), tl = $('psT').value.trim();
      if (tl && !/^https:\/\/play\.google\.com\//i.test(tl)) { $('psErr').textContent = 'The testing link should start with https://play.google.com/'; return; }
      if (l && !/^https:\/\/play\.google\.com\//i.test(l)) { $('psErr').textContent = 'The Play Store link should start with https://play.google.com/'; return; }
      var v = { mode: mode, beta: $('psBeta').checked, updatedAt: Date.now(), by: ME }; if (l) v.link = l; if (tl) v.testLink = tl;
      fbPut('/site/playstore', v, true).then(function () { PLAYCFG = v; toast('✅ Google Play button saved'); }).catch(function () { $('psErr').textContent = 'Could not save. Check your connection.'; });
    };
    function saveApple(val) {
      fbPut('/site/appstore', val ? Object.assign(val, { updatedAt: Date.now(), by: ME }) : null, true).then(function () { STORE = val || {}; toast(val ? '✅ App Store button saved' : '🔒 App Store set to Coming soon'); ownerStores(box); })
        .catch(function () { $('stErr').textContent = 'Could not save. Check your connection.'; });
    }
    $('stSave').onclick = function () {
      var link = $('stL').value.trim(), tf = $('stT').value.trim();
      if (link && !/^https:\/\/(apps|itunes)\.apple\.com\//i.test(link)) { $('stErr').textContent = 'The App Store link should start with https://apps.apple.com/'; return; }
      if (tf && /^https?:\/\//i.test(tf) && !/^https:\/\/testflight\.apple\.com\/join\//i.test(tf)) { $('stErr').textContent = 'A TestFlight link looks like https://testflight.apple.com/join/CODE'; return; }
      if (!link && !tf) { saveApple(null); return; }
      saveApple(link ? { link: link } : { testflight: tf });
    };
    $('stLock').onclick = function () { saveApple(null); };
  });
}

/* ---------- 🍎 teacher tab + 🎯 Matix Present board ---------- */
function teacherGate(c) {
  c.innerHTML = '<div class="gate"><div style="font-size:3rem">🍎</div><h1>Teacher tools</h1><p class="sub">Make quizzes and run them live on the smart board with Matix Present. Students join from their phones or tablets with a Game PIN, no account needed.</p>'
    + '<p class="sub"><b>Are you a teacher? Ask the club owner to turn on teacher mode for your account.</b></p><a class="btn ghost" href="/join/">🎯 Join a game</a></div>';
}
function teacher(c, parts, Q) {
  if (!W.mxPresent) { c.innerHTML = '<div class="page"><p>Matix Present could not load.</p></div>'; return; }
  if (parts[0] === 'live') { W.mxPresent.live(c, parts[1]); return; }
  if (parts[1] === 'classes') { if (W.mxSchool) W.mxSchool.teacher(c, parts); return; }
  W.mxPresent.page(c, parts, Q);
  /* the teacher's classes and homework live next to their quizzes */
  var rb = c.querySelector('.row-btns'); if (rb && !rb.querySelector('.mxs-link')) { var a = D.createElement('a'); a.className = 'btn ghost mxs-link'; a.href = '#/teacher/classes'; a.textContent = '🏫 ' + (typeof W.tr === 'function' ? W.tr('My classes and homework') : 'My classes and homework'); rb.insertBefore(a, rb.children[1] || null); }
}
/* a slideshow (diaporama) link: open to anybody, no account needed */
function present(c, parts) {
  var u = parts[1] ? decodeURIComponent(parts[1]) : '', id = parts[2] ? decodeURIComponent(parts[2]) : '';
  if (u && id) ss('mx_last_deck', '/present/' + enc(u) + '/' + enc(id));
  var last = ss('mx_last_deck');
  c.innerHTML = '<div class="gate"><div style="font-size:3rem">🎞️</div><h1>Slideshow</h1><p class="sub" id="pvMsg">' + (u && id ? 'Opening…' : 'The slideshow is closed.') + '</p>'
    + '<p class="row-btns" style="justify-content:center">' + (last ? '<a class="btn pri" href="#' + esc(last) + '">▶ Open it again</a>' : '') + '<a class="btn ghost" href="#/">Home</a></p></div>';
  if (!(u && id)) return;
  if (!W.mxArcade || !W.mxArcade.presentShared) { $('pvMsg').textContent = 'The slideshow could not load.'; return; }
  W.mxArcade.presentShared(u, id, function (err) { var m = $('pvMsg'); if (m) m.textContent = err === 'none' ? 'This slideshow does not exist (it may have been deleted).' : 'Could not load the slideshow. Check your connection.'; });
}

/* ---------------- router ---------------- */
function route() {
  /* #/page/part/part?key=value : the part after ? is kept as settings for the page */
  var hash = location.hash.replace(/^#\/?/, ''), qi = hash.indexOf('?'), Q = new URLSearchParams(qi > -1 ? hash.slice(qi + 1) : '');
  var c = $('content'), parts = ((qi > -1 ? hash.slice(0, qi) : hash) || 'home').split('/'), r = parts[0] || 'home';
  stopAd();
  if (W.mxPresent) W.mxPresent.stop(r === 'live' ? parts[1] : null);
  if (r === 'users') r = 'owner';
  if (r === 'join') { location.href = '/join/' + (parts[1] ? '?c=' + enc(parts[1]) : ''); return; }
  D.querySelectorAll('#menu a').forEach(function (a) { if (a.dataset.r === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (r === 'exercises') r = 'games';
  if (r === 'live') D.querySelectorAll('#menu a[data-r="teacher"]').forEach(function (a) { a.setAttribute('aria-current', 'page'); });
  if (r === 'games') {
    if (!ME) needSignIn(c, 'the interactive games');
    else if (parts[1] && W.mxRunner && W.mxRunner.list && W.mxRunner.list.some(function (g) { return g.id === decodeURIComponent(parts[1]); })) {
      /* a story game's own link: open the games page, then the game */
      var sid = decodeURIComponent(parts[1]), lv = parseInt(localStorage.getItem('mx_arcade_level') || '3', 10) || 3;
      games(c); W.mxRunner.play(sid, { L: lv <= 4 ? 1 : lv <= 8 ? 2 : 3 });
    }
    else if (parts[1] && W.mxArcade && W.mxArcade.has(decodeURIComponent(parts[1]))) {
      /* a game's own link: open the arcade, then the game (closing it goes back to the arcade) */
      try { history.replaceState(null, '', '#/games'); } catch (e) {}
      games(c); W.mxArcade.start(decodeURIComponent(parts[1]));
    } else if (W.mxArcade && W.mxArcade.openState && (parts[1] === 'class' || parts[1] === 'home' || Q.get('mode'))) {
      W.mxArcade.openState({ cls: parts[1] === 'class', sub: parts[2], mode: Q.get('mode'), presentation: Q.get('presentation') }, c);
    } else games(c);
  }
  else if (r === 'teacher' || r === 'live') { if (!ME) needSignIn(c, 'the Teacher tools'); else if (!isTeacher() && !TEACH_OK) c.innerHTML = '<div class="page"><p class="sub">Loading…</p></div>'; else if (!isTeacher()) teacherGate(c); else teacher(c, parts, Q); }
  else if (r === 'school') { if (!ME) needSignIn(c, 'your school'); else if (!isAdmin()) { c.innerHTML = '<div class="gate"><div style="font-size:3rem">🏫</div><h1>School administrators</h1><p class="sub">This page is for the person who makes the school. Ask the club owner if you need it.</p></div>'; } else if (W.mxSchool) W.mxSchool.admin(c, parts); }
  else if (r === 'present') present(c, parts);
  else if (r === 'signin') { home(c); if (ME) { location.href = '/'; } else setTimeout(function () { openAuth('signin'); }, 50); }
  else if (r === 'account') { if (!ME) needSignIn(c, 'your account'); else account(c); }
  else if (r === 'owner') owner(c, parts[1]);
  else { r = 'home'; home(c); }
  /* the footer shows on the home page only; the About text is visually hidden but stays in the page for search engines */
  /* anonymous usage stats: the page name only (home, games, teacher…), never the rest of the link */
  try { if (W.mxStats && W.mxStats.route) W.mxStats.route(r); } catch (e) {}
  var onHome = r === 'home';
  var ft = $('siteFoot'); if (ft) ft.hidden = !onHome;
  D.title = { games: 'Games · Matix', account: 'My account · Matix', owner: 'Owner · Matix', school: 'School · Matix', teacher: 'Teacher · Matix', live: 'Matix Present', present: 'Slideshow · Matix' }[r] || (/^\/(index\.html)?$/.test(location.pathname) ? 'Matix the Math Club - Matix Math App: learn, play and more' : 'Matix the Math Club');
  if (r !== 'home') { try { c.focus({ preventScroll: true }); } catch (e) {} W.scrollTo(0, 0); }
}

W.addEventListener('mxlang', function () { try { paintAuth(); } catch (e) {} });
W.getUser = getUser;
/* MAT-46: this browser was signed out everywhere (a password reset, or "sign out of all devices"): every database call
   would be refused from now on, so sign out here and ask to sign in again */
W.addEventListener('mx-auth-lost', function (e) {
  if (!ME || !e || !e.detail || e.detail.u !== ME) return;
  signOut(); openAuth('signin'); toast('Please sign in again.');
});
/* the event banners on Home need these two: ask now, while the other files still load, so the banners come with the page.
   Each answer is used once and only when it is fresh; after that every read goes to the database as before. */
var EARLY = {}, EARLY_DONE;
(function () {
  var m = new Date().getMonth(), t = Date.now();
  (m === 11 || m === 0 ? ['/events/xmas', '/events/newyear'] : ['/events/xmas']).forEach(function (p) {
    var a = fbGet(p); a.catch(function () {}); EARLY[p] = { a: a, t: t };
  });
  /* the answers are in (or 8 seconds went by), and the banners had a moment to be drawn */
  var wait = Object.keys(EARLY).map(function (p) { return EARLY[p].a.catch(function () {}); });
  EARLY_DONE = Promise.race([Promise.all(wait), new Promise(function (ok) { setTimeout(ok, 8000); })])
    .then(function () { return new Promise(function (ok) { setTimeout(ok, 700); }); });
})();
function siteGet(path, raw) {
  var e = EARLY[path];
  if (e) { delete EARLY[path]; if (!raw && Date.now() - e.t < 15000) return e.a; }
  return fbGet(path, raw);
}
W.mxSite = { passFields: passFields, fbGet: siteGet, fbPut: fbPut, fbPatch: fbPatch, fbPost: fbPost, toast: toast, me: function () { return ME; }, isOwner: isOwner, isTeacher: isTeacher, isAdmin: isAdmin, deleteAccount: deleteAccount };
function boot() {
  wireModal();
  ME = getUser();
  /* kept signed in from before Firebase Auth: fine while old apps are allowed; once locked nothing would load, so sign in again */
  if (ME && A() && !A().hasSession(ME)) legacy().then(function (open) { if (!open && ME && !A().hasSession(ME)) { signOut(); openAuth('signin'); toast('Please sign in again.'); } });
  W.addEventListener('hashchange', route);
  Promise.all([loadStores(), loadRole()]).then(paintAuth, paintAuth);
  paintAuth();
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
