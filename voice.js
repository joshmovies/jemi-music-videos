/* MusicMentor voice engine: pitch detection, reference tones, scoring and feedback.
   Everything here runs on the singer's phone. No audio leaves it. */
'use strict';
const Voice = (() => {
  const SOLFA = ['doh', 'de', 'ray', 're', 'me', 'fah', 'fe', 'soh', 'se', 'lah', 'ta', 'te'];
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const midi = f => 69 + 12 * Math.log2(f / 440);
  const noteName = m => { const r = Math.round(m); return NAMES[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
  const median = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), i = b.length >> 1; return b.length % 2 ? b[i] : (b[i - 1] + b[i]) / 2; };
  const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
  /* full marks up to `good`, falling in a straight line to 0 at `bad` */
  const grade = (v, good, bad) => 100 * clamp((bad - v) / (bad - good), 0, 1);

  /* YIN pitch detection (de Cheveigné and Kawahara, 2002) on one short window */
  const W = 1024;
  let d = new Float32Array(1024);
  function pitch(buf, sr) {
    let e = 0;
    for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i];
    const rms = Math.sqrt(e / buf.length);
    if (rms < 0.004) return { f: 0, rms };
    const minLag = Math.floor(sr / 1200), maxLag = Math.min(Math.floor(sr / 65), buf.length - W - 1);
    if (d.length < maxLag + 2) d = new Float32Array(maxLag + 2);
    let sum = 0; d[0] = 1;
    for (let lag = 1; lag <= maxLag; lag++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + lag]; s += x * x; }
      sum += s; d[lag] = sum ? s * lag / sum : 1;
    }
    let best = -1;
    for (let lag = minLag; lag < maxLag; lag++) {
      if (d[lag] < 0.15) { while (lag + 1 < maxLag && d[lag + 1] < d[lag]) lag++; best = lag; break; }
    }
    if (best < 1) return { f: 0, rms };
    const a = d[best - 1], b = d[best], c = d[best + 1], q = a + c - 2 * b;
    return { f: sr / (best + (q ? (a - c) / (2 * q) : 0)), rms, clarity: 1 - b };
  }

  let ctx = null, stream = null, src = null, an = null, buf = null, rec = null, chunks = [];
  function audio() {
    if (!ctx || ctx.state === 'closed') ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }
  const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) { } };

  /* plays [{m, at, len}], times in seconds. Returns {end, stop} */
  function play(notes) {
    session('playback');
    const c = audio(), out = c.createGain(), t0 = c.currentTime + 0.12, os = [];
    out.gain.value = 0.55; out.connect(c.destination);
    for (const n of notes) {
      [[1, .5], [2, .22], [3, .1], [4, .04]].forEach(([h, a]) => {
        const o = c.createOscillator(), g = c.createGain(), t = t0 + n.at;
        o.type = 'sine'; o.frequency.value = hz(n.m) * h;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.02);
        g.gain.exponentialRampToValueAtTime(a * 0.35, t + Math.max(0.1, n.len * 0.8));
        g.gain.linearRampToValueAtTime(0.0001, t + n.len);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + n.len + 0.05); os.push(o);
      });
    }
    return { end: Math.max(...notes.map(n => n.at + n.len)) + 0.15, stop() { os.forEach(o => { try { o.stop(); } catch (e) { } }); } };
  }

  async function open() {
    close();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nomic');
    session('play-and-record');
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const c = audio(); await c.resume();
    src = c.createMediaStreamSource(stream); an = c.createAnalyser(); an.fftSize = 2048; buf = new Float32Array(2048); src.connect(an);
  }
  function read() { if (!an) return { f: 0, rms: 0 }; an.getFloatTimeDomainData(buf); return pitch(buf, ctx.sampleRate); }
  function close() {
    if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) { } }
    if (src) src.disconnect();
    if (stream) stream.getTracks().forEach(t => t.stop());
    src = an = stream = null; session('playback');
  }
  function startRec() {
    chunks = []; rec = null;
    if (!window.MediaRecorder) return;
    try { rec = new MediaRecorder(stream); rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start(); } catch (e) { rec = null; }
  }
  const stopRec = () => new Promise(ok => {
    if (!rec || rec.state === 'inactive') return ok(null);
    const r = rec, t = setTimeout(() => ok(null), 2500);
    r.onstop = () => { clearTimeout(t); ok(chunks.length ? new Blob(chunks, { type: r.mimeType }) : null); };
    r.stop();
  });

  /* ---- exercises. s = semitones above doh, b = beats ---- */
  const EX = [
    { id: 'hold', title: 'Hold one note', sub: 'Breath and steadiness', bpm: 60, notes: [[0, 6]], tip: 'Take a low breath. Ribs open, shoulders still.' },
    { id: 'dms', title: 'Doh me soh', sub: 'The 3 notes of the home chord', bpm: 66, notes: [[0, 1], [4, 1], [7, 2], [4, 1], [0, 3]], tip: 'Hear each note in your head before you sing it.' },
    { id: 'five', title: 'Doh to soh', sub: '5 steps up and back', bpm: 76, notes: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [5, 1], [4, 1], [2, 1], [0, 3]], tip: 'Me to fah is a small step. Sing them close.' },
    { id: 'penta', title: 'The 5-note run', sub: 'Doh ray me soh lah', bpm: 80, notes: [[0, 1], [2, 1], [4, 1], [7, 1], [9, 2], [7, 1], [4, 1], [2, 1], [0, 3]], tip: 'Keep every note clear before you make it fast.' },
    { id: 'leap', title: 'Jump to soh', sub: 'Leaps of a 4th and a 5th', bpm: 66, notes: [[0, 1], [7, 2], [0, 1], [5, 2], [0, 3]], tip: 'Land in the middle of the note. No sliding up to it.' },
    { id: 'scale', title: 'Doh to doh', sub: 'The whole major scale', bpm: 80, notes: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [9, 1], [11, 1], [12, 3]], tip: 'Me to fah and te to doh are where tuning slips.' }
  ];
  const timeline = (ex, doh) => { let t = 0; const b = 60 / ex.bpm; return ex.notes.map(([s, n]) => { const o = { m: doh + s, s, at: t, len: n * b }; t += n * b; return o; }); };
  const total = tl => tl.length ? tl[tl.length - 1].at + tl[tl.length - 1].len : 0;
  /* choose doh so the exercise sits inside the comfortable range, with a little room on top */
  function doh(range, span = 12) {
    if (!range) return 60;
    const room = range.hi - range.lo - span;
    return Math.round(range.lo + clamp(room * 0.4, 0, 5));
  }
  const solfa = s => s === 12 ? "doh'" : SOLFA[((s % 12) + 12) % 12];
  const fold = c => ((c + 600) % 1200 + 1200) % 1200 - 600;

  /* removes one-frame jumps that pitch trackers make */
  function clean(fr) {
    return fr.map((p, i) => {
      if (!p.f) return { ...p, m: null };
      const near = fr.slice(Math.max(0, i - 2), i + 3).filter(q => q.f).map(q => midi(q.f));
      if (near.length < 3) return { ...p, m: null };
      const md = median(near), m = midi(p.f);
      return { ...p, m: Math.abs(m - md) > 1.5 ? null : m };
    });
  }
  const slope = pts => { const n = pts.length; if (n < 4) return 0; const mx = mean(pts.map(p => p.t)), my = mean(pts.map(p => p.c)); let a = 0, b = 0; pts.forEach(p => { a += (p.t - mx) * (p.c - my); b += (p.t - mx) ** 2; }); return b ? a / b : 0; };
  /* slow drift only: averaging over 0.25 s keeps natural vibrato from counting as wobble */
  const smoothSD = pts => { const v = pts.map(p => mean(pts.filter(q => Math.abs(q.t - p.t) < 0.125).map(q => q.c))); return sd(v); };
  const at = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

  function scoreExercise(ex, tl, raw) {
    let fr = clean(raw); const notes = [];
    /* how far behind the line the singer (and the phone) was: shift it out so lateness is only marked once, as timing */
    let lag = 0, top = -1;
    if (tl.length > 1) {
      const hits = L => fr.filter(p => p.m !== null).reduce((k, p) => { const n = tl.find(q => p.t - L >= q.at && p.t - L < q.at + q.len); return k + (n && Math.abs(fold((p.m - n.m) * 100 - bias)) < 60 ? 1 : 0); }, 0);
      const near = tl.map(n => median(fr.filter(p => p.m !== null && p.t > n.at + n.len * 0.5 && p.t < n.at + n.len).map(p => fold((p.m - n.m) * 100))));
      const bias = sd(near) < 40 ? median(near) : 0;
      for (let L = 0; L <= 0.8; L += 0.04) { const k = hits(L); if (k > top * 1.02) { top = k; lag = L; } }
      fr = fr.map(p => ({ ...p, t: p.t - lag }));
    }
    const len = total(tl), heard = fr.filter(p => p.m !== null && p.t < len).length, all = fr.filter(p => p.t < len).length;
    if (!all || heard / all < 0.35) return { ok: false };
    for (const n of tl) {
      const a = n.at + Math.min(0.18, n.len * 0.25), b = n.at + n.len - 0.08;
      const win = fr.filter(p => p.t >= a && p.t <= b), v = win.filter(p => p.m !== null).map(p => ({ t: p.t, c: fold((p.m - n.m) * 100), rms: p.rms }));
      const cover = win.length ? v.length / win.length : 0;
      const on = fr.find(p => p.m !== null && p.t >= n.at - 0.25 && p.t <= n.at + n.len && Math.abs(fold((p.m - n.m) * 100)) < 80);
      notes.push({
        ...n, cover, c: v.length ? median(v.map(p => p.c)) : null,
        pitch: v.length ? mean(v.map(p => grade(Math.abs(p.c), 25, 150))) * clamp(cover / 0.6, 0, 1) : 0,
        wobble: v.length > 6 ? smoothSD(v) : null, onset: on ? Math.abs(on.t - n.at) : null, v
      });
    }
    const w = notes.map(n => n.len), W0 = w.reduce((a, b) => a + b, 0);
    const avg = notes.reduce((s, n, i) => s + n.pitch * w[i], 0) / W0, pitchS = 0.75 * avg + 0.25 * Math.min(...notes.map(n => n.pitch));
    const wob = notes.filter(n => n.wobble !== null && n.len > 0.7);
    const steady = wob.length ? mean(wob.map(n => grade(n.wobble, 12, 70))) : 0;
    const timing = notes.length > 1 ? 0.6 * grade(lag, 0.2, 0.6) + 0.4 * mean(notes.map(n => n.onset === null ? 0 : grade(n.onset, 0.18, 0.6))) : null;
    const held = notes.filter(n => n.len >= 1.7).sort((a, b) => b.len - a.len)[0], h = held && held.v;
    let breath = 0, drop = 0, stopped = 0;
    if (h && h.length > 6) {
      stopped = held.at + held.len - 0.08 - h[h.length - 1].t;
      const tail = h.filter(p => p.t > held.at + held.len * 0.6);
      drop = mean(h.filter(p => p.t < held.at + held.len * 0.5).map(p => p.c)) - mean(h.filter(p => p.t > held.at + held.len * 0.8).map(p => p.c)) || 0;
      if (!tail.length) drop = 0;
      breath = 0.65 * grade(stopped / held.len, 0.06, 0.5) + 0.35 * grade(Math.max(0, drop), 12, 80);
    }
    const parts = { pitch: Math.round(pitchS), steady: Math.round(steady), breath: Math.round(breath), timing: timing === null ? null : Math.round(timing) };
    const score = Math.round(timing === null ? 0.4 * pitchS + 0.2 * steady + 0.4 * breath : 0.6 * pitchS + 0.13 * steady + 0.15 * breath + 0.12 * timing);
    return { ok: true, score, parts, ...advise(ex, notes, parts, { held, drop, stopped, lag }), notes: notes.map(({ v, ...n }) => n) };
  }

  /* one thing that went well, one thing to fix, one drill */
  function advise(ex, notes, p, x) {
    const good = [], sung = notes.filter(n => n.c !== null);
    const hit = sung.filter(n => Math.abs(n.c) <= 25);
    if (hit.length === notes.length && notes.length > 1) good.push(`You landed on all ${notes.length} notes. That is clean singing.`);
    else if (notes.length > 1 && hit.length) good.push(`${hit.length} of your ${notes.length} notes were right in tune${hit.length > 1 ? `, and your ${solfa(hit[0].s)} was solid` : ''}.`);
    if (p.steady >= 80) good.push('Your notes were steady, with no shaking.');
    if (p.breath >= 85) good.push('Your breath carried the long note right to the end.');
    if (p.timing !== null && p.timing >= 85) good.push('You came in on time.');
    if (!good.length) good.push('You sang it to the end and gave us something to work with. That counts.');
    let fix, drill;
    const off = sung.filter(n => Math.abs(n.c) > 25).sort((a, b) => Math.abs(b.c) * b.len - Math.abs(a.c) * a.len)[0];
    const missed = notes.find(n => n.c === null || n.cover < 0.3);
    const devs = sung.map(n => n.c), mid = median(devs);
    if (sung.length > 2 && Math.abs(mid) > 45 && sd(devs) < 35) {
      fix = { t: 0, text: `The distances between your notes were right, but the whole line sat too ${mid < 0 ? 'low' : 'high'}. You started from a different doh.` };
      drill = ['doh', 'Tap Hear it, stop, and hum the first note until it matches. Then sing the line.'];
    } else if (x.lag >= 0.36) {
      fix = { t: 0, text: `You were about ${x.lag.toFixed(1)} seconds behind the line all through. Breathe on the count of 1, so you are ready to sing on time.` };
      drill = ['clap', 'Tap Hear it and clap each note as it sounds. Then sing it.'];
    } else if (x.held && x.stopped > 0.7 && p.breath < 70 && p.pitch >= 45) {
      fix = { t: x.held.at + x.held.len - x.stopped, text: `Your breath ran out about ${x.stopped.toFixed(1)} seconds before the long ${solfa(x.held.s)} ended. Take a lower breath before you start.` };
      drill = ['hiss', 'Hold an "ss" hiss for 15 seconds, 3 times. Then sing it again.'];
    } else if (x.held && x.drop > 25 && Math.abs(x.held.c) < 90) {
      fix = { t: x.held.at + x.held.len * 0.8, text: `You started the long ${solfa(x.held.s)} well, then it sank flat. Keep the breath moving until the note is over.` };
      drill = ['hiss', 'Sing the long note on "vv" and keep the buzz the same from start to finish. Do it 3 times.'];
    } else if (off && Math.abs(off.c) > 250) {
      fix = { t: off.at, text: `You sang a different note where ${solfa(off.s)} should be. That is hearing, not voice. Listen again before you sing.` };
      drill = ['listen', 'Tap Hear it. Hum along very softly twice, then record again.'];
    } else if (off) {
      const flat = off.c < 0, semi = off.s === 5 && !flat || off.s === 11 && flat;
      fix = { t: off.at, text: `Your ${solfa(off.s)} was ${flat ? 'flat, a little under the note' : 'sharp, a little above the note'}. ${semi ? (off.s === 5 ? 'Me to fah is a small step, so sing them close.' : 'Te sits very close to doh. Lift it.') : flat ? 'Think of the note from above and keep the breath going.' : 'Ease off. You are pushing.'}` };
      drill = ['slow', flat ? 'Sing it on "noo" at half your volume, then on "ah". Keep the same tuning.' : 'Sing it as softly as you can, once. Then record again at normal volume.'];
    } else if (missed) {
      fix = { t: missed.at, text: `We could not hear a clear ${solfa(missed.s)}. Sing every note right through to the next one.` };
      drill = ['legato', 'Sing the whole line on one long "ah" with no gaps between the notes.'];
    } else if (p.steady < 65) {
      fix = { t: notes[0].at, text: 'Your notes were in tune but shaky. Let the air flow evenly and keep your neck loose.' };
      drill = ['trill', 'Do a lip trill on the same notes 3 times. Then sing it again.'];
    } else if (p.timing !== null && p.timing < 65) {
      fix = { t: 0, text: 'Your notes were good but some did not start on time. Move with the line on the screen.' };
      drill = ['clap', 'Clap the rhythm once with Hear it playing. Then sing it.'];
    } else {
      fix = null; drill = ['next', 'Nothing big to fix. Do it once more on "oo", or try the next exercise.'];
    }
    return { good: good.slice(0, 2).join(' '), fix: fix && { when: at(Math.max(0, fix.t)), text: fix.text }, drill: drill[1] };
  }

  /* free singing: no tune to compare with, so this checks how clean and steady each held note is */
  function scoreFree(raw) {
    const fr = clean(raw), v = fr.filter(p => p.m !== null);
    if (v.length < 60) return { ok: false };
    const segs = []; let cur = [];
    for (const p of fr) {
      if (p.m !== null && (!cur.length || (Math.abs(p.m - median(cur.slice(-12).map(q => q.m))) < 0.7 && p.t - cur[cur.length - 1].t < 0.12))) cur.push(p);
      else { if (cur.length > 1 && cur[cur.length - 1].t - cur[0].t > 0.3) segs.push(cur); cur = p.m !== null ? [p] : []; }
    }
    if (cur.length > 1 && cur[cur.length - 1].t - cur[0].t > 0.3) segs.push(cur);
    if (segs.length < 3) return { ok: false };
    const cents = segs.map(s => median(s.map(p => p.m)));
    /* the singer's own tuning: circular average of how far notes sit from the piano grid */
    let sx = 0, sy = 0; cents.forEach(m => { const a = 2 * Math.PI * (m - Math.floor(m)); sx += Math.cos(a); sy += Math.sin(a); });
    const off = Math.atan2(sy, sx) / (2 * Math.PI);
    const seg = segs.map((s, i) => { const x = cents[i] - off, c = (x - Math.round(x)) * 100, pts = s.map(p => ({ t: p.t, c: (p.m - cents[i]) * 100 })); return { t: s[0].t, len: s[s.length - 1].t - s[0].t, m: cents[i], c, wobble: smoothSD(pts), fall: -slope(pts) }; });
    const centre = mean(seg.map(s => grade(Math.abs(s.c), 10, 48))), steady = mean(seg.map(s => grade(s.wobble, 14, 60)));
    let best = 0, st = null, last = 0;
    for (const p of v) { if (st === null || p.t - last > 0.35) st = p.t; last = p.t; best = Math.max(best, last - st); }
    const parts = { pitch: Math.round(centre), steady: Math.round(steady), breath: Math.round(100 * clamp(best / 8, 0, 1)), timing: null };
    const bad = [...seg].sort((a, b) => b.wobble * Math.sqrt(b.len) - a.wobble * Math.sqrt(a.len))[0], long = seg.filter(s => s.len > 0.8 && s.fall > 25).sort((a, b) => b.fall - a.fall)[0];
    let fix = null, drill = 'Pick your hardest line and sing it on "noo" twice. Then record it again.';
    if (long) { fix = { when: at(long.t), text: 'You held a note here and it sank flat. Take a low breath before that line and keep the air moving.' }; drill = 'Hold an "ss" hiss for 15 seconds, 3 times. Then sing that line again.'; }
    else if (bad.wobble > 30) { fix = { when: at(bad.t), text: 'This note was not steady. Let the air flow evenly and keep your neck loose.' }; drill = 'Do that line on a lip trill 3 times. Then sing the words.'; }
    else if (parts.pitch < 65) fix = { when: at([...seg].sort((a, b) => Math.abs(b.c) - Math.abs(a.c))[0].t), text: 'This note sat between two notes. Sing the line slowly and aim for the middle of each one.' };
    return { ok: true, score: Math.round(0.6 * centre + 0.4 * steady), parts, free: true, good: `Your longest phrase was ${best.toFixed(1)} seconds on one breath.${parts.steady >= 80 ? ' Your held notes were steady.' : ''}`, fix, drill, longest: best };
  }

  return { SOLFA, EX, hz, midi, noteName, median, pitch, play, open, read, close, audio, startRec, stopRec, timeline, total, doh, solfa, scoreExercise, scoreFree, fold, at };
})();
if (typeof module !== 'undefined') module.exports = Voice;
