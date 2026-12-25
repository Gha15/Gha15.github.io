/* POST /api/safety/report  {kind, user, ref, text, why, note}   Authorization: Bearer <the member's Firebase ID token>
   Saves a report about a post, a comment, a chat message or a member. Only owners can read it (reports.js).
   Chat messages are end-to-end encrypted, so for those the app sends the text of the one reported message. */
'use strict';
const R = require('../_lib/reset.js');
const S = require('../_lib/safety.js');

module.exports = R.wrap(async (req, res, b) => {
  const me = await S.caller(req);
  if (!me) return R.send(res, 401, { err: 'auth' });
  if (await R.val('/bans/' + me.u)) return R.send(res, 403, { err: 'denied' });
  const user = R.normU(b.user), kind = String(b.kind || ''), why = String(b.why || '');
  if (!user || user === me.u || !S.KINDS.includes(kind) || !S.WHY.includes(why)) return R.send(res, 400, { err: 'input' });
  const ref = S.REFS[kind] && S.REFS[kind].test(String(b.ref || '')) ? String(b.ref) : '';
  if (!(await R.limit('report', me.u, S.LIMITS.report))) return R.send(res, 429, { err: 'busy' });
  let text = S.cut(b.text, 1000);
  /* for public posts the saved text is what is really there, not what the reporter says */
  if (ref) { const v = await R.val('/' + ref); if (v && typeof v === 'object') text = S.cut([v.title, v.text || v.comment || v.message].filter(Boolean).join('\n'), 1000); }
  const at = Date.now();
  await R.db('/reports').push({ at, by: me.u, user, kind, ref: ref || null, text, why, note: S.cut(b.note, 300), status: 'open' });
  /* no names here: every member can read the notifications list */
  await Promise.all(S.OWNERS.map((o) => R.db('/notifications/' + o).push({ type: 'report', title: '🚩 New report to check', body: 'Open Reports to see it.', at })));
  R.send(res, 200, { ok: true });
});
