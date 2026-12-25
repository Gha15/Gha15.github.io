/* POST /api/safety/reports  {do: 'list' | 'done' | 'remove', id}   Authorization: Bearer <an owner's Firebase ID token>
   Owners only. list: the newest 100 reports. done: mark one as handled. remove: delete the reported post, and mark it handled. */
'use strict';
const R = require('../_lib/reset.js');
const S = require('../_lib/safety.js');

module.exports = R.wrap(async (req, res, b) => {
  const me = await S.caller(req);
  if (!me) return R.send(res, 401, { err: 'auth' });
  if (!(await R.isOwner(me.u)) || await R.val('/bans/' + me.u)) return R.send(res, 403, { err: 'denied' });
  if (!(await R.limit('reports', me.u, S.LIMITS.reports))) return R.send(res, 429, { err: 'busy' });
  if (b.do === 'list') {
    const o = (await R.db('/reports').orderByKey().limitToLast(100).once('value')).val() || {};
    /* handled reports are erased after 90 days, as the privacy policy says */
    const old = Object.keys(o).filter((k) => o[k].doneAt && o[k].doneAt < Date.now() - 90 * 86400000);
    for (const k of old) { await R.db('/reports/' + k).remove(); delete o[k]; }
    return R.send(res, 200, { ok: true, reports: Object.keys(o).map((id) => Object.assign({ id }, o[id])).reverse() });
  }
  const id = String(b.id || '');
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return R.send(res, 400, { err: 'input' });
  const r = await R.val('/reports/' + id);
  if (!r) return R.send(res, 404, { err: 'none' });
  if (b.do === 'remove') {
    if (!r.ref || !S.REFS[r.kind] || !S.REFS[r.kind].test(r.ref)) return R.send(res, 400, { err: 'input' });
    await R.db('/' + r.ref).remove();
  } else if (b.do !== 'done') return R.send(res, 400, { err: 'input' });
  await R.db('/reports/' + id).update({ status: b.do === 'remove' ? 'removed' : 'done', doneBy: me.u, doneAt: Date.now() });
  R.send(res, 200, { ok: true });
});
