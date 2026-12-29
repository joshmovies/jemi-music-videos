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

/* The coach's note: looks across a singer's recent takes for the fault that keeps coming back.
   Shared by the app and the backend, like state.js. Every claim it makes is counted from the takes themselves. */
const Coach = (() => {
  const EX = { hold: ['Hold one note', [0]], dms: ['Doh me soh', [0, 4, 7, 4, 0]], five: ['Doh to soh', [0, 2, 4, 5, 7, 5, 4, 2, 0]], penta: ['The 5-note run', [0, 2, 4, 7, 9, 7, 4, 2, 0]], leap: ['Jump to soh', [0, 7, 0, 5, 0]], scale: ['Doh to doh', [0, 2, 4, 5, 7, 9, 11, 12], 2],
    thirds: ['Climbing in 3rds', [0, 4, 2, 5, 4, 7, 0]], arp: ['Doh me soh doh', [0, 4, 7, 12, 7, 4, 0], 2], sixth: ['Jump to lah', [0, 9, 7, 0, 9, 0], 2], octave: ['Jump the octave', [0, 12, 7, 12, 0], 2], minor: ['Lah to lah', [-3, -1, 0, 2, 4, 5, 7, 9], 2],
    seventh: ['Jump to te', [0, 11, 12, 0, 11, 12], 3], domseven: ['Soh te ray fah', [-5, -1, 2, 5, 4, 0], 3], chrom: ['Semitone climb', [0, 1, 2, 3, 4, 3, 2, 1, 0], 3], offbeat: ['Off the beat', [0, 4, 7, 4, 5, 4, 2, 0], 3], run: ['The run, at speed', [0, 2, 4, 7, 9, 7, 4, 2, 0], 3] };
  const FA = { '-5': 'low soh', '-3': 'low lah', '-1': 'low te', 1: 'de', 3: 're', 0: 'doh', 2: 'ray', 4: 'me', 5: 'fah', 7: 'soh', 9: 'lah', 11: 'te', 12: 'high doh' }, NONE = 999, LIM = [0, 50, 35, 30], lvOf = x => EX[x][2] || 1, lim = x => LIM[lvOf(x)];   /* cents, the same limits as RULE in voice.js */
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, mid = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
  const far = c => { c = Math.abs(c); return c >= 150 ? `about ${Math.round(c / 100)} semitones` : c >= 85 ? 'about a semitone' : c >= 60 ? 'more than half a semitone' : c >= 42 ? 'close to half a semitone' : c >= 20 ? 'about a quarter of a semitone' : 'a little'; };
  const times = (k, n) => k === n ? `all of your last ${n}` : `${k} of your last ${n}`;

  /* passing an appraisal is kept as lesson 901, 902 or 903 */
  const level = s => { const l = s.lessons || {}; return l[902] ? 3 : l[901] ? 2 : 1; };

  function note(s) {
    const all = s.takes.filter(t => t.p), T = all.slice(-8), tuned = T.filter(t => t.c && EX[t.x] && t.x !== 'hold' && t.c.length === EX[t.x][1].length);
    if (all.length < 3) return { need: 3 - all.length };
    const sung = t => t.c.map((c, i) => ({ s: EX[t.x][1][i], c })).filter(n => n.c !== NONE), found = [];
    const add = (w, o) => found.push({ w, ...o }), N = tuned.length, rows = (l, f) => l.slice(-5).map(t => ({ t: t.t, d: t.d, x: t.x, c: Math.round(f(t)) }));

    if (N >= 3) {
      const near = (t, by) => t.c.filter(c => c !== NONE && Math.abs(c - by) <= lim(t.x)).length / t.c.length;
      /* all over the place, not just sitting low or high by the same amount */
      const poor = tuned.filter(t => near(t, 0) < .5 && near(t, mid(sung(t).map(n => n.c))) < .5);
      if (poor.length >= 3 && poor.length >= N * .6) add(100, { id: 'hearing', h: 'You are singing before you hear the note.', why: `Fewer than half of your notes were in tune in ${times(poor.length, N)} takes. When it happens that often, your ear is not ready yet, and pushing your voice will not fix it.`, fix: 'Hear the first note in your head, then sing it and look at your line. Slide until you are on it, then add the next note.', ex: 'dms', t: poor[poor.length - 1].t });
      for (const deg of [2, 4, 5, 7, 9, 11, 12, 0, 1, 3, -1, -3, -5]) {
        const has = tuned.map(t => ({ ...t, m: sung(t).filter(n => n.s === deg).map(n => n.c) })).filter(t => t.m.length).map(t => ({ ...t, v: mean(t.m) }));
        for (const dir of [-1, 1]) {
          const off = has.filter(t => t.v * dir > lim(t.x)); if (off.length < 3 || off.length < has.length * .6) continue;
          const by = mean(off.map(t => Math.abs(t.v))), way = dir < 0 ? 'flat' : 'sharp';
          const fix = deg === 5 && dir > 0 ? 'Me to fah is a small step. Sing me, fah, me, fah slowly on "noo" and keep them close.' : deg === 11 && dir < 0 ? 'Te sits right under doh. Sing doh, te, doh slowly and let te lean up towards doh.' : dir < 0 ? deg === 1 || deg === 3 ? `Sing ${FA[deg - 1]}, ${FA[deg]}, ${FA[deg - 1]} slowly on "noo". A semitone is small, but it still has to move.` : `Sing up to ${FA[deg]} on "noo" at a comfortable volume with steady air, and look at your line. Don't shrink the sound to be careful.` : `Sing up to ${FA[deg]} as softly as you can. When you push, the note climbs past where it should be.`;
          const ex = deg < 0 || deg === 1 || deg === 3 ? off[off.length - 1].x : [2, 5].includes(deg) ? 'five' : deg === 9 ? 'penta' : deg >= 11 ? 'scale' : deg === 7 ? 'leap' : 'dms';
          add(40 + 30 * off.length / has.length + Math.min(by, 100) / 5, { id: way + deg, h: `Your ${FA[deg]} keeps going ${way}.`, why: `It was ${way} in ${times(off.length, has.length)} takes that use it, by ${far(by)} on average.`, fix, ex, t: off[off.length - 1].t, note: FA[deg], rows: rows(has, t => t.v) });
        }
      }
      const lean = tuned.map(t => ({ ...t, v: mean(sung(t).map(n => Math.max(-200, Math.min(200, n.c)))) }));
      for (const dir of [-1, 1]) { const off = lean.filter(t => t.v * dir > 22 && sung(t).filter(n => n.c * dir > 15).length >= sung(t).length * .7); if (off.length >= 3 && off.length >= N * .6) add(82, { id: dir < 0 ? 'allflat' : 'allsharp', h: `Your whole voice is sitting ${dir < 0 ? 'flat' : 'sharp'}.`, why: `Most of your notes, not just one, were ${dir < 0 ? 'below' : 'above'} the line in ${times(off.length, N)} takes, by ${far(mean(off.map(t => t.v)))} on average.`, fix: dir < 0 ? 'Stand up, take a low breath and hum the first doh until it matches exactly. Then sing the line with that same energy to the end.' : 'You are pushing. Sing the whole line at half your volume, then slowly bring the volume back without letting the notes climb.', ex: 'hold', t: off[off.length - 1].t, rows: rows(lean, t => t.v) }); }
      const high = tuned.map(t => { const n = sung(t), lo = n.filter(q => q.s <= 4), hi = n.filter(q => q.s >= 7); return lo.length && hi.length ? { ...t, v: mean(hi.map(q => q.c)) - mean(lo.map(q => q.c)) } : null; }).filter(Boolean), sink = high.filter(t => t.v < -35);
      if (sink.length >= 3 && sink.length >= high.length * .6) add(76, { id: 'highflat', h: 'You go flat as the tune climbs.', why: `Your high notes sat lower than your low ones in ${times(sink.length, high.length)} takes, by ${far(mean(sink.map(t => t.v)))} on average.`, fix: 'Take the breath before the climb, not on it. Keep the air steady all the way to the top note, and keep your chin level.', ex: 'leap', t: sink[sink.length - 1].t, rows: rows(high, t => t.v) });
    }
    const L = T.slice(-6), low = (k, max) => L.filter(t => t.p[k] >= 0 && t.p[k] < max), can = k => L.filter(t => t.p[k] >= 0).length;
    const part = (k, max, w, o) => { const b = low(k, max), n = can(k); if (b.length >= 3 && b.length >= n * .6) add(w, { ...o, why: o.why(times(b.length, n)), t: b[b.length - 1].t }); };
    part(2, 55, 60, { id: 'breath', h: 'Your breath is running out early.', why: x => `The long note sank or stopped before its time in ${x} takes.`, fix: 'Sing 5 short notes on one pitch, with a quick silent breath after each one and your ribs staying open. Then sing the long note.', ex: 'hold' });
    part(3, 55, 55, { id: 'late', h: 'You keep coming in late.', why: x => `You were behind the line in ${x} takes that have a beat to follow.`, fix: 'Breathe on the count of 1, so your mouth is already open when your note arrives. Clap the line once before you sing it.', ex: 'dms' });
    part(1, 60, 50, { id: 'shaky', h: 'Your notes are shaking.', why: x => `They were unsteady in ${x} takes.`, fix: 'Do a lip trill, or sing through a straw, on one easy note for 10 seconds, 3 times. That makes the voice easier. Then hold the note with the same even air.', ex: 'hold' });

    const f = found.sort((a, b) => b.w - a.w)[0], good = growth(s);
    if (f) { delete f.w; return { ...f, good }; }
    const L0 = level(s), mine = Object.keys(EX).filter(x => lvOf(x) === L0), next = mine.find(x => (s.best[x] || 0) < 75), hard = next || mine[mine.length - 1];
    const say = mid(T.map(t => t.s));
    return { id: 'none', h: say >= 75 ? 'No bad habit showing. Good.' : 'No single fault keeps coming back.', why: say >= 75 ? `I checked your last ${T.length} takes and nothing went wrong the same way 3 times.` : `I checked your last ${T.length} takes. The mistakes were different each time, so what you need now is more practice, slowly.`, fix: next && s.best[next] === undefined ? `Move on to ${EX[next][0]}. It will show what the easy ones can hide.` : !next && !(s.lessons || {})[900 + L0] ? 'You have 75 or more on every exercise at this level. Finish the lessons and take the appraisal.' : 'Sing it slowly, and listen before every take.', ex: hard, t: 0, good };
  }

  /* how one exercise has moved, worst news included */
  function growth(s) {
    const c = Object.keys(EX).map(x => { const l = s.takes.filter(t => t.x === x); if (l.length < 4) return null; const a = Math.round(mean(l.slice(0, 2).map(t => t.s))), b = Math.round(mean(l.slice(-2).map(t => t.s))); return { x, a, b, g: b - a }; }).filter(Boolean).sort((p, q) => q.g - p.g);
    if (!c.length) return ''; const up = c[0], down = c[c.length - 1];
    if (up.g >= 8) return `${EX[up.x][0]} has gone from ${up.a} to ${up.b}. That is real progress.`;
    if (down.g <= -10) return `${EX[down.x][0]} has dropped from ${down.a} to ${down.b}. Go back to it.`;
    return '';
  }
  return { note, level, NONE, EX };
})();

