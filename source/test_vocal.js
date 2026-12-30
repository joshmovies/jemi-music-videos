/* how often the Voice lab checks (vocal.js) are right, on labelled recordings of trained singers.
   The recordings are short clips of VocalSet (CC BY 4.0, Wilkins and others 2018) in voice/sl-*.mp3.
   Some clips are real labelled takes (the vowels, the breathy "ah", the straight runs, the sirens).
   Others were made from a real take for the app's older tests (a hard or breathy start, a smeared run, a crack in a siren): they test the maths, not real singers, and the counts below say which is which.
   usage: node source/test_vocal.js   (prints a score for every check; fails only if a check falls below what it scored when it was written) */
global.Voice = require('../voice.js'); const Vocal = require('../vocal.js'), Scribe = require('../scribe.js'), { execFileSync } = require('child_process');
const SR = 16000, rd = n => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', __dirname + '/../voice/' + n + '.mp3', '-ac', '1', '-ar', '' + SR, '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const join = (...l) => { const gap = new Float32Array(SR * .3), all = []; let t = 0; const segs = []; for (const x of l) { all.push(gap); t += .3; segs.push([t, t + x.length / SR]); all.push(x); t += x.length / SR; } all.push(gap); const o = new Float32Array(all.reduce((a, b) => a + b.length, 0)); let k = 0; for (const a of all) { o.set(a, k); k += a.length; } return { x: o, segs }; };
const res = []; const row = (check, kind, right, of, note = '') => { res.push({ check, kind, right, of }); console.log(`${check.padEnd(28)} ${kind.padEnd(9)} ${right} of ${of} right${note ? '  ' + note : ''}`); };
(async () => {
  /* 1 dynamics: a real held note with the loudness turned up and down, against the same note flat */
  { const x = rd('sl-f-ah_long'), n = x.length, ramp = (f) => x.map((v, i) => v * f(i / n)); let r = 0;
    const sw = Vocal.swell(ramp(p => Math.pow(10, (-18 + 36 * Math.min(p, 1 - p)) / 20))), fl = Vocal.swell(x), cr = Vocal.swell(ramp(p => Math.pow(10, (-18 + 18 * p) / 20)));
    if (sw.ok && sw.score >= 60) r++; if (fl.ok && fl.score <= 30) r++; if (cr.ok && cr.score < sw.score) r++;
    row('Dynamics (swell)', 'made', r, 3, `swell ${sw.score}, flat ${fl.score}, louder only ${cr.score}`); }
  /* 2 onsets */
  { const T = [['sl-f-ah_balanced', 'balanced', 'made'], ['sl-m-ah_balanced', 'balanced', 'made'], ['sl-f-ah_hard', 'hard', 'made'], ['sl-m-ah_hard', 'hard', 'made'], ['sl-f-hah', 'breathy', 'made'], ['sl-m-hah', 'breathy', 'made'], ['sl-f-try_hard', 'hard', 'made'], ['sl-f-try_balanced', 'balanced', 'made'], ['sl-f-on_balanced', 'balanced', 'made']];
    let r = 0; const got = []; for (const [n, want] of T) { const l = Vocal.onsets(rd(n)), k = l.length ? l[0].kind : 'none'; if (k === want) r++; got.push(n.replace('sl-', '') + ':' + k); }
    row('Clean onsets', 'made', r, T.length, got.join(' ')); }
  /* 3 riffs: straight runs score higher than the smeared one */
  { const sc = {}; for (const n of ['sl-f-run_slow', 'sl-f-run_mid', 'sl-f-run_ah', 'sl-f-run_smear', 'sl-m-run_slow', 'sl-m-run_mid', 'sl-m-run_smear']) { const x = rd(n), o = await Scribe.run([x], SR); sc[n] = Vocal.riff(o.notes, Vocal.frames(x)).score; }
    let r = 0, of = 0; for (const g of ['f', 'm']) for (const n of Object.keys(sc).filter(k => k.startsWith('sl-' + g) && !k.endsWith('smear'))) { of++; if (sc[n] > sc[`sl-${g}-run_smear`] + 10) r++; }
    row('Riffs: clean beats smeared', 'real+made', r, of, JSON.stringify(sc).replace(/sl-|"/g, '')); }
  /* 4 own song against its melody: the run sung right, a wrong note put in, a note left out */
  { const x = rd('sl-f-run_slow'), o = await Scribe.run([x], SR), got = o.notes, ref = got.map(n => ({ m: Math.round(n.p === undefined ? n.m : n.p) + 2 })); let r = 0;
    const a = Vocal.against(ref, got); if (a.ok && a.right === ref.length) r++;
    const wrong = ref.map((n, i) => i === 2 ? { m: n.m + 3 } : n), b = Vocal.against(wrong, got); if (b.ok && b.wrong + b.missed >= 1 && b.right === ref.length - 1) r++;
    const more = [...ref.slice(0, 2), { m: ref[1].m + 5 }, ...ref.slice(2)], c = Vocal.against(more, got); if (c.ok && c.missed === 1) r++;
    row('Own song against melody', 'real', r, 3, `${got.length} notes heard`); }
  /* 5 tone: breathy against clear, on held notes below 400 Hz */
  { const T = [['sl-f-ah_breathy', 1], ['sl-m-ah_breathy', 1], ...['ah', 'eh', 'oh', 'oo', 'ee'].flatMap(v => [['sl-f-' + v, 0], ['sl-m-' + v, 0]]), ['sl-f-vibrato_real', 0]];
    let r = 0, fa = 0, hit = 0; for (const [n, br] of T) { const t = Vocal.tone(rd(n)), said = t.ok && t.say.some(s => s.id === 'breathy') ? 1 : 0; if (said === br) r++; else if (said) fa++; if (said && br) hit++; }
    row('Tone: breathy (Beta)', 'real', r, T.length, `${hit} of 2 breathy takes caught, ${fa} clear takes called breathy`);
    console.log('  Tight, nasal and thin tone: no labelled recordings, not shown to singers.'); }
  /* 6 registers */
  { let r = 0; const g = {}; for (const [n, crack] of [['sl-f-siren', 0], ['sl-m-siren', 0], ['sl-f-siren_flip', 1], ['sl-m-siren_flip', 1]]) { const o = Vocal.registers(rd(n)), c = o.ok ? o.events.filter(e => e.kind === 'crack').length : -1; g[n.replace('sl-', '')] = c; if ((c > 0) === !!crack) r++; }
    row('Registers: finds the crack (Beta)', 'real+made', r, 4, JSON.stringify(g).replace(/"/g, '')); }
  /* 7 vowels */
  { const names = ['ah', 'eh', 'ee', 'oh', 'oo']; let r = 0, of = 0; const said = [];
    for (const g of ['f', 'm']) { const j = join(...names.map(v => rd(`sl-${g}-${v}`))), o = Vocal.vowels(j.x, j.segs, names); of += 5; if (o.ok) { r += o.right; said.push(g + ':' + o.heard.join(',')); } else said.push(g + ': no answer'); }
    row('Vowels (Beta)', 'real', r, of, said.join('  ')); }
  /* 7b diction: counting the sung syllables ("yah" 5 times, "hoo" 3 times) */
  { let r = 0; const g = []; for (const [n, want] of [['sl-f-yah5', 5], ['sl-m-yah5', 5], ['sl-f-hoo3', 3], ['sl-m-hoo3', 3]]) { const k = Vocal.syllables(rd(n)).n; if (k === want) r++; g.push(`${n.replace('sl-', '')}:${k}`); }
    row('Diction: counts syllables (Beta)', 'real', r, 4, g.join(' ')); }
  /* 7c diction drills (5.1): a line that keeps sounding (real runs and held notes) against the same singer's words with gaps; and words counted */
  { const cat = (...l) => { const g = new Float32Array(SR * .45), a = []; for (const x of l) a.push(g, x); a.push(g); const o = new Float32Array(a.reduce((s, b) => s + b.length, 0)); let k = 0; for (const b of a) { o.set(b, k); k += b.length; } return o; };
    let r = 0, w = 0; const g = []; for (const s of ['f', 'm']) { for (const n of ['run_mid', 'run_slow', 'hoo_long']) { const l = Vocal.legato(rd(`sl-${s}-${n}`)); if (l.ok && l.share >= .7 && l.breaks <= 1) r++; g.push(`${s}-${n}:${l.share}`); }
      const ch = cat(rd(`sl-${s}-mah`), rd(`sl-${s}-hah`), rd(`sl-${s}-yah`), rd(`sl-${s}-hey1`)), l = Vocal.legato(ch); if (l.ok && !(l.share >= .7 && l.breaks <= 1)) r++; g.push(`${s}-gaps:${l.share}`);
      if (Vocal.words(ch).n === 4) w++; if (Vocal.words(rd(`sl-${s}-hoo3`)).n === 3) w++; }
    row('Diction: smooth line (Beta)', 'real', r, 8, g.join(' ')); row('Diction: counts words (Beta)', 'real', w, 4); }
  /* 8 band behind the voice: a sung phrase alone, and the same phrase over a made backing (piano chords from the app's own piano note and a bass line) */
  { const v = join(...['ah', 'eh', 'run_mid', 'oh', 'yah', 'oo', 'run_slow'].map(k => rd('sl-f-' + k))).x, p = rd('piano-1'), n = v.length, back = new Float32Array(n), at = (src, rate, off, g) => { for (let i = 0; off + i < n && i * rate < src.length - 1; i++) back[off + i] += g * src[Math.floor(i * rate)]; };
    for (let t = 0, k = 0; t < n; t += SR, k++) { for (const st of [0, 4, 7]) at(p, Math.pow(2, (st + (k % 2 ? 5 : 0)) / 12), t, .35); for (let i = 0; i < SR && t + i < n; i++) back[t + i] += .5 * Math.sin(2 * Math.PI * (k % 2 ? 87.3 : 65.4) * i / SR) * Math.exp(-i / SR * 2); }
    const mix = v.map((s, i) => s + back[i]), soft = v.map((s, i) => s + .3 * back[i]); let r = 0; const a = Vocal.band(v), b = Vocal.band(mix), c = Vocal.band(soft);
    if (a.ok && !a.band) r++; if (b.ok && b.band) r++; if (c.ok && c.band) r++;
    const w = o => o.ok ? (o.band ? 'band' : 'no band') : 'no answer'; row('Band behind the voice', 'real+made', r, 3, `alone: ${w(a)}, over backing: ${w(b)}, over a quiet backing: ${w(c)}`); }
  console.log('\nPosture, breathing from the side and stage presence use the camera; test_lab.py checks they run. They have no labelled videos, so they stay Beta.');
  const floor = { 'Dynamics (swell)': 3, 'Clean onsets': 7, 'Own song against melody': 3, 'Tone: breathy (Beta)': 12, 'Registers: finds the crack (Beta)': 4, 'Vowels (Beta)': 9, 'Band behind the voice': 3, 'Diction: counts syllables (Beta)': 3, 'Diction: smooth line (Beta)': 8, 'Diction: counts words (Beta)': 4, 'Riffs: clean beats smeared': 3 };
  const bad = res.filter(q => floor[q.check] !== undefined && q.right < floor[q.check]); console.log(bad.length ? 'FAILED ' + bad.map(q => q.check).join(', ') : 'ALL PASSED'); process.exit(bad.length ? 1 : 0);
})();
