/* POST /api/reset/set-for  {username, newPassword}   Authorization: Bearer <the caller's Firebase ID token>
   "New password" for someone else. Who may (checked here, not in the browser):
   - owners (ghadi, yara, marwan, or role "owner" in /roles): anyone;
   - a teacher or school administrator: only a student, teacher or administrator account they made themselves
     (/members/<u>.madeBy). /classes, /school_admins and /teacher_school can be written by any member, so they
     cannot be trusted for this; /members/<u> can only be written by that member or an owner.
   Nobody but an owner can set an owner's password, and nobody uses this for their own account. */
'use strict';
const R = require('../_lib/reset.js');

module.exports = R.wrap(async (req, res, b) => {
  const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const u = R.normU(b.username), p = b.newPassword;
  if (!tok) return R.send(res, 401, { err: 'auth' });
  if (!u) return R.send(res, 400, { err: 'input' });
  if (!R.goodPassword(p)) return R.send(res, 400, { err: 'short' });
  R.fb();
  if (!(await R.limit('setIp', R.ipKey(req), R.LIMITS.setIp))) return R.send(res, 429, { err: 'busy' });
  let d;
  try { d = await R.fb().auth().verifyIdToken(tok, true); } catch (e) { return R.send(res, 401, { err: 'auth' }); }
  const email = String(d.email || '');
  if (!email.endsWith(R.SUF)) return R.send(res, 401, { err: 'auth' });
  const me = email.slice(0, -R.SUF.length);
  if ((await R.val('/authLinks/' + me)) !== d.uid) return R.send(res, 401, { err: 'auth' });
  if (await R.val('/bans/' + me)) return R.send(res, 403, { err: 'denied' });
  if (me === u) return R.send(res, 403, { err: 'self' });
  const m = await R.val('/members/' + u);
  if (!m || typeof m !== 'object') return R.send(res, 404, { err: 'none' });
  let ok = await R.isOwner(me);
  if (!ok && !(await R.isOwner(u))) ok = m.madeBy === me && (m.student === true || m.teacher === true || m.schoolAdmin === true);
  if (!ok) return R.send(res, 403, { err: 'denied' });
  const rev = await R.setPassword(u, p, null);
  R.send(res, 200, { ok: true, rev });
});
