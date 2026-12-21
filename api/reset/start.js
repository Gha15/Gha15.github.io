/* POST /api/reset/start  {username, email}
   Emails a reset code when the email is the account's main or backup email. The answer is the same
   either way (and takes about as long), so this cannot be used to find out members' emails. */
'use strict';
const R = require('../_lib/reset.js');
const crypto = require('crypto');

async function issue(u, em) {
  const m = await R.val('/members/' + u);
  if (!m || typeof m !== 'object') return;
  const main = R.normE(R.dec(m.email)), two = R.normE(R.dec(m.email2));
  const isMain = !!main && main === em, isTwo = !!two && two === em;
  if (!isMain && !isTwo) return;
  const path = '/authCodes/' + u;
  const cur = await R.val(path);
  /* asked again within 45 s: the code already sent still works */
  if (cur && cur.purpose === 'reset' && cur.sentAt && Date.now() - cur.sentAt < R.RESEND_MS) return;
  const code = R.newCode(), salt = crypto.randomBytes(16).toString('hex');
  await R.db(path).set({ v: 2, purpose: 'reset', salt, it: R.CODE_ITER, h2: R.codeHash2(R.normCode(code), u, 'reset', salt, R.CODE_ITER),
    exp: Date.now() + R.CODE_MIN * 60000, sentAt: Date.now(), tries: 0, to: isMain ? 'main' : 'backup', by: 'server' });
  try { await R.sendMail(em, u, code, 'reset'); }
  catch (e) { await R.db(path).remove(); throw e; }
}

module.exports = R.wrap(async (req, res, b) => {
  const t0 = Date.now();
  const u = R.normU(b.username), em = R.normE(b.email);
  if (!u || !R.validEmail(em)) return R.send(res, 400, { err: 'input' });
  R.fb();
  if (!R.mailReady()) return R.send(res, 503, { err: 'off' });
  if (!(await R.limit('startIp', R.ipKey(req), R.LIMITS.startIp)) || !(await R.limit('startUser', u, R.LIMITS.startUser))) return R.send(res, 429, { err: 'busy' });
  try { await issue(u, em); } catch (e) { console.error('reset start:', e && e.message); }
  const wait = R.SLOW_MS - (Date.now() - t0);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  R.send(res, 200, { ok: true });
});
