/* MusicMentor's closer listening (version 5.0): loudness, how notes start, tone, registers, vowels, diction, runs, a song against its own tune, and whether a band is playing.
   Everything here works on one recording AFTER it is made, on the singer's phone. No audio leaves it.
   Input: x = Float32Array of samples, sr = samples a second. Scribe.mono() brings any recording to 1 channel at 16 kHz first.

   What we lean on, so a later change keeps the reasons:
   - Loudness: a trained singer's dynamic range on one note is about 20 to 30 dB (Sundberg, The Science of the Singing Voice, 1987; Titze, Principles of Voice Production, 2000). The messa di voce
     (soft, loud, soft on one note) is the standard drill for it (Garcia, Hints on Singing, 1894; Titze 2000). Pitch should not move with loudness: going sharp when loud and flat when soft is the usual fault.
   - Onsets: breathy (air before the tone), balanced (air and tone together) and glottal or hard (the folds closed first, then burst open) (Garcia; Miller, The Structure of Singing, 1986; Titze 2000).
     Measured here as air heard before the pitch starts, and how fast the sound climbs to its full level.
   - Tone: breathiness shows as a weak cepstral peak (CPP; Hillenbrand 1994, Maryn 2009) and a strong first harmonic against the second (H1-H2; Klatt and Klatt 1990, Hanson 1997).
     A pressed or tight voice shows the opposite: a small H1-H2 and strong upper harmonics (Sundberg 1987). Nasality lowers the first formant peak against a low nasal peak near 250 Hz (A1-P0; Chen 1997).
     "Thin" here means very little energy below 1 kHz against the rest. These are BETA: advice only, never part of a score, until real singers have tested them.
   - Registers: a register change shows as a jump in pitch or a sudden change in loudness and in H1-H2 on a slow slide (Titze 2000; Miller 1986). BETA.
   - Vowels: the first 2 formants, F1 and F2, found from linear prediction (LPC), compared with Hillenbrand et al. 1995 after each singer's own vowels are scaled to each other (Lobanov 1971),
     so a man, a woman and a child are judged alike. Above about 350 Hz (F4 and up) formants can't be measured well from a voice, so a high note is not judged. BETA.
   - Diction: each syllable is a rise in loudness after a dip. Clear consonants make deep dips (Fant 1960; Titze 2000). BETA.
   - Runs: each note of a run needs a short steady stretch at its own pitch, or the run sounds smeared (Riggs, Speech Level Singing; Miller 1986). Tested with Scribe, which writes the notes down. */
