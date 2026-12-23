/* The coach's note: looks across a singer's recent takes for the fault that keeps coming back.
   Shared by the app and the backend, like state.js. Every claim it makes is counted from the takes themselves. */
'use strict';
const Coach = (() => {
  const EX = { hold: ['Hold one note', [0]], dms: ['Doh me soh', [0, 4, 7, 4, 0]], five: ['Doh to soh', [0, 2, 4, 5, 7, 5, 4, 2, 0]], penta: ['The 5-note run', [0, 2, 4, 7, 9, 7, 4, 2, 0]], leap: ['Jump to soh', [0, 7, 0, 5, 0]], scale: ['Doh to doh', [0, 2, 4, 5, 7, 9, 11, 12]] };
  const FA = { 0: 'doh', 2: 'ray', 4: 'me', 5: 'fah', 7: 'soh', 9: 'lah', 11: 'te', 12: 'high doh' }, NONE = 999, IN = 30;
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, mid = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
  const far = c => { c = Math.abs(c); return c >= 150 ? `about ${Math.round(c / 100)} semitones` : c >= 85 ? 'about a semitone' : c >= 60 ? 'more than half a semitone' : c >= 42 ? 'close to half a semitone' : c >= 20 ? 'about a quarter of a semitone' : 'a little'; };
  const times = (k, n) => k === n ? `all of your last ${n}` : `${k} of your last ${n}`;

  function note(s) {
    const all = s.takes.filter(t => t.p), T = all.slice(-8), tuned = T.filter(t => t.c && EX[t.x] && t.x !== 'hold' && t.c.length === EX[t.x][1].length);
    if (all.length < 3) return { need: 3 - all.length };
    const sung = t => t.c.map((c, i) => ({ s: EX[t.x][1][i], c })).filter(n => n.c !== NONE), found = [];
    const add = (w, o) => found.push({ w, ...o }), N = tuned.length, rows = (l, f) => l.slice(-5).map(t => ({ t: t.t, d: t.d, x: t.x, c: Math.round(f(t)) }));

    if (N >= 3) {
      const near = (t, by) => t.c.filter(c => c !== NONE && Math.abs(c - by) <= IN).length / t.c.length;
      /* all over the place, not just sitting low or high by the same amount */
      const poor = tuned.filter(t => near(t, 0) < .5 && near(t, mid(sung(t).map(n => n.c))) < .5);
      if (poor.length >= 3 && poor.length >= N * .6) add(100, { id: 'hearing', h: 'You are singing before you hear the note.', why: `Fewer than half of your notes were in tune in ${times(poor.length, N)} takes. When it happens that often, your ear is not ready yet, and pushing your voice will not fix it.`, fix: 'Tap Hear it and only listen, twice. Then hum the line very softly. Record only when the hum matches.', ex: 'dms', t: poor[poor.length - 1].t });
      for (const deg of [2, 4, 5, 7, 9, 11, 12, 0]) {
        const has = tuned.map(t => ({ ...t, m: sung(t).filter(n => n.s === deg).map(n => n.c) })).filter(t => t.m.length).map(t => ({ ...t, v: mean(t.m) }));
        for (const dir of [-1, 1]) {
          const off = has.filter(t => t.v * dir > IN); if (off.length < 3 || off.length < has.length * .6) continue;
          const by = mean(off.map(t => Math.abs(t.v))), way = dir < 0 ? 'flat' : 'sharp';
          const fix = deg === 5 && dir > 0 ? 'Me to fah is a small step. Sing me, fah, me, fah slowly on "noo" and keep them close.' : deg === 11 && dir < 0 ? 'Te sits right under doh. Sing doh, te, doh slowly and let te lean up towards doh.' : dir < 0 ? `Sing up to ${FA[deg]} on "noo" at half your volume. Think of the note from above and keep the breath going.` : `Sing up to ${FA[deg]} as softly as you can. When you push, the note climbs past where it should be.`;
          const ex = [2, 5].includes(deg) ? 'five' : deg === 9 ? 'penta' : deg >= 11 ? 'scale' : deg === 7 ? 'leap' : 'dms';
          add(40 + 30 * off.length / has.length + Math.min(by, 100) / 5, { id: way + deg, h: `Your ${FA[deg]} keeps going ${way}.`, why: `It was ${way} in ${times(off.length, has.length)} takes that use it, by ${far(by)} on average.`, fix, ex, t: off[off.length - 1].t, note: FA[deg], rows: rows(has, t => t.v) });
        }
      }
      const lean = tuned.map(t => ({ ...t, v: mean(sung(t).map(n => Math.max(-200, Math.min(200, n.c)))) }));
      for (const dir of [-1, 1]) { const off = lean.filter(t => t.v * dir > 22 && sung(t).filter(n => n.c * dir > 15).length >= sung(t).length * .7); if (off.length >= 3 && off.length >= N * .6) add(82, { id: dir < 0 ? 'allflat' : 'allsharp', h: `Your whole voice is sitting ${dir < 0 ? 'flat' : 'sharp'}.`, why: `Most of your notes, not just one, were ${dir < 0 ? 'below' : 'above'} the line in ${times(off.length, N)} takes, by ${far(mean(off.map(t => t.v)))} on average.`, fix: dir < 0 ? 'Stand up, take a low breath and hum the first doh until it matches exactly. Then sing the line with that same energy to the end.' : 'You are pushing. Sing the whole line at half your volume, then slowly bring the volume back without letting the notes climb.', ex: 'hold', t: off[off.length - 1].t, rows: rows(lean, t => t.v) }); }
      const high = tuned.map(t => { const n = sung(t), lo = n.filter(q => q.s <= 4), hi = n.filter(q => q.s >= 7); return lo.length && hi.length ? { ...t, v: mean(hi.map(q => q.c)) - mean(lo.map(q => q.c)) } : null; }).filter(Boolean), sink = high.filter(t => t.v < -35);
      if (sink.length >= 3 && sink.length >= high.length * .6) add(76, { id: 'highflat', h: 'You go flat as the tune climbs.', why: `Your high notes sat lower than your low ones in ${times(sink.length, high.length)} takes, by ${far(mean(sink.map(t => t.v)))} on average.`, fix: 'Take the breath before the climb, not on it. Sing the high notes on "noo", light and forward, and don\'t pull your chin up to reach them.', ex: 'leap', t: sink[sink.length - 1].t, rows: rows(high, t => t.v) });
    }
    const L = T.slice(-6), low = (k, max) => L.filter(t => t.p[k] >= 0 && t.p[k] < max), can = k => L.filter(t => t.p[k] >= 0).length;
    const part = (k, max, w, o) => { const b = low(k, max), n = can(k); if (b.length >= 3 && b.length >= n * .6) add(w, { ...o, why: o.why(times(b.length, n)), t: b[b.length - 1].t }); };
    part(2, 55, 60, { id: 'breath', h: 'Your breath is running out early.', why: x => `The long note sank or stopped before its time in ${x} takes.`, fix: 'Hold an "ss" hiss for 15 seconds, 3 times, with your ribs staying open. Then sing the long note on "vv".', ex: 'hold' });
    part(3, 55, 55, { id: 'late', h: 'You keep coming in late.', why: x => `You were behind the line in ${x} takes that have a beat to follow.`, fix: 'Breathe on the count of 1, so your mouth is already open when your note arrives. Clap the line once before you sing it.', ex: 'dms' });
    part(1, 60, 50, { id: 'shaky', h: 'Your notes are shaking.', why: x => `They were unsteady in ${x} takes.`, fix: 'Do a lip trill on one easy note for 10 seconds, 3 times. Keep your neck loose and let the air flow evenly.', ex: 'hold' });

    const f = found.sort((a, b) => b.w - a.w)[0], good = growth(s);
    if (f) { delete f.w; return { ...f, good }; }
    const tried = Object.keys(EX).filter(x => s.best[x] !== undefined), next = Object.keys(EX).find(x => (s.best[x] || 0) < 75), hard = next || 'scale';
    const say = mid(T.map(t => t.s));
    return { id: 'none', h: say >= 75 ? 'No bad habit showing. Good.' : 'No single fault keeps coming back.', why: say >= 75 ? `I checked your last ${T.length} takes and nothing went wrong the same way 3 times.` : `I checked your last ${T.length} takes. The mistakes were different each time, so what you need now is more practice, slowly.`, fix: tried.length < 6 && next ? `Move on to ${EX[next][0]}. It will show what the easy ones can hide.` : 'Sing it slower than you think you need to, and listen before every take.', ex: hard, t: 0, good };
  }

  /* how one exercise has moved, worst news included */
  function growth(s) {
    const c = Object.keys(EX).map(x => { const l = s.takes.filter(t => t.x === x); if (l.length < 4) return null; const a = Math.round(mean(l.slice(0, 2).map(t => t.s))), b = Math.round(mean(l.slice(-2).map(t => t.s))); return { x, a, b, g: b - a }; }).filter(Boolean).sort((p, q) => q.g - p.g);
    if (!c.length) return ''; const up = c[0], down = c[c.length - 1];
    if (up.g >= 8) return `${EX[up.x][0]} has gone from ${up.a} to ${up.b}. That is real progress.`;
    if (down.g <= -10) return `${EX[down.x][0]} has dropped from ${down.a} to ${down.b}. Go back to it.`;
    return '';
  }
  return { note, NONE, EX };
})();
if (typeof module !== 'undefined') module.exports = Coach;
