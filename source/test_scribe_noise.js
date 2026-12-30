/* Song to notes with noise, and against sung lines whose notes are known (5.1, after Joshua found room noise and too many notes on 30 December 2026).
   usage: node source/test_scribe_noise.js [ESC-50 folder] [ACE-Opencpop folder]
   Always: 5 real singers (hymns and runs) clean, then with room hiss, 50 Hz hum and breaths, then with generator hum, hiss, breaths and clicks; and those noises alone.
   With an ESC-50 folder (Piczak 2015, CC BY-NC; 180 clips of 30 room sounds as .wav: breathing, coughing, wind, rain, fans, engines, doors, typing...): notes from each sound alone, and how many clips would show notes.
   With an ACE-Opencpop folder (set.json and .wav files: sung lines with every note written down): notes right, missed and extra.
   Results on 30 December 2026: see README. It fails if a result falls below the floors at the bottom. */
const S = require('../scribe.js'), H = require('../songs.js'), { wav, match } = require('./test_scribe.js'), fs = require('fs'), { execFileSync } = require('child_process');
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 * 2 - 1; }, SR = 44100;
const rms = x => { let s = 0, c = 0; for (let i = 0; i < x.length; i += 3) if (Math.abs(x[i]) > 1e-3) { s += x[i] * x[i]; c++; } return Math.sqrt(s / (c || 1)); };
const breath = (n, g) => { const o = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { const w = rnd(); y = y * .6 + w; o[i] = g * Math.sin(Math.PI * i / n) ** 1.5 * (w - y * .4) * .5; } return o; };
function make(x, kind) {
  if (kind === 'clean') return x; const v = rms(x) || .05, pad = SR * (kind === 'gen' ? 3 : 2), n = x.length + 2 * pad, o = new Float32Array(n); o.set(x, pad);
  let b0 = 0, b1 = 0, b2 = 0; const hg = v * (kind === 'gen' ? .2 : .05); for (let i = 0; i < n; i++) { const w = rnd(); b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; o[i] += hg * (b0 + b1 + b2 + w * .1848) * .2; }
  for (let i = 0; i < n; i++) o[i] += v * .04 * (Math.sin(2 * Math.PI * 50 * i / SR) + .6 * Math.sin(2 * Math.PI * 100 * i / SR) + .3 * Math.sin(2 * Math.PI * 150 * i / SR));
  if (kind === 'gen') { let ph = 0; for (let i = 0; i < n; i++) { ph += 2 * Math.PI * (98 + 1.5 * Math.sin(2 * Math.PI * .3 * i / SR)) / SR; let s = 0; for (let h = 1; h < 10; h++) s += Math.sin(h * ph) / h; o[i] += v * .15 * s * (1 + .3 * Math.sin(2 * Math.PI * 8 * i / SR)); } for (let c = 0; c < 6; c++) { const at = Math.floor(rnd() * .5 * n + .25 * n); for (let i = 0; i < 200; i++) o[at + i] += v * 3 * Math.exp(-i / 30) * rnd(); } }
  const put = (at, len) => { const b = breath(len, v * (kind === 'gen' ? .9 : .5)); for (let i = 0; i < len && at + i < n; i++) o[at + i] += b[i]; };
  put(Math.floor(SR * .6), Math.floor(SR * .5)); put(n - Math.floor(SR * 1.2), Math.floor(SR * .5));
  const W = Math.floor(SR * .02); let quiet = 0; for (let i = 0; i < x.length; i += W) { let e = 0; for (let j = 0; j < W && i + j < x.length; j++) e += x[i + j] * x[i + j]; e = Math.sqrt(e / W); if (e < v * .05) quiet += W; else { if (quiet > SR * .35) put(pad + i - quiet + Math.floor(quiet * .2), Math.min(Math.floor(SR * .45), Math.floor(quiet * .6))); quiet = 0; } }
  return o;
}
const T = [['voice/hymn-grace-1.mp3', 'grace'], ['voice/hymn-friend-1.mp3', 'friend'], ['voice/sl-f-run_slow.mp3', [9, 7, 4, 2, 0]], ['voice/sl-m-run_slow.mp3', [9, 7, 4, 2, 0]], ['voice/sl-f-run_mid.mp3', [9, 7, 4, 2, 0]]];
const read = (f, sr) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
(async () => {
  const R = {}, bad = [];
  for (const kind of ['clean', 'room', 'gen']) {
    let ok = 0, all = 0, ex = 0; for (const [f, w] of T) { const l = (await S.run([make(wav(f), kind)], SR)).notes, want = Array.isArray(w) ? w : H.find(h => h.id === w).parts.s.flat().filter(n => n[0] !== null).map(n => n[0]); let best = null; for (let d = 30; d < 90; d++) { const r = match(l.map(n => n.m - d), want); if (!best || r.ok - r.extra - r.bad > best.ok - best.extra - best.bad) best = r; } ok += best.ok; all += best.all; ex += best.extra; }
    const z = (await S.run([make(new Float32Array(SR * 6).map(() => rnd() * 1e-4), kind === 'clean' ? 'room' : kind)], SR)).notes.length;
    R[kind] = { ok, all, ex, z }; console.log(`${kind.padEnd(5)} notes right ${ok}/${all}, extra ${ex}, notes from the noise alone ${z}`);
  }
  if (process.argv[2]) { const D = process.argv[2], fl = fs.readdirSync(D).filter(f => f.endsWith('.wav')); let n = 0, shown = 0; for (const f of fl) { const o = await S.run([read(`${D}/${f}`, 16000)], 16000); n += o.notes.length; if (o.notes.length >= 3 && o.clear >= .45) shown++; } R.esc = { n, shown, of: fl.length }; console.log(`room sounds alone: ${n} notes from ${fl.length} clips, ${shown} clips would show notes`); }
  if (process.argv[3]) { const D = process.argv[3], set = JSON.parse(fs.readFileSync(`${D}/set.json`)); let ok = 0, all = 0, ex = 0, miss = 0; for (const s of set) { const o = await S.run([read(`${D}/${s.f}`, 16000)], 16000), r = match(o.notes.map(n => n.m), s.notes.map(n => Math.round(n[0]))); ok += r.ok; all += r.all; ex += r.extra; miss += r.miss; } R.ace = { ok, all, ex, miss }; console.log(`known lines (${set.length}): notes right ${ok}/${all} (${Math.round(100 * ok / all)}%), missed ${miss}, extra ${ex}`); }
  /* floors, from 30 December 2026: clean 100/110 and 43 extra (62 before), room 99, generator 82; 0 notes from noise alone; ESC 56 notes, 6 clips; ACE 720/802, 7 extra */
  if (R.clean.ok < 98 || R.clean.ex > 48) bad.push('clean'); if (R.room.ok < 96 || R.room.ex > 48) bad.push('room'); if (R.gen.ok < 78 || R.gen.ex > 16) bad.push('generator');
  for (const k of ['clean', 'room', 'gen']) if (R[k].z) bad.push(k + ' noise alone');
  if (R.esc && (R.esc.shown > 7 || R.esc.n > 60)) bad.push('room sounds'); if (R.ace && (R.ace.ok / R.ace.all < .88 || R.ace.ex > 12)) bad.push('known lines');
  console.log(bad.length ? 'FAILED ' + bad.join(', ') : 'ALL GOOD'); process.exitCode = bad.length ? 1 : 0;
})();
