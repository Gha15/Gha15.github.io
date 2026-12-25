/* POST /api/safety/delete-account  {confirm: <your own username>}   Authorization: Bearer <your Firebase ID token>
   Deletes the caller's own account and everything linked to it, for good. The token must come from a password typed in the
   last 5 minutes. The three club owners cannot delete themselves here (the club would have nobody running it). */
'use strict';
const R = require('../_lib/reset.js');
const S = require('../_lib/safety.js');

module.exports = R.wrap(async (req, res, b) => {
  const me = await S.caller(req);
  if (!me) return R.send(res, 401, { err: 'auth' });
  if (R.normU(b.confirm) !== me.u) return R.send(res, 400, { err: 'input' });
  if (Date.now() / 1000 - me.authTime > S.FRESH_S) return R.send(res, 401, { err: 'old' });
  if (S.OWNERS.includes(me.u)) return R.send(res, 403, { err: 'owner' });
  if (!(await R.limit('erase', me.u, S.LIMITS.erase))) return R.send(res, 429, { err: 'busy' });
  await S.eraseMember(me.u);
  await R.db('/resetLimits/erase/' + me.u).remove();
  await R.db('/resetLimits/report/' + me.u).remove();
  R.send(res, 200, { ok: true });
});
