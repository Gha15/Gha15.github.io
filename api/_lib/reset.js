/* =====================================================================
   Matix password reset service (MAT-22, FIREBASE_LOCKDOWN_PLAN.md step 9).
   Runs on Vercel (Node, Hobby plan) next to the website. GitHub Pages ignores it.

   Why a server: since the database is locked (stage 3), a signed-out device cannot read /members
   to match the email, and only the Firebase Admin SDK can set another account's Firebase Auth password.

   Settings (Vercel → Project → Settings → Environment Variables, never in the code):
     FIREBASE_SERVICE_ACCOUNT   the service account JSON (Firebase console → Project settings → Service accounts)
     EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY
   Local tests: FIREBASE_AUTH_EMULATOR_HOST / FIREBASE_DATABASE_EMULATOR_HOST (+ MX_DB_URL) and no service account.

   Codes are the app's v2 codes (js/matix-account.js issueCode): 8 characters from an alphabet without look-alikes,
   only a PBKDF2 hash stored in /authCodes/<u>, 15 minutes, 5 tries, 45 s before a new one.
   ===================================================================== */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PROJECT = 'matix-1d538';
const DB_URL = process.env.MX_DB_URL || 'https://matix-1d538-default-rtdb.firebaseio.com';
const SUF = '@users.matixthemathclub.com';
const FOREVER = ['ghadi', 'yara', 'marwan'];
const ORIGINS = ['https://www.matixthemathclub.com', 'https://matixthemathclub.com',
  'https://appassets.androidplatform.net' /* Android WebView (MainActivity.kt APP_HOST) */,
  'matix://app' /* Apple WKWebView (AppScheme.swift) */];
const CODE_ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', CODE_LEN = 8, CODE_ITER = 150000;
const CODE_MIN = 15, MAX_TRIES = 5, RESEND_MS = 45000;
/* per hour: reset emails per username / per address, and finish + set-for calls per address */
const LIMITS = { startUser: 5, startIp: 20, finishIp: 40, setIp: 60 };
const SLOW_MS = 2500;   /* "start" always takes about this long, so a match cannot be told from a miss by timing */

/* ---------- Firebase Admin ---------- */
let admin = null;
function fb() {
  if (admin) return admin;
  admin = require('firebase-admin');
  if (!admin.apps.length) {
    const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (sa) admin.initializeApp({ credential: admin.credential.cert(JSON.parse(sa)), databaseURL: DB_URL });
    else if (process.env.FIREBASE_AUTH_EMULATOR_HOST) admin.initializeApp({ projectId: PROJECT, databaseURL: DB_URL });
    else throw Object.assign(new Error('not set up'), { off: true });
  }
  return admin;
}
const db = (p) => fb().database().ref(p);
const val = async (p) => (await db(p).once('value')).val();

/* ---------- the app's scrambler (emails in /members are stored as mx2:...) ---------- */
let MX = null;
function mx() {
  if (MX) return MX;
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'matix-crypt.js'), 'utf8'), box, { filename: 'matix-crypt.js' });
  MX = box.window;
  return MX;
}
const dec = (s) => (typeof s === 'string' ? mx().mxDec(s) : '');

/* ---------- small helpers, the same as the app's ---------- */
const normU = (u) => String(u || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
const normE = (e) => String(e || '').trim().toLowerCase();
const validEmail = (e) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(e) && e.length <= 120;
const normCode = (c) => String(c || '').toUpperCase().replace(/[\s\-\u2010-\u2015]/g, '');
const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const passHash = (u, p) => sha('matix:' + u + ':' + p);
function newCode() {
  let out = '';
  const n = CODE_ABC.length, lim = 256 - (256 % n);
  while (out.length < CODE_LEN) { const b = crypto.randomBytes(1)[0]; if (b < lim) out += CODE_ABC.charAt(b % n); }
  return out.slice(0, 4) + '-' + out.slice(4);
}
function codeHash2(code, u, purpose, saltHex, iter) {
  return crypto.pbkdf2Sync(Buffer.from(code + ':' + u + ':' + purpose, 'utf8'), Buffer.from(saltHex, 'hex'), iter || CODE_ITER, 32, 'sha256').toString('hex');
}
const isOwner = async (u) => FOREVER.includes(u) || (await val('/roles/' + u)) === 'owner';

/* ---------- HTTP ---------- */
function cors(req, res) {
  const o = req.headers.origin || '';
  if (!ORIGINS.includes(o)) { send(res, 403, { err: 'origin' }); return false; }
  res.setHeader('Access-Control-Allow-Origin', o);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '600');
  if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return false; }
  if (req.method !== 'POST') { send(res, 405, { err: 'method' }); return false; }
  return true;
}
function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  let s = '';
  for await (const c of req) { s += c; if (s.length > 10000) break; }
  try { return JSON.parse(s || '{}'); } catch (e) { return {}; }
}
function ipKey(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket && req.socket.remoteAddress || '').split(',')[0].trim();
  return sha('matix-ip:' + ip).slice(0, 32);   /* only a hash of the address is kept */
}
/* true while under the limit (counts this call). /resetLimits is not in the rules, so only this server can use it. */
async function limit(kind, key, max) {
  const r = await db('/resetLimits/' + kind + '/' + key).transaction((c) => {
    const now = Date.now();
    if (!c || now - (c.since || 0) > 3600000) return { n: 1, since: now };
    c.n = (c.n || 0) + 1;
    return c;
  });
  return (r.snapshot.val().n || 0) <= max;
}
/* any handler: {off} → 503 "not set up", anything else → 500 */
function wrap(fn) {
  return async (req, res) => {
    if (!cors(req, res)) return;
    try { await fn(req, res, await body(req)); }
    catch (e) {
      if (e && e.off) return send(res, 503, { err: 'off' });
      console.error('reset service:', e && e.message);   /* no member data in the logs */
      send(res, 500, { err: 'server' });
    }
  };
}

