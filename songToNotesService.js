/* Method 2 of Song to notes, for Joshua's A/B test (only the owner view shows it): Demucs in the cloud + Basic Pitch by Spotify, which runs in the browser.
   SPACE is the Hugging Face Space that runs cloud/app.py, for example 'joshuaediale/musicmentor-stems'. While it is empty, the same Demucs runs on this device instead (split.html?m=2) and takes the first minute of the song only.
   Notes come out as { pitchMidi, startTimeSeconds, durationSeconds, amplitude, name, frequency }. toSong() turns them into the same song record Method 1 makes, so every screen works with both. */
'use strict';
const SPACE = '';
const SongToNotes = (() => {
  const KEY1 = 'musicmentor.v1', read = k => { try { return JSON.parse(localStorage.getItem(KEY1 + k) || 'null'); } catch (e) { return null; } }, LIB = new URL('lib/split/', location.href).href, RATE = 22050;
  const space = () => read('.space') || SPACE, engine = () => read('.own') && read('.eng') === 2 ? 2 : 1;   /* .space: another address, for tests */
  let bp = null; const basic = () => bp = bp || import(LIB + 'basic-pitch.js').then(m => ({ ...m, ear: new m.BasicPitch(LIB + 'basic-pitch/model.json') })).catch(e => { bp = null; throw e; });
  const mono = b => { const n = b.length, o = new Float32Array(n), C = b.numberOfChannels; for (let c = 0; c < C; c++) { const x = b.getChannelData(c); for (let i = 0; i < n; i++) o[i] += x[i] / C; } return o; };
  const decode = async buf => { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; return mono(await new C(1, 1, RATE).decodeAudioData(buf)); };
  /* sound at 22.05 kHz, 1 channel, to notes. The 3 numbers are Basic Pitch's own standard settings: on 20 solo singers they got 64% of notes right, and the looser ones in its web example 41% */
  async function transcribe(x, tick) {
    const { ear, outputToNotesPoly, addPitchBendsToNoteEvents, noteFramesToTime } = await basic(), F = [], O = [], C = []; await ear.evaluateModel(x, (f, o, c) => { F.push(...f); O.push(...o); C.push(...c); }, q => tick && tick(q));
    return noteFramesToTime(addPitchBendsToNoteEvents(C, outputToNotesPoly(F, O, .5, .3, 11))).map(n => ({ pitchMidi: n.pitchMidi, startTimeSeconds: Math.max(0, n.startTimeSeconds - .04), durationSeconds: n.durationSeconds, amplitude: n.amplitude, name: Voice.noteName(n.pitchMidi), frequency: +Voice.hz(n.pitchMidi).toFixed(2) })).sort((a, b) => a.startTimeSeconds - b.startTimeSeconds);   /* it hears a note 0.04 s late */
  }
  /* the app shows 1 note at a time, so where notes overlap 1 line is kept: the loudest for a voice, the highest or the lowest for a band */
  function line(l, better) {
    const o = []; for (const n of l) { const q = o[o.length - 1], end = q && q.startTimeSeconds + q.durationSeconds, e = n.startTimeSeconds + n.durationSeconds; if (!q || n.startTimeSeconds >= end - .03) { o.push({ ...n }); continue; }
      if (better(n, q)) { q.durationSeconds = n.startTimeSeconds - q.startTimeSeconds; if (q.durationSeconds < .06) o.pop(); o.push({ ...n }); } else if (e > end + .12) o.push({ ...n, startTimeSeconds: end, durationSeconds: e - end }); }
    return o.map(n => ({ m: n.pitchMidi, at: +n.startTimeSeconds.toFixed(2), len: +n.durationSeconds.toFixed(2) }));
  }
  function toSong(l, stem) {
    const lead = stem === 'band' ? line(l.filter(n => n.pitchMidi >= 52), (a, b) => a.pitchMidi > b.pitchMidi) : line(l.filter(n => n.pitchMidi >= 36 && n.pitchMidi <= 88), (a, b) => a.amplitude > b.amplitude), bass = stem === 'band' ? line(l.filter(n => n.pitchMidi < 52), (a, b) => a.pitchMidi < b.pitchMidi) : [];
    const k = lead.length ? Scribe.home(lead.map(n => ({ m: n.m, a: Math.round(n.at * 100), b: Math.round((n.at + n.len) * 100) }))) : [{ t: 0, p: 0 }, { t: 7 }, { t: 5 }]; return { key: k[0].t, sure: k[0].p > .9 ? 1 : 0, alt: k.slice(0, 3).map(x => x.t), eng: 2, stem, parts: { lead, ...(bass.length ? { bass } : {}) } };
  }
  /* sends the song to the Space and brings back { voice, band }, both WAV files */
  async function separate(file, say) {
    say('Waking the cloud separator…', .02); const { Client, handle_file } = await import(LIB + 'gradio.js'), t0 = Date.now(); let c = null;
    for (let turn = 0; !c; turn++) try { c = await Client.connect(space(), { events: ['status', 'data'], status_callback: s => { if (s.status !== 'running') say(s.status === 'sleeping' || s.status === 'building' ? 'Waking the cloud separator. This can take a minute or 2…' : 'Waking the cloud separator…'); } }); } catch (e) { if (Date.now() - t0 > 240000) throw new Error('asleep'); await new Promise(r => setTimeout(r, 5000)); }
    say('Sending your song…', .08); const job = c.submit('/separate', { path: handle_file(file) }); let out = null, t1 = 0, len = 0; const tick = setInterval(() => { if (t1) say(undefined, .15 + .6 * (1 - Math.exp(-(Date.now() - t1) / 90000))); }, 1000);
    const it = job[Symbol.asyncIterator](), quiet = () => { let t; return Promise.race([it.next(), new Promise((_, no) => { t = setTimeout(() => no(new Error('silent')), 300000); })]).finally(() => clearTimeout(t)); };   /* 5 minutes without a word means the line is dead */
    try { for (;;) { const { value: m, done } = await quiet(); if (done || !m) break; if (m.type === 'data') { out = m.data; break; } if (m.type === 'status') { if (m.stage === 'error') throw new Error(m.message || 'cloud'); if (m.stage === 'complete' && !out) { const last = await Promise.race([it.next(), new Promise(r => setTimeout(() => r({}), 5000))]); if (last.value && last.value.type === 'data') out = last.value.data; break; } if (m.stage === 'pending') say(m.position > 0 ? `Waiting for ${m.position} other ${m.position === 1 ? 'song' : 'songs'}…` : 'Separating the voice and the instruments…'); if (m.stage === 'generating' || m.stage === 'pending') t1 = t1 || Date.now(); } } } finally { clearInterval(tick); }
    if (!out || out.length < 2) throw new Error('cloud'); say('Bringing back the 2 sound files…', .78); const [voice, band] = await Promise.all(out.map(async f => { const r = await fetch(f.url); if (!r.ok) throw new Error('cloud'); return r.blob(); })); return { voice, band };
  }
  const small = x => { let top = .01; for (const v of x) top = Math.max(top, Math.abs(v)); const v = new DataView(new ArrayBuffer(44 + x.length * 2)), w = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, x.length * 2, true); for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, x[i] / top * 32000, true); return new Blob([v], { type: 'audio/wav' }); };
  /* the whole of Method 2 through the cloud */
  async function run(file, stem, say) { const s = await separate(file, say), x = await decode(await s[stem].arrayBuffer()); say('Writing the notes…', .85); const l = await transcribe(x, q => say(undefined, .85 + q * .14)); return { ...s, ...toSong(l, stem), small: small(x), dur: x.length / RATE }; }
  return { RATE, space, engine, transcribe, toSong, separate, run, decode, mono, small };
})();
