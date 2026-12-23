/* One singer's progress: checking it, joining two copies of it, and totals.
   The app and the backend run this same file (see backend/build.sh), so update both together.
   Points are counted per phone and per day, so joining two phones never loses or doubles a point. */
'use strict';
const State = (() => {
  const RUB = 2, FACES = ['chioma', 'david', 'amaka', 'tobi', 'esther', 'kelechi', 'ifeanyi', 'blessing'];
  const num = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;
  const isDay = d => /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d), isEx = x => /^[a-z]{1,12}$/.test(x), isTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const newDev = () => { let s = ''; while (s.length < 6) s += Math.floor(Math.random() * 36).toString(36); return s; };
  const fresh = () => ({ name: '', face: 'chioma', time: '19:00', upd: 0, range: null, lessons: {}, takes: [], pts: {}, best: {}, rub: RUB, league: 0 });

  /* takes anything, gives back only what is valid */
  function clean(o, nowMs) {
    const n = fresh(), late = (nowMs || Date.now()) + 2 * 864e5; if (!o || typeof o !== 'object') return n;
    n.name = String(o.name || '').replace(/[\u0000-\u001f<>]/g, '').replace(/^[\s=+@-]+/, '').trim().slice(0, 20);
    if (FACES.includes(o.face)) n.face = o.face;
    if (isTime(o.time)) n.time = o.time;
    if (num(o.upd, 0, late)) n.upd = o.upd;
    if (o.league) n.league = 1;
    const r = o.range; if (r && num(r.lo, 24, 96) && num(r.hi, 24, 96) && r.hi > r.lo) { n.range = { lo: r.lo, hi: r.hi }; if (r.est) n.range.est = 1; }
    for (const i of Object.keys(o.lessons || {})) { const l = o.lessons[i]; if (/^\d{1,3}$/.test(i) && l && num(l.passed, 1, late)) n.lessons[i] = { passed: l.passed, score: num(l.score, 0, 3) ? l.score : 2 }; }
    if (o.rub === RUB) {   /* scores from an older marking system are not comparable, so they are left behind */
      for (const x of Object.keys(o.best || {})) if (isEx(x) && num(o.best[x], 0, 100)) n.best[x] = o.best[x];
      for (const t of Array.isArray(o.takes) ? o.takes : []) if (t && num(t.t, 1, late) && isDay(t.d) && isEx(t.x) && num(t.s, 0, 100)) n.takes.push(take(t));
      n.takes = tidy(n.takes);
    }
    for (const v of Object.keys(o.pts || {}).slice(0, 30)) if (/^[a-z0-9]{1,8}$/.test(v)) for (const d of Object.keys(o.pts[v] || {})) if (isDay(d) && num(o.pts[v][d], 0, 5000)) (n.pts[v] = n.pts[v] || {})[d] = Math.round(o.pts[v][d]);
    return n;
  }
  /* c: how far each note was, in cents (999 = not heard). p: pitch, steady, breath, timing (-1 = not marked). The coach's note needs both */
  function take(t) {
    const k = { t: t.t, d: t.d, x: t.x, s: t.s }, ints = (a, n, lo, hi) => Array.isArray(a) && a.length <= n && a.every(v => num(v, lo, hi));
    if (ints(t.p, 4, -1, 100) && t.p.length === 4) { k.p = t.p.map(Math.round); if (ints(t.c, 16, -2400, 2400) && t.c.length) k.c = t.c.map(Math.round); }
    return k;
  }
  /* one of each, oldest first, the last 300; note details are kept for the last 60 only */
  function tidy(takes) {
    const by = {}; takes.forEach(t => { const k = t.t + t.x; if (!by[k] || !by[k].p) by[k] = t; });
    const l = Object.keys(by).map(k => by[k]).sort((a, b) => a.t - b.t).slice(-300); return l.map((t, i) => i < l.length - 60 && t.p ? { t: t.t, d: t.d, x: t.x, s: t.s } : t);
  }

  /* joins two copies: nothing earned is ever dropped; name, face, time and range come from the newer copy */
  function merge(a, b, nowMs) {
    const n = clean(a, nowMs), m = clean(b, nowMs), s = (m.upd > n.upd && m.name) || !n.name ? m : n, o = s === m ? n : m;
    const r = { ...fresh(), name: s.name, face: s.face, time: s.time, upd: Math.max(n.upd, m.upd), range: s.range || o.range, league: s.league };
    for (const q of [n, m]) {
      for (const i of Object.keys(q.lessons)) { const x = r.lessons[i], y = q.lessons[i]; r.lessons[i] = x ? { passed: Math.min(x.passed, y.passed), score: Math.max(x.score, y.score) } : { ...y }; }
      for (const x of Object.keys(q.best)) r.best[x] = Math.max(r.best[x] || 0, q.best[x]);
      for (const v of Object.keys(q.pts)) for (const d of Object.keys(q.pts[v])) { const p = r.pts[v] = r.pts[v] || {}; p[d] = Math.max(p[d] || 0, q.pts[v][d]); }
    }
    r.takes = tidy(n.takes.concat(m.takes)); return r;
  }

  const days = s => { const o = {}; for (const v of Object.keys(s.pts)) for (const d of Object.keys(s.pts[v])) o[d] = (o[d] || 0) + s.pts[v][d]; return o; };
  const shift = (d, k) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
  const monday = d => shift(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
  function stats(s, today) {
    const g = days(s), all = Object.keys(g).sort(), m = monday(today); let d = g[today] === undefined ? shift(today, -1) : today, streak = 0;
    while (g[d] !== undefined) { streak++; d = shift(d, -1); }
    const done = Object.keys(s.lessons).filter(k => k < 900).length;   /* 901 to 903 are appraisals */
    return { total: all.reduce((n, k) => n + g[k], 0), week: all.filter(k => k >= m).reduce((n, k) => n + g[k], 0), streak, last: all[all.length - 1] || '', first: all[0] || '', done, best: Math.max(0, ...s.takes.map(t => t.s), ...Object.keys(s.best).map(k => s.best[k])) };
  }
  return { RUB, FACES, fresh, clean, merge, days, stats, shift, monday, newDev, isDay, isTime };
})();
if (typeof module !== 'undefined') module.exports = State;
