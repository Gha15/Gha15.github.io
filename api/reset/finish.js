/* POST /api/reset/finish  {username, code, newPassword}
   Checks the emailed code (15 minutes, 5 tries), then sets the new password in Firebase Auth and /members
   and signs every device out. */
'use strict';
const R = require('../_lib/reset.js');
const crypto = require('crypto');

module.exports = R.wrap(async (req, res, b) => {
  const u = R.normU(b.username), code = R.normCode(b.code), p = b.newPassword;
  if (!u) return R.send(res, 400, { err: 'input' });
  if (!R.goodPassword(p)) return R.send(res, 400, { err: 'short' });
  R.fb();
  if (!(await R.limit('finishIp', R.ipKey(req), R.LIMITS.finishIp))) return R.send(res, 429, { err: 'busy' });
  const path = '/authCodes/' + u;
  const c = await R.val(path);
  if (!c || c.purpose !== 'reset' || c.v !== 2 || !c.salt || !c.h2) return R.send(res, 200, { err: 'none' });
  if (Date.now() > c.exp) { await R.db(path).remove(); return R.send(res, 200, { err: 'expired' }); }
  if ((c.tries || 0) >= R.MAX_TRIES) return R.send(res, 200, { err: 'locked' });
  let good = code.length === R.CODE_LEN && /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]+$/.test(code);
  if (good) {
    const h = Buffer.from(R.codeHash2(code, u, 'reset', c.salt, c.it), 'hex'), want = Buffer.from(String(c.h2), 'hex');
    good = h.length === want.length && crypto.timingSafeEqual(h, want);
  }
  if (!good) {
    const t = await R.db(path + '/tries').transaction((n) => (n || 0) + 1);
    return R.send(res, 200, { err: 'wrong', left: Math.max(0, R.MAX_TRIES - (t.snapshot.val() || 0)) });
  }
  await R.db(path).remove();   /* a code works once */
  const rev = await R.setPassword(u, p, c.to === 'main' ? { emailVerified: true } : null);
  R.send(res, 200, { ok: true, rev });
});