/* MusicMentor backend. Runs in Joshua's Google Apps Script. paste.gs is state.js, coach.js and this file: run build.sh, then paste it in.
   First time: run setup(). Update: Deploy > Manage deployments > Edit > New version (never a new deployment). */
const COLS = ['Email', 'Name', 'Lessons passed', 'Points this week', 'Points in all', 'Streak', 'Best score', 'Last sang', 'Reminder time', 'Time zone', 'Joined', 'Last seen', 'Progress data (do not edit)', 'In the league'];
const DATA = 13, WIDE = COLS.length, P = PropertiesService.getScriptProperties();
const TABS = { Singers: COLS, 'Sign-ins': ['Key', 'Email', 'Since', 'Last used'], Phones: ['Address', 'Email', 'Since', 'Last reminder', 'Failures'], Winners: ['Week starting', 'League', 'Place', 'Name', 'Email', 'Points'] };
const APP = 'https://joshmovies.github.io/jemi-music-videos/';
const DAILY_CODES = 40, KEEP_MAIL = 30, GROUP = 25, OPEN = 3, DAY_CAP = 150, AI_DAY = 60;

function setup() {
  let id = P.getProperty('SHEET'), ss;
  if (id) ss = SpreadsheetApp.openById(id); else { ss = SpreadsheetApp.create('MusicMentor – Singers'); P.setProperty('SHEET', ss.getId()); }
  Object.keys(TABS).forEach(n => {
    let sh = ss.getSheetByName(n); if (!sh) sh = ss.insertSheet(n);
    const h = TABS[n]; sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold'); sh.setFrozenRows(1);
    if (n === 'Singers') { sh.setColumnWidth(1, 220); sh.getRange(1, DATA, sh.getMaxRows(), 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP); }
  });
  const blank = ss.getSheetByName('Sheet1'); if (blank) ss.deleteSheet(blank);
  if (!P.getProperty('VAPID')) { const d = secret_(); P.setProperties({ VAPID: d.toString(16), VAPID_PUB: b64_(EC.pub(d)), SALT: hex_(rand_()) }); }
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'remind') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('remind').timeBased().everyMinutes(5).create();
  console.log('Ready: ' + ss.getUrl() + ' | emails left today: ' + MailApp.getRemainingDailyQuota());
}

