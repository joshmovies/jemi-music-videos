/* The Voice lab (version 5.0, Sing > Voice lab): the closer checks that came after the first exercises. vocal.js does the listening, camera.js the looking, Scribe the writing down.
   Loaded before app.js; it uses that file's helpers when a screen opens. Recordings stay on the phone, as everywhere else, except when a singer chooses to let the mentor listen.
   BETA checks give advice only: they never change a score, points or a level until real singers have tested them (Joshua, 25 December 2026). Their results show a Beta tag.
   tight, nasal and thin tone are measured (vocal.js) but NOT shown: with no labelled recordings to test them on, they could be no better than guessing. TONE_SHOW opens them */
'use strict';
const TONE_SHOW = ['breathy'];
const Lab = (() => {
  const LIST = [
    { id: 'swell', t: 'Loud and soft', s: 'A swell on 1 note: soft, loud, soft', k: 'dyn' },
    { id: 'onset', t: 'Clean starts', s: 'How each note begins', k: 'dyn' },
    { id: 'myriff', t: 'Your own riff', s: 'Sing a run and see every note', k: 'runs' },
    { id: 'mysong', t: 'Your song, note by note', s: 'Against its real tune', k: 'runs' },
    { id: 'siren', t: 'Your break', s: 'From chest voice to head voice', k: 'tone', beta: 1 },
    { id: 'vowels', t: 'Vowels', s: 'Ah, eh, ee, oh, oo', k: 'tone', beta: 1 },
    { id: 'diction', t: 'Diction', s: 'Crisp consonants, even syllables', k: 'tone', beta: 1 },
    { id: 'perform', t: 'Your performance video', s: 'How you stand and carry the song', k: 'show', beta: 1 },
    { id: 'side', t: 'Breathing, from the side', s: 'Belly, ribs and shoulders', k: 'show', beta: 1 }];
  const GROUPS = { dyn: 'Loudness and starts', runs: 'Runs and songs', tone: 'Tone and words', show: 'On camera' };
  const name = id => (LIST.find(l => l.id === id) || {}).t;
  const isBeta = id => !!(LIST.find(l => l.id === id) || {}).beta;

  /* ---- recording ---- */
  /* the microphone for up to `secs` seconds. draw(t, p, pts) is called every frame; stop() ends it early. Gives { pts, blob } */
  function record(secs, draw, quit) {
    let raf = 0, done = false, t0 = 0, res; const pts = [], end = new Promise(ok => { res = ok; });
    const stop = async () => { if (done) return; done = true; cancelAnimationFrame(raf); const blob = await Voice.stopRec(); Voice.close(); res({ pts, blob }); };
    (async () => {
      try { await Voice.open(); } catch (e) { done = true; return res({ err: e }); }
      if (quit && quit()) { Voice.close(); return res({ quit: 1 }); }
      Voice.startRec(); t0 = performance.now();
      const f = () => { if (done) return; const t = (performance.now() - t0) / 1000, p = Voice.read(); pts.push({ t, f: p.f, rms: p.rms }); if (draw) draw(t, p, pts); if (quit && quit()) { done = true; Voice.stopRec(); Voice.close(); return res({ quit: 1 }); } t < secs ? raf = requestAnimationFrame(f) : stop(); }; f();
    })();
    return { end, stop };
  }
  /* the recording as 1 channel at 16 kHz, or null if this phone can't read it back */
  async function pcm(blob) { try { if (!blob || !blob.size) return null; const a = await Voice.audio().decodeAudioData(await blob.arrayBuffer()); return Scribe.mono(Array.from({ length: Math.min(2, a.numberOfChannels) }, (_, i) => a.getChannelData(i)), a.sampleRate); } catch (e) { return null; } }
  /* the live pitch frames on a 10 ms grid, for when the recording can't be read back */
  function fromPts(pts) {
    if (!pts.length) return { f: new Float32Array(0), r: new Float32Array(0), c: new Float32Array(0) }; const n = Math.floor(pts[pts.length - 1].t * 100), f = new Float32Array(n), r = new Float32Array(n), c = new Float32Array(n); let j = 0;
    for (let i = 0; i < n; i++) { while (j < pts.length - 1 && pts[j + 1].t <= i / 100) j++; f[i] = pts[j].f || 0; r[i] = pts[j].rms || 0; c[i] = f[i] ? 1 : 0; } return { f, r, c, t: i => i / 100 };
  }
  const noteFor = (span = 0, bias = .35) => { const r = S.range || { lo: 52, hi: 67 }; return Math.round(r.lo + (r.hi - r.lo - span) * bias); };
  const hearNote = (m, len = 1.6) => Voice.play([{ m, at: 0, len }]);
  const busy = h => show(`<div style="text-align:center;padding-top:22vh"><img src="art/mic.webp" alt="" class="pop" style="width:110px;margin:0 auto 18px"><p class="hand" style="font-size:26px">${h}</p></div>`, { bare: true });
  const stopBtn = '<button class="stop" id="x" aria-label="Stop"><span style="width:30px;height:30px;background:var(--ink);border-radius:6px"></span></button>';

  /* ---- the result page every check shares ---- */
  /* o: { id, score (left out for Beta), h, fix, drill, more (HTML), beta, blob, ctx (what the mentor is told), again } */
  function report(o) {
    screen = 'labresult'; let pts = 0; const scored = !o.beta && typeof o.score === 'number';
    if (scored) { pts = award(o.id, o.score); const t = keepScore(o.id, o.score); if (o.blob && o.blob.size) Takes.add({ t, x: o.id, s: o.score, d: day() }, o.blob).catch(() => { }); } else earn(0);   /* any check counts as singing today, for the streak */
    show(`${back('lab')}${scored ? `<div style="text-align:center"><p class="hand" style="font-size:22px;color:var(--rust)">${esc(name(o.id))}</p><p class="big pop">${o.score}</p><p class="sm">out of 100${pts ? ` <span class="hand" style="color:var(--teal);font-size:20px">+${pts} points</span>` : ''}</p></div>` : `<p class="hand" style="font-size:22px;color:var(--rust)">${esc(name(o.id))} <i class="tag">Beta</i></p>`}
    <h1 style="font-size:31px;margin-top:12px">${esc(o.h)}</h1>${o.fix ? `<div class="pt" style="margin-top:12px">${BANG}<p>${esc(o.fix)}</p></div>` : ''}${o.more || ''}
    <div class="box sun" style="margin-top:16px"><p class="hand" style="font-size:23px">Your drill</p><p style="margin:2px 0 12px">${esc(o.drill)}</p><button class="btn" data-go="${o.again || o.id}">Do it again ${ARROW}</button></div>
    ${o.blob && o.blob.size ? listenBtn() : ''}${o.beta ? '<p class="sm mute" style="margin-top:14px">Beta: this is advice only. It does not change your scores until real singers have tested it.</p>' : ''}<button class="link" data-go="lab">Back to the Voice lab</button>`, { bare: true });
    if (o.blob && o.blob.size) wireListen(o.blob, o.ctx || name(o.id));
    Fun.win(scored ? o.score : 0);
  }
  /* the small Beta box under an exercise's result: the tone, and loudness that never moved */
  async function toneBox(blob, el) {
    const x = await pcm(blob); if (!x || !el || !el.isConnected) return; const t = Vocal.tone(x), d = Vocal.dynamicsNote(x), say = (t.ok ? t.say.filter(s => TONE_SHOW.includes(s.id)) : []);
    const l = say.map(s => `<p><b>${esc(s.h)}</b> ${esc(s.d)}</p>`).concat(d ? [`<p>${esc(d)}</p>`] : []); if (!l.length) return;
    el.innerHTML = `<div class="box card" style="padding:14px 16px"><p class="hand" style="font-size:21px">Your tone <i class="tag">Beta</i></p><div class="stack" style="gap:6px;margin-top:4px">${l.join('')}</div></div>`;
  }

  /* ---- 11. the mentor listens (optional; asked every time, because the recording leaves the phone) ---- */
  const listenBtn = () => disk.get('.nolisten') ? '' : `<div id="lsn" style="margin-top:12px"><button class="btn line" id="lb">Let the mentor listen <i class="tag">Beta</i></button></div>`;
  function wireListen(blob, what) {
    on('#lb', () => {
      const box = $('#lsn'); if (!box) return;
      box.innerHTML = `<div class="box pink"><b>Send this recording to Google?</b><p class="sm" style="margin:6px 0 12px">To listen, the mentor sends this recording to Google's Gemini. Google gets the sound of your voice. MusicMentor does not keep it, and we ask every time. Your other recordings stay on this phone.</p><div class="two"><button class="btn line" id="ln">No, keep it here</button><button class="btn" id="ly">Yes, send it</button></div></div>`;
      on('#ln', () => { box.innerHTML = '<p class="sm mute">Nothing was sent.</p>'; });
      on('#ly', async () => {
        if (!acct) { box.innerHTML = `<div class="box card"><p>Save your progress online first. It opens the mentor.</p><button class="btn" data-go="account" style="margin-top:10px">Save it online ${ARROW}</button></div>`; return; }
        box.innerHTML = '<p class="hand" style="font-size:22px">The mentor is listening…</p>';
        try {
          const wav = await toWav(blob, 16000), b = new Uint8Array(wav.slice(0, 44 + 16000 * 2 * 14)); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
          const j = await api('listen', { key: acct.key, audio: btoa(s), what: String(what).slice(0, 300), level: LEVELS[level()].name }, 60000);
          if (!box.isConnected) return; box.innerHTML = j.off || !j.text ? '<div class="box card"><p>The mentor can\'t listen yet. Joshua is switching it on.</p></div>' : `<div class="box mint"><p class="hand" style="font-size:21px">The mentor heard</p><p style="margin-top:4px">${esc(j.text)}</p><p class="sm" style="margin-top:8px">Google heard this recording. MusicMentor did not keep it.</p></div>`;
        } catch (e) { if (box.isConnected) box.innerHTML = `<div class="box card"><p>${e.why === 'bad' ? 'The mentor can\'t listen yet. Joshua is switching it on.' : esc(saying(e))}</p></div>`; }
      });
    });
  }

  /* a canvas with the voice's line and a guide behind it */
  function canvas(h = 200) { return `<div class="box card" style="padding:10px"><canvas id="lc" height="${h}"></canvas></div>`; }

  return { LIST, GROUPS, name, isBeta, record, pcm, fromPts, noteFor, hearNote, busy, stopBtn, report, toneBox, listenBtn, wireListen, canvas };
})();