'use strict';
const Vocal = (() => {
  const SR = 16000, HOP = 160;   /* 10 ms */
  const V = typeof Voice !== 'undefined' ? Voice : require('./voice.js');
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0, sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
  const med = a => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y), i = b.length >> 1; return b.length % 2 ? b[i] : (b[i - 1] + b[i]) / 2; };
  const pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.max(0, Math.floor(p * b.length)))] : NaN; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), db = v => 20 * Math.log10(Math.max(v, 1e-9)), grade = (v, good, bad) => 100 * clamp((bad - v) / (bad - good), 0, 1);

  /* ---- the basics: loudness and pitch every 10 ms ---- */
  function frames(x) {
    const L = 1300, n = Math.max(0, Math.floor((x.length - L) / HOP)), f = new Float32Array(n), r = new Float32Array(n), c = new Float32Array(n), b = new Float32Array(L);
    for (let i = 0; i < n; i++) { const o = i * HOP; let e = 0; for (let j = 0; j < 400; j++) e += x[o + j] * x[o + j]; r[i] = Math.sqrt(e / 400); for (let j = 0; j < L; j++) b[j] = x[o + j]; const p = V.pitch(b, SR); f[i] = p.f || 0; c[i] = p.clarity || 0; }
    return { f, r, c, t: i => i * HOP / SR };
  }
  /* the frames that are singing: loud enough and with a pitch */
  const loudRef = r => pct(Array.from(r), .95) || 1e-6;
  const sung = (F, floor = .08) => { const ref = loudRef(F.r); return Array.from(F.f, (f, i) => f > 0 && F.r[i] > ref * floor); };

  /* ---- a small FFT ---- */
  function fft(re, im) {
    const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], k = i + j + len / 2, vr = re[k] * cr - im[k] * ci, vi = re[k] * ci + im[k] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[k] = ur - vr; im[k] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  }
  /* the magnitude spectrum in dB of N samples from o, with a Hann window */
  function spectrum(x, o, N) {
    const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N && o + i < x.length; i++) re[i] = x[o + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (N - 1))); fft(re, im);
    const m = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) m[i] = 10 * Math.log10(re[i] * re[i] + im[i] * im[i] + 1e-12); return m;
  }
  const peakNear = (m, hz, w, N) => { const a = Math.max(1, Math.round((hz * (1 - w)) * N / SR)), b = Math.min(m.length - 1, Math.round((hz * (1 + w)) * N / SR)); let v = -1e9; for (let i = a; i <= b; i++) v = Math.max(v, m[i]); return v; };
  const band = (m, lo, hi, N) => { let s = 0; for (let i = Math.round(lo * N / SR); i < Math.min(m.length, Math.round(hi * N / SR)); i++) s += Math.pow(10, m[i] / 10); return 10 * Math.log10(s + 1e-12); };

  /* ---- 1. dynamics ---- */
  /* the loudness line of a take, in dB below its loudest moment, smoothed over 100 ms */
  function loudness(F) {
    const s = sung(F, .02), top = db(loudRef(F.r)), d = Array.from(F.r, (v, i) => s[i] ? db(v) - top : null), o = d.map((v, i) => { if (v === null) return null; const w = d.slice(Math.max(0, i - 5), i + 6).filter(q => q !== null); return mean(w); });
    return o;
  }
  /* a swell (messa di voce): soft, loud, soft on one note. Gives the range used, how well it followed the shape, and how far the pitch moved with the loudness */
  function swell(x) {
    const F = frames(x), L = loudness(F), on = L.map((v, i) => v !== null ? i : -1).filter(i => i >= 0); if (on.length < 150) return { ok: false };
    const a = on[0], b = on[on.length - 1], len = b - a, cut = Math.round(len * .06), use = on.filter(i => i >= a + cut && i <= b - cut), v = use.map(i => L[i]);
    const lo1 = pct(v.slice(0, Math.floor(v.length / 4)), .3), lo2 = pct(v.slice(-Math.floor(v.length / 4)), .3), hiAt = use[v.indexOf(Math.max(...v))], hi = pct(v, .95), range = hi - Math.max(lo1, lo2);
    /* the shape: up to the middle third, then down. Correlation with a tent */
    const tent = use.map(i => 1 - Math.abs((i - a) / len - .5) * 2), mt = mean(tent), mv = mean(v); let sxy = 0, sxx = 0, syy = 0; tent.forEach((q, k) => { sxy += (q - mt) * (v[k] - mv); sxx += (q - mt) ** 2; syy += (v[k] - mv) ** 2; }); const shape = sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
    /* smooth or in steps: the biggest jump in 100 ms */
    let jump = 0; for (let k = 10; k < v.length; k++) jump = Math.max(jump, Math.abs(v[k] - v[k - 10]));
    /* pitch against loudness: cents a dB */
    const p = use.filter(i => F.f[i]).map(i => ({ c: 1200 * Math.log2(F.f[i] / 440), d: L[i] })), pc = mean(p.map(q => q.c)), pd = mean(p.map(q => q.d)); let cx = 0, cxx = 0; p.forEach(q => { cx += (q.d - pd) * (q.c - pc); cxx += (q.d - pd) ** 2; }); const perDb = cxx ? cx / cxx : 0, drift = perDb * range;
    const peakAt = (hiAt - a) / len;
    const sRange = grade(-range, -18, -4), sShape = 100 * clamp((shape - .2) / .6, 0, 1), sSmooth = grade(jump, 6, 16), sPitch = grade(Math.abs(drift), 25, 90);
    let score = Math.round(.4 * sRange + .25 * sShape + .15 * sSmooth + .2 * sPitch); if (range < 8) score = Math.min(score, 25);   /* no swell, no pass: the other parts mean little without it */
    let fix = '', drill = '';
    if (range < 8) { fix = `You only used ${range.toFixed(0)} dB between your softest and loudest. A trained singer uses 20 or more on one note.`; drill = 'Start as softly as you can while the note still rings. Grow over 4 slow counts, then shrink over 4. Keep the same note.'; }
    else if (Math.abs(drift) > 45) { fix = drift > 0 ? `You went about ${Math.round(drift)} cents sharp as you got louder.` : `You went about ${Math.round(-drift)} cents flat as you got softer.`; drill = drift > 0 ? 'Get louder with more breath, not more push from the throat. Keep the note in the same place as it grows.' : 'Keep the air moving when you go soft. Soft is less sound, not less support.'; }
    else if (shape < .4 || peakAt < .25 || peakAt > .75) { fix = 'The swell did not grow and shrink evenly. The loudest point should sit in the middle.'; drill = 'Count to 4 in your head as you grow and 4 as you shrink, and hold the loudest point on the middle beat.'; }
    else if (jump > 12) { fix = 'Your loudness changed in jumps, not smoothly.'; drill = 'Do it slower. Think of a dimmer switch, not a light switch.'; }
    else drill = 'Now try it on a higher note, still in the comfortable part of your range.';
    return { ok: true, score, range: +range.toFixed(1), shape: +shape.toFixed(2), jump: +jump.toFixed(1), drift: Math.round(drift), peakAt: +peakAt.toFixed(2), parts: { range: Math.round(sRange), shape: Math.round(sShape), smooth: Math.round(sSmooth), pitch: Math.round(sPitch) }, fix, drill, line: L.slice(a, b + 1).filter((_, k) => k % 5 === 0).map(q => q === null ? null : +q.toFixed(1)) };
  }
  /* the loudness a take used, for any take: quiet, varied or flat. A comment only */
  function dynamicsNote(x) {
    const F = frames(x), L = loudness(F).filter(v => v !== null); if (L.length < 100) return '';
    const r = pct(L, .95) - pct(L, .1);
    return r < 5 ? 'Your loudness hardly changed in this take. Music breathes when it gets louder and softer, so try a swell on your longest note.' : '';
  }

  /* ---- 2. onsets ---- */
  /* every note start in a take: kind = breathy, balanced or hard, with the numbers that decided it */
  function onsets(x0) {
    const pad = Math.round(.25 * SR), x = new Float32Array(x0.length + pad); x.set(x0, pad);   /* room before a note that starts at once */
    const F = frames(x), ref = loudRef(F.r), s = sung(F, .1), out = [];
    /* the level every 2 ms */
    const E = new Float32Array(Math.floor(x.length / 32)); for (let k = 0; k < E.length; k++) { let q = 0; for (let j = 0; j < 32; j++) q += x[k * 32 + j] * x[k * 32 + j]; E[k] = Math.sqrt(q / 32); }
    for (let i = 3; i < s.length - 20; i++) {
      if (!s[i] || s[i - 1] || s[i - 2] || s[i - 3]) continue; if (s.slice(i, i + 15).filter(Boolean).length < 12) continue;
      const k0 = Math.round(i * HOP / 32), steady = med(Array.from(E.slice(k0 + 50, k0 + 150))); if (!(steady > ref * .1)) continue;
      /* look back up to 400 ms for where sound began: the first 2 ms step above 5% of the note, after a quiet stretch */
      let st = k0; for (let k = k0; k > Math.max(0, k0 - 200); k--) { if (E[k] > steady * .05) st = k; else if (k < st - 10) break; }
      const t10 = (() => { for (let k = st; k < k0 + 100; k++) if (E[k] > steady * .1) return k; return st; })(), t90 = (() => { for (let k = t10; k < k0 + 150; k++) if (E[k] > steady * .9) return k; return k0 + 150; })();
      const rise = (t90 - t10) * 2, over = Math.max(...E.slice(t10, t10 + 20)) / steady;
      /* air: sound with no pitch before the note, long and quiet. A hard start can also show no pitch for its first crackle, but that is short */
      const airMs = Math.max(0, (k0 - st) * 2 - 20), loudAir = Math.max(0, ...E.slice(st, Math.max(st + 1, k0 - 5))) / steady;
      const kind = airMs >= 60 && loudAir < .6 ? 'breathy' : (rise <= 16 && over > 1.15) || rise <= 6 ? 'hard' : 'balanced';
      out.push({ t: +((i * HOP - pad) / SR).toFixed(2), kind, air: airMs, rise, over: +over.toFixed(2) });
      i += 15;
    }
    return out;
  }
  function onsetReport(x, want = 5) {
    const l = onsets(x); if (!l.length) return { ok: false };
    const n = k => l.filter(o => o.kind === k).length, good = n('balanced'), score = Math.round(100 * good / Math.max(l.length, Math.min(want, 5)));
    const worst = n('breathy') >= n('hard') ? 'breathy' : 'hard';
    const fix = good === l.length ? '' : worst === 'breathy' ? `${n('breathy')} of your ${l.length} starts let air out before the note. That wastes breath and makes the start fuzzy.` : `${n('hard')} of your ${l.length} starts were hard: a little click as the note began. Done often, it is rough on your vocal folds.`;
    const drill = good === l.length ? 'Clean every time. Now try it on "ee" and on "oo".' : worst === 'breathy' ? 'Think "uh-oh" without the h. Start the tone the moment the air moves, not after it.' : 'Put a tiny "h" in front, as in "hah", then make the h smaller each time until only a clean start is left.';
    return { ok: true, score, list: l, good, breathy: n('breathy'), hard: n('hard'), fix, drill };
  }

  /* ---- 5. tone (BETA) ---- */
  /* measured on the steady middle of each held note. H1-H2 in dB, CPP in dB, alpha = energy above 1 kHz against below, in dB, A1-P0 in dB */
  function toneOf(x) {
    const F = frames(x), s = sung(F, .2), N = 2048, rows = [];
    for (let i = 0; i + 13 < s.length; i += 3) {
      if (!s.slice(i, i + 13).every(Boolean)) continue; const f = med(Array.from(F.f.slice(i, i + 13))); if (Math.abs(1200 * Math.log2(F.f[i + 12] / F.f[i])) > 150) continue;
      const m = spectrum(x, i * HOP, N), h1 = peakNear(m, f, .08, N), h2 = peakNear(m, 2 * f, .06, N), lo = band(m, 50, 1000, N), hi = band(m, 1000, 5000, N);
      /* cepstral peak prominence on the same frame */
      /* the cepstrum: the spectrum of the log spectrum. Quefrency q of this half-length transform is 2q samples, so a voice at f Hz peaks near q = SR / f / 2 */
      const re = Float64Array.from(m), im = new Float64Array(N / 2); fft(re, im); const cep = Array.from(re, (v, k) => Math.hypot(v, im[k]) / (N / 2));
      const qMin = Math.floor(SR / 1000 / 2), qMax = Math.min(cep.length / 2 - 1, Math.ceil(SR / 60 / 2)), want = SR / f / 2; let pk = 0, pq = qMin;
      for (let q = Math.max(qMin, Math.floor(want * .8)); q <= Math.min(qMax, Math.ceil(want * 1.2)); q++) if (cep[q] > pk) { pk = cep[q]; pq = q; }
      let sx = 0, sy = 0, sxx = 0, sxy = 0, k = 0; for (let q = qMin; q <= qMax; q++) { const y = db(cep[q]); sx += q; sy += y; sxx += q * q; sxy += q * y; k++; } const b1 = (k * sxy - sx * sy) / (k * sxx - sx * sx), b0 = (sy - b1 * sx) / k, cpp = db(pk) - (b0 + b1 * pq);
      /* A1-P0 on "ah": the strongest harmonic in 500 to 1100 Hz against the strongest in 180 to 330 Hz */
      const a1 = peakNear(m, 800, .38, N), p0 = peakNear(m, 255, .3, N);
      rows.push({ f, h12: h1 - h2, cpp, alpha: hi - lo, a1p0: a1 - p0 });
    }
    if (rows.length < 4) return { ok: false };
    const M = k => med(rows.map(r => r[k]));
    return { ok: true, n: rows.length, f0: Math.round(M('f')), h12: +M('h12').toFixed(1), cpp: +M('cpp').toFixed(1), alpha: +M('alpha').toFixed(1), a1p0: +M('a1p0').toFixed(1) };
  }
  /* LIMITS for the tone words. CPP falls as the voice gets airier (Maryn 2009) and also falls as the pitch rises, so the line depends on the pitch.
     Set from VocalSet: clear "ah", "eh", "oh", "oo", "ee" below 400 Hz gave 14.4 to 22.3 dB, the real breathy takes gave 13.3 and 13.8 dB after mp3, as a phone recording is.
     That gap is about 1 dB, so only "breathy" is shown, as Beta advice. Tight, nasal and thin have no labelled recordings to set them, so they are worked out but not shown (TONE_SHOW in lab.js). */
  const TONE = { breathyLow: 14, breathyHigh: 11.5, tightH12: -6, tightAlpha: -4, nasal: 2 };
  function tone(x) {
    const t = toneOf(x); if (!t.ok) return t; const say = [];
    const breathy = t.cpp < (t.f0 < 400 ? TONE.breathyLow : TONE.breathyHigh), tight = !breathy && t.h12 < TONE.tightH12 && t.alpha > TONE.tightAlpha, nasal = t.f0 < 500 && t.a1p0 < TONE.nasal, thin = false;
    if (breathy) say.push(['breathy', 'Your tone sounded breathy: more air than tone.', 'Hum on "mm" until your lips buzz, then open to "ah" and keep that buzz in the sound.']);
    if (tight) say.push(['tight', 'Your tone sounded pressed, as if your throat was squeezing.', 'Sigh the note out on a yawn, with a loose jaw, then sing it with the same open feeling.']);
    if (nasal) say.push(['nasal', 'Your tone may be nasal: some of the sound went through your nose.', 'Pinch your nose and sing "ah". If the sound changes a lot, lift the back of your mouth, as at the start of a yawn.']);
    if (thin) say.push(['thin', 'Your tone sounded thin, with little body.', 'Sing on "aw" with a relaxed, slightly lower larynx, and feel the sound in your chest.']);
    return { ...t, beta: true, say: say.map(([id, h, d]) => ({ id, h, d })), clear: !say.length };
  }

  /* ---- 6. registers (BETA) ---- */
  /* a slow slide from low to high and back. Finds a crack (a jump in pitch) or a bump (a sudden change in loudness or colour) and the note where it happened */
  function registers(x) {
    const F = frames(x), s = sung(F, .06), idx = s.map((v, i) => v ? i : -1).filter(i => i >= 0); if (idx.length < 150) return { ok: false };
    const m0 = Array.from(F.f, f => f ? V.midi(f) : null), m = m0.map((v, i) => { if (v === null) return null; const w = m0.slice(Math.max(0, i - 2), i + 3).filter(q => q !== null); return w.length >= 3 ? med(w) : v; }), lo = Math.min(...idx.map(i => m[i])), hi = Math.max(...idx.map(i => m[i])), span = hi - lo;
    const events = [];
    for (let k = 1; k < idx.length; k++) {
      const i = idx[k], j = idx[k - 1]; if (i - j > 4) continue; const step = m[i] - m[j];
      if (Math.abs(step) > 1.4 && Math.abs(step) < 10) { const back = m[Math.min(F.f.length - 1, i + 8)] || m[i]; if (Math.abs(back - m[j]) > 1) events.push({ t: i * HOP / SR, kind: 'crack', at: m[j], size: step }); }
    }
    /* loudness bumps: a fall of 6 dB or more in 60 ms while the pitch keeps moving, not at the ends */
    const L = loudness(F); for (let k = 6; k < idx.length - 6; k++) { const i = idx[k]; if (L[i] === null || L[i - 6] === null) continue; if (L[i - 6] - L[i] > 6 && i > idx[0] + 30 && i < idx[idx.length - 1] - 30) { events.push({ t: i * HOP / SR, kind: 'bump', at: m[i], size: L[i] - L[i - 6] }); k += 20; } }
    const ev = events.sort((a, b) => a.t - b.t).filter((e, k, a) => !k || e.t - a[k - 1].t > .25);
    const name = n => V.noteName(n), cr = ev.filter(e => e.kind === 'crack');
    const h = !ev.length ? `Smooth from ${name(lo)} to ${name(hi)}. No crack and no bump.` : cr.length ? `Your voice cracked near ${name(cr[0].at)}${cr.length > 1 ? `, ${cr.length} times in all` : ''}.` : `Your sound changed with a bump near ${name(ev[0].at)}.`;
    const d = !ev.length ? (span < 10 ? 'Slide a little higher next time, still without pushing.' : 'That passage between chest and head voice is under control. Keep it light as you go higher.') : 'That is your break, where chest voice hands over to head voice. Slide through it on "ng" or a lip trill, softer and slower, and let the sound get lighter before you reach it.';
    return { ok: true, beta: true, lo: Math.round(lo), hi: Math.round(hi), events: ev.map(e => ({ t: +e.t.toFixed(2), kind: e.kind, note: name(e.at) })), h, d, score: ev.length ? Math.max(20, 80 - 25 * cr.length - 10 * (ev.length - cr.length)) : 90 };
  }

  /* ---- 7. vowels (BETA) ---- */
  /* F1 and F2 by linear prediction on one 40 ms frame */
  function lpc(x, o, n, order) {
    const w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = (x[o + i] - .97 * (x[o + i - 1] || 0)) * (.54 - .46 * Math.cos(2 * Math.PI * i / (n - 1)));
    const r = new Float64Array(order + 1); for (let k = 0; k <= order; k++) { let s = 0; for (let i = k; i < n; i++) s += w[i] * w[i - k]; r[k] = s; } r[0] *= 1.0001; if (!r[0]) return null;
    const a = new Float64Array(order + 1); a[0] = 1; let e = r[0];
    for (let i = 1; i <= order; i++) { let acc = r[i]; for (let j = 1; j < i; j++) acc += a[j] * r[i - j]; const k = -acc / e, b = a.slice(); for (let j = 1; j < i; j++) a[j] = b[j] + k * b[i - j]; a[i] = k; e *= 1 - k * k; if (e <= 0) return null; }
    return a;
  }
  /* the roots of the LPC polynomial (Durand-Kerner). Each root close to the unit circle is a resonance: its angle gives the frequency, its distance the bandwidth */
  function roots(a) {
    const n = a.length - 1, re = [], im = []; for (let k = 0; k < n; k++) { const t = 2 * Math.PI * k / n + .4; re.push(.9 * Math.cos(t)); im.push(.9 * Math.sin(t)); }
    for (let it = 0; it < 500; it++) {
      let moved = 0;
      for (let k = 0; k < n; k++) {
        /* Horner: p(z) = z^n + a1 z^(n-1) + ... + an */
        let hr = 1, hi = 0; for (let j = 1; j <= n; j++) { const r = hr * re[k] - hi * im[k] + a[j], q = hr * im[k] + hi * re[k]; hr = r; hi = q; }
        let dr = 1, di = 0; for (let j = 0; j < n; j++) { if (j === k) continue; const xr = re[k] - re[j], xi = im[k] - im[j], r = dr * xr - di * xi, q = dr * xi + di * xr; dr = r; di = q; }
        const m = dr * dr + di * di || 1e-30, qr = (hr * dr + hi * di) / m, qi = (hi * dr - hr * di) / m; re[k] -= qr; im[k] -= qi; moved = Math.max(moved, Math.abs(qr) + Math.abs(qi));
      }
      if (moved < 1e-10) break;
    }
    return re.map((r, k) => [r, im[k]]);
  }
  function formants(x, o, f0) {
    const n = 640, a = lpc(x, o, n, 18); if (!a) return null;
    const fs = roots(a).filter(([r, i]) => i > 0).map(([r, i]) => ({ f: Math.atan2(i, r) * SR / (2 * Math.PI), bw: -Math.log(Math.hypot(r, i)) * SR / Math.PI }))
      .filter(q => q.f > Math.max(180, f0 * .85) && q.f < 4200 && q.bw < 500).sort((p, q) => p.f - q.f).map(q => q.f);
    return fs.length >= 2 ? [fs[0], fs[1]] : null;
  }
  /* Hillenbrand et al. 1995, women's averages; scaled per singer, so the men's set gives the same answers */
  const VOW = { ah: [936, 1551], eh: [731, 2058], ee: [437, 2761], oh: [555, 1035], oo: [459, 1105] };
  const bark = f => 26.81 * f / (1960 + f) - .53;
  /* the vowel exercise: 5 vowels in order on 1 note. segs: [[start, end] seconds] from the exercise's timeline */
  function vowels(x, segs, names = ['ah', 'eh', 'ee', 'oh', 'oo']) {
    const F = frames(x), s = sung(F, .1), got = segs.map(([a, b]) => { const l = []; for (let i = Math.ceil((a + .15) * 100); i < Math.floor((b - .1) * 100) && i < s.length; i += 3) if (s[i] && F.f[i] < 380) { const q = formants(x, i * HOP, F.f[i]); if (q) l.push(q.map(bark)); } return l; });
    if (got.filter(l => l.length >= 4).length < 4) return { ok: false, high: segs.length && mean(Array.from(F.f).filter(f => f > 0)) >= 380 };
    const means = got.map(l => l.length >= 4 ? [med(l.map(q => q[0])), med(l.map(q => q[1]))] : null), ok = means.filter(Boolean);
    /* Lobanov: each singer's vowels against their own average and spread */
    const z = (v, d) => { const all = ok.map(q => q[d]), m = mean(all), s1 = sd(all) || 1; return (v - m) / s1; }, ref = Object.fromEntries(Object.entries(VOW).map(([k, q]) => [k, q.map(bark)]));
    const rz = (v, d) => { const all = Object.values(ref).map(q => q[d]), m = mean(all), s1 = sd(all) || 1; return (v - m) / s1; };
    const heard = means.map(q => q && Object.keys(ref).map(k => ({ k, d: Math.hypot(z(q[0], 0) - rz(ref[k][0], 0), z(q[1], 1) - rz(ref[k][1], 1)) })).sort((a, b) => a.d - b.d)[0].k);
    /* purity: how much F1 and F2 move inside one vowel, in Bark */
    const drift = got.map(l => l.length >= 4 ? Math.max(sd(l.map(q => q[0])), sd(l.map(q => q[1]))) : null);
    const right = names.filter((n, i) => heard[i] === n).length, wob = drift.map((d, i) => d !== null && d > .6 ? names[i] : '').filter(Boolean);
    const mix = names.map((n, i) => heard[i] && heard[i] !== n ? `your ${n} sounded like ${heard[i]}` : '').filter(Boolean);
    return { ok: true, beta: true, heard, right, of: names.length, drift: drift.map(d => d === null ? null : +d.toFixed(2)), score: Math.round(100 * right / names.length - 6 * wob.length),
      h: right === names.length ? 'All 5 vowels came out clearly different.' : `${right} of ${names.length} vowels were clear.`, fix: mix.length ? mix.join(', ').replace(/^y/, 'Y') + '.' : wob.length ? `Your ${wob.join(' and ')} changed shape while you held ${wob.length > 1 ? 'them' : 'it'}.` : '',
      d: mix.length ? 'Say the 5 vowels in front of a mirror first and watch your lips and tongue: ah open, eh wide, ee smiling, oh round, oo small and round. Then sing them exactly like that.' : 'Keep each vowel the same shape from start to end. Change only when the next vowel starts.' };
  }

  /* ---- diction (BETA): syllables in a spoken or sung line ---- */
  function syllables(x) {
    const F = frames(x), L = Array.from(F.r, v => db(v)), top = pct(L, .95), sm = L.map((v, i) => mean(L.slice(Math.max(0, i - 2), i + 3))), peaks = [];
    for (let i = 3; i < sm.length - 3; i++) { if (sm[i] < top - 22 || sm[i] < sm[i - 1] || sm[i] < sm[i + 1]) continue; const lastP = peaks[peaks.length - 1]; if (lastP !== undefined) { const dip = Math.min(...sm.slice(lastP, i)); if (i - lastP < 7 || Math.min(sm[lastP], sm[i]) - dip < 4) { if (sm[i] > sm[lastP]) peaks[peaks.length - 1] = i; continue; } } peaks.push(i); }
    const dips = peaks.slice(1).map((p, k) => Math.min(sm[peaks[k]], sm[p]) - Math.min(...sm.slice(peaks[k], p)));
    const gaps = peaks.slice(1).map((p, k) => (p - peaks[k]) / 100);
    return { n: peaks.length, at: peaks.map(p => +(p / 100).toFixed(2)), dip: dips.length ? +med(dips).toFixed(1) : 0, even: gaps.length > 2 ? +(sd(gaps) / mean(gaps)).toFixed(2) : 0 };
  }
  function diction(x, want) {
    const s = syllables(x); if (s.n < 3) return { ok: false };
    const close = 1 - Math.min(1, Math.abs(s.n - want) / want), score = Math.round(55 * close + 30 * clamp((s.dip - 4) / 10, 0, 1) + 15 * clamp(1 - s.even / .5, 0, 1));
    const h = Math.abs(s.n - want) <= Math.max(1, want * .1) ? `We heard ${s.n} syllables. That is right.` : s.n < want ? `We heard ${s.n} syllables, not ${want}. Some ran together.` : `We heard ${s.n} syllables, more than the ${want} in the line.`;
    const d = s.dip < 7 ? 'Your consonants were soft, so the words blur. Make t, k, p and d short and crisp, using the tip of your tongue and your lips, not your throat.' : s.even > .45 ? 'Keep the syllables even, like a ticking clock. Speak it first, then sing it.' : 'Clear and even. Now do it faster, without losing a consonant.';
    return { ok: true, beta: true, ...s, want, score, h, d };
  }

  /* 5.1: words and their last consonants. A word is a stretch with a pitch (the vowel and voiced consonants); a final consonant that is let go (the t of "cat", the k of "neck")
     shows as a short burst of noise with no pitch right after it (Fant 1960; Marshall, The Singer's Manual of English Diction, 1953: "the final consonant must be heard"). BETA. */
  function words(x) {
    const F = frames(x), n = F.r.length, z = new Float32Array(n); for (let i = 0; i < n; i++) { const o = i * HOP; let c = 0; for (let j = 1; j < 400 && o + j < x.length; j++) if ((x[o + j] >= 0) !== (x[o + j - 1] >= 0)) c++; z[i] = c / 400; }
    const top = loudRef(F.r), floor = pct(Array.from(F.r), .1) || 1e-6, body = i => F.r[i] > top * .1 && z[i] < .2, runs = []; let a = -1, gap = 0;
    for (let i = 0; i <= n; i++) { if (i < n && body(i)) { if (a < 0) a = i; gap = 0; } else if (a >= 0) { if (++gap >= 6 || i === n) { const b = i - gap + 1; if (b - a >= 6) runs.push({ a, b }); a = -1; gap = 0; } } }
    const fin = runs.map((w, k) => { const nx = k + 1 < runs.length ? runs[k + 1].a : n, end = Math.min(w.b + 20, nx < n ? Math.floor((w.b + nx) / 2) : n);   /* the next word's first consonant belongs to the next word */ let pk = 0; for (let i = w.a; i < w.b; i++) pk = Math.max(pk, F.r[i]); let c = 0; for (let i = Math.max(w.a, w.b - 3); i < end; i++) if (z[i] >= .2 && F.r[i] > pk * .02 && F.r[i] > floor * 4) c++; return c >= 2; });
    return { n: runs.length, fin, at: runs.map(w => +(w.a / 100).toFixed(2)) };
  }
  /* legato with clear words: the share of the line, first sound to last, that keeps singing. Gaps are where the line breaks (Miller 1986: consonants quick, vowels long). */
  function legato(x) {
    const F = frames(x), s = sung(F, .06), on = s.map((v, i) => v ? i : -1).filter(i => i >= 0); if (on.length < 30) return { ok: false };
    const a = on[0], b = on[on.length - 1], share = on.length / (b - a + 1); let breaks = 0, gap = 0; for (let i = a; i <= b; i++) { if (s[i]) { if (gap >= 15) breaks++; gap = 0; } else gap++; }
    return { ok: true, share: +share.toFixed(2), breaks };
  }

  /* ---- 3. runs and riffs: a singer's own riff ---- */
  const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], 'major pentatonic': [0, 2, 4, 7, 9], 'minor pentatonic': [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10] };
  /* l: notes from Scribe ({ m, p, at, len }). F: the pitch frames, to see how steady each note was */
  function riff(l, F) {
    if (!l || l.length < 3) return { ok: false };
    const ps = l.map(n => n.p === undefined ? n.m : n.p), dur = l[l.length - 1].at + l[l.length - 1].len - l[0].at, rate = l.length / Math.max(.2, dur);
    /* the scale that fits best: most notes inside it, simplest scale on a tie */
    let best = null; for (let k = 0; k < 12; k++) for (const [nm, sc] of Object.entries(SCALES)) { const inS = ps.filter(p => sc.includes(((Math.round(p) - k) % 12 + 12) % 12)).length; const fit = inS - sc.length * .05; if (!best || fit > best.fit) best = { k, nm, fit, inS }; }
    const out = ps.filter(p => !SCALES[best.nm].includes(((Math.round(p) - best.k) % 12 + 12) % 12)).length;
    /* clear notes: a steady stretch of at least 50 ms within 35 cents of the note */
    const clear = l.map(n => { if (!F) return n.len >= .06; const a = Math.round(n.at * 100), b = Math.round((n.at + n.len) * 100), want = Math.max(3, Math.min(6, Math.round((b - a) * .45))); let top = 0; for (let i = a; i < b && i < F.f.length; i++) { if (!F.f[i]) continue; const c0 = V.midi(F.f[i]); let k = i; while (k + 1 < b && k + 1 < F.f.length && F.f[k + 1] && Math.abs(V.midi(F.f[k + 1]) - c0) < .2) k++; top = Math.max(top, k - i + 1); } return top >= want; });
    const tune = l.map((n, i) => Math.abs((ps[i] - Math.round(ps[i])) * 100)), lens = l.map(n => n.len), even = sd(lens) / mean(lens);
    const sClear = 100 * clear.filter(Boolean).length / l.length, sTune = 100 * (1 - out / l.length) * (mean(tune.map(c => grade(c, 20, 50))) / 100), sEven = 100 * clamp(1 - (even - .35) / .6, 0, 1);
    const score = Math.round(.5 * sClear + .35 * sTune + .15 * sEven), smear = l.map((n, i) => clear[i] ? '' : V.solfa(((Math.round(ps[i]) - best.k) % 12 + 12) % 12)).filter(Boolean);
    const fix = sClear < 70 ? `${l.length - clear.filter(Boolean).length} of your ${l.length} notes were smeared: the voice slid through them without landing.` : out ? `${out} note${out > 1 ? 's' : ''} fell outside the ${best.nm} scale your riff was built on.` : even > .8 ? 'Some notes were much longer than others, so the run limped.' : '';
    const drill = sClear < 70 ? 'Sing the riff at half speed on "ah", with a tiny push of breath on each note, like "ha-ha-ha". Speed it up only when every note is clear.' : out ? 'Play the scale on the piano first, then sing the riff slowly and check each note.' : 'Clean. Now sing it a little faster, or start it on a different note.';
    return { ok: true, n: l.length, rate: +rate.toFixed(1), key: V.noteName(best.k + 60).replace(/\d/, ''), scale: best.nm, out, clear: clear.filter(Boolean).length, even: +even.toFixed(2), score, smear, fix, drill, parts: { clear: Math.round(sClear), tune: Math.round(sTune), even: Math.round(sEven) } };
  }

  /* ---- 4. a song against its own tune ---- */
  /* ref, got: notes { m (or p), at, len }. Lines them up (Needleman-Wunsch on pitch, in any key the singer chose), and counts right, wrong, missed and extra notes.
     A wrong note sung perfectly in tune is still wrong: that is the point of this check */
  function against(ref, got) {
    const R = ref.map(n => n.m), G = got.map(n => n.p === undefined ? n.m : n.p); if (R.length < 3 || G.length < 3) return { ok: false };
    /* the key the singer chose: the whole-semitone shift that lines up the most notes */
    let shift = 0, top = -1; for (let s = -24; s <= 24; s++) { const h = G.filter(g => R.some(r => Math.abs(g - s - r) < .5)).length; if (h > top) { top = h; shift = s; } }
    const gap = 1, cost = (r, g) => { const d = Math.abs(g - shift - r); return d < .5 ? 0 : d < 1.5 ? .9 : 1.3; };
    const n = R.length, m = G.length, D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1)), B = Array.from({ length: n + 1 }, () => new Int8Array(m + 1));
    for (let i = 1; i <= n; i++) { D[i][0] = i * gap; B[i][0] = 1; } for (let j = 1; j <= m; j++) { D[0][j] = j * gap; B[0][j] = 2; }
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { const a = D[i - 1][j - 1] + cost(R[i - 1], G[j - 1]), b = D[i - 1][j] + gap, c = D[i][j - 1] + gap * (got[j - 1].len < .12 ? .4 : 1); D[i][j] = Math.min(a, b, c); B[i][j] = D[i][j] === a ? 0 : D[i][j] === b ? 1 : 2; }
    const pairs = []; let i = n, j = m; while (i > 0 || j > 0) { const k = B[i][j]; if (i > 0 && j > 0 && k === 0) { pairs.push([i - 1, j - 1]); i--; j--; } else if (i > 0 && (k === 1 || j === 0)) { pairs.push([i - 1, -1]); i--; } else { pairs.push([-1, j - 1]); j--; } } pairs.reverse();
    const row = [], cents = []; let right = 0, wrong = 0, missed = 0, extra = 0;
    for (const [a, b] of pairs) {
      if (a >= 0 && b >= 0) { const d = G[b] - shift - R[a]; if (Math.abs(d) < .5) { right++; cents.push(d * 100); row.push({ k: 'right', a, b, c: Math.round(d * 100) }); } else { wrong++; row.push({ k: 'wrong', a, b, by: Math.round(d) || Math.sign(d) }); } }
      else if (a >= 0) { missed++; row.push({ k: 'missed', a }); } else if (got[b].len >= .12) { extra++; row.push({ k: 'extra', b }); }
    }
    const score = Math.round(100 * right / (n + extra * .5) * (mean(cents.map(c => grade(Math.abs(c), 25, 50))) / 100 * .2 + .8));
    return { ok: true, shift, right, wrong, missed, extra, of: n, score, row };
  }

  /* ---- 8. is a band playing behind the voice? ---- */
  /* 3 clues: sound goes on when the voice stops (the band in the gaps); the pitch is rarely clean (more than 1 note at once); energy below 120 Hz (bass and drums) */
  function band8(x) {
    const F = frames(x), ref = loudRef(F.r), loud = Array.from(F.r, v => v > ref * .05), voiced = Array.from(F.f, (f, i) => f > 0 && F.c[i] > .85 && loud[i]);
    const nLoud = loud.filter(Boolean).length; if (nLoud < 100) return { ok: false };
    const gaps = loud.filter((v, i) => v && !F.f[i]).length / nLoud, clean = voiced.filter(Boolean).length / nLoud;
    let low = 0, all = 0; for (let i = 0; i < F.r.length; i += 25) { const m = spectrum(x, i * HOP, 2048); low += Math.pow(10, band(m, 30, 120, 2048) / 10); all += Math.pow(10, band(m, 30, 5000, 2048) / 10); } const bass = 10 * Math.log10(low / (all || 1e-12) + 1e-12);
    const points = (gaps > .35 ? 1 : 0) + (clean < .45 ? 1 : 0) + (bass > -9 ? 1 : 0), yes = points >= 2;
    return { ok: true, band: yes, gaps: +gaps.toFixed(2), clean: +clean.toFixed(2), bass: +bass.toFixed(1), points };
  }

  /* the pitch frames of a recording in the shape Voice.scoreFree expects: { t, f, rms } every 10 ms */
  const pts = x => { const F = frames(x); return Array.from(F.f, (f, i) => ({ t: F.t(i), f, rms: F.r[i] })); };

  return { SR, frames, loudness, swell, dynamicsNote, onsets, onsetReport, toneOf, tone, TONE, registers, formants, vowels, VOW, syllables, diction, words, legato, riff, against, band: band8, pts, spectrum, fft, med, pct };
})();
if (typeof module !== 'undefined') module.exports = Vocal;
