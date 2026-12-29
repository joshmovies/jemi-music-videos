/* Splits a song on the phone: voice, bass and the rest. No sound leaves the phone.
   The model is HTDemucs (Meta AI; Défossez, Rouard and others), MIT licence, in the small phone version exported by AudioWeb (huggingface.co/Andremi/audioweb-models). lib/split/THIRD_PARTY_NOTICES.txt has the licences.
   This file is the arithmetic around the model: sound to spectrum, spectrum back to sound, and joining the pieces. It also finds the chords (BTC model, MIT) and works out the parts. Tested by source/test_split.js */
'use strict';
const Split = (() => {
  const SR = 44100, LEN = 171990, N = 4096, HOP = 1024, LE = 168, BINS = 2048, PAD = HOP / 2 * 3, KIND = ['drums', 'bass', 'other', 'vocals', 'guitar', 'piano'];
  const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = .5 * (1 - Math.cos(2 * Math.PI * i / N));
  const cos = new Float64Array(N / 2), sin = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N); }
  const rev = new Uint16Array(N); for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 12; b++) r |= (i >> b & 1) << (11 - b); rev[i] = r; }
  function fft(re, im, back) { for (let i = 0; i < N; i++) { const j = rev[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } const g = back ? 1 : -1; for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, st = N / s; for (let i = 0; i < N; i += s) for (let k = 0, w = 0; k < h; k++, w += st) { const a = i + k, b = a + h, c = cos[w], d = g * sin[w], x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
  const re = new Float64Array(N), im = new Float64Array(N), SC = 1 / Math.sqrt(N);
  /* left and right go through 1 transform together, as the real and the imaginary part */
  function spectrum(mix) {   /* mix: [left LEN, right LEN]. out: [2, 2048, 168, 2] */
    const out = new Float32Array(2 * BINS * LE * 2), at = (c, i) => { i -= PAD; if (i < 0) i = -i; else if (i >= LEN) i = 2 * LEN - 2 - i; return i < 0 ? 0 : mix[c * LEN + i]; }, total = LE * HOP + 2 * PAD, ref = i => i < 0 ? -i : i >= total ? 2 * total - 2 - i : i;
    for (let t = 0; t < LE; t++) { const s = (t + 2) * HOP - N / 2; for (let i = 0; i < N; i++) { const q = ref(s + i); re[i] = at(0, q) * win[i]; im[i] = at(1, q) * win[i]; } fft(re, im, false);
      for (let k = 0; k < BINS; k++) { const m = (N - k) % N, a = re[k], b = im[k], c = re[m], d = im[m], o = 2 * (k * LE + t), R = 2 * BINS * LE; out[o] = (a + c) / 2 * SC; out[o + 1] = (b - d) / 2 * SC; out[R + o] = (b + d) / 2 * SC; out[R + o + 1] = (c - a) / 2 * SC; } }
    return out;
  }
  const norm = (() => { const total = (LE + 3) * HOP + N, w = new Float32Array(total); for (let t = 0; t < LE + 4; t++) for (let i = 0; i < N; i++) w[t * HOP + i] += win[i] * win[i]; return w; })();
  function sound(f, o) {   /* f: the model's spectrum, o: where [4, 2048, 168] of this part starts. out: [left LEN, right LEN] */
    const acc = new Float32Array(2 * norm.length), S = BINS * LE; for (let t = 0; t < LE; t++) { re.fill(0); im.fill(0); for (let k = 0; k < BINS; k++) { const p = o + k * LE + t, a = f[p], b = f[p + S], c = f[p + 2 * S], d = f[p + 3 * S], m = (N - k) % N; re[k] += a - d; im[k] += b + c; if (k) { re[m] += a + d; im[m] += c - b; } } fft(re, im, true); const s = (t + 2) * HOP; for (let i = 0; i < N; i++) { acc[s + i] += re[i] * win[i]; acc[norm.length + s + i] += im[i] * win[i]; } }
    const out = new Float32Array(2 * LEN), off = N / 2 + PAD; for (let c = 0; c < 2; c++) for (let i = 0; i < LEN; i++) out[c * LEN + i] = acc[c * norm.length + off + i] * SC / Math.max(1e-8, norm[off + i]); return out;
  }
  /* run(mix, spec) gives back { freq, time }. L, R: the song at 44.1 kHz. want: which parts. tick(0 to 1) */
  async function song(run, L, R, want, tick, stop) {
    const n = L.length, step = Math.floor(LEN * .85), out = {}, wt = new Float32Array(n), ramp = new Float32Array(LEN); want.forEach(k => { out[k] = [new Float32Array(n), new Float32Array(n)]; }); for (let i = 0; i < LEN; i++) ramp[i] = Math.min(i + 1, LEN - i) / (LEN / 2);
    let m = 0, v = 0; for (let i = 0; i < n; i++) m += (L[i] + R[i]) / 2; m /= n; for (let i = 0; i < n; i++) v += ((L[i] + R[i]) / 2 - m) ** 2; const sd = Math.sqrt(v / n) + 1e-8, parts = Math.max(1, Math.ceil((n - LEN) / step) + 1); let fit = null;
    for (let q = 0; q < parts; q++) {
      if (stop && stop()) return null; const a = q * step, mix = new Float32Array(2 * LEN); for (let i = 0; i < LEN && a + i < n; i++) { mix[i] = (L[a + i] - m) / sd; mix[LEN + i] = (R[a + i] - m) / sd; }
      const r = await run(mix, spectrum(mix));
      if (!q) { let e = 0, x = 0; const s = new Float32Array(2 * LEN); for (let j = 0; j < 6; j++) { const w = sound(r.freq, j * 4 * BINS * LE); for (let i = 0; i < 2 * LEN; i++) s[i] += w[i] + r.time[j * 2 * LEN + i]; } for (let i = 8000; i < 2 * LEN; i += 3) { e += (s[i] - mix[i]) ** 2; x += mix[i] ** 2; } fit = x ? e / x : 0; if (!(fit < .2)) { const z = new Error('sum'); z.fit = fit; throw z; } }   /* the parts must add up to the song again. If not, this phone's graphics chip gets the sums wrong */
      for (const k of want) { const j = KIND.indexOf(k), w = sound(r.freq, j * 4 * BINS * LE), o = out[k]; for (let i = 0; i < LEN && a + i < n; i++) { o[0][a + i] += (w[i] + r.time[j * 2 * LEN + i]) * ramp[i]; o[1][a + i] += (w[LEN + i] + r.time[j * 2 * LEN + LEN + i]) * ramp[i]; } }
      for (let i = 0; i < LEN && a + i < n; i++) wt[a + i] += ramp[i]; if (tick) await tick((q + 1) / parts);
    }
    for (const k of want) for (const c of out[k]) for (let i = 0; i < n; i++) c[i] = c[i] / wt[i] * sd; return { parts: out, fit };
  }
  /* ---- the quick way: Spleeter (Deezer; Hennequin and others, 2020), MIT, about 25 times faster than Demucs and a little less clean. It looks at the loudness of 11.9 s at a time and says how much of each spot is the voice.
     run(picture) gives back the voice's own loudness, the same shape: [2 channels, 1, 512 looks, 1024 pitches]. have(q) gives a piece that was already done, keep(q, mask) puts one away, so a stopped song can carry on. Out: how many pieces. apply() then makes the sound ---- */
  const QT = 512, QB = 1024;
  async function quick(run, L, R, { have, keep, tick }) {
    const g0 = L instanceof Int16Array ? 1 / 32768 : 1, n = L.length, O = N - HOP, P = Math.ceil(Math.ceil((n + O) / HOP) / QT), S2 = QT * QB, look = f => { const s = f * HOP - O; for (let i = 0; i < N; i++) { const k = s + i, on = k >= 0 && k < n; re[i] = on ? L[k] * win[i] * g0 : 0; im[i] = on ? R[k] * win[i] * g0 : 0; } fft(re, im, false); };
    for (let q = 0; q < P; q++) {
      if (!(have && await have(q))) {
        const x = new Float32Array(2 * S2); for (let t = 0; t < QT; t++) { look(q * QT + t); for (let k = 0; k < QB; k++) { const g = (N - k) % N, o = t * QB + k; x[o] = Math.hypot(re[k] + re[g], im[k] - im[g]) / 2; x[S2 + o] = Math.hypot(im[k] + im[g], re[g] - re[k]) / 2; } }
        const v = await run(x), m = new Uint8Array(2 * S2); for (let i = 0; i < m.length; i++) m[i] = Math.round(255 * Math.sqrt(Math.min(1, v[i] / (x[i] + 1e-9)))); await keep(q, m);
      } if (tick) await tick((q + 1) / P);
    }
    return P;
  }
  /* the second half of the quick way: the masks (1 at a time) back to sound. L and R are whole numbers (Int16Array), to save memory: they become the band, and the voice comes back */
  async function apply(L, R, P, mask, tick) {
    const n = L.length, O = N - HOP, S2 = QT * QB, vl = new Int16Array(n), vr = new Int16Array(n), ol = new Float32Array(N), or = new Float32Array(N), wt = new Float32Array(N), cap = x => x > 32767 ? 32767 : x < -32768 ? -32768 : Math.round(x); let done = 0;   /* ol, or, wt: the samples still being added up */
    const out = to => { for (; done < to && done < n; done++) { const j = done % N, w = Math.max(1e-6, wt[j]), a = ol[j] / w, b = or[j] / w; vl[done] = cap(a); vr[done] = cap(b); L[done] = cap(L[done] - a); R[done] = cap(R[done] - b); ol[j] = or[j] = wt[j] = 0; } };
    for (let q = 0; q < P; q++) { const m = await mask(q); if (!m) throw new Error('mask'); for (let t = 0; t < QT; t++) {
      const s = (q * QT + t) * HOP - O; if (s >= n) break; out(s);   /* everything before this look is finished */
      for (let i = 0; i < N; i++) { const k = s + i, on = k >= 0 && k < n; re[i] = on ? L[k] * win[i] : 0; im[i] = on ? R[k] * win[i] : 0; } fft(re, im, false);
      let ha = 0, hb = 0; for (let k = QB - 128; k < QB; k++) { ha += m[t * QB + k]; hb += m[S2 + t * QB + k]; } ha /= 128 * 255; hb /= 128 * 255;   /* above 11 kHz the model says nothing, so the highest part it did hear decides */
      for (let k = 0; k <= N / 2; k++) { const g = (N - k) % N, a = k < QB ? m[t * QB + k] / 255 : ha, b = k < QB ? m[S2 + t * QB + k] / 255 : hb, lr = (re[k] + re[g]) / 2 * a, li = (im[k] - im[g]) / 2 * a, rr = (im[k] + im[g]) / 2 * b, ri = (re[g] - re[k]) / 2 * b; re[k] = lr - ri; im[k] = li + rr; if (g !== k) { re[g] = lr + ri; im[g] = rr - li; } }
      fft(re, im, true); for (let i = 0; i < N; i++) { const k = s + i; if (k >= 0 && k < n) { const j = k % N; ol[j] += re[i] / N * win[i]; or[j] += im[i] / N * win[i]; wt[j] += win[i] * win[i]; } } } if (tick) await tick((q + 1) / P); }
    out(n); return [vl, vr];
  }
  /* only the low end, so the bass can be heard on its own */
  function low(x, sr, fc = 160) { let y = x; const w = 2 * Math.PI * fc / sr, al = Math.sin(w) / 1.414, c = Math.cos(w), a0 = 1 + al, b0 = (1 - c) / 2 / a0, b1 = (1 - c) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0; for (const dir of [1, -1, 1, -1]) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const o = new Float32Array(y.length); for (let j = 0; j < y.length; j++) { const i = dir > 0 ? j : y.length - 1 - j, v = b0 * y[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; } y = o; } return y; }
  /* ---- chords. The picture of the sound the BTC model was trained on: 144 pitches, 24 to the octave from C1, 10.8 looks a second, the same as librosa's cqt ---- */
  const CQ = { sr: 22050, hop: 2048, bins: 144, mean: -2.2279364109039306, std: 1.719106559064301, T: 108 };
  function half(L, R) { const g = L instanceof Int16Array ? 1 / 32768 : 1, n = L.length >> 1, o = new Float32Array(n), F = [.0024, -.0117, .0342, -.0836, .3076, .5, .3076, -.0836, .0342, -.0117, .0024]; for (let i = 0; i < n; i++) { let s = 0; for (let j = -5; j <= 5; j++) { const k = 2 * i + j; if (k >= 0 && k < L.length) s += (L[k] + R[k]) / 2 * F[j + 5]; } o[i] = s * g; } return o; }
  async function picture(x, tick) {
    const n = Math.floor(x.length / CQ.hop) + 1, out = new Float32Array(n * CQ.bins), a = 2 ** (2 / 24), Q = (a + 1) / (a - 1);
    for (let b = 0; b < CQ.bins; b++) { const f = 32.70319566257483 * 2 ** (b / 24), len = Q * CQ.sr / f, h = Math.floor(len / 2), W = 2 * h + 1, c = new Float32Array(W), s = new Float32Array(W); let sum = 0; for (let i = 0; i < W; i++) { const w = .5 + .5 * Math.cos(2 * Math.PI * (i - h) / len), p = 2 * Math.PI * f * (i - h) / CQ.sr; c[i] = w * Math.cos(p); s[i] = w * Math.sin(p); sum += w; } const g = Math.sqrt(len) / sum;
      for (let t = 0; t < n; t++) { const o = t * CQ.hop - h; let r = 0, q = 0; for (let i = Math.max(0, -o), e = Math.min(W, x.length - o); i < e; i++) { const v = x[o + i]; r += v * c[i]; q += v * s[i]; } out[t * CQ.bins + b] = Math.hypot(r, q) * g; } if (tick && b % 12 === 0) await tick(b / CQ.bins); }
    return { n, out };
  }
  /* run(feature, pieces) gives the 25 scores for each look: C, C minor, C sharp, ... B minor, none. Out: [{ at, len, r: 0 to 11, min }] */
  async function chords(run, x, tick) {
    const { n, out } = await picture(x, tick), P = Math.ceil(n / CQ.T), f = new Float32Array(P * CQ.T * CQ.bins).fill((Math.log(1e-6) - CQ.mean) / CQ.std); for (let i = 0; i < n * CQ.bins; i++) f[i] = (Math.log(out[i] + 1e-6) - CQ.mean) / CQ.std;
    const y = await run(f, P), K = 25, pen = 4, from = []; let c = new Float64Array(K);   /* a chord stays until there is a good reason to change */
    for (let t = 0; t < n; t++) { let mx = -1e9, s = 0; for (let k = 0; k < K; k++) mx = Math.max(mx, y[t * K + k]); for (let k = 0; k < K; k++) s += Math.exp(y[t * K + k] - mx); let b = 0; for (let k = 1; k < K; k++) if (c[k] > c[b]) b = k; const nx = new Float64Array(K), fr = new Uint8Array(K); for (let k = 0; k < K; k++) { const go = c[b] - pen; fr[k] = c[k] >= go ? k : b; nx[k] = Math.max(c[k], go) + y[t * K + k] - mx - Math.log(s); } from.push(fr); c = nx; }
    let k = 0; for (let j = 1; j < K; j++) if (c[j] > c[k]) k = j; const path = new Array(n); for (let t = n - 1; t >= 0; t--) { path[t] = k; k = from[t][k]; } const o = [], u = CQ.hop / CQ.sr; for (let t = 0; t < n; t++) { const l = o[o.length - 1]; if (l && l.k === path[t]) l.len += u; else o.push({ k: path[t], at: t * u, len: u }); }
    return o.filter(q => q.k < 24 && q.len > .4).map(q => ({ at: +q.at.toFixed(2), len: +q.len.toFixed(2), r: q.k >> 1, min: q.k & 1 }));
  }
  /* doh for the whole song: what the singer's notes say, unless the chords clearly say something else */
  const inKey = (c, t) => { const d = ((c.r - t) % 12 + 12) % 12; return c.min ? [2, 4, 9].includes(d) : [0, 5, 7].includes(d); };
  function home(t0, ch) { const all = ch.reduce((s, c) => s + c.len, 0); if (all < 8) return t0; const sc = t => ch.reduce((s, c) => s + (inKey(c, t) ? c.len * (((c.r - t + 12) % 12) === 0 && !c.min ? 1.15 : 1) : 0), 0) / all; let b = t0; for (let t = 0; t < 12; t++) if (sc(t) > sc(b)) b = t; return sc(b) > sc(t0) + .12 ? b : t0; }
  /* a part above or below the tune, from the chord under each note. A suggestion: it is worked out, not heard */
  function part(lead, ch, t, dir) {
    const scale = [0, 2, 4, 5, 7, 9, 11].map(s => (s + t) % 12); let was = null;
    return lead.map(n => { const mid = n.at + n.len / 2, c = ch.find(q => mid >= q.at && mid < q.at + q.len), tone = c ? [0, c.min ? 3 : 4, 7].map(s => (s + c.r) % 12) : scale, pc = m => ((m % 12) + 12) % 12, can = [];
      for (let k = 3; k <= 9; k++) { const m = n.m + dir * k; if (tone.includes(pc(m))) can.push([m, k]); } if (!can.length) for (let k = 3; k <= 5; k++) if (scale.includes(pc(n.m + dir * k))) can.push([n.m + dir * k, k]);
      const cost = ([m, k]) => (k > 5 ? k - 5 : 0) + (was === null ? 0 : Math.abs(m - was) * .5); const m = can.sort((a, b) => cost(a) - cost(b))[0]; was = m ? m[0] : n.m + dir * 4; return { m: was, at: n.at, len: n.len }; });
  }
  /* sound to a WAV file. down: keep 1 sample in 2 and 1 channel, for storing */
function wav(l, r, down) { const st = down ? 2 : 1, ch = down ? 1 : 2, n = Math.floor(l.length / st), v = new DataView(new ArrayBuffer(44 + n * ch * 2)), w = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0))), rate = SR / st; let top = 1; const whole = l instanceof Int16Array; if (!whole) for (let i = 0; i < l.length; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); w(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * ch * 2, true); const s = whole ? 1 : 32000 / top;
    for (let i = 0, p = 44; i < n; i++) { if (down) { const k = 2 * i, a = (l[k] + r[k]) / 2, b = k + 1 < l.length ? (l[k + 1] + r[k + 1]) / 2 : a, c = k ? (l[k - 1] + r[k - 1]) / 2 : a; v.setInt16(p, (a / 2 + b / 4 + c / 4) * s, true); p += 2; } else { v.setInt16(p, l[i] * s, true); v.setInt16(p + 2, r[i] * s, true); p += 4; } } return new Blob([v], { type: 'audio/wav' }); }
  return { SR, LEN, KIND, spectrum, sound, song, quick, apply, low, wav, half, picture, chords, home, inKey, part };
})();
if (typeof module !== 'undefined') module.exports = Split;
if (typeof globalThis !== 'undefined') globalThis.Split = Split;