/* ---- requests from the app ---- */
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const stop_ = code => { const e = new Error(code); e.say = code; throw e; };
function doGet() { return out_({ ok: true, app: 'MusicMentor' }); }
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents || ''; if (!raw || raw.length > 900000) stop_('bad');
    let q; try { q = JSON.parse(raw); } catch (x) { stop_('bad'); }
    if (!q || !Object.prototype.hasOwnProperty.call(ACTIONS, q.a)) stop_('bad');
    return out_({ ok: true, ...ACTIONS[q.a](q) });
  } catch (x) { if (!x.say) console.error(x && x.stack || x); return out_({ ok: false, why: x.say || 'busy' }); }
}
const ACTIONS = {
  hello: () => ({ key: P.getProperty('VAPID_PUB') }),
  /* 1. email a 6-digit code */
  code: q => {
    const m = email_(q.email), c = CacheService.getScriptCache(), k = hash_(m);
    locked_(() => {
      const n = +(c.get('n' + k) || 0), day = 'd' + today_('UTC'), all = +(P.getProperty(day) || 0);
      if (n >= 4) stop_('slow'); if (all >= DAILY_CODES || MailApp.getRemainingDailyQuota() <= KEEP_MAIL) stop_('full');
      c.put('n' + k, String(n + 1), 3600);
      if (!all) P.getKeys().filter(x => /^d\d{4}-/.test(x) && x.slice(0, 11) !== day).forEach(x => P.deleteProperty(x));
      P.setProperty(day, String(all + 1));
    });
    const code = String(1e6 + Number(BigInt('0x' + hex_(rand_())) % BigInt(1000000))).slice(1);
    c.put('c' + k, JSON.stringify({ h: hash_(m + code), n: 0 }), 900);
    MailApp.sendEmail({ to: m, name: 'MusicMentor', subject: code + ' is your MusicMentor code', body: 'Your MusicMentor code is ' + code + '\n\nType it into the app to save your progress. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email.\n\nMusicMentor by JEMI' });
    return {};
  },
  /* 2. check it, join the phone's progress with what is saved online */
  verify: q => {
    const m = email_(q.email), c = CacheService.getScriptCache(), k = 'c' + hash_(m);
    return locked_(() => {
      const s = JSON.parse(c.get(k) || 'null'); if (!s) stop_('old');
      if (s.h !== hash_(m + String(q.code || '').replace(/\D/g, ''))) { if (++s.n >= 5) { c.remove(k); stop_('old'); } c.put(k, JSON.stringify(s), 900); stop_('wrong'); }
      c.remove(k); const key = hex_(rand_()) + hex_(rand_()).slice(0, 16), t = stamp_();
      put_(tab_('Sign-ins'), [hash_(key), m, t, t]);
      return { key, state: keep_(m, q.state, q.tz) };
    });
  },
  sync: q => { const m = who_(q); return locked_(() => ({ state: keep_(m, q.state, q.tz) })); },
  /* 3. this phone wants reminders */
  phone: q => {
    const m = who_(q), u = push_(q.address);
    return locked_(() => { const sh = tab_('Phones'), r = row_(sh, u); if (r) sh.getRange(r, 1, 1, 5).setValues([[u, m, stamp_(), '', '0']]); else { if (rows_(sh, 2).filter(x => x[1] === m).length >= 6) stop_('many'); put_(sh, [u, m, stamp_(), '', '0']); } return {}; });
  },
  noPhone: q => { const m = who_(q); return locked_(() => { const sh = tab_('Phones'), r = row_(sh, String(q.address || '')); if (r && sh.getRange(r, 2).getValue() === m) sh.deleteRow(r); return {}; }); },
  test: q => {
    const m = who_(q), c = CacheService.getScriptCache(), k = 't' + hash_(m), n = +(c.get(k) || 0), u = push_(q.address); if (n >= 5) stop_('slow'); c.put(k, String(n + 1), 3600);
    if (!rows_(tab_('Phones'), 2).some(x => x[0] === u && x[1] === m)) stop_('nophone');
    const code = send_([u])[0]; if (code < 200 || code > 299) { console.warn('test push ' + code); stop_('push'); } return {};
  },
  /* this week's table for the singer's league, and last week's top 3 */
  league: q => {
    const me = hash_(who_(q)).slice(0, 12), all = board_(), i = all.findIndex(x => x.id === me), g = i < 0 ? 0 : Math.floor(i / GROUP), last = JSON.parse(P.getProperty('LAST') || '{}');
    if (i < 0 || all.length < OPEN) return { in: i >= 0, count: all.length, open: OPEN };
    const list = all.slice(g * GROUP, (g + 1) * GROUP).sort((a, b) => b.p - a.p || a.n.localeCompare(b.n)).map(x => ({ n: x.n, f: x.f, p: x.p, ...(x.id === me ? { me: 1 } : {}) }));
    return { in: true, count: all.length, open: OPEN, list, last: (last.top || {})[g] || [] };
  },
  /* puts the coach's note in warmer words. The facts come from the saved takes, never from the request, and no name is sent */
  coach: q => {
    const m = who_(q), key = P.getProperty('GEMINI'), c = CacheService.getScriptCache(); if (!key) return {};
    const sh = tab_('Singers'), r = row_(sh, m); if (!r) return {};
    const f = Coach.note(State.clean(JSON.parse(sh.getRange(r, DATA).getValue() || '{}'))); if (!f.id || f.id === 'none') return {};
    const k = 'a' + hash_(m + f.h + f.why), hit = c.get(k); if (hit) return { id: f.id, why: f.why, text: hit };
    const day = 'd' + today_('UTC') + 'ai', n = +(P.getProperty(day) || 0), mine = 'b' + hash_(m), used = +(c.get(mine) || 0); if (n >= AI_DAY || used >= 3) return {};
    P.setProperty(day, String(n + 1)); c.put(mine, String(used + 1), 21600);
    const text = ai_(key, f); if (!text) return {}; c.put(k, text, 21600); return { id: f.id, why: f.why, text };
  },
  out: q => { who_(q); return locked_(() => { const sh = tab_('Sign-ins'), h = hash_(q.key), r = row_(sh, h); if (r) sh.deleteRow(r); CacheService.getScriptCache().remove('k' + h); return {}; }); },
  /* removes everything with the singer's email on it, except the record of a payment. A session still to come is cancelled and Joshua is told */
  erase: q => { const m = who_(q); return locked_(() => { const lost = gone_(m); for (const [n, col] of [['Singers', 0], ['Sign-ins', 1], ['Phones', 1], ['Winners', 4], ['Bookings', 4], ['Waiting list', 3], ['Access', 0], ['Challenge', 1]]) { const sh = tab_(n); if (!sh) continue; const r = rows_(sh, col + 1); for (let i = r.length - 1; i >= 0; i--) if (r[i][col] === m) { if (n === 'Sign-ins') CacheService.getScriptCache().remove('k' + r[i][0]); sh.deleteRow(i + 2); } } CacheService.getScriptCache().removeAll(['board', 'proof']); lost.forEach(tell_); return {}; }); }
};

