/* Reads a backing track: its key and its tuning. Works on the phone; the track is never sent anywhere. */
'use strict';
const Track = (() => {
  const N = 8192, MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];   /* Krumhansl and Kessler, 1982 */
  const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
  function fft(re, im) {
    const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let s = 2; s <= n; s <<= 1) { const a = -2 * Math.PI / s, cr = Math.cos(a), ci = Math.sin(a), h = s >> 1; for (let i = 0; i < n; i += s) { let wr = 1, wi = 0; for (let k = i; k < i + h; k++) { const xr = re[k + h] * wr - im[k + h] * wi, xi = re[k + h] * wi + im[k + h] * wr; re[k + h] = re[k] - xr; im[k + h] = im[k] - xi; re[k] += xr; im[k] += xi; const t = wr * cr - wi * ci; wi = wr * ci + wi * cr; wr = t; } } }
  }
  const corr = (a, b) => { const m = x => x.reduce((p, q) => p + q, 0) / 12, ma = m(a), mb = m(b); let n = 0, p = 0, q = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); p += (a[i] - ma) ** 2; q += (b[i] - mb) ** 2; } return p && q ? n / Math.sqrt(p * q) : 0; };
  /* d: samples, sr: rate. 40 short looks spread over the track */
  function read(d, sr) {
    if (sr > 30000) { const h = new Float32Array(d.length >> 1); for (let i = 0; i < h.length; i++) h[i] = (d[2 * i] + d[2 * i + 1]) / 2; d = h; sr /= 2; }   /* half the rate, so each look is long enough to tell low notes apart */
    const ch = new Array(12).fill(0), looks = Math.min(40, Math.floor(d.length / N)); let sx = 0, sy = 0; if (looks < 4) return null;
    const peaks = [];
    for (let k = 0; k < looks; k++) {
      const o = Math.floor(k * (d.length - N) / Math.max(1, looks - 1)), re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = d[o + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N)); fft(re, im);
      const mag = new Float64Array(N / 2); let top = 0; for (let i = 0; i < N / 2; i++) { mag[i] = Math.hypot(re[i], im[i]); if (i * sr / N < 2100) top = Math.max(top, mag[i]); } if (top < 1e-3) continue;
      for (let i = Math.max(2, Math.floor(110 * N / sr)); i * sr / N < 2100; i++) if (mag[i] > mag[i - 1] && mag[i] >= mag[i + 1] && mag[i] > top * .06) { const a = Math.log(mag[i - 1] + 1e-12), b = Math.log(mag[i]), c = Math.log(mag[i + 1] + 1e-12), f = (i + (a - c) / (2 * (a - 2 * b + c))) * sr / N, m = 69 + 12 * Math.log2(f / 440), w = Math.sqrt(mag[i] / top); peaks.push([m, w]); if (f > 220) { sx += w * Math.cos(2 * Math.PI * m); sy += w * Math.sin(2 * Math.PI * m); } }
    }
    if (peaks.length < 20) return null; const off = Math.atan2(sy, sx) / (2 * Math.PI); peaks.forEach(([m, w]) => { ch[((Math.round(m - off) % 12) + 12) % 12] += w; });
    const all = []; for (let t = 0; t < 12; t++) for (const [mode, P] of [['major', MAJ], ['minor', MIN]]) all.push({ t, mode, r: corr(ch, P.map((_, i) => P[((i - t) % 12 + 12) % 12])) }); all.sort((a, b) => b.r - a.r);
    const rel = (a, b) => SCALE[a.mode].map(x => (x + a.t) % 12).sort().join() === SCALE[b.mode].map(x => (x + b.t) % 12).sort().join(), other = all.slice(1).find(x => !rel(all[0], x));
    return { t: all[0].t, mode: all[0].mode, sure: all[0].r > .6 && all[0].r - other.r > .02, off: off * 100 };   /* a major key and its relative minor share the same notes, so mixing those two up does no harm */
  }
  /* held: notes the singer held, [pitch, seconds]. How far they sat from the track, and how many belong to its key */
  function fit(k, held) {
    if (!k || held.length < 4) return null; const all = held.reduce((n, h) => n + h[1], 0); let sx = 0, sy = 0; held.forEach(([m, l]) => { const a = 2 * Math.PI * (m - k.off / 100); sx += l * Math.cos(a); sy += l * Math.sin(a); });
    const lean = Math.atan2(sy, sx) / (2 * Math.PI) * 100, tight = Math.hypot(sx, sy) / all, inn = held.filter(([m]) => SCALE[k.mode].includes(((Math.round(m - (k.off + lean) / 100) - k.t) % 12 + 12) % 12)).reduce((n, h) => n + h[1], 0) / all;
    return { lean: tight > .5 ? Math.round(lean) : null, inKey: k.sure ? inn : null };
  }
  return { read, fit, SCALE };
})();
if (typeof module !== 'undefined') module.exports = Track;
