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

  /* ---- real voices. Each file holds one singer's "ah" on every semitone, as it was sung, with no voice software. at = [where the note starts in the file, where its middle can repeat from and to], in seconds (source/build_voice.py). lead = the silence before the first sound, so any delay added by the MP3 can be measured.
     Made from VocalSet by Wilkins, Seetharaman, Wahl and Pardo, 2018, CC BY 4.0. Until a file has loaded, or for a note outside both voices, the plain tone is used */
  const BANK = { him: { lo: 41, hi: 68, lead: 0.0062, at: [[0.0,0.52825,3.55227],[3.7023,0.48832,3.34422],[7.1965,0.54395,3.58653],[10.933,0.54499,3.60882],[14.6918,0.53701,3.61077],[18.4526,0.50753,3.41741],[22.02,0.439,3.19381],[25.3638,0.4537,3.0005],[28.5143,0.43093,2.8273],[31.4916,0.40873,2.68476],[34.3264,0.56016,0.97796],[35.4544,0.53415,0.92844],[36.5328,0.50032,0.87254],[37.5553,0.47828,0.82957],[38.5349,0.53585,0.97317],[39.6581,0.33243,0.74655],[40.5546,0.54556,3.10163],[43.8063,0.55501,2.91177],[46.868,0.51968,2.7527],[49.7707,0.49349,2.61265],[52.5334,0.56542,2.45032],[55.1337,0.53184,2.31769],[57.6014,0.49599,3.01633],[60.7677,0.46934,2.8451],[63.7628,0.43891,2.68413],[66.5969,0.419,2.53297],[69.2799,0.39537,2.39054],[71.8205,0.31295,2.2466]] }, her: { lo: 55, hi: 81, lead: 0.0037, at: [[0.0,0.5015,3.61036],[3.7604,0.39204,3.4805],[7.3909,0.29794,3.53145],[11.0723,0.3168,3.57009],[14.7924,0.36147,3.57016],[18.5126,0.31084,3.37354],[22.0361,0.32748,3.17873],[25.3648,0.30324,3.00478],[28.5196,0.30057,2.83166],[31.5013,0.42664,0.92794],[32.5792,0.40392,0.88234],[33.6115,0.38186,0.831],[34.5925,0.36054,0.78184],[35.5244,0.48844,3.60054],[39.2749,0.45043,3.57177],[42.9967,0.40732,3.60467],[46.7514,0.38388,3.39372],[50.2951,0.36503,3.22875],[53.6738,0.34454,3.05454],[56.8784,0.32683,2.85091],[59.8793,0.52041,3.49311],[63.5224,0.47526,3.29961],[66.972,0.46138,3.06669],[70.1887,0.44599,2.90517],[73.2439,0.4237,2.74324],[76.1371,0.40213,2.59175],[78.8788,0.37107,2.43866]] } }; let want = 'auto', low = false;
  const load = w => BANK[w].got = BANK[w].got || fetch('voice/' + w + '-2.mp3').then(r => { if (!r.ok) throw new Error('voice'); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { const o = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100), p = o.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); })).then(b => { const d = b.getChannelData(0); let i = 0; while (i < 9000 && Math.abs(d[i]) < .01) i++; BANK[w].off = Math.max(0, i / b.sampleRate - BANK[w].lead); BANK[w].buf = b; }).catch(() => { BANK[w].got = null; });
  /* which: auto, him, her or tone. isLow: this singer's own voice is a low one, so auto picks the man */
  const voices = (which, isLow) => { want = which || 'auto'; low = !!isLow; return want === 'tone' ? Promise.resolve() : Promise.all(['him', 'her'].map(load)); };
  const fits = (w, m) => BANK[w].buf && m >= BANK[w].lo && m <= BANK[w].hi;
  function singer(notes) { if (want === 'tone') return ''; const a = want === 'auto' ? (low ? 'him' : 'her') : want, b = a === 'him' ? 'her' : 'him'; return [a, b].find(w => notes.every(n => fits(w, n.m))) || [a, b].find(w => notes.some(n => fits(w, n.m))) || ''; }

  /* plays [{m, at, len, v, who}], times in seconds, v = volume (1 if left out), who = him or her for one note. keep: the microphone is on, so leave the phone's sound mode alone. Returns {end, stop} */
  function play(notes, keep) {
    if (!keep) session('playback');
    const c = audio(), out = c.createGain(), t0 = c.currentTime + 0.12, os = [], all = singer(notes);
    out.gain.value = 0.55; out.connect(c.destination);
    for (const n of notes) {
      const w = want === 'tone' ? '' : n.who && fits(n.who, n.m) ? n.who : n.who && fits(n.who === 'him' ? 'her' : 'him', n.m) ? (n.who === 'him' ? 'her' : 'him') : all && fits(all, n.m) ? all : '';
      if (w) {
        const o = c.createBufferSource(), g = c.createGain(), t = t0 + n.at, r = Math.round(n.m), [from, l0, l1] = BANK[w].at[r - BANK[w].lo], at = BANK[w].off + from, v = 1.5 * (n.v || 1), end = t + n.len;
        o.buffer = BANK[w].buf; o.loop = true; o.loopStart = at + l0; o.loopEnd = at + l1; if (n.m !== r) o.playbackRate.value = Math.pow(2, (n.m - r) / 12);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.setValueAtTime(v, Math.max(t + .035, end - .09)); g.gain.linearRampToValueAtTime(0, end); o.connect(g); g.connect(out); o.start(t, at); o.stop(end + .02); os.push(o); continue;
      }
      [[1, .5], [2, .22], [3, .1], [4, .04]].forEach(([h, a]) => {
        const o = c.createOscillator(), g = c.createGain(), t = t0 + n.at, v = n.v || 1;
        o.type = 'sine'; o.frequency.value = hz(n.m) * h;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * v, t + 0.02);
        g.gain.exponentialRampToValueAtTime(a * v * 0.35, t + Math.max(0.1, n.len * 0.8));
        g.gain.linearRampToValueAtTime(0.0001, t + n.len);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + n.len + 0.05); os.push(o);
      });
    }
    return { end: Math.max(...notes.map(n => n.at + n.len)) + 0.15, stop() { os.forEach(o => { try { o.stop(); } catch (e) { } }); } };
  }

  /* given: a camera and microphone picture already opened together, because an iPhone goes quiet if they are opened one after the other */
  async function open(given) {
    if (given) { close(); session('play-and-record'); stream = given; const c = audio(); await c.resume(); src = c.createMediaStreamSource(new MediaStream(given.getAudioTracks())); an = c.createAnalyser(); an.fftSize = 2048; buf = new Float32Array(2048); src.connect(an); return; }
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
    try { rec = new MediaRecorder(new MediaStream(stream.getAudioTracks()), { audioBitsPerSecond: 96000 }); rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start(); } catch (e) { rec = null; }
  }
  const stopRec = () => new Promise(ok => {
    if (!rec || rec.state === 'inactive') return ok(null);
    const r = rec, t = setTimeout(() => ok(null), 2500);
    r.onstop = () => { clearTimeout(t); ok(chunks.length ? new Blob(chunks, { type: r.mimeType }) : null); };
    r.stop();
  });

  /* ---- exercises. s = semitones above doh, b = beats ---- */
  const EX = [
    { id: 'hold', lv: 1, title: 'Hold one note', sub: 'Breath and steadiness', bpm: 60, notes: [[0, 6]], tip: 'Take a low breath. Ribs open, shoulders still.' },
    { id: 'dms', lv: 1, title: 'Doh me soh', sub: 'The 3 notes of the home chord', bpm: 66, notes: [[0, 1], [4, 1], [7, 2], [4, 1], [0, 3]], tip: 'Hear each note in your head before you sing it.' },
    { id: 'five', lv: 1, title: 'Doh to soh', sub: '5 steps up and back', bpm: 76, notes: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [5, 1], [4, 1], [2, 1], [0, 3]], tip: 'Me to fah is a small step. Sing them close.' },
    { id: 'thirds', lv: 1, title: 'Climbing in 3rds', sub: 'Doh me, ray fah, me soh', bpm: 66, notes: [[0, 1], [4, 1], [2, 1], [5, 1], [4, 1], [7, 1], [0, 3]], tip: 'Up 2 steps, back 1. Think of the lower note before you jump again.' },
    { id: 'penta', lv: 1, title: 'The 5-note run', sub: 'Doh ray me soh lah', bpm: 80, notes: [[0, 1], [2, 1], [4, 1], [7, 1], [9, 2], [7, 1], [4, 1], [2, 1], [0, 3]], tip: 'Keep every note clear before you make it fast.' },
    { id: 'leap', lv: 1, title: 'Jump to soh', sub: 'Leaps of a 4th and a 5th', bpm: 66, notes: [[0, 1], [7, 2], [0, 1], [5, 2], [0, 3]], tip: 'Land in the middle of the note. No sliding up to it.' },
    { id: 'scale', lv: 2, title: 'Doh to doh', sub: 'The whole major scale', bpm: 80, notes: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [9, 1], [11, 1], [12, 3]], tip: 'Me to fah and te to doh are where tuning slips.' },
    { id: 'arp', lv: 2, title: 'Doh me soh doh', sub: 'The home chord over an octave', bpm: 72, notes: [[0, 1], [4, 1], [7, 1], [12, 2], [7, 1], [4, 1], [0, 3]], tip: 'Breathe before you start, and keep the air steady to the top.' },
    { id: 'sixth', lv: 2, title: 'Jump to lah', sub: 'Leaps of a 6th', bpm: 66, notes: [[0, 1], [9, 2], [7, 1], [0, 1], [9, 1], [0, 3]], tip: 'Lah is 1 step above soh. Hear soh first if you get lost.' },
    { id: 'octave', lv: 2, title: 'Jump the octave', sub: 'Low doh to high doh', bpm: 66, notes: [[0, 1], [12, 2], [7, 1], [12, 1], [0, 3]], tip: 'Keep your chin level as you jump.' },
    { id: 'minor', lv: 2, title: 'Lah to lah', sub: 'The natural minor scale', bpm: 80, notes: [[-3, 1], [-1, 1], [0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [9, 3]], tip: 'Lah is home here. The small steps are te to doh and me to fah.' },
    { id: 'seventh', lv: 3, title: 'Jump to te', sub: 'A major 7th that goes home', bpm: 66, notes: [[0, 1], [11, 1], [12, 2], [0, 1], [11, 1], [12, 3]], tip: 'Think of the high doh, then come down a little.' },
    { id: 'domseven', lv: 3, title: 'Soh te ray fah', sub: 'The dominant 7th, then home', bpm: 66, notes: [[-5, 1], [-1, 1], [2, 1], [5, 2], [4, 1], [0, 3]], tip: 'Fah falls to me. Feel it pull.' },
    { id: 'chrom', lv: 3, title: 'Semitone climb', sub: 'Doh de ray re me and back', bpm: 66, notes: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 2], [3, 1], [2, 1], [1, 1], [0, 3]], tip: 'The steps are smaller than you think.' },
    { id: 'offbeat', lv: 3, title: 'Off the beat', sub: 'Notes that land on the "and"', bpm: 72, notes: [[0, .5], [4, 1], [7, 1], [4, .5], [5, .5], [4, 1], [2, .5], [0, 3]], tip: 'Tap the beat with your foot. Do not rush.' },
    { id: 'run', lv: 3, title: 'The run, at speed', sub: 'Doh ray me soh lah, fast', bpm: 92, notes: [[0, .5], [2, .5], [4, .5], [7, .5], [9, .5], [7, .5], [4, .5], [2, .5], [0, 3]], tip: 'Stay light and make every note clear.' },
    /* 5.0: more runs and riffs (Joshua, 25 December 2026). noap: kept out of the appraisals, so a level is not harder than it was when the singers began it */
    { id: 'turn', lv: 1, noap: 1, title: 'A little turn', sub: 'Doh ray doh te doh', bpm: 72, notes: [[0, 1], [2, .5], [0, .5], [-1, .5], [0, 2.5]], tip: 'The turn is quick but every note must still be heard. Te sits close under doh.' },
    { id: 'rundown', lv: 2, noap: 1, title: 'Run down from soh', sub: 'Soh fah me ray doh', bpm: 80, notes: [[7, .5], [5, .5], [4, .5], [2, .5], [0, 2.5]], tip: 'Land each note before you leave it. Fah to me is a small step.' },
    { id: 'minorrun', lv: 2, noap: 1, title: 'The minor run', sub: 'Lah doh ray me soh, up and back', bpm: 76, notes: [[-3, .5], [0, .5], [2, .5], [4, .5], [7, 1], [4, .5], [2, .5], [0, .5], [-3, 2.5]], tip: 'This is the scale most riffs live on. Keep lah dark and steady at the bottom.' },
    { id: 'riff', lv: 3, noap: 1, title: 'The gospel riff', sub: 'Soh fah me ray doh lah, doh', bpm: 96, notes: [[7, .5], [5, .5], [4, .5], [2, .5], [0, .5], [-3, .5], [0, 2.5]], tip: 'Light and quick. Give each note a tiny push of breath so it does not smear.' },
    { id: 'longrun', lv: 3, noap: 1, title: '8 notes down', sub: "Doh' te lah soh fah me ray doh", bpm: 100, notes: [[12, .5], [11, .5], [9, .5], [7, .5], [5, .5], [4, .5], [2, .5], [0, 2.5]], tip: 'Start the top doh light, not loud, so you have room to come down cleanly.' }
  ];
  /* Advanced was 25 until version 3.0. Trained singers sit about 20 to 40 cents off on average (Watts 2003; Larrouy-Maestri 2013) and expert listeners still accept 20 to 25 (Vurma and Ross 2006),
     so at 25 a singer who averages 30 failed about 4 times in 10. source/test_limit.js shows it */
  /* how strict each level is, in cents. IN: counts as in tune. The rest: where full marks end and where marks reach 0 */
  const RULE = [null, { IN: 50, note: [35, 120], line: [40, 130] }, { IN: 35, note: [25, 100], line: [30, 110] }, { IN: 30, note: [20, 85], line: [25, 95] }];
  /* a note written as [null, beats] is a rest */
  const timeline = (ex, doh) => { let t = 0; const b = 60 / ex.bpm; return ex.notes.map(([s, n]) => { const o = { m: doh + s, s, at: t, len: n * b }; t += n * b; return s === null ? null : o; }).filter(Boolean); };
  const total = tl => tl.length ? tl[tl.length - 1].at + tl[tl.length - 1].len : 0;
  /* choose doh so the exercise sits inside the comfortable range, with a little room on top.
     It moves a little from day to day, because practising in one place only trains that place */
  function doh(range, span = 12, turn = 1) {
    if (!range) return 60;
    const room = range.hi - range.lo - span;
    return Math.round(range.lo + clamp(room * [0.2, 0.4, 0.6][turn % 3], 0, 9));
  }
  const solfa = s => s >= 12 ? SOLFA[s - 12] + "'" : (s < 0 ? 'low ' : '') + SOLFA[((s % 12) + 12) % 12];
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
  const smooth = pts => pts.map(p => mean(pts.filter(q => Math.abs(q.t - p.t) < 0.125).map(q => q.c)));
  const smoothSD = pts => sd(smooth(pts));
  const blend = (near, share) => 0.25 * near + 75 * Math.pow(share, 1.2);
  const at = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

  function scoreExercise(ex, tl, raw) {
    let fr = clean(raw); const notes = [], lv = ex.lv || 1, R = RULE[lv], IN = R.IN;
    const oct = 1200 * Math.round(median(fr.filter(p => p.m !== null && p.t < total(tl) * 0.4).map(p => { const n = tl.find(q => p.t < q.at + q.len) || tl[tl.length - 1]; return (p.m - n.m) * 100; })) / 1200);
    const gap = (m, n) => (m - n.m) * 100 - oct;
    /* how far behind the line the singer (and the phone) was: shift it out so lateness is only marked once, as timing */
    let lag = 0, top = -1;
    if (tl.length > 1) {
      const hits = L => fr.filter(p => p.m !== null).reduce((k, p) => { const n = tl.find(q => p.t - L >= q.at && p.t - L < q.at + q.len); return k + (n && Math.abs(gap(p.m, n) - bias) < 60 ? 1 : 0); }, 0);
      const near = tl.map(n => median(fr.filter(p => p.m !== null && p.t > n.at + n.len * 0.5 && p.t < n.at + n.len).map(p => gap(p.m, n))));
      const bias = sd(near) < 40 ? median(near) : 0;
      const voiced = fr.filter(p => p.m !== null).length, k0 = hits(0);
      for (let L = 0; L <= 0.8; L += 0.04) { const k = hits(L); if (k > top * 1.02) { top = k; lag = L; } }
      if (top < voiced * 0.6 || top < k0 * 1.1) lag = 0;
      fr = fr.map(p => ({ ...p, t: p.t - lag }));
    }
    const len = total(tl), heard = fr.filter(p => p.m !== null && p.t < len).length, all = fr.filter(p => p.t < len).length;
    if (!all || heard / all < 0.35) return { ok: false };
    for (const n of tl) {
      const a = n.at + Math.min(0.18, n.len * 0.25), b = n.at + n.len - 0.08;
      const win = fr.filter(p => p.t >= a && p.t <= b), v = win.filter(p => p.m !== null).map(p => ({ t: p.t, c: gap(p.m, n), rms: p.rms }));
      const cover = win.length ? v.length / win.length : 0;
      const on = fr.find(p => p.m !== null && p.t >= n.at - 0.25 && p.t <= n.at + n.len && Math.abs(gap(p.m, n)) < 80);
      notes.push({
        ...n, cover, c: v.length ? median(v.map(p => p.c)) : null,
        pitch: v.length ? (0.7 * grade(Math.abs(median(v.map(p => p.c))), ...R.note) + 0.3 * mean(smooth(v).map(c => grade(Math.abs(c), ...R.line)))) * (tl.length > 1 ? clamp(cover / 0.6, 0, 1) : 1) : 0,
        wobble: v.length > 6 ? smoothSD(v) : null, onset: on ? Math.abs(on.t - n.at) : null, v
      });
    }
    const w = notes.map(n => n.len), W0 = w.reduce((a, b) => a + b, 0);
    /* mostly how many notes were truly in tune, a little for how close the rest came */
    const near = notes.reduce((q, n, i) => q + n.pitch * w[i], 0) / W0, sungAll = notes.filter(n => n.c !== null);
    const share = notes.filter(n => n.c !== null && Math.abs(n.c) <= IN && n.cover >= 0.5).length / notes.length;
    let pitchS = notes.length > 1 ? blend(near, share) : near;
    /* right tune, wrong starting note: a beginner can still pass, the higher levels can't */
    const mid0 = median(sungAll.map(n => n.c)), keyOff = sungAll.length > 2 && Math.abs(mid0) > 45 && sd(sungAll.map(n => n.c)) < 35;
    if (notes.length === 1 && sungAll.length && Math.abs(notes[0].c) > IN) pitchS = Math.min(pitchS, 55);   /* one note, and it was missed: never a pass */
    if (keyOff) pitchS = Math.max(pitchS, lv === 1 ? 66 : 45);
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
      breath = grade(stopped / held.len, 0.06, 0.7) * (0.65 + 0.35 * grade(Math.max(0, drop), 12, 80) / 100);
    }
    const parts = { pitch: Math.round(pitchS), steady: Math.round(steady), breath: Math.round(breath), timing: timing === null ? null : Math.round(timing) };
    /* tuning sets the ceiling. Breath, steadiness and timing can only take marks away from it */
    const care = timing === null ? 0.15 + 0.15 * steady / 100 + 0.7 * breath / 100 : 0.7 + 0.1 * steady / 100 + 0.1 * breath / 100 + 0.1 * timing / 100;
    const score = Math.round(pitchS * care);
    return { ok: true, score, parts, ...advise(ex, notes, parts, { held, drop, stopped, lag, keyOff, mid0, score, IN, lv }), vib: lv === 3 && h ? vibrato(h) : '', notes: notes.map(({ v, ...n }) => ({ s: n.s, c: n.cover < 0.3 ? null : n.c, ...describe(n, IN) })) };
  }

  /* a comment for advanced singers only. It never changes the mark */
  function vibrato(v) {
    const a = v[0].t + 0.4, b = v[v.length - 1].t - 0.15, w = v.filter(p => p.t >= a && p.t <= b); if (b - a < 0.8 || w.length < 25) return '';
    const s = smooth(w), e = w.map((p, i) => p.c - s[i]).slice(3, -3), T = w[w.length - 4].t - w[3].t, wide = sd(e) * Math.SQRT2; let x = 0; for (let i = 1; i < e.length; i++) if (e[i - 1] < 0 !== e[i] < 0) x++;
    const rate = x / 2 / T; if (wide < 18 || rate < 3 || rate > 11) return 'You held the last note straight, with no clear vibrato. That is a choice of style, so it cost you nothing.';
    return `Your vibrato on the last note ran at about ${rate.toFixed(1)} waves a second. ${rate < 4.6 ? 'That is slow and can sound tired. Keep the air moving.' : rate > 8 ? 'That is fast and can sound nervous. Loosen your neck and jaw.' : 'That is in the usual range.'}${wide > 105 ? ' It also swings more than a semitone each way, which is too wide.' : ''} It does not change your mark.`;
  }

  /* what the ear would say about one note. A note inside the level's limit counts, but its distance is still named */
  function describe(n, IN = 30) {
    if (n.c === null || n.cover < 0.3) return { level: 3, say: 'Not heard clearly' };
    const c = n.c, a = Math.abs(c), way = c < 0 ? 'flat' : 'sharp', semis = Math.round(a / 100);
    if (a <= 15) return { level: 0, say: 'In tune' };
    if (a <= 30) return a <= IN ? { level: 0, say: `In tune, a touch ${way}` } : { level: 1, say: `A touch too ${way}` };
    if (a <= 50) return a <= IN ? { level: 0, say: `Slightly ${way}, passes` } : { level: 1, say: `Slightly ${way}` };
    if (a <= 80) return { level: 2, say: `Clearly ${way}` };
    if (semis <= 1) return { level: 3, say: `A semitone ${way}. Wrong note` };
    return { level: 3, say: `${semis} semitones ${way}. Wrong note` };
  }

  /* the verdict, what truly worked, what to fix first, and a drill. No praise that was not earned */
  function advise(ex, notes, p, x) {
    const N = notes.length, sung = notes.filter(n => n.c !== null && n.cover >= 0.3), hit = sung.filter(n => Math.abs(n.c) <= x.IN), wrong = sung.filter(n => Math.abs(n.c) > 80), missed = notes.filter(n => !sung.includes(n));
    const off = sung.filter(n => Math.abs(n.c) > x.IN), avg = Math.round(mean(sung.map(n => Math.abs(n.c)))), flat = off.filter(n => n.c < 0).length;
    const far = avg >= 85 && avg <= 115 ? 'about a full semitone' : avg > 115 ? `about ${(avg / 100).toFixed(1)} semitones` : avg >= 60 ? 'more than half a semitone' : avg >= 40 ? 'close to half a semitone' : avg >= 25 ? 'about a quarter of a semitone' : '';
    const down = n => describe(n).say.toLowerCase().replace('. wrong note', '').replace('in tune, ', ''), strict = sung.filter(n => Math.abs(n.c) <= RULE[3].IN).length;
    let verdict = '';
    if (x.keyOff) verdict = `You know the tune, but not one note landed where it should. The whole line sat too ${x.mid0 < 0 ? 'low' : 'high'}.${x.lv === 1 ? ' We allow it at Beginner level. Later it fails.' : ''}`;
    else if (N > 1) {
      verdict = hit.length === N ? `All ${N} notes were in tune.` : hit.length === 0 ? `None of the ${N} notes was in tune.` : `${hit.length === 1 ? 'Only 1' : hit.length < N / 2 ? 'Only ' + hit.length : hit.length} of the ${N} notes ${hit.length === 1 ? 'was' : 'were'} in tune.`;
      if (wrong.length) verdict += ` ${wrong.length} ${wrong.length === 1 ? 'was' : 'were'} so far out that ${wrong.length === 1 ? 'it became a different note' : 'they became different notes'}.`;
      if (missed.length) verdict += ` ${missed.length} could not be heard clearly.`;
      if (far) verdict += ` On average you were ${far} away from the note${avg >= 60 ? '. A semitone is the very next key on the piano, so anybody listening will hear it' : ''}.`;
      const sungAt = sung.map(n => n.s * 100 + n.c), asked = sung.map(n => n.s * 100), mono = sung.length > 3 && sd(sungAt) < 0.35 * sd(asked);
      if (mono) verdict += ' You stayed around the same note while the tune moved up and down.';
      else if (off.length > 2) { if (flat >= off.length * 0.8) verdict += ' You were mostly flat, below the notes.'; else if (flat <= off.length * 0.2) verdict += ' You were mostly sharp, above the notes.'; else verdict += ' Some were flat and some were sharp, so you were guessing the notes instead of hearing them first.'; }
      if (off.length > 2 && !mono) { const lo = sung.filter(n => n.s <= 4), hi = sung.filter(n => n.s >= 7); if (lo.length && hi.length && mean(hi.map(n => n.c)) < mean(lo.map(n => n.c)) - 40) verdict += ' It got flatter as you went higher.'; }
    } else if (sung.length) {
      const d = describe(sung[0], x.IN); verdict = d.level === 0 ? 'You held the right note.' : `${d.say.replace('. Wrong note', '')}. ${d.level >= 3 ? 'You held a different note from the one you were given.' : 'You were near the note but not on it.'}`;
      if (x.stopped > 0.7) verdict += ` You held it for ${(sung[0].len - x.stopped).toFixed(1)} of ${sung[0].len.toFixed(0)} seconds.`;
    } else verdict = 'The note could not be heard clearly.';
    if (N > 1 && !x.keyOff && x.lv < 3 && hit.length > N / 2 && strict < hit.length) verdict += ` At Advanced level only ${strict} would count.`;
    /* praise only what holds up, and only when the notes themselves were mostly right */
    const good = [];
    if (p.pitch >= 75) { if (p.steady >= 85) good.push('Your notes were steady.'); if (p.breath >= 85) good.push('Your breath carried the long note to the end.'); if (p.timing !== null && p.timing >= 85) good.push('You came in on time.'); }
    let fix = null, drill, easier = '';
    const big = [...off].sort((a, b) => Math.abs(b.c) * Math.sqrt(b.len) - Math.abs(a.c) * Math.sqrt(a.len))[0];
    if (x.keyOff) {
      fix = { t: 0, text: `The distances between your notes were right, but the whole line sat ${Math.abs(x.mid0) > 85 ? Math.max(1, Math.round(Math.abs(x.mid0) / 100)) + ' semitone' + (Math.abs(x.mid0) >= 150 ? 's' : '') : 'about half a semitone'} too ${x.mid0 < 0 ? 'low' : 'high'}. You started from a different doh.` };
      drill = 'Tap Hear it, stop, and hum the first note until it matches. Only then sing the line.';
    } else if (N > 1 && hit.length < N / 2) {
      fix = { t: (big || notes[0]).at, text: `${big ? `Your worst note was ${solfa(big.s)}, ${down(big)}. ` : ''}This is a hearing problem before it is a voice problem. If you can't hear the note in your head, your voice has nothing to aim at.` };
      drill = 'Hear the first note in your head, then sing it and look at your line. Slide until you are on it. Then add the next note, one at a time.';
      if (x.score < 45) { const e = [, ['dms', 'hold'], ['five', 'dms'], ['scale', 'five']][x.lv]; easier = ex.id !== e[0] ? e[0] : e[1]; }
    } else if (N === 1 && big) {
      fix = { t: 0, text: `Match the note before you hold it. You were ${down(big)}.` };
      drill = 'Tap Hear it. Hum with it, sliding slowly up or down until your voice and the note sound like one sound. Then record.';
    } else if (big && Math.abs(big.c) > 50) {
      const isFlat = big.c < 0, near = big.s === 5 && !isFlat ? ' Me to fah is a small step, so sing them close.' : big.s === 11 && isFlat ? ' Te sits very close to doh, so lift it.' : '';
      fix = { t: big.at, text: `Your ${solfa(big.s)} was ${down(big)}.${near || (isFlat ? ' Keep the air steady and don\'t shrink the sound.' : ' You are pushing. Ease off the volume.')}` };
      drill = isFlat ? 'Sing it on "noo" at a comfortable volume with steady air, and look at your line. Then sing it on "ah".' : 'Sing it as softly as you can, once. Then record again at normal volume.';
    } else if (x.held && x.stopped > 0.7) {
      fix = { t: x.held.at + x.held.len - x.stopped, text: `Your breath ran out ${x.stopped.toFixed(1)} seconds before the long ${solfa(x.held.s)} ended. Take a low, quiet breath before you start, and don't let your ribs fall in at the end.` };
      drill = 'Sing 5 short notes on one pitch, with a quick silent breath after each. Then sing the whole line again.';
    } else if (x.held && x.drop > 25) {
      fix = { t: x.held.at + x.held.len * 0.8, text: `You started the long ${solfa(x.held.s)} well, then it sank flat. Keep the breath moving until the note is over.` };
      drill = 'Sing the long note on "vv", or through a straw, and keep it even from start to finish. Do it 3 times.';
    } else if (x.lag >= 0.36) {
      fix = { t: 0, text: `You were about ${x.lag.toFixed(1)} seconds behind the line all through. Breathe on the count of 1, so you are ready to sing on time.` };
      drill = 'Tap Hear it and clap each note as it sounds. Then sing it.';
    } else if (missed.length) {
      fix = { t: missed[0].at, text: `We could not hear a clear ${solfa(missed[0].s)}. Sing every note right through to the next one.` };
      drill = 'Sing the whole line on one long "ah" with no gaps between the notes.';
    } else if (big) {
      fix = { t: big.at, text: `Your ${solfa(big.s)} was slightly ${big.c < 0 ? 'flat' : 'sharp'}. Close, but a trained ear will catch it.` };
      drill = 'Sing it once on "noo", slowly, and listen for that one note.';
    } else if (p.steady < 65) {
      fix = { t: notes[0].at, text: 'Your notes were in tune but shaky. Let the air flow evenly and keep your neck loose.' };
      drill = 'Do a lip trill on the same notes 3 times to make the voice easier. Then sing it again with the same even air.';
    } else drill = 'Nothing big to fix. Do it once more on "oo", or try the next exercise.';
    return { verdict, hits: hit.length, total: N, avg, good: good.join(' '), fix: fix && { when: at(Math.max(0, fix.t)), text: fix.text }, drill, easier };
  }

  /* free singing: no tune to compare with, so this checks how clean and steady each held note is */
  function scoreFree(raw, lv = 1) {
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
    /* did the key move? Try every steady slide up to 2 semitones and keep the one that puts the notes best in tune with each other.
       It is believed only if the fit is strong; scattered notes say nothing about the key */
    const n1 = segs.length - 1, fitTo = d => { let a = 0, b = 0; cents.forEach((m, i) => { const r = 2 * Math.PI * (m - d * i / n1 / 100); a += Math.cos(r); b += Math.sin(r); }); return { d, fit: Math.hypot(a, b) / cents.length, off: Math.atan2(b, a) / (2 * Math.PI) }; };
    let slide = fitTo(0); const still = slide.fit; if (segs.length >= 12) for (let d = -200; d <= 200; d += 5) { const f = fitTo(d); if (f.fit > slide.fit + 1e-9) slide = f; }
    const drift = slide.d, moved = Math.abs(drift) >= 40 && slide.fit >= 0.72 && slide.fit - still >= 0.06;
    /* when the key has moved, each note is judged against where the key was at that moment, so drift is only counted once */
    const home = i => moved ? slide.off + drift * i / n1 / 100 : off;
    const seg = segs.map((s, i) => { const x = cents[i] - home(i), c = (x - Math.round(x)) * 100, pts = s.map(p => ({ t: p.t, c: (p.m - cents[i]) * 100 })); return { t: s[0].t, len: s[s.length - 1].t - s[0].t, m: cents[i], c, wobble: smoothSD(pts), fall: -slope(pts) }; });
    const centre = blend(mean(seg.map(s => grade(Math.abs(s.c), 8, 38))), seg.filter(s => Math.abs(s.c) <= 18).length / seg.length), steady = mean(seg.map(s => grade(s.wobble, 14, 60)));
    let best = 0, st = null, last = 0;
    for (const p of v) { if (st === null || p.t - last > 0.35) st = p.t; last = p.t; best = Math.max(best, last - st); }
    const parts = { pitch: Math.round(centre), steady: Math.round(steady), breath: Math.round(100 * clamp(best / 8, 0, 1)), timing: null };
    const bad = [...seg].sort((a, b) => b.wobble * Math.sqrt(b.len) - a.wobble * Math.sqrt(a.len))[0], long = seg.filter(s => s.len > 0.8 && s.fall > 25).sort((a, b) => b.fall - a.fall)[0];
    let fix = null, drill = 'Pick your hardest line and sing it on "noo" twice. Then record it again.';
    if (long) { fix = { when: at(long.t), text: 'You held a note here and it sank flat. Take a low breath before that line and keep the air moving.' }; drill = 'Sing that long note on "vv", or through a straw, 3 times. Then sing the line again.'; }
    else if (moved) { fix = { when: at(segs[Math.round(segs.length * .75)][0].t), text: `Your key ${drift < 0 ? 'sank' : 'climbed'} as you sang. By the end you were ${Math.abs(drift) >= 115 ? 'about ' + (Math.abs(drift) / 100).toFixed(1) + ' semitones' : Math.abs(drift) >= 85 ? 'about a semitone' : Math.abs(drift) >= 62 ? 'more than half a semitone' : 'about half a semitone'} ${drift < 0 ? 'below' : 'above'} where you started.` }; drill = 'Play the first doh, sing the verse with no music, then play that doh again. Check how far you moved.'; }
    else if (bad.wobble > 30) { fix = { when: at(bad.t), text: 'This note was not steady. Let the air flow evenly and keep your neck loose.' }; drill = 'Do that line on a lip trill 3 times. Then sing the words.'; }
    else if (parts.pitch < 65) fix = { when: at([...seg].sort((a, b) => Math.abs(b.c) - Math.abs(a.c))[0].t), text: 'This note sat between two notes. Sing the line slowly and aim for the middle of each one.' };
    return { ok: true, score: Math.round(centre * (0.6 + 0.3 * steady / 100 + 0.1 * parts.breath / 100) * (lv > 1 && moved ? 1 - 0.3 * clamp((Math.abs(drift) - 40) / 65, 0.3, 1) : 1)), parts, free: true, drift: moved ? Math.round(drift) : 0, easier: '', notes: [], held: seg.map(s => [s.m, s.len]),
      verdict: (() => { const k = seg.filter(s => Math.abs(s.c) <= 18).length, n = seg.length, sh = seg.filter(s => s.wobble > 35).length; return `${moved && (long || lv === 1) ? `Your key ${drift < 0 ? 'sank' : 'climbed'} between the start and the end. ${lv === 1 ? 'We only mention it at Beginner level. ' : 'That took marks off. '}` : ''}${k < n / 2 ? 'Only ' + k : k} of the ${n} notes you held ${k === 1 ? 'was' : 'were'} clean. ${n - k ? `The other ${n - k} sat between two notes, which sounds out of tune whatever the song is.` : ''}${sh ? ` ${sh} ${sh === 1 ? 'was' : 'were'} shaky.` : ''} We don't know your tune, so we can't tell if a clean note was the wrong one.`; })(),
      good: `Your longest phrase was ${best.toFixed(1)} seconds on one breath.${parts.steady >= 80 && centre >= 60 ? ' Your held notes were steady.' : ''}`, fix, drill, longest: best };
  }

  /* which octave the singer is in, for drawing the live line */
  const octave = (pts, tl) => { const v = pts.filter(p => p.f).slice(0, 60); return v.length ? 12 * Math.round(median(v.map(p => { const n = tl.find(q => p.t < q.at + q.len) || tl[tl.length - 1]; return midi(p.f) - n.m; })) / 12) : 0; };

  return { octave, SOLFA, EX, RULE, hz, midi, noteName, median, pitch, play, open, read, close, audio, startRec, stopRec, timeline, total, doh, solfa, scoreExercise, scoreFree, fold, at, voices, singer, session, clean, smooth, grade, mean, sd, vibrato };
})();
if (typeof module !== 'undefined') module.exports = Voice;