/* ---- the sheet ---- */
let book; const tab_ = n => (book = book || SpreadsheetApp.openById(P.getProperty('SHEET'))).getSheetByName(n);
const rows_ = (sh, w) => { const n = sh.getLastRow() - 1; return n > 0 ? sh.getRange(2, 1, n, w).getValues().map(r => r.map(String)) : []; };
/* plain text cells, so Google never turns 19:00 or a date into something else */
const put_ = (sh, line) => { const r = sh.getLastRow() + 1; if (r > sh.getMaxRows()) sh.insertRowsAfter(r - 1, 50); sh.getRange(r, 1, 1, line.length).setNumberFormat('@').setValues([line]); };
const row_ = (sh, key) => { const i = rows_(sh, 1).findIndex(r => r[0] === key); return i < 0 ? 0 : i + 2; };
function locked_(f) { const l = LockService.getScriptLock(); if (!l.tryLock(20000)) stop_('busy'); try { const r = f(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }
const tz_ = z => { try { Utilities.formatDate(new Date(), String(z), 'HH'); return /^[A-Za-z_+\-0-9]+(\/[A-Za-z_+\-0-9]+){0,2}$/.test(z) ? z : 'Africa/Lagos'; } catch (e) { return 'Africa/Lagos'; } };
const today_ = z => Utilities.formatDate(new Date(), z, 'yyyy-MM-dd'), stamp_ = () => Utilities.formatDate(new Date(), 'Africa/Lagos', 'yyyy-MM-dd HH:mm');
function keep_(m, state, zone) {
  const sh = tab_('Singers'), r = row_(sh, m), old = r ? sh.getRange(r, 1, 1, WIDE).getValues()[0] : null, z = tz_(zone);
  let had = null; if (old && old[DATA - 1]) had = JSON.parse(old[DATA - 1]);   /* unreadable data stops here, so it is never overwritten */
  const s = had ? State.merge(had, state) : State.clean(state), t = State.stats(s, today_(z)), json = JSON.stringify(s); if (json.length > 49000) stop_('big');
  const line = [m, s.name, String(t.done), String(t.week), String(t.total), String(t.streak), String(t.best), t.last, s.time, z, old ? String(old[10]) : stamp_(), stamp_(), json, s.league ? 'yes' : ''];
  if (String(old ? old[WIDE - 1] : '') !== line[WIDE - 1]) CacheService.getScriptCache().remove('board');
  if (r) sh.getRange(r, 1, 1, WIDE).setValues([line]); else put_(sh, line);
  return s;
}

/* ---- who is asking ---- */
const email_ = m => { m = String(m || '').trim().toLowerCase(); if (m.length > 100 || !/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(m)) stop_('email'); return m; };
function who_(q) {
  const k = String(q.key || ''); if (!/^[0-9a-f]{80}$/.test(k)) stop_('signin');
  const h = hash_(k), c = CacheService.getScriptCache(), hit = c.get('k' + h); if (hit) return hit;
  const sh = tab_('Sign-ins'), r = row_(sh, h); if (!r) stop_('signin');
  const m = String(sh.getRange(r, 2).getValue()); sh.getRange(r, 4).setValue(stamp_()); c.put('k' + h, m, 21600); return m;
}
const push_ = u => { u = String(u || ''); if (u.length > 700 || !/^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/[^\s]+$/.test(u)) stop_('bad'); return u; };

/* ---- the weekly league: singers who chose to join, by points earned since Monday ---- */
const joined_ = () => { const sh = tab_('Singers'), n = sh.getLastRow() - 1; return n < 1 ? [] : sh.getRange(2, 1, n, WIDE).getValues().filter(r => r[WIDE - 1] === 'yes' && r[DATA - 1]).map(r => { try { return { m: String(r[0]), s: State.clean(JSON.parse(r[DATA - 1])) }; } catch (e) { return null; } }).filter(Boolean); };
const points_ = (s, from, to) => { const g = State.days(s); return Object.keys(g).filter(d => d >= from && d < to).reduce((k, d) => k + Math.min(g[d], DAY_CAP), 0); };
function board_() {
  const c = CacheService.getScriptCache(), hit = c.get('board'); if (hit) return JSON.parse(hit);
  const w = State.monday(today_('Africa/Lagos')), l = joined_().map(x => ({ id: hash_(x.m).slice(0, 12), n: x.s.name, f: x.s.face, p: points_(x.s, w, State.shift(w, 8)) })), j = JSON.stringify(l);
  if (j.length < 90000) c.put('board', j, 60); return l;
}
/* Monday from 6am: writes last week's top 3 of each league into the Winners tab */
function closeWeek_() {
  const w = State.monday(today_('Africa/Lagos')), was = P.getProperty('WEEK'); if (was === w || (was && +Utilities.formatDate(new Date(), 'Africa/Lagos', 'HH') < 6)) return;
  if (was) locked_(() => {
    if (P.getProperty('WEEK') === w) return; const from = State.shift(w, -7), all = joined_().map(x => ({ m: x.m, n: x.s.name, f: x.s.face, p: points_(x.s, from, w) })), top = {};
    if (all.length >= OPEN) for (let g = 0; g * GROUP < all.length; g++) { top[g] = all.slice(g * GROUP, (g + 1) * GROUP).filter(x => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 3); top[g].forEach((x, i) => put_(tab_('Winners'), [from, String(g + 1), String(i + 1), x.n, x.m, String(x.p)])); top[g] = top[g].map(x => ({ n: x.n, f: x.f, p: x.p })); }
    P.setProperty('LAST', JSON.stringify({ week: from, top }));
    P.setProperty('WEEK', w);
  }); else P.setProperty('WEEK', w);
}

/* ---- Gemini: only rewords what the coach's note already says ---- */
function ai_(key, f) {
  const ask = 'You are a blunt, warm singing coach in Nigeria writing to one singer. Reword the finding below in 2 or 3 short plain sentences, 55 words at most. British English. Say what keeps happening and why it matters when they sing. Do not add facts, numbers, exercises, praise, greetings or names. Do not use dashes or the word journey.\n\nFinding: ' + f.h + ' ' + f.why;
  for (const model of ['gemini-flash-lite-latest', 'gemini-flash-latest']) {
    try {
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key }, payload: JSON.stringify({ contents: [{ parts: [{ text: ask }] }], generationConfig: { temperature: 0.7, maxOutputTokens: 1200 } }) });
      if (r.getResponseCode() !== 200) { console.warn(model + ' ' + r.getResponseCode()); continue; }
      const p = ((JSON.parse(r.getContentText()).candidates || [])[0] || {}).content, t = (p && p.parts || []).filter(x => !x.thought).map(x => x.text || '').join('').replace(/[*_#`"]/g, '').replace(/\s+/g, ' ').trim();
      if (sound_(t, f)) return t; console.warn(model + ' reply not used');
    } catch (e) { console.warn(model + ' ' + e.message); }
  }
  return '';
}
/* a reply is used only if it is short, clean and brings in no number that was not in the finding */
const sound_ = (t, f) => { const known = (f.h + ' ' + f.why).match(/\d+/g) || [], w = t.split(' ').length; return w >= 8 && w <= 75 && !/[<>{}\u2013\u2014]|https?:/.test(t) && (t.match(/\d+/g) || []).every(n => known.includes(n)); };

/* ---- reminders: every 5 minutes, to singers whose time has come and who have not sung today ---- */
function remind() {
  try { closeWeek_(); } catch (e) { console.error(e && e.stack || e); }
  const ph = tab_('Phones'), phones = rows_(ph, 5); if (!phones.length) return;
  const who = {}; rows_(tab_('Singers'), DATA - 1).forEach(r => who[r[0]] = r);
  const due = [], now = new Date();
  phones.forEach((p, i) => {
    const s = who[p[1]]; if (!s || !State.isTime(s[8])) return;
    const [d, h, m] = Utilities.formatDate(now, tz_(s[9]), 'yyyy-MM-dd HH mm').split(' '), late = (+h * 60 + +m) - (+s[8].slice(0, 2) * 60 + +s[8].slice(3));
    if (late >= 0 && late < 45 && p[3] !== d && s[7] !== d) due.push({ u: p[0], d, bad: +p[4] || 0 });
  });
  if (!due.length) return;
  const codes = send_(due.map(x => x.u));
  locked_(() => due.forEach((x, i) => { const r = row_(ph, x.u); if (!r) return; const c = codes[i];
    if (c === 404 || c === 410) ph.deleteRow(r); else if (c >= 200 && c < 300) ph.getRange(r, 4, 1, 2).setValues([[x.d, '0']]); else { console.warn('push ' + c); ph.getRange(r, 5).setValue(String(x.bad + 1)); } }));
}
function send_(list) {
  const auth = {}; list.forEach(u => { const o = u.match(/^https:\/\/[^/]+/)[0]; auth[o] = auth[o] || jwt_(o); });
  const req = list.map(u => ({ url: u, method: 'post', muteHttpExceptions: true, headers: { TTL: '7200', Urgency: 'high', Authorization: 'vapid t=' + auth[u.match(/^https:\/\/[^/]+/)[0]] + ', k=' + P.getProperty('VAPID_PUB') } }));
  try { return UrlFetchApp.fetchAll(req).map(r => r.getResponseCode()); } catch (e) { console.error(e); return list.map(() => 0); }
}
function jwt_(aud) {
  const c = CacheService.getScriptCache(), k = 'j' + aud, hit = c.get(k); if (hit) return hit;
  const t = b64_(str_('{"typ":"JWT","alg":"ES256"}')) + '.' + b64_(str_(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 43200, sub: APP })));
  const j = t + '.' + b64_(EC.sign(BigInt('0x' + hex_(sha_(str_(t)))), BigInt('0x' + P.getProperty('VAPID')))); c.put(k, j, 21600); return j;
}