/* ---- the little things that make a win feel like one (version 5.0) ---- */
const Fun = (() => {
  /* a short rising chime, made on the phone: no sound file */
  function chime(big) {
    try {
      if (disk.get('.quiet')) return; const c = Voice.audio(), t0 = c.currentTime + .02, out = c.createGain(); out.gain.value = .22; out.connect(c.destination);
      (big ? [72, 76, 79, 84] : [76, 79, 84]).forEach((m, i) => { const o = c.createOscillator(), g = c.createGain(), t = t0 + i * .09; o.type = 'triangle'; o.frequency.value = Voice.hz(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g); g.connect(out); o.start(t); o.stop(t + .55); });
    } catch (e) { }
  }
  /* hand-drawn sparks that burst from the middle of the screen */
  function burst() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const b = document.createElement('div'); b.className = 'burst'; b.setAttribute('aria-hidden', 'true');
    const C = ['#EBA72C', '#D9531E', '#1F7A73', '#F3B9B2', '#7FB5AC']; b.innerHTML = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 2 * Math.PI, r = 90 + (i % 3) * 30; return `<i style="--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r)}px;--r:${Math.round(a * 57)}deg;background:${C[i % 5]};animation-delay:${(i % 4) * 30}ms"></i>`; }).join('');
    document.body.appendChild(b); setTimeout(() => b.remove(), 1200);
  }
  /* a good result: the chime and the burst. score 0 = just showed up */
  function win(score, big) { if (big || score >= 75) { chime(big); burst(); } else if (score >= 60) chime(); }
  return { chime, burst, win };
})();