/* ---------- email (EmailJS REST API, from the server: needs the private key and "API access from non-browser applications") ---------- */
/* the subject is "<code> " + this text: with the code first, Gmail and phones can show their own Copy code button */
const PURPOSE = { reset: { subject: 'is your Matix password reset code', message: 'Use this code to reset your Matix password. If you did not ask for this, you can ignore this email.' } };
function mailReady() { const e = process.env; if (e.MX_TEST_MAILBOX && e.FIREBASE_AUTH_EMULATOR_HOST && !e.FIREBASE_SERVICE_ACCOUNT) return true; return !!(e.EMAILJS_SERVICE_ID && e.EMAILJS_TEMPLATE_ID && e.EMAILJS_PUBLIC_KEY && e.EMAILJS_PRIVATE_KEY); }
async function sendMail(to, user, code, purpose) {
  if (process.env.MX_TEST_MAILBOX && process.env.FIREBASE_AUTH_EMULATOR_HOST && !process.env.FIREBASE_SERVICE_ACCOUNT) {   /* local emulator tests only: the code goes to a file */
    fs.writeFileSync(process.env.MX_TEST_MAILBOX, JSON.stringify({ to, user, code, purpose }));
    return;
  }
  const p = PURPOSE[purpose], e = process.env;
  const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_id: e.EMAILJS_SERVICE_ID, template_id: e.EMAILJS_TEMPLATE_ID, user_id: e.EMAILJS_PUBLIC_KEY, accessToken: e.EMAILJS_PRIVATE_KEY,
      template_params: { purpose, to_email: to, email: to, to_name: user, username: user, code, passcode: code, subject: code + ' ' + p.subject, message: p.message, expires: String(CODE_MIN), app_name: 'Matix' } })
  });
  if (!r.ok) throw new Error('email ' + r.status);
}

/* ---------- setting a password (both reset ways) ---------- */
/* The member's Firebase Auth password, the same /members fields the app writes (no plain password: legacyOpen is false),
   every device signed out. A member who was never moved into Auth (no /authLinks) gets the account the import makes. */
async function setPassword(u, p, extra) {
  const A = fb().auth();
  let uid = await val('/authLinks/' + u);
  if (typeof uid === 'string' && uid) {
    try { await A.updateUser(uid, { password: p }); }
    catch (e) { if (e.code !== 'auth/user-not-found') throw e; await A.createUser({ uid, email: u + SUF, password: p }); }
  } else {
    uid = u;   /* like tools/firebase-auth-import: uid = username */
    try { await A.createUser({ uid, email: u + SUF, password: p }); }
    catch (e) { if (e.code !== 'auth/uid-already-exists' && e.code !== 'auth/email-already-exists') throw e; await A.updateUser(uid, { password: p }); }
    const m = await val('/members/' + u) || {};
    const up = {}; up['authLinks/' + u] = uid;
    if (!(await val('/directory/' + u))) up['directory/' + u] = { joinedAt: typeof m.joinedAt === 'number' ? m.joinedAt : null, testUser: m.testUser !== false };
    await db('/').update(up);
  }
  const rev = Date.now();
  await db('/members/' + u).update(Object.assign({ passHash: passHash(u, p), password: null, passwordChangedAt: rev, sessionRev: rev }, extra || {}));
  await A.revokeRefreshTokens(uid);
  return rev;
}
function goodPassword(p) { return typeof p === 'string' && p.length >= 6 && p.length <= 128; }

module.exports = { fb, val, db, dec, normU, normE, validEmail, normCode, newCode, codeHash2, isOwner, send, wrap, limit, ipKey,
  mailReady, sendMail, setPassword, goodPassword, CODE_ABC, CODE_LEN, CODE_ITER, CODE_MIN, MAX_TRIES, RESEND_MS, LIMITS, SLOW_MS, SUF };