/* ---- small tools ---- */
const str_ = s => Utilities.newBlob(s).getBytes(), sha_ = b => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b);
const hex_ = b => b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('');
const b64_ = b => Utilities.base64EncodeWebSafe(b).replace(/=+$/, '');
const rand_ = () => sha_(str_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()));
const hash_ = s => hex_(sha_(str_((P.getProperty('SALT') || '') + s)));
const secret_ = () => { for (; ;) { const d = BigInt('0x' + hex_(rand_())); if (d > 0 && d < EC.n) return d; } };

/* signs reminders the way phones expect (P-256), so no paid or outside push service is needed */
const EC = (() => {
  const B = BigInt, p = B('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), n = B('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
  const G = [B('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), B('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')];
  const O = B(0), I = B(1), T = B(2), H = B(3), E = B(8), F = B(4), mod = (a, m) => { a %= m; return a < O ? a + m : a; };
  const inv = (a, m) => { let [r, s, x, y] = [mod(a, m), m, I, O]; while (r > I) { const q = s / r;[r, s, x, y] = [s - q * r, r, y - q * x, x]; } return mod(x, m); };
  const dbl = ([X, Y, Z]) => { if (!Z) return [X, Y, Z]; const d = mod(Z * Z, p), g = mod(Y * Y, p), b = mod(X * g, p), a = mod(H * (X - d) * (X + d), p), x = mod(a * a - E * b, p); return [x, mod(a * (F * b - x) - E * g * g, p), mod((Y + Z) * (Y + Z) - g - d, p)]; };
  const add = (P1, [x, y]) => { const [X, Y, Z] = P1; if (!Z) return [x, y, I]; const z2 = mod(Z * Z, p), h = mod(x * z2 - X, p), r = mod(y * z2 * Z - Y, p); if (!h) return r ? [I, I, O] : dbl(P1); const h2 = mod(h * h, p), h3 = mod(h2 * h, p), v = mod(X * h2, p), a = mod(r * r - h3 - T * v, p); return [a, mod(r * (v - a) - Y * h3, p), mod(Z * h, p)]; };
  const mul = k => { let R = [I, I, O]; for (const c of k.toString(2)) { R = dbl(R); if (c === '1') R = add(R, G); } const i = inv(R[2], p), j = mod(i * i, p); return [mod(R[0] * j, p), mod(R[1] * j * i, p)]; };
  const bytes = a => { const h = a.toString(16).padStart(64, '0'), o = []; for (let i = 0; i < 64; i += 2) { const v = parseInt(h.substr(i, 2), 16); o.push(v > 127 ? v - 256 : v); } return o; };
  return { n, pub: d => { const [x, y] = mul(d); return [4].concat(bytes(x), bytes(y)); },
    sign: (z, d) => { for (; ;) { const k = secret_(), r = mod(mul(k)[0], n), s = mod(inv(k, n) * (z + r * d), n); if (r && s) return bytes(r).concat(bytes(s)); } } };
})();