const LabScreens = {
  lab() {
    if (!S.range) { afterRange = 'lab'; return go('range'); }
    const line = l => `<button class="set" data-go="${l.id}"><span class="grow">${esc(l.t)}${l.beta ? ' <i class="tag">Beta</i>' : ''}<br><span class="sm mute" style="font-weight:400">${esc(l.s)}</span></span>${S.best[l.id] !== undefined ? `<span class="val">Best ${S.best[l.id]}</span>` : ''}${ic('<path d="M9 5l7 7-7 7"/>', 18, 2.4)}</button>`;
    show(`${back('practise')}<div class="row between"><div class="grow"><h1>Voice lab</h1><p class="say">Listen closer.</p></div><img src="art/mic.webp" alt="" style="width:88px"></div>
    <p class="mute" style="margin:12px 0 4px">Each check listens for one thing and tells you what to do about it. Beta checks give advice only, until real singers have tested them.</p>
    ${Object.entries(Lab.GROUPS).map(([k, g]) => `<h3 class="sh">${g}</h3><div class="sets">${Lab.LIST.filter(l => l.k === k).map(line).join('')}</div>`).join('')}`, { bare: true });
  },
  /* ---- 1. a swell ---- */
  swell() {
    const m = Lab.noteFor(0, .35); let snd = null, rec = null; leave = () => { snd && snd.stop(); rec && rec.stop(); };
    show(`${back('lab')}<h1 style="font-size:36px">Loud and soft.</h1><p class="say">On ${Voice.noteName(m)}, on "ah".</p><div class="stack" style="margin:16px 0;gap:10px"><p class="li">Start as softly as you can, with the note still ringing.</p><p class="li">Grow to full voice over 4 counts, then shrink back over 4.</p><p class="li">The note stays the same the whole time.</p></div>${Lab.canvas(170)}<div class="two" style="margin-top:14px"><button class="btn line" id="hr">Hear the note</button><button class="btn" id="go1">Sing it</button></div>`, { bare: true });
    const cv = $('#lc'), [c, w, h] = fit(cv), LEN = 8.5;
    const draw = (t, pts) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#EBA72C'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(10, h - 20); c.lineTo(w / 2, 22); c.lineTo(w - 10, h - 20); c.stroke();
      if (pts) { const top = Math.max(.02, ...pts.map(p => p.rms)); c.strokeStyle = '#1F7A73'; c.lineWidth = 4; c.beginPath(); pts.forEach((p, i) => { const x = 10 + p.t / LEN * (w - 20), d = 20 * Math.log10(Math.max(p.rms, 1e-5) / top), y = h - 20 - Math.max(0, (d + 30) / 30) * (h - 42); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.strokeStyle = '#1B1712'; c.lineWidth = 2; c.beginPath(); c.moveTo(10 + t / LEN * (w - 20), 4); c.lineTo(10 + t / LEN * (w - 20), h - 4); c.stroke(); } };
    draw(0);
    on('#hr', () => { snd && snd.stop(); snd = Lab.hearNote(m, 2); });
    on('#go1', async () => {
      snd && snd.stop(); $('#go1').disabled = true; snd = Lab.hearNote(m, 1.2); await new Promise(ok => setTimeout(ok, 1400));
      rec = Lab.record(LEN, (t, p, pts) => draw(t, pts)); const r = await rec.end; leave = null; if (r.err) return noMic(r.err);
      Lab.busy('Listening back…'); const x = await Lab.pcm(r.blob), s = x ? Vocal.swell(x) : { ok: false };
      if (!s.ok) return Lab.report({ id: 'swell', beta: 1, h: 'We could not hear a long enough note.', drill: 'Hold the phone a hand\'s length away and sing one long "ah" for the whole 8 seconds.' });
      Lab.report({ id: 'swell', score: s.score, h: s.score >= 75 ? `A ${s.range} dB swell. Well controlled.` : `You used ${s.range} dB from soft to loud.`, fix: s.fix, drill: s.drill, blob: r.blob, ctx: 'A messa di voce (soft, loud, soft) on one held note',
        more: `<div class="three" style="margin-top:14px"><div class="${s.parts.range >= 70 ? 'mint' : 'sun'}"><span class="sm">Range</span><b>${s.range} dB</b></div><div class="${s.parts.shape >= 70 ? 'mint' : 'sun'}"><span class="sm">Shape</span><b>${s.parts.shape >= 70 ? 'Even' : 'Uneven'}</b></div><div class="${s.parts.pitch >= 70 ? 'mint' : 'pink'}"><span class="sm">Pitch moved</span><b>${Math.abs(s.drift)} cents</b></div></div>` });
    });
  },
  /* ---- 2. onsets ---- */
  onset() {
    const m = Lab.noteFor(0, .3); let snd = null, rec = null; leave = () => { snd && snd.stop(); rec && rec.stop(); };
    show(`${back('lab')}<h1 style="font-size:36px">Clean starts.</h1><p class="say">5 short "ah"s on ${Voice.noteName(m)}.</p><div class="stack" style="margin:16px 0;gap:10px"><p class="li">Each time the circle fills, sing a short "ah" and stop.</p><p class="li">Start the tone and the air at the same moment: no "h" in front, no click in the throat.</p></div><div id="ring" style="height:150px;display:grid;place-items:center"><div class="bub" id="bub"><b id="bn">5</b></div></div><div class="two" style="margin-top:14px"><button class="btn line" id="hr">Hear the note</button><button class="btn" id="go1">Start</button></div>`, { bare: true });
    on('#hr', () => { snd && snd.stop(); snd = Lab.hearNote(m); });
    on('#go1', async () => {
      snd && snd.stop(); $('#go1').disabled = true; snd = Lab.hearNote(m, 1.2); await new Promise(ok => setTimeout(ok, 1500)); const bub = $('#bub'), bn = $('#bn');
      rec = Lab.record(9.6, t => { const k = Math.floor((t - .4) / 1.8), ph = ((t - .4) % 1.8) / 1.8; if (!bub) return; if (t < .4 || k > 4) { bub.style.transform = 'scale(.4)'; return; } bub.style.transform = `scale(${ph < .45 ? 1 : .45})`; bub.classList.toggle('on', ph < .45); bn.textContent = ph < .45 ? 'Ah' : String(5 - k - 1 || ''); });
      const r = await rec.end; leave = null; if (r.err) return noMic(r.err); Lab.busy('Listening to each start…'); const x = await Lab.pcm(r.blob), o = x ? Vocal.onsetReport(x, 5) : { ok: false };
      if (!o.ok) return Lab.report({ id: 'onset', beta: 1, h: x ? 'We could not hear separate notes.' : 'This phone could not read the recording back.', drill: 'Sing 5 short notes with a clear gap between them, each when the circle fills.' });
      const word = { balanced: 'Clean', breathy: 'Breathy', hard: 'Hard' };
      Lab.report({ id: 'onset', score: o.score, h: o.list.length < 5 ? `We heard ${o.list.length} of the 5 starts, and ${o.good} ${o.good === 1 ? 'was' : 'were'} clean.` : `${o.good} of ${o.list.length} starts were clean.`, fix: o.fix, drill: o.drill, blob: r.blob, ctx: 'Five short notes, practising balanced onsets (no breathy start, no glottal click)',
        more: `<div class="box card" style="margin-top:14px;padding:12px 16px">${o.list.map((q, i) => `<div class="row between" style="min-height:38px;border-bottom:1.5px dashed #CDBFA5"><span>Start ${i + 1}</span><b class="hand" style="font-weight:400;font-size:21px;color:${q.kind === 'balanced' ? 'var(--teal)' : 'var(--rust)'}">${word[q.kind]}</b></div>`).join('')}</div>` });
    });
  },
  /* ---- 3. a singer's own riff ---- */
  myriff() {
    let rec = null; leave = () => rec && rec.stop();
    show(`${back('lab')}<h1 style="font-size:36px">Your own riff.</h1><p class="say">Up to 10 seconds.</p><div class="stack" style="margin:16px 0;gap:10px"><p class="li">Sing one run or riff you like, on "ah" or on its words.</p><p class="li">We write down every note and check that each one landed clearly, in tune, in the scale you chose.</p></div><div class="box card" style="padding:12px"><canvas id="cv" height="150"></canvas></div><div id="ctl" style="margin-top:14px"><button class="btn" id="go1">Sing it</button></div>`, { bare: true });
    const g = trail($('#cv')); g([], 0);
    on('#go1', async () => {
      $('#ctl').innerHTML = `${Lab.stopBtn}<p class="hand" style="font-size:21px;margin-top:8px;text-align:center">Tap to stop</p>`; rec = Lab.record(10, (t, p, pts) => g(pts, t)); on('#x', () => rec.stop());
      const r = await rec.end; leave = null; if (r.err) return noMic(r.err); Lab.busy('Writing down your notes…'); const x = await Lab.pcm(r.blob); if (!x) return Lab.report({ id: 'myriff', beta: 1, h: 'This phone could not read the recording back.', drill: 'Try again. If it happens again, use Song to notes on a computer.' });
      const n = await Scribe.run([x], Scribe.SR), q = Vocal.riff(n.notes, Vocal.frames(x));
      if (!q.ok) return Lab.report({ id: 'myriff', beta: 1, h: 'We heard fewer than 3 notes.', drill: 'A riff needs at least 3 notes. Sing it a little louder, away from noise.' });
      Lab.report({ id: 'myriff', score: q.score, h: `${q.n} notes, ${q.rate} a second, in ${q.key} ${q.scale}.`, fix: q.fix, drill: q.drill, blob: r.blob, ctx: `The singer's own riff: ${q.n} notes, ${q.rate} notes a second, in ${q.key} ${q.scale}`,
        more: `<div class="three" style="margin-top:14px"><div class="${q.parts.clear >= 70 ? 'mint' : 'pink'}"><span class="sm">Clear notes</span><b>${q.clear} of ${q.n}</b></div><div class="${q.out ? 'sun' : 'mint'}"><span class="sm">Outside the scale</span><b>${q.out}</b></div><div class="${q.parts.even >= 70 ? 'mint' : 'sun'}"><span class="sm">Even</span><b>${q.parts.even >= 70 ? 'Yes' : 'Not yet'}</b></div></div>` });
    });
  },
  /* ---- 4. a song against its real tune ---- */
  mysong(a) {
    const L = Songs.list().filter(s => s.parts && s.parts.lead && s.parts.lead.length >= 3);
    if (!a) return show(`${back('lab')}<h1 style="font-size:36px">Your song, note by note.</h1><p class="say">A wrong note in tune is still wrong.</p><div class="stack" style="margin:16px 0;gap:10px"><p class="li">First give us the real tune: sing it slowly and carefully in Song to notes, or put in a recording of it. Correct any note there.</p><p class="li">Then sing the song here, and we mark every note against that tune.</p></div>${L.length ? `<h3 class="sh">Pick the tune</h3><div class="sets">${L.map(s => `<button class="set" data-go="mysong/${s.id}"><span class="grow">${esc(s.title)}<br><span class="sm mute" style="font-weight:400">${s.parts.lead.length} notes</span></span>${ic('<path d="M9 5l7 7-7 7"/>', 18, 2.4)}</button>`).join('')}</div>` : '<div class="box card"><p>You have no tunes yet.</p></div>'}<button class="btn line" data-go="tonotes" style="margin-top:16px">Give a new tune in Song to notes</button>`, { bare: true });
    const s = Songs.get(a); if (!s) return go('mysong'); const ref = s.parts.lead; let rec = null, snd = null; leave = () => { rec && rec.stop(); snd && snd.stop(); };
    const len = Math.min(60, ref[ref.length - 1].at + ref[ref.length - 1].len + 4);
    show(`${back('mysong')}<p class="hand" style="font-size:21px;color:var(--rust)">${esc(s.title)}</p><h1 style="font-size:34px">Sing it, any key.</h1><p class="mute" style="margin:12px 0">${ref.length} notes. Sing without music playing. Up to ${Math.round(len)} seconds.</p><div class="box card" style="padding:12px"><canvas id="cv" height="150"></canvas></div><div id="ctl" style="margin-top:14px"><div class="two"><button class="btn line" id="hr">Hear the tune</button><button class="btn" id="go1">Sing it</button></div></div>`, { bare: true });
    const g = trail($('#cv')); g([], 0);
    on('#hr', () => { snd && snd.stop(); snd = Voice.play(ref.map(n => ({ m: n.m, at: n.at - ref[0].at, len: Math.max(.12, n.len * .95) }))); });
    on('#go1', async () => {
      snd && snd.stop(); $('#ctl').innerHTML = `${Lab.stopBtn}<p class="hand" style="font-size:21px;margin-top:8px;text-align:center">Tap to stop</p>`; rec = Lab.record(len, (t, p, pts) => g(pts, t)); on('#x', () => rec.stop());
      const r = await rec.end; leave = null; if (r.err) return noMic(r.err); Lab.busy('Marking every note…'); const x = await Lab.pcm(r.blob); if (!x) return Lab.report({ id: 'mysong', beta: 1, again: 'mysong/' + a, h: 'This phone could not read the recording back.', drill: 'Try again.' });
      const got = (await Scribe.run([x], Scribe.SR)).notes, q = Vocal.against(ref, got);
      if (!q.ok) return Lab.report({ id: 'mysong', beta: 1, again: 'mysong/' + a, h: 'We heard too few notes to compare.', drill: 'Sing the whole song, a little louder, away from noise.' });
      const doh = s.key === undefined ? ref[0].m : s.key, sf = m => Voice.solfa(((Math.round(m) - doh) % 12 + 12) % 12), bad = q.row.filter(z => z.k !== 'right').slice(0, 12);
      const say = z => z.k === 'wrong' ? `Note ${z.a + 1}: you sang ${sf(got[z.b].m - q.shift)}, the tune has ${sf(ref[z.a].m)}.` : z.k === 'missed' ? `Note ${z.a + 1}: ${sf(ref[z.a].m)} was missed.` : `An extra ${sf(got[z.b].m - q.shift)} after note ${q.row.slice(0, q.row.indexOf(z)).filter(y => y.a !== undefined).length}.`;
      Lab.report({ id: 'mysong', score: q.score, again: 'mysong/' + a, h: `${q.right} of ${q.of} notes were the right notes.`, fix: q.wrong ? `${q.wrong} note${q.wrong > 1 ? 's were' : ' was'} the wrong note, even where ${q.wrong > 1 ? 'they were' : 'it was'} in tune.` : q.missed ? `${q.missed} note${q.missed > 1 ? 's were' : ' was'} missed.` : '',
        drill: q.wrong || q.missed ? 'Play the tune, sing along with it softly twice, then sing the lines you missed on their own before the whole song.' : 'Every note was right. Now sing it with the words and your full voice.', blob: r.blob, ctx: `The singer's own song, "${s.title}", marked against its tune: ${q.right} of ${q.of} notes right`,
        more: `${q.shift ? `<p class="sm mute" style="margin-top:8px">You sang it ${Math.abs(q.shift)} semitone${Math.abs(q.shift) > 1 ? 's' : ''} ${q.shift > 0 ? 'higher' : 'lower'} than the tune you gave. That is fine.</p>` : ''}${bad.length ? `<div class="box card" style="margin-top:14px;padding:12px 16px"><h3 style="margin-bottom:6px">Where it went wrong</h3>${bad.map(z => `<p class="sm" style="padding:6px 0;border-bottom:1.5px dashed #CDBFA5">${esc(say(z))}</p>`).join('')}</div>` : ''}` });
    });
  },
  /* ---- 6. registers (BETA) ---- */
  siren() {
    let rec = null, snd = null; leave = () => { rec && rec.stop(); snd && snd.stop(); }; const lo = S.range.lo, hi = Math.min(S.range.hi + 2, S.range.lo + 20);
    show(`${back('lab')}<h1 style="font-size:36px">Your break. <i class="tag">Beta</i></h1><p class="say">A slow slide, low to high.</p><div class="stack" style="margin:16px 0;gap:10px"><p class="li">On "oo", or on "ng" as in "sing", start on your lowest comfortable note.</p><p class="li">Slide slowly up to a high note and back down, like a siren, following the curve.</p><p class="li">Stay light. Don't push to reach the top.</p></div><div class="box card" style="padding:12px"><canvas id="lc" height="170"></canvas></div><div id="ctl" style="margin-top:14px"><button class="btn" id="go1">Slide</button></div>`, { bare: true });
    const [c, w, h] = fit($('#lc')), LEN = 9, y = m => h - 14 - (m - lo + 1) / (hi - lo + 2) * (h - 28);
    const draw = (t, pts) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#EBA72C'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k <= 40; k++) { const u = k / 40, m = lo + (hi - lo) * Math.sin(Math.PI * u); k ? c.lineTo(10 + u * (w - 20), y(m)) : c.moveTo(10, y(m)); } c.stroke(); if (!pts) return; c.strokeStyle = '#1F7A73'; c.lineWidth = 4; c.beginPath(); let up = false; pts.forEach(p => { if (!p.f) { up = false; return; } const X = 10 + p.t / LEN * (w - 20), Y = y(Voice.midi(p.f)); up ? c.lineTo(X, Y) : c.moveTo(X, Y); up = true; }); c.stroke(); };
    draw(0);
    on('#go1', async () => { $('#ctl').innerHTML = '<p class="hand" style="font-size:22px;text-align:center">Slide with the curve…</p>'; rec = Lab.record(LEN, (t, p, pts) => draw(t, pts)); const r = await rec.end; leave = null; if (r.err) return noMic(r.err);
      Lab.busy('Listening for your break…'); const x = await Lab.pcm(r.blob), g = x ? Vocal.registers(x) : { ok: false };
      if (!g.ok) return Lab.report({ id: 'siren', beta: 1, h: 'We could not hear a long enough slide.', drill: 'Slide for the whole 9 seconds, on one breath if you can, or with one quick breath at the top.' });
      Lab.report({ id: 'siren', beta: 1, h: g.h, drill: g.d, blob: r.blob, ctx: `A slow siren from ${Voice.noteName(g.lo)} to ${Voice.noteName(g.hi)}, listening for the break between chest and head voice`, more: `<p class="sm mute" style="margin-top:10px">You slid from ${Voice.noteName(g.lo)} to ${Voice.noteName(g.hi)}.</p>` }); });
  },
  /* ---- 7. vowels (BETA) ---- */
  vowels() {
    const m = Math.min(Lab.noteFor(0, .25), (S.range.lo + S.range.hi) / 2 > 58 ? 64 : 55), V5 = [['ah', 'as in "father"'], ['eh', 'as in "bed"'], ['ee', 'as in "see"'], ['oh', 'as in "go"'], ['oo', 'as in "food"']], D = 1.7; let rec = null, snd = null; leave = () => { rec && rec.stop(); snd && snd.stop(); };
    show(`${back('lab')}<h1 style="font-size:36px">Vowels. <i class="tag">Beta</i></h1><p class="say">5 vowels on ${Voice.noteName(m)}.</p><p class="mute" style="margin:14px 0">Sing each vowel when it lights up, on the same note, one after the other on one breath if you can.</p><div class="vw" id="vw">${V5.map(([v, s]) => `<div><b>${v}</b><span class="sm">${s}</span></div>`).join('')}</div><div class="two" style="margin-top:16px"><button class="btn line" id="hr">Hear the note</button><button class="btn" id="go1">Sing them</button></div>`, { bare: true });
    on('#hr', () => { snd && snd.stop(); snd = Lab.hearNote(m); });
    on('#go1', async () => {
      snd && snd.stop(); $('#go1').disabled = true; snd = Lab.hearNote(m, 1.2); await new Promise(ok => setTimeout(ok, 1500)); const cells = [...view.querySelectorAll('#vw div')];
      rec = Lab.record(D * 5 + .5, t => { const k = Math.floor((t - .3) / D); cells.forEach((e, i) => e.classList.toggle('on', i === k)); }); const r = await rec.end; leave = null; if (r.err) return noMic(r.err);
      Lab.busy('Listening to your vowels…'); const x = await Lab.pcm(r.blob), segs = V5.map((_, i) => [.3 + i * D, .3 + (i + 1) * D]), q = x ? Vocal.vowels(x, segs) : { ok: false };
      if (!q.ok) return Lab.report({ id: 'vowels', beta: 1, h: q.high ? 'This note is too high for us to hear vowels clearly yet.' : 'We could not hear all 5 vowels.', drill: q.high ? 'Try it again on a lower note in your range.' : 'Sing each vowel for the whole time it is lit, a little louder.' });
      Lab.report({ id: 'vowels', beta: 1, h: q.h, fix: q.fix, drill: q.d, blob: r.blob, ctx: 'Five vowels (ah, eh, ee, oh, oo) on one note, checking that each is clear and pure',
        more: `<div class="vw done" style="margin-top:14px">${V5.map(([v], i) => `<div class="${q.heard[i] === v ? 'ok' : 'no'}"><b>${v}</b><span class="sm">${q.heard[i] === v ? 'Clear' : q.heard[i] ? 'Like ' + q.heard[i] : 'Not heard'}</span></div>`).join('')}</div>` });
    });
  },
  /* ---- diction (BETA) ---- */
  diction() {
    const W = ['pa', 'ta', 'ka', 'la'], N = 16, B = .5; let rec = null; leave = () => rec && rec.stop();
    show(`${back('lab')}<h1 style="font-size:36px">Diction. <i class="tag">Beta</i></h1><p class="say">Pa, ta, ka, la.</p><p class="mute" style="margin:14px 0">Say or sing one syllable on each beat as it lights up, 16 in all. Make every consonant short and crisp.</p><div class="vw" id="vw">${W.map(v => `<div><b>${v}</b></div>`).join('')}</div><button class="btn" id="go1" style="margin-top:16px">Start</button>`, { bare: true });
    on('#go1', async () => {
      $('#go1').disabled = true; const cells = [...view.querySelectorAll('#vw div')]; rec = Lab.record(N * B + 1.2, t => { const k = Math.floor((t - .8) / B); cells.forEach((e, i) => e.classList.toggle('on', k >= 0 && k < N && k % 4 === i)); }); const r = await rec.end; leave = null; if (r.err) return noMic(r.err);
      Lab.busy('Counting your syllables…'); const x = await Lab.pcm(r.blob), q = x ? Vocal.diction(x, N) : { ok: false };
      if (!q.ok) return Lab.report({ id: 'diction', beta: 1, h: 'We could not hear the syllables.', drill: 'Say them a little louder, one on each beat.' });
      Lab.report({ id: 'diction', beta: 1, h: q.h, drill: q.d, blob: r.blob, ctx: 'Diction drill: pa ta ka la, 16 syllables in time' });
    });
  },
  /* ---- 8 and 10. a performance video ---- */
  perform() {
    show(`${back('lab')}<h1 style="font-size:36px">Your performance video. <i class="tag">Beta</i></h1><p class="say">Up to 3 minutes.</p><div class="stack" style="margin:16px 0;gap:10px"><p class="li">Pick a video of yourself singing, filmed from the front, with your face and shoulders in view.</p><p class="li">We look at how you stand and carry the song: your eyes, your face, your chin on the high notes, your shoulders and your hands.</p><p class="li">If there is no band behind you, we mark your voice too. With a band playing, we can't separate you from it, so we only look.</p><p class="li">The video stays on this phone. It is never uploaded.</p></div><label class="btn" for="vf" style="display:flex">Choose a video ${ARROW}</label><input id="vf" type="file" accept="video/*" hidden>`, { bare: true });
    $('#vf').addEventListener('change', async e => {
      const file = e.target.files && e.target.files[0]; if (!file) return; let dead = false; leave = () => { dead = true; };
      show(`<div style="text-align:center;padding-top:16vh"><img src="art/mic.webp" alt="" style="width:100px;margin:0 auto 16px"><p class="hand" style="font-size:25px" id="pw">Listening to the sound…</p><div class="bar" style="margin-top:16px"><i id="pb" style="width:3%"></i></div><video id="pv" muted playsinline preload="auto" style="width:1px;height:1px;opacity:0;position:absolute"></video></div>`, { bare: true });
      const say1 = (t, p) => { if ($('#pw')) $('#pw').textContent = t; if ($('#pb')) $('#pb').style.width = Math.round(p) + '%'; };
      /* the sound: a band, or the voice alone */
      let x = null, b = { ok: false }, voice = null, tone = null; try { x = await Lab.pcm(file); } catch (er) { x = null; }
      if (x) { x = x.subarray(0, Scribe.SR * 180); b = Vocal.band(x); if (b.ok && !b.band) { voice = Voice.scoreFree(Vocal.pts(x), level()); tone = Vocal.tone(x); } }
      if (dead) return;
      /* the picture: 4 looks a second, up to 3 minutes */
      say1('Loading the camera coach…', 30); const v = $('#pv'), url = URL.createObjectURL(file); v.src = url; let L = [];
      try { await Cam.load(); await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 15000); }); } catch (er) { URL.revokeObjectURL(url); return LabScreens.performOut(null, voice, b, tone, file); }
      const dur = Math.min(180, v.duration || 0), step = .25, hi = []; const F = x ? Vocal.frames(x) : null, top = F ? Vocal.pct(Array.from(F.f).filter(f => f > 0).map(f => Voice.midi(f)), .85) : 0;
      for (let t = .1, i = 0; t < dur && !dead; t += step, i++) {
        await new Promise(ok => { v.onseeked = ok; v.currentTime = t; setTimeout(ok, 1500); }); const o = Cam.both(v, t * 1000 + 1); if (o) L.push(o);
        if (F) { const k = Math.round(t * 100); if (F.f[k] && Voice.midi(F.f[k]) >= top) hi.push(L.length - 1); }
        if (i % 8 === 0) say1('Watching your performance…', 30 + 68 * t / dur);
      }
      URL.revokeObjectURL(url); if (dead) return; leave = null; LabScreens.performOut(Cam.stage(L, hi), voice, b, tone, file);
    });
  },
  performOut(st, voice, b, tone, file) {
    screen = 'labresult'; if (voice && voice.ok) { const t = keepScore('perform', voice.score); award('perform', voice.score); void t; } else earn(0);
    const bad = st && st.ok ? st.notes.filter(n => n.bad > 0) : [], good = st && st.ok ? st.notes.filter(n => n.bad < 0) : [];
    const vbox = !b.ok ? '<div class="box card"><p>We could not read the sound of this video, so only the picture was checked.</p></div>' : b.band ? '<div class="box card"><b>We heard a band behind you.</b><p class="sm" style="margin-top:4px">With music playing we can\'t tell your voice from the instruments, so your voice was not marked. Send a take without the band, or with the music in your earphones, to get your voice marked.</p></div>'
      : voice && voice.ok ? `<div class="box mint"><p class="hand" style="font-size:21px">Your voice</p><p class="big" style="font-size:54px">${voice.score}</p><p>${esc(voice.verdict)}</p>${voice.fix ? `<p class="sm" style="margin-top:6px">At ${voice.fix.when}: ${esc(voice.fix.text)}</p>` : ''}</div>` : '<div class="box card"><p>We could not hear enough clear singing to mark your voice.</p></div>';
    const tb = tone && tone.ok && tone.say.filter(s => TONE_SHOW.includes(s.id)).length ? `<div class="box card"><p class="hand" style="font-size:21px">Your tone <i class="tag">Beta</i></p>${tone.say.filter(s => TONE_SHOW.includes(s.id)).map(s => `<p><b>${esc(s.h)}</b> ${esc(s.d)}</p>`).join('')}</div>` : '';
    show(`${back('lab')}<p class="hand" style="font-size:22px;color:var(--rust)">Your performance <i class="tag">Beta</i></p><h1 style="font-size:32px;margin-top:4px">${st && st.ok ? (bad.length ? esc(bad[0].h) : 'You carried the song well.') : 'We could not see you clearly.'}</h1>
    ${st && st.ok ? `<div class="stack" style="gap:10px;margin-top:14px">${bad.map(n => `<div class="pt">${BANG}<p><b>${esc(n.h)}</b> ${esc(n.t)}</p></div>`).join('')}${good.map(n => `<div class="pt">${TICK}<p>${esc(n.h)}</p></div>`).join('')}</div>` : '<p class="mute" style="margin-top:10px">Film from the front, in good light, with your face and shoulders in the picture.</p>'}
    <div class="stack" style="gap:12px;margin-top:16px">${vbox}${tb}</div><p class="sm mute" style="margin-top:14px">Beta: what the camera saw is advice only, until real singers have tested it. The video stayed on this phone.</p><button class="btn" data-go="perform" style="margin-top:14px">Check another video ${ARROW}</button><button class="link" data-go="lab">Back to the Voice lab</button>`, { bare: true });
    Fun.win(voice && voice.ok ? voice.score : 0); void file;
  },
  /* ---- 9. breathing from the side (BETA) ---- */
  side() {
    show(`${back('lab')}<h1 style="font-size:36px">Breathing, from the side. <i class="tag">Beta</i></h1><p class="say">3 slow breaths.</p><div class="stack" style="margin:16px 0;gap:10px"><p class="li">Stand the phone up at chest height, about 2 metres away.</p><p class="li">Turn side-on, so the camera sees your profile from head to hips. Wear something that is not loose.</p><p class="li">Breathe in as the circle grows and out as it shrinks, 3 times.</p><p class="li">The picture stays on this phone. It is never saved or sent.</p></div><button class="btn" id="go1">Start the camera ${ARROW}</button>`, { bare: true });
    on('#go1', async () => {
      let stream = null, dead = false, raf = 0; const stop = () => { dead = true; cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); }; leave = stop;
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } }); } catch (e) { leave = null; return show(`${back('lab')}<h1 style="font-size:34px">The camera did not start.</h1><p class="mute" style="margin:12px 0 22px">Allow the camera for MusicMentor, then try again.</p><button class="btn" data-go="side">Try again ${ARROW}</button>`, { bare: true }); }
      show(`<div class="cam"><video id="cv0" playsinline muted autoplay></video><div class="breath" id="br"></div><p id="cw" class="hand">Loading…</p></div><button class="link" id="q">Stop</button>`, { bare: true }); on('#q', () => { stop(); leave = null; go('lab'); });
      const v = $('#cv0'); v.srcObject = stream; v.play().catch(() => { });
      try { await Cam.loadSide(); } catch (e) { stop(); leave = null; return show(`${back('lab')}<h1 style="font-size:34px">The camera coach did not load.</h1><p class="mute" style="margin:12px 0 22px">It needs about 15 MB the first time. Check your data and try again.</p><button class="btn" data-go="side">Try again ${ARROW}</button>`, { bare: true }); }
      if (dead) return; const L = [], br = $('#br'), say2 = t => { const e = $('#cw'); if (e && e.textContent !== t) e.textContent = t; }; let t0 = performance.now(), seen = 0, ph = 'find', last = 0;
      const f = () => {
        if (dead) return; const now = performance.now(), t = (now - t0) / 1000; let o = null; if (now - last > 120 && v.readyState > 1) { last = now; try { o = Cam.sideLook(v); } catch (e) { o = null; } }
        if (ph === 'find') { if (o && o.ok) seen++; say2(seen ? 'Good. Stay side-on.' : 'Turn side-on. Head to hips in the picture.'); if (seen >= 6) { ph = 'go'; t0 = now; } else if (t > 40) { stop(); leave = null; return LabScreens.sideOut({ ok: false }); } }
        else { const k = Math.floor(t / 9), u = t % 9, inn = u < 4.5; if (k > 2) { stop(); leave = null; return LabScreens.sideOut(Cam.sideJudge(L)); } if (o) L.push({ ...o, n: k + 1, ph: inn ? 'in' : 'out' }); const sc = inn ? .45 + .55 * u / 4.5 : 1 - .55 * (u - 4.5) / 4.5; br.style.transform = `scale(${sc.toFixed(3)})`; say2(`${inn ? 'Breathe in' : 'Breathe out'} (${k + 1} of 3)`); }
        raf = requestAnimationFrame(f);
      }; f();
    });
  },
  sideOut(j) {
    screen = 'labresult'; earn(0);
    if (!j.ok) return show(`${back('lab')}<h1 style="font-size:34px">We could not see you clearly from the side.</h1><div class="stack" style="margin:16px 0 24px;gap:10px"><p class="li">Put the light in front of you, not behind you.</p><p class="li">Step back until your head and hips are both in the picture.</p><p class="li">Stand side-on, not facing the camera.</p></div><button class="btn" data-go="side">Try again ${ARROW}</button>`, { bare: true });
    const bad = j.notes.filter(n => n.bad > 0);
    show(`${back('lab')}<p class="hand" style="font-size:22px;color:var(--rust)">Breathing, from the side <i class="tag">Beta</i></p><h1 style="font-size:32px;margin-top:4px">${esc(j.notes[0].h)}</h1><p style="font-size:17px;margin-top:10px">${esc(j.notes[0].t)}</p>${j.notes.slice(1).map(n => `<div class="pt" style="margin-top:10px">${n.bad > 0 ? BANG : TICK}<p><b>${esc(n.h)}</b> ${esc(n.t)}</p></div>`).join('')}
    <div class="box sun" style="margin-top:16px"><p class="hand" style="font-size:23px">Your drill</p><p style="margin:2px 0 12px">${bad.length ? 'Lie on your back with a book on your belly. Breathe in through your nose and make the book rise, with your shoulders still. 5 breaths, then try standing.' : 'Keep that low breath when you sing. Breathe in through your nose and mouth on the rest before each line.'}</p><button class="btn" data-go="side">Do it again ${ARROW}</button></div><p class="sm mute" style="margin-top:14px">Beta: advice only, until real singers have tested it. Nothing was saved or sent.</p><button class="link" data-go="lab">Back to the Voice lab</button>`, { bare: true });
    if (!bad.length) Fun.win(80);
  }
};
