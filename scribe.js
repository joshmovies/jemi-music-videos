/* Writes down what somebody sang: voice in, notes out. Everything runs on the phone.
   Steps: pitch every 10 ms (YIN, in voice.js) > the singer's own tuning, which may drift during a song > the most likely row of semitones (Viterbi, so vibrato and slides don't become extra notes) > repeated notes split where the voice stops or dips > the key.
   A note: { m: midi, at: seconds, len: seconds }. source/test_scribe.js measures it against real singers whose tunes are known. */
'use strict';
const Scribe = (() => {
  const V = typeof Voice !== 'undefined' ? Voice : require('./voice.js'), HOP = .01, SR = 16000;
  const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];   /* Krumhansl and Kessler, 1982 */
  /* to 1 channel at 16 kHz, averaged so that high sounds don't fold down */
  function mono(chs, sr) {
    const n = Math.floor(chs[0].length * SR / sr), o = new Float32Array(n), w = sr / SR;
    for (let i = 0; i < n; i++) { const a = i * w, b = Math.min(chs[0].length, a + Math.max(1, w)); let s = 0, c = 0; for (let j = Math.floor(a); j < b; j++) { for (const ch of chs) s += ch[j]; c++; } o[i] = s / Math.max(1, c) / chs.length; } return o;
  }
  /* one point every 10 ms. tick: called now and then so the screen can move */
  async function track(x, tick) {
    const L = 1300, hop = SR * HOP, N = Math.max(0, Math.floor((x.length - L) / hop)), f = new Float32Array(N), r = new Float32Array(N); let top = 0; for (let i = 0; i < x.length; i += 7) top = Math.max(top, Math.abs(x[i])); const up = top > .001 ? Math.min(40, .7 / top) : 1, b = new Float32Array(L);
    for (let i = 0; i < N; i++) { const o = i * hop; for (let j = 0; j < L; j++) b[j] = x[o + j] * up; const p = V.pitch(b, SR); f[i] = p.f ? V.midi(p.f) : 0; r[i] = p.rms; if (tick && i % 400 === 0) await tick(i / N); }
    return { f, r };
  }
  const med = V.median;
  function clean({ f, r }) {
    const loud = [...r].sort((a, b) => a - b), ref = loud[Math.floor(loud.length * .9)] || 0, g = Float32Array.from(f, (v, i) => v && r[i] > ref * .06 ? v : 0), o = new Float32Array(g.length);
    for (let i = 0; i < g.length; i++) { if (!g[i]) continue; const w = []; for (let j = i - 3; j <= i + 3; j++) if (g[j]) w.push(g[j]); const m = med(w); o[i] = w.length < 3 ? 0 : Math.abs(g[i] - m) > .8 ? m : g[i]; }
    /* a jump of an octave that comes straight back is the ear slipping, not the singer */
    const v = [...o].filter(Boolean), mid = med(v); for (let i = 0; i < o.length; i++) if (o[i]) { while (o[i] - mid > 17) o[i] -= 12; while (mid - o[i] > 17) o[i] += 12; } return o;
  }
  /* where doh is, moment by moment, in steps of 10 cents. A singer with no instrument often drifts, so doh is allowed to move a little at a time. The path that explains the most singing wins, once for a major tune and once for a minor one */
  function dohPath(p) {
    const B = 100, n = Math.max(1, Math.ceil(p.length / B)), E = { major: [], minor: [] }, still = i => p[i] && p[i - 4] && p[i + 4] && Math.abs(p[i + 4] - p[i - 4]) < .3, norm = P => { const m = P.reduce((x, y) => x + y, 0) / 12, d = Math.max(...P) - m; return P.map(x => (x - m) / d); };
    const J = norm(MAJ), N0 = norm(MIN), N = N0.map((_, i) => N0[(i + 3) % 12]);   /* the minor tune written from its relative major doh: lah is home */
    let last = p.length - 5; while (last > 4 && !still(last)) last--;
    for (let q = 0; q < n; q++) { const h = new Float64Array(120); for (let i = Math.max(4, q * B); i < Math.min(p.length - 4, q * B + B); i++) if (still(i)) h[((Math.round(p[i] * 10) % 120) + 120) % 120] += i > last - 60 ? 1.6 : 1;
      for (const [k, P] of [['major', J], ['minor', N]]) { const e = new Float64Array(120); for (let d = 0; d < 120; d++) { let t = 0; for (let x = 0; x < 120; x++) if (h[x]) { const r = (x - d + 120) % 120, s = Math.round(r / 10) % 12, u = r - Math.round(r / 10) * 10; t += h[x] * (P[s] * Math.exp(-u * u / 12) - .25 * (1 - Math.exp(-u * u / 12))); } e[d] = t; } E[k].push(e); } }
    /* a tune usually comes home at the end */
    const fin = med([...p.slice(Math.max(0, last - 40), last)].filter(Boolean)); if (fin) for (const [k, s] of [['major', 0], ['minor', 9]]) for (let d = 0; d < 120; d++) { const u = ((fin * 10 - s * 10 - d + 60) % 120 + 120) % 120 - 60; E[k][n - 1][d] += Math.min(p.length, 1500) * .05 * Math.exp(-u * u / 12); }
    let best = null; const tops = [];
    for (const k of ['major', 'minor']) { let c = Float64Array.from(E[k][0]); const F = []; for (let q = 1; q < n; q++) { const nx = new Float64Array(120), fr = new Int16Array(120); for (let d = 0; d < 120; d++) { let v = -1e9, w = 0; for (let j = -2; j <= 2; j++) { const o = (d + j + 120) % 120, y = c[o] - Math.abs(j) * 3; if (y > v) { v = y; w = o; } } nx[d] = v + E[k][q][d]; fr[d] = w; } F.push(fr); c = nx; }
      let d = 0; for (let x = 1; x < 120; x++) if (c[x] > c[d]) d = x; const path = [d]; for (let q = n - 2; q >= 0; q--) path.unshift(F[q][path[0]]); const tot = c[d] - (k === 'minor' ? p.length * .02 : 0); tops.push({ d, v: tot }); for (let x = 0; x < 120; x++) if (Math.min(Math.abs(x - d), 120 - Math.abs(x - d)) > 7) tops.push({ d: x, v: c[x] }); if (!best || tot > best.v) best = { v: tot, path, mode: k, d }; }
    const un = [best.path[0]]; for (let q = 1; q < n; q++) { let v = best.path[q]; while (v - un[q - 1] > 60) v -= 120; while (un[q - 1] - v > 60) v += 120; un.push(v); }
    const far = Math.max(...tops.filter(o => Math.min(Math.abs(o.d - best.d), 120 - Math.abs(o.d - best.d)) > 7).map(o => o.v)), mid = med(un), t = Math.round(mid / 10), at = i => { const q = (i - B / 2) / B, k = Math.max(0, Math.min(n - 2, Math.floor(q))), u = Math.max(0, Math.min(1, q - k)); return (n < 2 ? un[0] : un[k] * (1 - u) + un[k + 1] * u) / 10 - t; };
    return { t: ((t % 12) + 12) % 12, mode: best.mode, sure: best.v > 0 && (best.v - far) / best.v > .08, off: at, drift: (un[n - 1] - un[0]) * 10 };
  }
  function steps(p, off, a, b, doh) {   /* Viterbi over semitones, one voiced stretch */
    const n = b - a, q = []; for (let i = a; i < b; i++) q.push(p[i] ? p[i] - off(i) : 0); const v = q.filter(Boolean), lo = Math.floor(Math.min(...v)) - 1, K = Math.ceil(Math.max(...v)) + 2 - lo, PEN = 5.5, from = []; let c = new Float64Array(K);
    for (let i = 0; i < n; i++) { let best = 0; for (let k = 1; k < K; k++) if (c[k] < c[best]) best = k; const nx = new Float64Array(K), fr = new Int16Array(K); for (let k = 0; k < K; k++) { const odd = [1, 3, 6, 8, 10].includes((((k + lo - doh) % 12) + 12) % 12) ? .12 : 0, stay = c[k], sw = c[best] + PEN; fr[k] = stay <= sw ? k : best; const d = q[i] ? q[i] - lo - k : 0; nx[k] = Math.min(stay, sw) + (q[i] ? Math.min(d * d / .5, 3.2) + odd : .3); } from.push(fr); c = nx; }
    let k = 0; for (let j = 1; j < K; j++) if (c[j] < c[k]) k = j; const s = new Array(n); for (let i = n - 1; i >= 0; i--) { s[i] = k + lo; k = from[i][k]; } return s;
  }
  function notes(tr) {
    const p = clean(tr), r = tr.r, D = dohPath(p), off = D.off, out = []; let i = 0;
    while (i < p.length) {
      if (!p[i]) { i++; continue; } let j = i, gap = 0, end = i; while (j < p.length && gap < 5) { if (p[j]) { gap = 0; end = j + 1; } else gap++; j++; }
      if (end - i >= 7) { const s = steps(p, off, i, end, D.t); let a = 0; for (let k = 1; k <= s.length; k++) if (k === s.length || s[k] !== s[a]) { out.push({ m: s[a], a: i + a, b: i + k }); a = k; } } i = Math.max(end, i + 1);
    }
    /* the same note again without a gap: the voice dips and comes back */
    const cut = []; for (const n of out) { let a = n.a; if (n.b - n.a > 30) for (let k = n.a + 10; k < n.b - 10; k++) { const l = Math.max(...r.slice(Math.max(a, k - 14), k)), h = Math.max(...r.slice(k + 1, Math.min(n.b, k + 15))); if (r[k] < .42 * Math.min(l, h) && r[k] <= r[k - 1] && r[k] <= r[k + 1] && k - a > 9) { cut.push({ m: n.m, a, b: k }); a = k; } } cut.push({ m: n.m, a, b: n.b }); }
    /* slides and scoops: a short step on the way to a longer note belongs to that note */
    let l = cut; for (let turn = 0; turn < 3; turn++) { const o = []; for (let k = 0; k < l.length; k++) { const n = l[k], nx = l[k + 1], pv = o[o.length - 1], len = n.b - n.a, on = nx && nx.a - n.b < 3, was = pv && n.a - pv.b < 3; const slide = Math.abs((p[n.b - 1] || n.m) - (p[n.a] || n.m)) > .7;
        if (len < 12 && on && nx.b - nx.a > len && Math.abs(nx.m - n.m) <= 3 && (slide || len < 9)) { nx.a = n.a; continue; }
        if (len < 12 && was && pv.b - pv.a > len && Math.abs(pv.m - n.m) <= 3 && (slide || len < 9)) { pv.b = n.b; continue; }
        if (len < 6) continue; if (was && pv.m === n.m && pv.joined) { pv.b = n.b; continue; } o.push({ ...n }); } l = o; }
    /* 1 or 2 short notes an octave away from everything around them are the ear slipping. A singer who really leaps an octave stays there or lands on a long note */
    for (let k = 1; k < l.length; k++) for (let c = 2; c >= 1; c--) { const g = l.slice(k, k + c), A = l[k - 1], Z = l[k + c]; if (g.length < c || !Z || g.reduce((t, n) => t + n.b - n.a, 0) > 90) continue; const m = med(g.map(n => n.m)), d = m > A.m ? 12 : -12; if (Math.abs(m - A.m) >= 8 && Math.abs(m - Z.m) >= 8 && (m - A.m) * (m - Z.m) > 0 && Math.abs(m - d - A.m) <= 4 && Math.abs(m - d - Z.m) <= 4) { g.forEach(n => { n.m -= d; for (let i = n.a; i < n.b; i++) if (p[i]) p[i] -= d; }); break; } }
    l = l.reduce((o, n) => { const q = o[o.length - 1]; if (q && q.m === n.m && n.a - q.b < 2 && n.b - n.a < 25) q.b = n.b; else o.push(n); return o; }, []);
    const heard = p.filter(Boolean).length, loud = [...r].sort((a, b) => a - b), ref = loud[Math.floor(loud.length * .9)] || 0, on = r.filter(x => x > ref * .25).length;
    return { key: { t: D.t, mode: D.mode, sure: D.sure }, drift: Math.round(D.drift), clear: on ? heard / on : 0, notes: l.map(n => ({ m: n.m, p: +med([...p.slice(n.a + ((n.b - n.a) * .2 | 0), n.b)].filter(Boolean)).toFixed(2) || n.m, at: +(n.a * HOP).toFixed(2), len: +((n.b - n.a) * HOP).toFixed(2) })) };
  }
  /* lines, broken where the singer breathes */
  function lines(l) {
    const o = [[]]; l.forEach((n, i) => { const pv = l[i - 1], c = o[o.length - 1]; if (pv && c.length && (n.at - pv.at - pv.len > .4 || (c.length > 5 && n.at - pv.at - pv.len > .22) || c.length > 15)) o.push([]); o[o.length - 1].push(n); }); return o.filter(x => x.length);
  }
  const run = async (chs, sr, tick) => { const x = mono(chs, sr), t = await track(x, tick); return notes(t); };
  return { SR, HOP, mono, track, clean, notes, lines, run };
})();
if (typeof module !== 'undefined') module.exports = Scribe;
