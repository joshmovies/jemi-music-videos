/* Writes down what somebody sang: voice in, notes out. Everything runs on the phone.
   Steps: pitch every 10 ms (YIN, in voice.js) > steady stretches (Viterbi, steps of a quarter of a semitone, so vibrato and slides don't become extra notes) > repeated notes split where the voice dips > the middle pitch of each note > where doh could be (home) > for each likely doh, which note each one was meant to be (meant). The doh that explains the singing best wins.
   P holds the settings, tuned on the odd-numbered singers of Vocadito. source/test_scribe_voca.js scores the note SHOWN ON THE SCREEN (m) on the even-numbered ones. KW and LM: how much each clue says about where doh is, and how tunes usually move, learned from 3,085 folk tunes whose key is written down (Essen collection).
   A note: { m: midi, p: what was sung, at: seconds, len: seconds }. source/test_scribe.js measures it against real singers whose tunes are known. */
'use strict';
const Scribe = (() => {
  const V = typeof Voice !== 'undefined' ? Voice : require('./voice.js'), HOP = .01, SR = 16000;
  const P = { sig: 0.7, cap: 1.92, pen: 13.815, near: 11.938, gapc: 0.359, uv: 2, minseg: 8, dip: 0.701, short: 6, tin: 0.547, tw: 3.195, tdrift: 28.555, q: 4, odd: 0.006, tr: 0.067, s: .28, lm: .25, dr: 3, chrom: .6, ql: .1, lone: 25, blip: 8, sg: 60, sd: .85, far1: 9, far2: 12, farq: .5 };
  if (typeof process !== 'undefined' && process.env && process.env.SCRIBE_P) Object.assign(P, JSON.parse(process.env.SCRIBE_P));   /* for tuning in the tests only */
  const SURE = 6;
  const LM = [[48,60,55,59,40,53,58,26,58,22,47,17,18,57,16,50,21,39,60,34,60,46,59,55,42],[60,49,60,57,52,59,46,58,30,36,31,21,28,6,41,29,43,57,53,59,50,60,58,60,53],[56,60,57,56,60,36,60,45,55,23,12,48,21,43,13,31,56,33,60,45,58,50,51,59,52],[58,60,58,60,57,60,60,42,48,23,41,12,17,32,15,59,31,47,58,56,59,53,60,60,60],[55,59,60,45,59,42,60,53,18,58,13,56,23,18,42,20,51,31,60,54,37,60,57,60,55],[56,60,53,60,48,58,47,45,60,19,37,10,25,56,15,53,29,56,51,49,60,49,60,57,54],[56,60,60,50,60,58,57,60,35,58,23,40,35,5,27,25,57,46,46,60,52,60,51,60,60],[52,60,56,60,48,37,60,37,51,17,18,41,18,50,17,54,32,23,60,41,59,39,48,60,48],[60,58,60,57,52,60,53,59,31,32,47,20,34,5,36,31,43,60,60,53,54,54,60,60,60],[50,60,57,50,60,43,60,37,31,49,11,39,19,46,16,25,58,37,60,38,45,59,50,59,45],[57,60,52,60,41,48,57,37,59,22,29,16,18,40,16,54,32,23,46,44,60,41,57,60,54],[58,57,60,55,60,50,55,59,20,46,14,59,34,9,58,24,60,43,52,60,45,60,56,60,59]];   /* how rarely one sol-fa note is followed by another: rows doh to te, columns 12 down to 12 up */
  const KW = [5.84,-3.2,-1.35,-0.05,2.84,-4.38,-4.59,5.11,-1.74,1.79,-5.17,-2.51,0.3,-3.13,2.45,0.6,2.87,2.76,-2.75,1.75,-0.91,-0.6,-3.54,1.66,0.56,0.01,-0.03,-0.38,0.08,-0.15,-0.29,-0.29,-0.4,0.09,-0.37,0.01,-0.0,-0.06,-0.2,0.11,0.4,-0.09,-0.24,0.02,-0.09,-0.06,0.14,0.11,0.43,-0.64,0.14,0.22,-0.38,0.05,-0.43,0.43,-0.3,0.11,0.22,-0.07,-0.48,0.43,0.99,1.43,3.65,-1.79,1.2,4.07,-0.67,0.85,-0.71,1.72,-0.15,-3.0,-2.07,-2.16,-0.52,-0.63,-0.83,1.26,0.05,-0.05,-4.12,-1.46,1.41,-1.21,0.64,0.21,1.7,0.22,-1.83,1.0,-0.71,-0.64,-3.82,3.49,-1.25,-0.17,0.56,1.2,-0.36,1.76,-0.69,1.34,-1.87,-1.69,-1.77,-1.44,3.18,-0.79,1.02,-1.07,-0.03,0.27,-0.15,2.48,2.56,3.48,-0.68,0.92,-2.5,-0.82,0.94,1.4,2.58,0.79,1.79,0.63,0.19,-0.04,-3.19,0.33,1.45,-2.32,-2.02,-0.92,-2.33,0.71,-1.1,-1.68,-0.48,-1.02,-2.1,-1.43,0.5,-0.79,1.5,1.5,3.23,1.19,-2.99,0.44,-1.0,-0.45,-1.89,1.11,-1.25,-0.9,-0.46,-0.96,0.53,-0.33,-1.65,1.36,-0.91,3.2,-0.84,-0.02,0.38,-2.11,-2.43,-1.12,4.13,0.95,-1.92,2.18,2.16,2.0,-1.43,2.7,-2.56,-2.48,-1.35,6.61,-0.01,-4.36,-1.87,-2.6,-2.39,-4.92,2.75,-0.38,1.32,-1.1,1.0,-0.82,1.07,1.25,0.28,2.81,1.08,1.19,0.54,-1.15,0.63,0.28,0.18,-0.8,-1.79,2.23,0.36,0.41,-0.2,-3.19,1.36,-1.03];
  /* to 1 channel at 16 kHz, averaged so that high sounds don't fold down */
  function mono(chs, sr) {
    const n = Math.floor(chs[0].length * SR / sr), o = new Float32Array(n), w = sr / SR;
    for (let i = 0; i < n; i++) { const a = i * w, b = Math.min(chs[0].length, a + Math.max(1, w)); let s = 0, c = 0; for (let j = Math.floor(a); j < b; j++) { for (const ch of chs) s += ch[j]; c++; } o[i] = s / Math.max(1, c) / chs.length; } return o;
  }
  /* one point every 10 ms. tick: called now and then so the screen can move */
  async function track(x, tick) {
    const L = 1300, hop = SR * HOP, N = Math.max(0, Math.floor((x.length - L) / hop)), f = new Float32Array(N), r = new Float32Array(N), c = new Float32Array(N); let top = 0; for (let i = 0; i < x.length; i += 7) top = Math.max(top, Math.abs(x[i])); const up = top > .001 ? Math.min(40, .7 / top) : 1, b = new Float32Array(L);
    for (let i = 0; i < N; i++) { const o = i * hop; for (let j = 0; j < L; j++) b[j] = x[o + j] * up; const p = V.pitch(b, SR); f[i] = p.f ? V.midi(p.f) : 0; r[i] = p.rms; c[i] = p.clarity || 0; if (tick && i % 400 === 0) await tick(i / N); }
    return { f, r, c };
  }
  const med = V.median;
  function clean({ f, r }) {
    const loud = [...r].sort((a, b) => a - b), ref = loud[Math.floor(loud.length * .9)] || 0, g = Float32Array.from(f, (v, i) => v && r[i] > ref * .06 ? v : 0), o = new Float32Array(g.length);
    for (let i = 0; i < g.length; i++) { if (!g[i]) continue; const w = []; for (let j = i - 3; j <= i + 3; j++) if (g[j]) w.push(g[j]); const m = med(w); o[i] = w.length < 3 ? 0 : Math.abs(g[i] - m) > .8 ? m : g[i]; }
    /* a jump of an octave that comes straight back is the ear slipping, not the singer */
    const v = [...o].filter(Boolean), mid = med(v); for (let i = 0; i < o.length; i++) if (o[i]) { while (o[i] - mid > 17) o[i] -= 12; while (mid - o[i] > 17) o[i] += 12; } return o;
  }
  /* steady stretches of 1 pitch */
  function stretch(p, r) {
    const Q = P.q, out = []; let i = 0;
    while (i < p.length) {
      if (!p[i]) { i++; continue; } let j = i, gap = 0, end = i; while (j < p.length && gap < P.uv) { if (p[j]) { gap = 0; end = j + 1; } else gap++; j++; }
      if (end - i >= P.minseg) {
        const n = end - i, q = p.subarray(i, end), from = []; let lo = 1e9, hi = -1e9; for (const x of q) if (x) { lo = Math.min(lo, x); hi = Math.max(hi, x); } lo = Math.floor(lo * Q) - 1; const K = Math.ceil(hi * Q) + 2 - lo, far = .7 * Q; let c = new Float64Array(K);
        for (let t = 0; t < n; t++) {   /* a new note starts at least 3 quarters of a semitone away, and has to be worth it */
          let b = 0; for (let k = 1; k < K; k++) if (c[k] < c[b]) b = k; let b2 = -1; for (let k = 0; k < K; k++) if (Math.abs(k - b) >= far && (b2 < 0 || c[k] < c[b2])) b2 = k; const nx = new Float64Array(K), fr = new Int16Array(K);
          for (let k = 0; k < K; k++) { let s = c[k], w = k; const h = Math.abs(k - b) >= far ? b : b2; if (h >= 0 && c[h] + P.pen < s) { s = c[h] + P.pen; w = h; } else if (h !== b && c[b] + P.pen + P.near < s) { s = c[b] + P.pen + P.near; w = b; } const d = q[t] ? (q[t] - (k + lo) / Q) / P.sig : 0; nx[k] = s + (q[t] ? Math.min(d * d / 2, P.cap) : P.gapc); fr[k] = w; } from.push(fr); c = nx;
        }
        let k = 0; for (let x = 1; x < K; x++) if (c[x] < c[k]) k = x; const s = new Array(n); for (let t = n - 1; t >= 0; t--) { s[t] = k; k = from[t][k]; } let a = 0; for (let t = 1; t <= n; t++) if (t === n || s[t] !== s[a]) { out.push({ c: (s[a] + lo) / Q, a: i + a, b: i + t }); a = t; }
      } i = Math.max(end, i + 1);
    }
    /* the same note again without a gap: the voice dips and comes back */
    const cut = []; for (const n of out) { let a = n.a; if (n.b - n.a > 28) for (let k = n.a + 9; k < n.b - 9; k++) { let l = 0, h = 0; for (let x = Math.max(a, k - 14); x < k; x++) l = Math.max(l, r[x]); for (let x = k + 1; x < Math.min(n.b, k + 15); x++) h = Math.max(h, r[x]); if (r[k] < P.dip * Math.min(l, h) && r[k] <= r[k - 1] && r[k] <= r[k + 1] && k - a > 8) { cut.push({ ...n, a, b: k }); a = k; } } cut.push({ ...n, a }); }
    /* slides and scoops: a short step on the way to a longer note belongs to that note */
    let l = cut; for (let turn = 0; turn < 3; turn++) { const o = []; for (let k = 0; k < l.length; k++) { const n = l[k], nx = l[k + 1], pv = o[o.length - 1], len = n.b - n.a, on = nx && nx.a - n.b < 3, was = pv && n.a - pv.b < 3, slide = Math.abs((p[n.b - 1] || n.c) - (p[n.a] || n.c)) > .7;
        if (len < P.short && on && nx.b - nx.a > len && Math.abs(nx.c - n.c) <= 3.3 && (slide || len < 8)) { nx.a = n.a; nx.t = (nx.t || 0) + len; continue; }
        if (len < P.short && was && pv.b - pv.a > len && Math.abs(pv.c - n.c) <= 3.3 && (slide || len < 8)) { pv.b = n.b; pv.e = (pv.e || 0) + len; continue; }
        if (len < 6) continue; o.push({ ...n }); } l = o; }
    for (const n of l) { const a = n.a + (n.t || 0), b = n.b - (n.e || 0), len = b - a, v = []; for (let k = a + Math.floor(len * P.tr); k < b - Math.floor(len * .1); k++) if (p[k] && Math.abs(p[k] - n.c) < 1.2) v.push(p[k]); n.p = v.length ? med(v) : n.c; }
    /* 1 or 2 short notes an octave away from everything around them are the ear slipping. A singer who really leaps an octave stays there or lands on a long note */
    for (let k = 1; k < l.length; k++) for (let c = 2; c >= 1; c--) { const g = l.slice(k, k + c), A = l[k - 1], Z = l[k + c]; if (g.length < c || !Z || g.reduce((t, n) => t + n.b - n.a, 0) > 90) continue; const m = med(g.map(n => n.p)), d = m > A.p ? 12 : -12; if (Math.abs(m - A.p) >= 8 && Math.abs(m - Z.p) >= 8 && (m - A.p) * (m - Z.p) > 0 && Math.abs(m - d - A.p) <= 4.5 && Math.abs(m - d - Z.p) <= 4.5) { g.forEach(n => { n.p -= d; n.c -= d; }); break; } }
    return tidy(l, r);
  }
  /* 5.1 (Joshua, 30 December 2026: notes from the air, and too many notes). What a listener would write down, not every wobble:
     - a short, quiet blip on its own, far from any singing, is breath or room noise, not a note
     - a quiet note far below or above where this singer sings is a door, a fan or a snore
     - 1 held note that the pitch finder loses for a moment while the voice stays loud is still 1 note (the main cause of extra notes in the hymn tests)
     Tested in source/test_scribe_noise.js: real singing, 180 real room sounds (ESC-50) and 72 sung lines whose notes are known (ACE-Opencpop). */
  function tidy(l, r) {
    if (!l.length) return l; const loud = [...r].sort((a, b) => a - b), top = loud[Math.floor(loud.length * .9)] || 0, lv = n => { const v = []; for (let k = n.a; k < n.b; k++) v.push(r[k]); return med(v); }, len = n => n.b - n.a;
    let o = l.filter((n, i) => { const pv = l[i - 1], nx = l[i + 1], alone = (!pv || n.a - pv.b > P.lone) && (!nx || nx.a - n.b > P.lone); return lv(n) >= top * P.ql && !(alone && len(n) < P.blip); });
    const mid = med(o.filter(n => len(n) >= 15).map(n => n.p)); if (mid) o = o.filter(n => !((n.p - mid < -P.far1 || n.p - mid > P.far2) && lv(n) < top * P.farq));
    const q = []; for (const n of o) { const pv = q[q.length - 1];
      if (pv && Math.abs(pv.p - n.p) < .5 && n.a - pv.b < P.sg) { let lo = 1e9; for (let x = pv.b - 2; x < n.a + 2; x++) lo = Math.min(lo, r[x] === undefined ? 1e9 : r[x]); if (lo > P.sd * Math.min(lv(pv), lv(n))) { pv.p = (pv.p * len(pv) + n.p * len(n)) / (len(pv) + len(n)); pv.b = n.b; continue; } }
      q.push(n); }
    return q;
  }
  /* to whole semitones. The singer's own tuning may wander, but only slowly: it is followed in steps of 5 cents. Gives back how far it went, in cents */
  function semis(l, doh) {
    const G = 20, N = l.length; if (!N) return 0; const F = []; let c = new Float64Array(G);
    const e = (n, o) => { const x = n.p - o / G, d = x - Math.round(x), w = Math.min(1, (n.b - n.a) / 25); return w * P.tw * (Math.min(d * d, .12) + (doh !== undefined && [1, 3, 6, 8, 10].includes((((Math.round(x) - doh) % 12) + 12) % 12) ? P.odd : 0)); };
    for (let o = 0; o < G; o++) c[o] = e(l[0], o); for (let i = 1; i < N; i++) { const nx = new Float64Array(G), fr = new Int8Array(G), dt = Math.max(.3, (l[i].a - l[i - 1].a) * HOP); for (let o = 0; o < G; o++) { let b = 1e9, w = 0; for (let j = -3; j <= 3; j++) { const x = (o + j + G) % G, y = c[x] + Math.abs(j) / G * P.tdrift * P.tin * 5 / Math.sqrt(dt); if (y < b) { b = y; w = x; } } nx[o] = b + e(l[i], o); fr[o] = w; } F.push(fr); c = nx; }
    let o = 0; for (let x = 1; x < G; x++) if (c[x] < c[o]) o = x; const path = [o]; for (let i = N - 2; i >= 0; i--) path.unshift(F[i][path[0]]); const un = [path[0]]; for (let i = 1; i < N; i++) { let v = path[i]; while (v - un[i - 1] > G / 2) v -= G; while (un[i - 1] - v > G / 2) v += G; un.push(v); }
    const base = Math.round(med(un) / G); l.forEach((n, i) => { n.m = Math.round(n.p - un[i] / G) + base; }); return (un[N - 1] - un[0]) * 100 / G;
  }
  /* where doh is: how long and how often each note comes, the first note, the last note, the ends of lines, and which note follows which. Best first, p = how sure, 0 to 1 */
  function home(l) {
    const N = l.length, D = l.map(n => n.b - n.a), dm = med(D) || 1, pc = l.map(n => ((n.m % 12) + 12) % 12), z = () => new Float64Array(12), h = z(), c = z(), la = z(), fi = z(), ph = z(), bi = new Float64Array(144), nm = v => { const t = v.reduce((a, b) => a + b, 0) || 1; return v.map(x => x / t); };
    l.forEach((n, i) => { h[pc[i]] += Math.min(D[i] / dm, 4); c[pc[i]]++; if (i === N - 1 || l[i + 1].a - n.b > 30) ph[pc[i]]++; if (i) bi[pc[i - 1] * 12 + pc[i]]++; }); la[pc[N - 1]] = 1; fi[pc[0]] = 1; const F = [nm(h), nm(c), la, fi, nm(ph)], B = nm(bi).map(x => x * 3), s = [];
    for (let t = 0; t < 12; t++) { let v = 0; for (let i = 0; i < 12; i++) { const a = (i + t) % 12; F.forEach((f, k) => { v += f[a] * KW[k * 12 + i]; }); for (let j = 0; j < 12; j++) v += B[a * 12 + (j + t) % 12] * KW[60 + i * 12 + j]; if (c[a]) v += .3 * KW[204 + i]; } s.push(v); }
    const mx = Math.max(...s), e = s.map(x => Math.exp(x - mx)), q = e.reduce((a, b) => a + b, 0), o = e.map((x, t) => ({ t, p: x / q })).sort((x, y) => y.p - x.p); return o;
  }
  /* which note each one was meant to be, if doh is t. A singer with no instrument is often a little sharp or flat and may drift, so 3 things are weighed together: how near the sung pitch is, how tunes usually move from one sol-fa note to the next, and a tuning that may wander slowly (o, in steps of 5 cents, 1 semitone either way) */
  function meant(l, t) {
    const G = 41, st = .05, N = l.length, F = [], C = l.map(x => [-2, -1, 0, 1, 2].map(k => Math.round(x.p) + k)), mod = x => ((x % 12) + 12) % 12, off = o => o * st - 1; let c = null;
    const e = (x, m, o) => { const d = (x.p - off(o) - m) / P.s; return Math.min(d * d / 2, 4) * Math.min(1, .35 + (x.b - x.a) / 40) + ([1, 3, 6, 8, 10].includes(mod(m - t)) ? P.chrom : 0); };
    for (let i = 0; i < N; i++) {
      const nx = new Float64Array(5 * G), fr = new Int16Array(5 * G); if (!i) { for (let k = 0; k < 5; k++) for (let o = 0; o < G; o++) nx[k * G + o] = e(l[0], C[0][k], o) + Math.max(0, Math.abs(off(o)) - .5) * 8; F.push(fr); c = nx; continue; }
      const pen = P.dr / Math.sqrt(Math.max(.3, (l[i].a - l[i - 1].a) * HOP)) * st * 4, best = [0, 1, 2, 3, 4].map(j => { const a = new Float64Array(G), w = new Int16Array(G); for (let o = 0; o < G; o++) { let b = 1e9; for (let y = Math.max(0, o - 3); y <= Math.min(G - 1, o + 3); y++) { const v = c[j * G + y] + Math.abs(o - y) * pen; if (v < b) { b = v; w[o] = j * G + y; } } a[o] = b; } return [a, w]; });
      for (let k = 0; k < 5; k++) { const go = C[i - 1].map(m => { const d = C[i][k] - m; return P.lm * (Math.abs(d) <= 12 ? LM[mod(m - t)][d + 12] / 10 : 7); }); for (let o = 0; o < G; o++) { let b = 1e9, w = 0; for (let j = 0; j < 5; j++) { const v = best[j][0][o] + go[j]; if (v < b) { b = v; w = best[j][1][o]; } } nx[k * G + o] = b + e(l[i], C[i][k], o); fr[k * G + o] = w; } } F.push(fr); c = nx;
    }
    let b = 0; for (let x = 1; x < 5 * G; x++) if (c[x] < c[b]) b = x; const cost = c[b], m = [], at = []; for (let i = N - 1; i >= 0; i--) { m[i] = C[i][Math.floor(b / G)]; at[i] = b % G; b = F[i][b]; } return { t, cost, m, drift: (at[N - 1] - at[0]) * 5 };
  }
  function name(l) {   /* writes m on each note. sure: right 93 times in 100 on 365 test tunes sung loosely. Not sure: the right doh is among t and alt 95 times in 100 */
    if (!l.length) return { key: { t: 0, sure: false, alt: [7, 5] }, drift: 0 }; semis(l); const r = home(l).slice(0, 4).map(k => { const x = meant(l, k.t); x.cost -= Math.log(k.p + 1e-4); return x; }).sort((a, b) => a.cost - b.cost); l.forEach((n, i) => { n.m = r[0].m[i]; });
    return { key: { t: r[0].t, sure: r[1].cost - r[0].cost > SURE, gap: r[1].cost - r[0].cost, alt: [r[1].t, r[2].t] }, drift: r[0].drift };
  }
  /* the same song when the singer says where doh is. Needs p, at and len on each note */
  function retune(l, t) { const x = l.map(n => ({ p: n.p === undefined ? n.m : n.p, a: Math.round(n.at / HOP), b: Math.round((n.at + n.len) / HOP) })), r = meant(x, t); l.forEach((n, i) => { n.m = r.m[i]; }); }
  function notes(tr) {
    const p = clean(tr), r = tr.r, l = stretch(p, r), { key, drift } = name(l);
    const heard = p.filter(Boolean).length, loud = [...r].sort((a, b) => a - b), ref = loud[Math.floor(loud.length * .9)] || 0, on = r.filter(x => x > ref * .25).length;
    return { key, drift: Math.round(drift), clear: on ? heard / on : 0, notes: l.map(n => ({ m: n.m, p: +n.p.toFixed(2), at: +(n.a * HOP).toFixed(2), len: +((n.b - n.a) * HOP).toFixed(2) })) };
  }
  /* lines, broken where the singer breathes */
  function lines(l) {
    const o = [[]]; l.forEach((n, i) => { const pv = l[i - 1], c = o[o.length - 1]; if (pv && c.length && (n.at - pv.at - pv.len > .4 || (c.length > 5 && n.at - pv.at - pv.len > .22) || c.length > 15)) o.push([]); o[o.length - 1].push(n); }); return o.filter(x => x.length);
  }
  const run = async (chs, sr, tick) => { const x = mono(chs, sr), t = await track(x, tick); return notes(t); };
  return { SR, HOP, mono, track, clean, home, name, retune, notes, lines, run };
})();
if (typeof module !== 'undefined') module.exports = Scribe;
