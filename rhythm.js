/* Rhythm practice: patterns to tap on the screen, and how a take is marked. Runs on the phone.
   n = where each tap falls, in beats from the start of the pattern. beats = length of one round. A singer taps 2 rounds.
   The clave is also the bell of Ghana's kpanlogo; the 12/8 bell is the "standard pattern" of Yoruba and Ewe drumming (Agawu 2006, King 1960). */
'use strict';
const Rhythm = (() => {
  const R = [
    { id: 'rbeat', lv: 1, title: 'On the beat', sub: '1, 2, 3, 4', bpm: 76, beats: 8, n: [0, 1, 2, 3, 4, 5, 6, 7], tip: 'Tap your foot too. The foot keeps the time and the hand follows.' },
    { id: 'rback', lv: 1, title: 'Clap on 2 and 4', sub: 'How most of us clap in church', bpm: 84, beats: 8, n: [1, 3, 5, 7], tip: 'Say 1 and 3 in your head and leave them empty.' },
    { id: 'rrest', lv: 1, title: 'Leave the gap', sub: 'A rest on beat 4', bpm: 80, beats: 8, n: [0, 1, 2, 4, 5, 6], tip: 'A rest is counted, not skipped.' },
    { id: 'rhalf', lv: 1, title: 'Two in one beat', sub: 'Crotchets and quavers', bpm: 76, beats: 8, n: [0, 1, 1.5, 2, 3, 4, 5, 5.5, 6, 7], tip: 'Say "1, 2 and, 3, 4". The "and" sits right in the middle.' },
    { id: 'rdot', lv: 2, title: 'Long, short', sub: 'Dotted crotchets', bpm: 76, beats: 8, n: [0, 1.5, 2, 3.5, 4, 5.5, 6], tip: 'The short one comes late, on the "and" just before the next beat.' },
    { id: 'roff', lv: 2, title: 'Only the "ands"', sub: 'All off the beat', bpm: 76, beats: 8, n: [.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5], tip: 'Foot down on the number, hand on the "and". Don\'t let them meet.' },
    { id: 'rthree', lv: 2, title: '3, 3, 2', sub: 'A pattern you hear in Afrobeats', bpm: 88, beats: 8, n: [0, 1.5, 3, 4, 5.5, 7], tip: 'Count the quavers: 1 2 3, 1 2 3, 1 2.' },
    { id: 'rclave', lv: 3, title: 'The kpanlogo bell', sub: '3 taps, then 2', bpm: 76, beats: 8, n: [0, .75, 1.5, 2.5, 3, 4, 4.75, 5.5, 6.5, 7], tip: 'It is the same pattern as the son clave. The gap before the last 2 is where people rush.' },
    { id: 'rbell', lv: 3, title: 'The 12/8 bell', sub: 'The pattern under much Yoruba drumming', bpm: 72, beats: 8, sub3: 1, n: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23].map(x => x / 3), tip: 'Every beat has 3 parts. Learn it as long long short, long long long short.' },
    { id: 'rfour', lv: 3, title: 'Four in one beat', sub: 'Semiquavers', bpm: 66, beats: 8, n: [0, .25, .5, .75, 1, 2, 2.25, 2.5, 2.75, 3, 4, 4.25, 4.5, 4.75, 5, 6, 7], tip: 'Use 2 fingers if 1 gets tired. Keep all 4 the same size.' }
  ];
  /* how far a tap may be from its place and still count, in seconds, by level. Ours, set for phone screens: people who don't play an instrument usually vary by 20 to 60 ms, and a phone adds some of its own */
  const TOL = [0, .11, .085, .06], ROUNDS = 2;
  const median = a => { const b = [...a].sort((x, y) => x - y), i = b.length >> 1; return !b.length ? 0 : b.length % 2 ? b[i] : (b[i - 1] + b[i]) / 2; }, mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const marks = r => { const b = 60 / r.bpm; return Array.from({ length: ROUNDS }, (_, k) => r.n.map(x => ({ x, k, t: (x + k * r.beats) * b }))).flat(); };
  const place = (x, sub3) => { const b = Math.floor(x + 1e-6), f = x - b, n = b % 4 + 1; return f < .01 ? 'beat ' + n : sub3 ? `the ${f < .5 ? '2nd' : '3rd'} part of beat ${n}` : Math.abs(f - .5) < .01 ? `the "and" of ${n}` : f < .5 ? `just after beat ${n}` : `just before beat ${n % 4 + 1}`; };
  /* taps: seconds from the first beat */
  function score(r, taps) {
    const want = marks(r), tol = TOL[r.lv], T = [...taps].sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > .05), end = want[want.length - 1].t; if (T.length < 3) return { ok: false };
    const gapMin = Math.min(...want.slice(1).map((w, i) => w.t - want[i].t)), near = Math.min(.25, gapMin * .55);
    /* the sound leaves a phone late, and by a different amount on every phone. A steady lateness up to 0.15 s is the phone's or the finger's, so it is taken out; more than that is the singer's */
    let best = { k: -1, off: 0 }; for (let off = -.15; off <= .1501; off += .01) { const k = want.filter(w => T.some(t => Math.abs(t - off - w.t) <= tol * .8)).length - Math.abs(off) * .5; if (k > best.k) best = { k, off }; }
    const first = want.map(w => T.reduce((m, t) => Math.abs(t - best.off - w.t) < Math.abs(m) ? t - best.off - w.t : m, 9)).filter(x => Math.abs(x) <= near), off = Math.max(-.15, Math.min(.15, best.off + median(first)));
    const used = new Set(), out = want.map(w => { let bi = -1, bd = near; T.forEach((t, i) => { const d = Math.abs(t - off - w.t); if (!used.has(i) && d < bd) { bd = d; bi = i; } }); if (bi < 0) return { ...w, e: null }; used.add(bi); return { ...w, e: T[bi] - off - w.t }; });
    const hit = out.filter(o => o.e !== null && Math.abs(o.e) <= tol), miss = out.filter(o => o.e === null), loose = out.filter(o => o.e !== null && Math.abs(o.e) > tol), extra = T.filter((t, i) => !used.has(i) && t - off > -.3 && t - off < end + .3).length, e = out.filter(o => o.e !== null);
    const close = mean(out.map(o => o.e === null ? 0 : Math.max(0, 1 - Math.abs(o.e) / (tol * 2)))), share = hit.length / want.length; let s = 100 * (.75 * Math.pow(share, 1.2) + .25 * close) - 100 * Math.min(.5, extra / want.length * .8);
    /* creeping ahead or falling behind from start to finish */
    let lean = 0; if (e.length > 5) { const mt = mean(e.map(o => o.t)), me = mean(e.map(o => o.e)); let a = 0, b = 0; e.forEach(o => { a += (o.t - mt) * (o.e - me); b += (o.t - mt) ** 2; }); lean = b ? a / b * (e[e.length - 1].t - e[0].t) : 0; }
    const by = {}; out.forEach(o => { const k = place(o.x, r.sub3); (by[k] = by[k] || []).push(o); }); const worst = Object.entries(by).map(([k, l]) => ({ k, bad: l.filter(o => o.e === null || Math.abs(o.e) > tol).length / l.length, e: mean(l.filter(o => o.e !== null).map(o => o.e)), n: l.length, gone: l.filter(o => o.e === null).length })).filter(w => w.bad >= .5).sort((a, b) => b.bad * b.n - a.bad * a.n)[0];
    s = Math.max(0, Math.round(s)); let say = hit.length === want.length && !extra ? `All ${want.length} taps were on time.` : `${hit.length} of the ${want.length} taps ${hit.length === 1 ? 'was' : 'were'} on time.`;
    if (miss.length) say += ` You left out ${miss.length}.`; if (extra) say += ` You added ${extra} that ${extra === 1 ? 'is' : 'are'} not in the pattern.`;
    let fix = ''; if (Math.abs(lean) > .09) fix = lean < 0 ? 'You sped up as you went. Listen to the click more than to your own hand.' : 'You slowed down as you went. Keep your foot moving all through.'; else if (worst) fix = worst.gone >= worst.n / 2 ? `You keep missing ${worst.k}. Say it aloud before you tap it.` : `${worst.k[0].toUpperCase() + worst.k.slice(1)} came ${worst.e < 0 ? 'early' : 'late'} most of the time.${worst.e < 0 ? ' Wait for it.' : ' Get your hand ready before it arrives.'}`; else if (extra) fix = 'Leave the empty places empty. Count them in your head.'; else if (loose.length > 1) fix = 'Small slips here and there. Do it once more and relax your hand.';
    return { ok: true, score: s, hits: hit.length, total: want.length, extra, out, say, fix, lean, off };
  }
  return { R, TOL, ROUNDS, marks, score, place };
})();
if (typeof module !== 'undefined') module.exports = Rhythm;
