/* =====================================================================
   Matix safety service: reports about posts and members, private ideas and bug reports, and deleting your own account.
   Same server, settings and limits as the password reset service (reset.js).

   /reports and /ideaBox are not in the database rules, so only this server can read or write them:
   members never see who reported whom, or what someone else sent to the owners.
   ===================================================================== */
'use strict';
const crypto = require('crypto');
const R = require('./reset.js');

const OWNERS = ['ghadi', 'yara', 'marwan'];   /* same list as FOREVER in reset.js and OWNERS in app.html */
const KINDS = ['idea', 'bug', 'reply', 'comment', 'message', 'member'];
const WHY = ['rude', 'bully', 'private', 'unsafe', 'spam', 'other'];
/* the only places a report may point at (and an owner may delete from) */
const REFS = { idea: /^ideas\/[^\/.#$\[\]]{1,80}$/, bug: /^bugs\/[^\/.#$\[\]]{1,80}$/,
  reply: /^bugs\/[^\/.#$\[\]]{1,80}\/replies\/[^\/.#$\[\]]{1,80}$/, comment: /^profile_comments\/[a-z0-9_]{1,24}\/[^\/.#$\[\]]{1,80}$/ };
const LIMITS = { report: 20, reports: 300, idea: 15, ideas: 300, erase: 10 };   /* per member per hour */
const FRESH_S = 300;   /* deleting an account needs a password typed in the last 5 minutes */

const cut = (s, n) => String(s == null ? '' : s).slice(0, n);

/* the signed-in member behind the token, or null */
async function caller(req) {
  const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!tok) return null;
  R.fb();
  let d;
  try { d = await R.fb().auth().verifyIdToken(tok, true); } catch (e) { return null; }
  const email = String(d.email || '');
  if (!email.endsWith(R.SUF)) return null;
  const u = email.slice(0, -R.SUF.length);
  if (!/^[a-z0-9_]{2,24}$/.test(u) || (await R.val('/authLinks/' + u)) !== d.uid) return null;
  return { u, uid: d.uid, authTime: d.auth_time || 0 };
}

/* the names of the children at a path, without downloading what is in them */
async function keys(p) {
  const app = R.fb().app();
  const base = app.options.databaseURL.replace(/\/$/, '');
  const emu = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  const h = {};
  let url = base + '/' + p + '.json?shallow=true';
  if (emu) {
    const ns = /[?&]ns=([^&]+)/.exec(base) ? RegExp.$1 : new URL(base).hostname.split('.')[0];
    url = 'http://' + emu + '/' + p + '.json?shallow=true&ns=' + ns;
    h.Authorization = 'Bearer owner';
  } else h.Authorization = 'Bearer ' + (await app.options.credential.getAccessToken()).access_token;
  const r = await fetch(url, { headers: h });
  if (!r.ok) throw new Error('keys ' + r.status);
  const j = await r.json();
  return j && typeof j === 'object' ? Object.keys(j) : [];
}

/* ---------- deleting an account: everything about the member, for good (no backup) ---------- */
const LEARN = ['xp', 'xpday', 'gems', 'hearts', 'streak', 'badges', 'quests', 'prog', 'tests', 'ctests', 'legend', 'mistakes', 'boost', 'placed', 'friends'];
const MINE = ['profiles', 'roles', 'points', 'profile_comments', 'follows', 'friends', 'friendReq', 'friendSent', 'presence', 'member_notes',
  'notifications', 'call_invites', 'chatPing', 'course', 'learnai', 'student_of', 'parents', 'teachers', 'school_admins', 'teacher_school', 'ai_chats', 'ai_memory',
  'e2eKeys', 'chatVault', 'authCodes', 'site_prefs', 'eventRewards', 'mxhosts', 'mxquiz', 'deletion_backups', 'deletions',
  'arcade/best', 'arcade/decks'];

async function eraseMember(u) {
  const up = {};
  const drop = (p) => { up[p] = null; };
  const each = (o, fn) => { if (o && typeof o === 'object') Object.keys(o).forEach((k) => fn(k, o[k])); };
  const is = (v) => typeof v === 'string' && R.normU(v) === u;
  const obj = (v) => (v && typeof v === 'object' ? v : {});

  const m = await R.val('/members/' + u) || {};
  MINE.forEach((p) => drop(p + '/' + u));
  LEARN.forEach((n) => drop('learn/' + n + '/' + u));

  const [friends, friendReq, friendSent, follows, chatPing, invites, classes, studentOf, schools, members, homeworkDone, fq, learnFriends] = await Promise.all(
    ['friends', 'friendReq', 'friendSent', 'follows', 'chatPing', 'call_invites', 'classes', 'student_of', 'schools', 'members', 'homework_done', 'learn/fq', 'learn/friends'].map((p) => R.val('/' + p)));
  each({ friends, friendReq, friendSent, follows, chatPing, 'learn/friends': learnFriends }, (p, all) => each(all, (k, v) => { if (obj(v)[u] !== undefined) drop(p + '/' + k + '/' + u); }));
  each(invites, (k, v) => { if (is(obj(v).from)) drop('call_invites/' + k); });
  /* a class keeps its students, but a new member who takes this name must not become its teacher */
  each(classes, (k, v) => { if (obj(obj(v).students)[u] !== undefined) drop('classes/' + k + '/students/' + u); if (is(obj(v).teacher)) up['classes/' + k + '/teacher'] = ''; });
  each(studentOf, (k, v) => { if (k !== u && is(obj(v).teacher)) up['student_of/' + k + '/teacher'] = ''; });
  each(schools, (k, v) => { if (is(obj(v).by)) up['schools/' + k + '/by'] = ''; });
  each(members, (k, v) => { if (k !== u && is(obj(v).madeBy)) drop('members/' + k + '/madeBy'); });
  each(homeworkDone, (c, hw) => each(hw, (h, v) => { if (obj(v)[u] !== undefined) drop('homework_done/' + c + '/' + h + '/' + u); }));
  each(fq, (k, v) => { if (is(obj(v).a) || is(obj(v).b)) drop('learn/fq/' + k); });

  /* posts, and votes on other people's posts */
  const [ideas, bugs, comments, notes, memes, requests, hints, games, reports, ideaBox] = await Promise.all(
    ['ideas', 'bugs', 'profile_comments', 'notifications', 'funny_memes', 'point_requests', 'hints', 'hubprojects', 'reports', 'ideaBox'].map((p) => R.val('/' + p)));
  const by = (v) => is(obj(v).by) || is(obj(v).author) || is(obj(v).createdBy) || is(obj(v).postedBy);
  each({ ideas, bugs, ideaBox, hints, funny_memes: memes, hubprojects: games }, (p, all) => each(all, (k, v) => {
    if (by(v)) return drop(p + '/' + k);
    if (obj(obj(v).voters)[u] !== undefined) drop(p + '/' + k + '/voters/' + u);
    if (obj(obj(v).likes)[u] !== undefined) drop(p + '/' + k + '/likes/' + u);
    each(obj(v).replies, (r, x) => { if (by(x)) drop(p + '/' + k + '/replies/' + r); });
  }));
  each(comments, (w, all) => each(all, (k, v) => { if (by(v) || is(obj(v).username)) drop('profile_comments/' + w + '/' + k); }));
  each(notes, (w, all) => each(all, (k, v) => { if (['from', 'user', 'requestedBy', 'targetUser'].some((f) => is(obj(v)[f]))) drop('notifications/' + w + '/' + k); }));
  each(requests, (k, v) => { if (is(obj(v).requestedBy) || is(obj(v).targetUser)) drop('point_requests/' + k); });
  each(reports, (k, v) => { if (is(obj(v).user)) drop('reports/' + k); else if (is(obj(v).by)) up['reports/' + k + '/by'] = ''; });

  /* scores, live events and live quizzes */
  (await keys('arcade/top')).forEach((g) => drop('arcade/top/' + g + '/' + u));
  (await keys('eventPlays')).forEach((e) => drop('eventPlays/' + e + '/' + u));
  (await keys('mxhosts/' + u)).forEach((pin) => drop('mxlive/' + pin));

  /* chats and calls: the messages this member sent. Names can hold "__", so who sent each message decides, not the chat's id */
  const pair = (id) => id.startsWith(u + '__') || id.endsWith('__' + u);
  for (const id of (await keys('chats')).filter(pair)) {
    const msgs = obj(await R.val('/chats/' + id + '/messages')), all = Object.keys(msgs), sent = all.filter((k) => is(obj(msgs[k]).from));
    if (sent.length && sent.length === all.length) { drop('chats/' + id); drop('chatMeta/' + id); continue; }
    sent.forEach((k) => drop('chats/' + id + '/messages/' + k));
    drop('chats/' + id + '/typing/' + u);
    drop('chatMeta/' + id + '/read/' + u);
  }
  for (const id of (await keys('calls')).filter(pair)) {
    const c = obj(await R.val('/calls/' + id));
    if (is(c.from) || is(c.to)) drop('calls/' + id);
  }

  /* one update cannot hold a path and something inside it */
  const paths = Object.keys(up), set = new Set(paths);
  paths.forEach((p) => { const s = p.split('/'); for (let i = 1; i < s.length; i++) if (set.has(s.slice(0, i).join('/'))) { delete up[p]; return; } });
  await R.db('/').update(up);

  /* the emails: this name leaves the lists of accounts on that email */
  for (const f of ['email', 'email2']) {
    const e = R.normE(R.dec(m[f]));
    if (!e) continue;
    const k = crypto.createHash('sha256').update('matix-email:' + e, 'utf8').digest('hex');
    await R.db('/emailAccounts/' + k + '/' + u).remove();
    if (await R.val('/emailIndex/' + k) === u) await R.db('/emailIndex/' + k).set(Object.keys(obj(await R.val('/emailAccounts/' + k)))[0] || null);
  }

  /* the sign-in goes last: if anything above fails, the member can still sign in and try again */
  const uid = await R.val('/authLinks/' + u);
  await R.db('/').update({ ['members/' + u]: null, ['directory/' + u]: null });
  if (typeof uid === 'string' && uid) { try { await R.fb().auth().deleteUser(uid); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; } }
  await R.db('/authLinks/' + u).remove();
}

module.exports = { OWNERS, KINDS, WHY, REFS, LIMITS, FRESH_S, cut, caller, keys, eraseMember };
