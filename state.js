/* One singer's progress: checking it, joining two copies of it, and totals.
   The app and the backend run this same file (see backend/build.sh), so update both together.
   Points are counted per phone and per day, so joining two phones never loses or doubles a point. */
'use strict';
const State = (() => {
  const RUB = 2, FACES = ['chioma', 'david', 'amaka', 'tobi', 'esther', 'kelechi', 'ifeanyi', 'blessing'];
  const num = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;
  const isDay = d => /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d), isEx = x => /^[a-z]{1,12}$/.test(x), isTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const newDev = () => { let s = ''; while (s.length < 6) s += Math.floor(Math.random() * 36).toString(36); return s; };
  const fresh = () => ({ name: '', face: 'chioma', time: '19:00', upd: 0, range: null, lessons: {}, takes: [], pts: {}, best: {}, miss: {}, rub: RUB, league: 0, checks: [], plan: null, path: null });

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
    /* questions answered wrongly, by lesson and place in its test: n = times right since, d = the day it is due back, u = when it last changed. n 3 = learnt; it stays here so another phone cannot bring it back */
    for (const i of Object.keys(o.miss || {}).slice(0, 600)) { const x = o.miss[i]; if (/^\d{1,3}\.[0-2]$/.test(i) && x && [0, 1, 2, 3].includes(x.n) && isDay(x.d) && num(x.u, 1, late)) n.miss[i] = { n: x.n, d: x.d, u: x.u }; }
    n.checks = lineUp((Array.isArray(o.checks) ? o.checks : []).map(c => check(c, late)).filter(Boolean)); n.plan = plan(o.plan, late); n.path = path(o.path, late);
    for (const v of Object.keys(o.pts || {}).slice(0, 30)) if (/^[a-z0-9]{1,8}$/.test(v)) for (const d of Object.keys(o.pts[v] || {})) if (isDay(d) && num(o.pts[v][d], 0, 5000)) (n.pts[v] = n.pts[v] || {})[d] = Math.round(o.pts[v][d]);
    return n;
  }
  /* one check-up or re-test, numbers only; the singer's answers never leave the phone. m: main fault. r: 1 = the re-test at the end of a plan. a: average of the exercises. h of n: notes in tune.
     b, s, l: breath, steady, timing (-1 = not marked). g: cents the high notes sat under the low ones */
  function check(c, late) {
    if (!c || !num(c.t, 1, late) || !/^[a-z]{2,10}$/.test(c.m) || !num(c.a, 0, 100) || !num(c.h, 0, 99) || !num(c.n, 0, 99) || c.h > c.n) return null; const k = { t: c.t, m: c.m, r: c.r ? 1 : 0, a: Math.round(c.a), h: Math.round(c.h), n: Math.round(c.n) };
    for (const p of ['b', 's', 'l']) k[p] = num(c[p], 0, 100) ? Math.round(c[p]) : -1; k.g = num(c.g, -2400, 2400) ? Math.round(c.g) : 0; return k;
  }
  /* the first is always kept, then the newest 23 */
  const lineUp = l => { const by = {}; l.forEach(c => { by[c.t] = c; }); const a = Object.keys(by).map(k => by[k]).sort((x, y) => x.t - y.t); return a.length > 24 ? [a[0], ...a.slice(-23)] : a; };
  /* id: the fault. t: when it started. c: the check-up it came from. s: its first day. d: what was done each day, 1 warm-up, 2 drill, 4 singing. e: when it was re-tested */
  function plan(p, late) {
    if (!p || !/^[a-z]{2,10}$/.test(p.id) || !num(p.t, 1, late) || !num(p.c, 1, late) || !isDay(p.s)) return null; const k = { id: p.id, t: p.t, c: p.c, s: p.s, d: {}, e: num(p.e, 1, late) ? p.e : 0 };
    for (const d of Object.keys(p.d || {}).slice(0, 120)) if (isDay(d) && num(p.d[d], 1, 7)) k.d[d] = p.d[d] | 0; return k;
  }
  /* how the singer learns: m 'list' = her own list of lessons, 'own' = she chooses. t: when she said so. l: the lessons, in order */
  function path(p, late) { return !p || !['list', 'own'].includes(p.m) || !num(p.t, 1, late) || !Array.isArray(p.l) ? null : { m: p.m, t: p.t, l: [...new Set(p.l)].filter(k => Number.isInteger(k) && k >= 0 && k < 900).slice(0, 40) }; }
  /* did the fault itself move between two checks? 1 better, 0 about the same, -1 worse, null = only the singer can tell */
  function moved(b, a) {
    const by = (x, y, step) => x < 0 || y < 0 ? null : y - x >= step ? 1 : x - y >= step ? -1 : 0, share = c => c.n ? 100 * c.h / c.n : -1;
    const f = { breath: () => by(b.b, a.b, 15), steady: () => by(b.s, a.s, 15), late: () => by(b.l, a.l, 15), high: () => b.g > 35 ? by(-b.g + 2400, -a.g + 2400, 20) : by(share(b), share(a), 15), pitch: () => by(share(b), share(a), 15), notes: () => by(share(b), share(a), 15), parts: () => by(share(b), share(a), 15), ready: () => by(b.a, a.a, 6) }[b.m]; return f ? f() : null;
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
      for (const i of Object.keys(q.miss)) if (!r.miss[i] || q.miss[i].u > r.miss[i].u) r.miss[i] = { ...q.miss[i] };
      for (const x of Object.keys(q.best)) r.best[x] = Math.max(r.best[x] || 0, q.best[x]);
      for (const v of Object.keys(q.pts)) for (const d of Object.keys(q.pts[v])) { const p = r.pts[v] = r.pts[v] || {}; p[d] = Math.max(p[d] || 0, q.pts[v][d]); }
    }
    r.checks = lineUp(n.checks.concat(m.checks));
    const p = n.plan, q = m.plan; r.plan = !p || (q && q.t > p.t) ? q : p; if (p && q && p.t === q.t) { r.plan = { ...p, d: { ...p.d }, e: Math.max(p.e, q.e) }; for (const d of Object.keys(q.d)) r.plan.d[d] = (p.d[d] || 0) | q.d[d]; }
    r.path = !n.path || (m.path && m.path.t > n.path.t) ? m.path : n.path; r.takes = tidy(n.takes.concat(m.takes)); return r;
  }

  const days = s => { const o = {}; for (const v of Object.keys(s.pts)) for (const d of Object.keys(s.pts[v])) o[d] = (o[d] || 0) + s.pts[v][d]; return o; };
  const shift = (d, k) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
  /* a missed question comes back after 1 day, then 3, then 7. Right all 3 times and it is learnt; wrong again and it starts afresh */
  const GAP = [1, 3, 7];
  function answered(s, i, right, today, nowMs) {
    const x = s.miss[i]; if (right && (!x || x.n > 2 || x.d > today)) return;   /* right straight after seeing the answer proves nothing yet */
    const n = right ? x.n + 1 : 0; s.miss[i] = { n, d: shift(today, GAP[n] || 0), u: Math.max(nowMs, x ? x.u + 1 : 1) };
  }
  const due = (s, today) => Object.keys(s.miss).filter(i => s.miss[i].n < 3 && s.miss[i].d <= today).sort((a, b) => s.miss[a].d < s.miss[b].d ? -1 : s.miss[a].d > s.miss[b].d ? 1 : s.miss[a].u - s.miss[b].u);
  const monday = d => shift(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
  function stats(s, today) {
    const g = days(s), all = Object.keys(g).sort(), m = monday(today); let d = g[today] === undefined ? shift(today, -1) : today, streak = 0;
    while (g[d] !== undefined) { streak++; d = shift(d, -1); }
    const done = Object.keys(s.lessons).filter(k => k < 900).length;   /* 901 to 903 are appraisals */
    return { total: all.reduce((n, k) => n + g[k], 0), week: all.filter(k => k >= m).reduce((n, k) => n + g[k], 0), streak, last: all[all.length - 1] || '', first: all[0] || '', done, best: Math.max(0, ...s.takes.map(t => t.s), ...Object.keys(s.best).map(k => s.best[k])) };
  }
  return { RUB, FACES, fresh, clean, merge, answered, due, days, stats, shift, monday, newDev, isDay, isTime, moved };
})();
if (typeof module !== 'undefined') module.exports = State;
