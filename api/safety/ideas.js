/* POST /api/safety/ideas  {do: 'send' | 'list' | 'done' | 'open' | 'remove', kind: 'idea' | 'bug', title, text, id, old}
   Authorization: Bearer <the member's Firebase ID token>
   Ideas and bug reports are private: a member sends one, and only owners can read them.
   They live in /ideaBox, which is not in the database rules, so only this server can read or write it.
   list also gives owners the posts from before 1.3.0 (/ideas and /bugs, old: true). */
'use strict';
const R = require('../_lib/reset.js');
const S = require('../_lib/safety.js');

const OLD = { idea: 'ideas', bug: 'bugs' };

/* a post from before 1.3.0, in the same shape as a private one. Replies to a bug go under its text */
function fromOld(id, kind, v) {
  const rep = v.replies && typeof v.replies === 'object' ? Object.values(v.replies).filter((r) => r && r.text).map((r) => '💬 @' + (r.by || '?') + ': ' + r.text) : [];
  return { id, old: true, kind, by: S.cut(v.by || v.author, 24), at: Number(v.at) || 0, title: S.cut(v.title, 120),
    text: S.cut([v.text].concat(rep).filter(Boolean).join('\n'), 3000), status: v.status && v.status !== 'open' ? 'done' : 'open' };
}

module.exports = R.wrap(async (req, res, b) => {
  const me = await S.caller(req);
  if (!me) return R.send(res, 401, { err: 'auth' });
  if (await R.val('/bans/' + me.u)) return R.send(res, 403, { err: 'denied' });
  const kind = String(b.kind || '');
  if (!Object.prototype.hasOwnProperty.call(OLD, kind)) return R.send(res, 400, { err: 'input' });

  if (b.do === 'send') {
    const title = kind === 'bug' ? S.cut(b.title, 120).trim() : '', text = S.cut(b.text, 1000).trim();
    if (!(kind === 'bug' ? title : text)) return R.send(res, 400, { err: 'input' });
    if (!(await R.limit('idea', me.u, S.LIMITS.idea))) return R.send(res, 429, { err: 'busy' });
    const at = Date.now();
    await R.db('/ideaBox').push({ at, by: me.u, kind, title, text, status: 'open' });
    /* no names and no text here: every member can read the notifications list */
    const n = kind === 'bug' ? { type: 'bug', title: '🐞 New bug report', body: 'Open Bugs to read it.', at } : { type: 'idea', title: '💡 New idea', body: 'Open Ideas to read it.', at };
    await Promise.all(S.OWNERS.map((o) => R.db('/notifications/' + o).push(n)));
    return R.send(res, 200, { ok: true });
  }

  if (!(await R.isOwner(me.u))) return R.send(res, 403, { err: 'denied' });
  if (!(await R.limit('ideas', me.u, S.LIMITS.ideas))) return R.send(res, 429, { err: 'busy' });
  if (b.do === 'list') {
    const [box, old] = await Promise.all([R.val('/ideaBox'), R.val('/' + OLD[kind])]);
    const pick = (o, fn) => Object.keys(o && typeof o === 'object' ? o : {}).filter((k) => o[k] && typeof o[k] === 'object').map((k) => fn(k, o[k]));
    const items = pick(box, (id, v) => Object.assign({ id }, v)).filter((v) => v.kind === kind).concat(pick(old, (id, v) => fromOld(id, kind, v)));
    /* the ones still open first, then the newest */
    items.sort((x, y) => (x.status === 'open' ? 0 : 1) - (y.status === 'open' ? 0 : 1) || y.at - x.at);
    return R.send(res, 200, { ok: true, items: items.slice(0, 300) });
  }
  const id = String(b.id || '');
  if (!/^[^\/.#$\[\]\x00-\x1f]{1,80}$/.test(id)) return R.send(res, 400, { err: 'input' });
  const p = '/' + (b.old === true ? OLD[kind] : 'ideaBox') + '/' + id;
  if (!(await R.val(p))) return R.send(res, 404, { err: 'none' });
  if (b.do === 'remove') await R.db(p).remove();
  else if (b.do === 'done' || b.do === 'open') await R.db(p).update({ status: b.do === 'open' ? 'open' : b.old === true ? 'fixed' : 'done' });
  else return R.send(res, 400, { err: 'input' });
  R.send(res, 200, { ok: true });
});
