/* The piano: play it, find your range on it, or find the key of a song and check that the key fits your voice.
   Sound: a real grand, Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0 (the credit on the screen must stay), cut and tuned by source/build_piano.py. */
'use strict';
const Piano = (() => {
  const LO = 33, HI = 96, SLOT = 3.6, LEAD = 0.00435, BLACK = [1, 3, 6, 8, 10], isB = m => BLACK.includes(m % 12);
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  /* the usual name of each key */
  const MAJOR = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], MINOR = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
  const pc = m => ((m % 12) + 12) % 12, keyName = (m, minor) => (minor ? MINOR : MAJOR)[pc(m)] + (minor ? ' minor' : ' major');
  const SOL = { 0: 'doh', 2: 'ray', 4: 'me', 5: 'fah', 7: 'soh', 9: 'lah', 11: 'te' };
  /* sol-fa name of a key once home is known. In a minor key, home is lah */
  const sol = (m, home, minor) => SOL[pc(m - home - (minor ? 3 : 0))] || '';
  const near = s => pc(s + 6) - 6;   /* the same key change by the shortest way, -6 to 5 */

  /* lo and hi: the song's lowest and highest note as sung now. R: the comfortable range.
     move = semitones to move the key, keys = every move that fits. wide = how much bigger the song is than the range */
  function fit(lo, hi, R) {
    const a = R.lo - lo, b = R.hi - hi;
    if (a > b) { const s = Math.round((a + b) / 2); return { wide: a - b, real: s, move: near(s), keys: [], under: Math.max(0, R.lo - lo - s), over: Math.max(0, hi + s - R.hi) }; }
    let s = a; for (let k = a; k <= b; k++) if (Math.abs(near(k)) < Math.abs(near(s)) || (Math.abs(near(k)) === Math.abs(near(s)) && Math.abs(k) < Math.abs(s))) s = k;
    return { wide: 0, real: s, move: near(s), keys: [...new Set(Array.from({ length: b - a + 1 }, (_, i) => near(a + i)))].sort((x, y) => x - y), under: 0, over: 0 };
  }

  let bufr = null, off = 0, wait = null, bus = null, busOf = null, live = [];
  const load = () => wait = wait || fetch('voice/piano-1.mp3').then(r => { if (!r.ok) throw new Error('piano'); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { const o = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100), p = o.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); })).then(b => { const d = b.getChannelData(0); let i = 0; while (i < 9000 && Math.abs(d[i]) < .02) i++; off = Math.max(0, i / b.sampleRate - LEAD); bufr = b; }).catch(() => { wait = null; });
  function out(c) { if (busOf !== c) { bus = c.createGain(); bus.gain.value = 1.5; const k = c.createDynamicsCompressor(); k.threshold.value = -10; k.ratio.value = 6; bus.connect(k); k.connect(c.destination); busOf = c; } return bus; }
  /* one note. Returns { until: when it falls silent (performance.now), end(s): fade it over s seconds } */
  function note(m, delay = 0, len = 3.2, v = 1) {
    const c = Voice.audio(), t = c.currentTime + delay + .005, g = c.createGain(); let o; g.connect(out(c));
    if (bufr) { const i = Math.max(0, Math.min(21, Math.round((m - LO) / 3))); o = c.createBufferSource(); o.buffer = bufr; o.playbackRate.value = Math.pow(2, (m - LO - 3 * i) / 12); len = Math.min(len, (SLOT - .12) / o.playbackRate.value); g.gain.setValueAtTime(v, t); o.connect(g); o.start(t, off + i * SLOT, SLOT - .05); }
    else { o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = Voice.hz(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22 * v, t + .008); g.gain.exponentialRampToValueAtTime(.02, t + len); o.connect(g); o.start(t); o.stop(t + len); }
    if (bufr) { g.gain.setValueAtTime(v, t + len - .25); g.gain.linearRampToValueAtTime(0, t + len); o.stop(t + len + .02); }
    const n = { m, until: performance.now() + (delay + len) * 1000, end(s = .15) { const x = c.currentTime; n.until = Math.min(n.until, performance.now() + s * 1000); try { g.gain.cancelScheduledValues(x); g.gain.setTargetAtTime(0, x, s / 4); o.stop(x + s + .05); } catch (e) { } live = live.filter(q => q !== n); } };
    live = live.filter(q => q.until > performance.now()); live.push(n); return n;
  }
  const hush = () => live.slice().forEach(n => n.end(.08)), sounding = () => live.some(n => n.until + 250 > performance.now());

  /* ---- the keyboard, drawn in the app's own ink, paper and teal ---- */
  const WHITES = []; for (let m = LO; m <= HI; m++) if (!isB(m)) WHITES.push(m);
  const at = m => isB(m) ? WHITES.indexOf(m - 1) + 1 : WHITES.indexOf(m), said = m => (isB(m) ? SHARP[m % 12].replace('♯', ' sharp') + ' or ' + FLAT[m % 12].replace('♭', ' flat') : SHARP[m % 12]) + ' ' + (Math.floor(m / 12) - 1);
  const html = () => { let k = ''; for (let m = LO; m <= HI; m++) k += `<button class="pk ${isB(m) ? 'b' : 'w'}" data-m="${m}" style="--x:${at(m)}" tabindex="${m === 60 ? 0 : -1}" aria-label="${said(m)}"><em></em><s></s><span>${isB(m) ? SHARP[m % 12] + '<br>' + FLAT[m % 12] : SHARP[m % 12] + `<i>${Math.floor(m / 12) - 1}</i>`}</span></button>`;
    const n = WHITES.length, step = (d, p, l) => `<button class="pstep" data-step="${d}" aria-label="${l}">${ic(p, 22, 3)}</button>`;
    return `<div class="pno"><div class="ptop">${step(-1, '<path d="M15 5l-7 7 7 7"/>', 'Lower keys')}<div class="pmap" aria-hidden="true"><svg viewBox="0 0 ${n} 7" preserveAspectRatio="none"><rect width="${n}" height="7" fill="#FFFBF3"/><rect class="mr" y="0" height="7" width="0" fill="#7FB5AC"/>${WHITES.map((_, i) => i ? `<path d="M${i} 0V7" stroke="#1B1712" stroke-width=".07"/>` : '').join('')}${Array.from({ length: HI - LO + 1 }, (_, i) => LO + i).filter(isB).map(m => `<rect x="${at(m) - .32}" width=".64" height="4.2" fill="#143F3B"/>`).join('')}</svg><b></b></div>${step(1, '<path d="M9 5l7 7-7 7"/>', 'Higher keys')}</div><div class="pfelt"><i></i></div><div class="pkeys" role="group" aria-label="Piano, ${said(LO)} to ${said(HI)}"><div class="pin" style="--n:${n}">${k}</div></div></div>`; };

  /* wires a keyboard that is already on the page. onTap(m) is called for every key the singer presses */
  function mount(box, onTap) {
    const keys = box.querySelector('.pkeys'), inn = box.querySelector('.pin'), map = box.querySelector('.pmap'), win = map.querySelector('b'), felt = box.querySelector('.pfelt i'), el = m => box.querySelector(`[data-m="${m}"]`), down = new Map(), cls = (m, c, y) => { const e = el(m); if (e) e.classList.toggle(c, y); };
    const w = () => inn.scrollWidth / WHITES.length, paint = () => { const a = inn.scrollWidth; win.style.left = keys.scrollLeft / a * 100 + '%'; win.style.width = keys.clientWidth / a * 100 + '%'; felt.parentNode.scrollLeft = 0; felt.style.transform = `translateX(${-keys.scrollLeft}px)`; };
    const slide = (x, slow) => keys.scrollTo({ left: x, behavior: slow && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'auto' });
    keys.addEventListener('scroll', paint, { passive: true });
    const press = (id, m) => { const o = down.get(id); if (o && o.m === m) return; if (o) lift(id); if (![...down.values()].length) live.slice().forEach(n => n.end(.18)); down.set(id, { m, n: note(m) }); cls(m, 'dn', true); onTap(m); };
    const lift = id => { const o = down.get(id); if (!o) return; down.delete(id); if (![...down.values()].some(q => q.m === o.m)) cls(o.m, 'dn', false); };
    const under = e => { const k = document.elementFromPoint(e.clientX, e.clientY), b = k && k.closest('.pk'); return b && box.contains(b) ? +b.dataset.m : null; };
    keys.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); const m = under(e); if (m === null) return; try { keys.setPointerCapture(e.pointerId); } catch (x) { } press(e.pointerId, m); });
    keys.addEventListener('pointermove', e => { if (!down.has(e.pointerId)) return; const m = under(e); if (m !== null) press(e.pointerId, m); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => keys.addEventListener(t, e => { Voice.audio(); lift(e.pointerId); }));
    keys.addEventListener('contextmenu', e => e.preventDefault());
    keys.addEventListener('keydown', e => { const k = e.target.closest('.pk'); if (!k) return; const m = +k.dataset.m, d = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 12, ArrowDown: -12 }[e.key]; if (d && el(m + d)) { e.preventDefault(); k.tabIndex = -1; el(m + d).tabIndex = 0; el(m + d).focus({ preventScroll: true }); show1(m + d); } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press('k', m); setTimeout(() => lift('k'), 250); } });
    /* VoiceOver sends a click and no touch */
    keys.addEventListener('click', e => { const k = e.target.closest('.pk'); if (k && e.detail === 0) { press('v', +k.dataset.m); setTimeout(() => lift('v'), 250); } });
    box.querySelectorAll('[data-step]').forEach(b => on(b, () => { const x = keys.scrollLeft / w(), l = Array.from({ length: HI - LO + 1 }, (_, i) => LO + i).filter(m => m % 12 === anchor).map(edge), up = +b.dataset.step > 0, i = up ? l.find(i => i > x + .5) : l.reverse().find(i => i < x - .5); slide((i === undefined ? (up ? WHITES.length : 0) : i) * w(), true); }));
    let drag = false; const to = e => { const r = map.getBoundingClientRect(); slide((e.clientX - r.left) / r.width * inn.scrollWidth - keys.clientWidth / 2); };
    map.addEventListener('pointerdown', e => { drag = true; e.preventDefault(); try { map.setPointerCapture(e.pointerId); } catch (x) { } to(e); }); map.addEventListener('pointermove', e => drag && to(e)); ['pointerup', 'pointercancel'].forEach(t => map.addEventListener(t, () => { if (drag) slide(Math.round(keys.scrollLeft / w()) * w(), true); drag = false; }));
    /* puts a key at the left edge, so that the whole scale from it, doh to doh, is on the screen. 8 white keys are just enough, as long as a black key sits half a key in. The arrows then move from doh to doh */
    let anchor = 0; const edge = m => isB(m) ? at(m) - .5 : at(m), from = (m, slow) => { anchor = m % 12; slide(edge(m) * w(), slow); };
    /* brings a key into the middle if it is out of sight */
    const show1 = (m, force) => { const x = (at(m) + (isB(m) ? 0 : .5)) * w(); if (force || x < keys.scrollLeft + w() * .6 || x > keys.scrollLeft + keys.clientWidth - w() * .6) slide(Math.round((x - keys.clientWidth / 2) / w()) * w(), !force); };
    let sung = null; const api = {
      see: show1, from, paint,
      band(R) { const mr = map.querySelector('.mr'), x0 = R ? at(R.lo) - (isB(R.lo) ? .3 : 0) : 0, x1 = R ? at(R.hi) + (isB(R.hi) ? .3 : 1) : 0; mr.setAttribute('x', x0); mr.setAttribute('width', x1 - x0); felt.style.left = `calc(var(--w)*${x0})`; felt.style.width = `calc(var(--w)*${x1 - x0})`; },
      sing(m) { if (m === sung) return; if (sung !== null) cls(sung, 'sung', false); sung = m; if (m !== null) cls(m, 'sung', true); },
      tags(o) { box.querySelectorAll('.pk s').forEach(s => s.textContent = ''); box.querySelectorAll('.mark').forEach(k => k.classList.remove('mark')); Object.entries(o).forEach(([m, t]) => { const e = el(m); if (e) { e.querySelector('s').textContent = t; e.classList.add('mark'); } }); },
      names(home, minor) { box.querySelectorAll('.pk').forEach(k => { const t = home === null ? '' : sol(+k.dataset.m, home, minor); k.querySelector('em').textContent = t; k.classList.toggle('home', home !== null && pc(+k.dataset.m - home) === 0); }); },
      flash(m, wait, ms) { return [setTimeout(() => cls(m, 'dn', true), wait), setTimeout(() => cls(m, 'dn', false), wait + ms)]; }
    };
    return api;
  }
  return { LO, HI, fit, keyName, sol, near, load, note, hush, sounding, html, mount, pc };
})();

const PianoScreens = {
  /* a: play, range or key */
  piano(a) {
    let mode = ['play', 'range', 'key'].includes(a) ? a : 'play', cur = null, tapped = null, tapAt = 0, raf = 0, hearing = false, dead = false, hold = [], timers = [], lo = null, hi = null; const song = { step: 0, home: null, minor: false, lo: null, hi: null };
    const out = !S.range || afterRange ? 'range' : 'practise', N = Voice.noteName, semi = n => n + ' semitone' + (n === 1 ? '' : 's'), wideSay = n => n < 12 ? semi(n) : `${Math.floor(n / 12)} octave${n >= 24 ? 's' : ''}${n % 12 ? ' and ' + semi(n % 12) : ''}`;
    Voice.audio(); Voice.session('playback'); Piano.load();
    show(`${back(out)}<div class="row between"><div class="grow"><h1 style="font-size:36px">The piano</h1><p class="say">Find your key and range.</p></div></div><div class="lv" role="group" aria-label="What to do">${[['play', 'Play'], ['range', 'My range'], ['key', 'My key']].map(([k, t]) => `<button data-mode="${k}">${t}</button>`).join('')}</div>${Piano.html()}<div class="pread"><b id="pn">…</b><span class="sm grow" id="ps" role="status" aria-live="polite"></span><button class="btn line go" id="pm" aria-pressed="false">Hear me</button></div><div id="pan"></div><p class="sm mute" style="margin-top:22px">A real grand piano: Salamander Grand by Alexander Holm, <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>. We shortened the notes and tuned them. The microphone is checked on this phone and nothing is uploaded.</p>`, { bare: true });
    const P = Piano.mount($('.pno'), m => { tapped = m; tapAt = performance.now(); hold = []; P.sing(null); set(m, 'tap'); tell(hearing ? 'Now sing it back.' : ''); });
    const tell = t => { $('#ps').textContent = t || (cur === null ? 'Tap a key, or let the piano hear you sing.' : cur.by === 'mic' ? 'This is the note you sang.' : 'This is the key you tapped.'); };
    const set = (m, by) => { cur = m === null ? null : { m, by }; $('#pn').textContent = m === null ? '…' : N(m); if (m === null) P.sing(null); const u = $('#use'); if (u) { u.disabled = m === null; const s = u.querySelector('span'); if (s) s.textContent = m === null ? u.dataset.t : u.dataset.t + ': ' + N(m); } };
    const pickBtn = t => `<button class="btn" id="use" data-t="${t}" disabled style="margin-top:14px"><span>${t}</span> ${ARROW}</button>`;
    const quiet = () => { timers.forEach(clearTimeout); timers = []; Piano.hush(); document.querySelectorAll('.pk.dn').forEach(k => k.classList.remove('dn')); };

    /* ---- listening ---- */
    const deaf = () => { hearing = false; cancelAnimationFrame(raf); Voice.close(); P.sing(null); const b = $('#pm'); if (b) { b.textContent = 'Hear me'; b.setAttribute('aria-pressed', 'false'); } };
    /* a singer may go and play the song in another app, so their place is kept */
    const away = () => { if (document.hidden) { quiet(); if (hearing) { deaf(); tell(); } } else Voice.audio(); }; document.addEventListener('visibilitychange', away);
    leave = () => { dead = true; quiet(); deaf(); document.removeEventListener('visibilitychange', away); };
    const tick = () => {
      if (dead || !hearing) return; const t = performance.now();
      if (Piano.sounding()) { hold = []; P.sing(null); }   /* or it would hear the piano and not the singer */
      else {
        const p = Voice.read(); if (p.f) { const m = Voice.midi(p.f); hold.push({ t, m }); const r = Math.round(m); P.sing(r >= Piano.LO && r <= Piano.HI ? r : null); } else if (hold.length && t - hold[hold.length - 1].t > 200) { hold = []; P.sing(null); }
        hold = hold.filter(h => t - h.t < 700);
        if (hold.length > 12 && t - hold[0].t > 550) { const md = Voice.median(hold.map(h => h.m)), r = Math.round(md); if (hold.filter(h => Math.abs(h.m - md) < .8).length / hold.length > .9 && r >= Piano.LO && r <= Piano.HI && (!cur || cur.by === 'tap' || cur.m !== r)) {
          let s = 'This is the note you sang.'; if (tapped !== null && t - tapAt < 15000) { const d = r - tapped, k = Math.abs(d) < 9 ? 0 : Math.round(d / 12), x = d - k * 12, o = Math.abs(k) > 1 ? Math.abs(k) + ' octaves' : '1 octave'; s = x ? `You sang ${N(r)}. The key was ${N(tapped)}, so go ${x < 0 ? 'up' : 'down'} ${semi(Math.abs(x))}.` : k ? `Same note, but you sang it ${o} ${k < 0 ? 'lower' : 'higher'}. We will use yours.` : 'Yes, you matched it.'; }
          set(r, 'mic'); $('#ps').textContent = s; P.see(r); } }
      }
      raf = requestAnimationFrame(tick);
    };
    on('#pm', async () => { if (hearing) { deaf(); return tell(); } const b = $('#pm'); b.disabled = true; try { await Voice.open(); } catch (e) { if (!dead) { b.disabled = false; $('#ps').textContent = 'The microphone is off for this app. You can still tap the keys and match them by ear.'; } return; } if (dead) return Voice.close(); b.disabled = false; hearing = true; hold = []; b.textContent = 'Stop'; b.setAttribute('aria-pressed', 'true'); $('#ps').textContent = 'Listening. Sing "ah" and hold it.'; tick(); });

    /* ---- the panel under the keys ---- */
    const pan = h => { $('#pan').innerHTML = h; }, head = (n, h, t) => `<p class="hand" style="font-size:21px;color:var(--rust);margin-top:16px">${n}</p><h2 style="font-size:25px">${h}</h2><p class="mute" style="margin-top:6px">${t}</p>`;
    /* doh me soh doh, then the chord, near the middle of the keyboard */
    const homeChord = () => { quiet(); const b = 48 + Piano.pc(song.home), third = song.minor ? 3 : 4, l = [0, third, 7, 12]; P.from(b); l.forEach((s, i) => { Piano.note(b + s, i * .42, .6); timers.push(...P.flash(b + s, i * 420, 380)); }); l.forEach(s => { Piano.note(b + s, 1.75, 2.4, .6); timers.push(...P.flash(b + s, 1750, 1500)); }); };
    const draw = () => {
      view.querySelectorAll('[data-mode]').forEach(b => b.dataset.mode === mode ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); P.band(S.range && !S.range.est ? S.range : null); P.names(null); P.tags({}); set(null); tell();
      if (mode === 'range') range(); else if (mode === 'key') key(); else pan(`<div class="stack" style="gap:10px;margin-top:16px"><p class="li">Doh to doh fits on the screen. For lower or higher keys, tap the arrows or slide the small piano on top. C4 is middle C.</p><p class="li">Tap "Hear me" and sing. The key you are singing lights up.</p>${S.range && !S.range.est ? `<p class="li">The green strip above the keys is your comfortable range, ${N(S.range.lo)} to ${N(S.range.hi)}.</p>` : ''}</div><div class="two" style="margin-top:18px"><button class="tile mint" data-to="range"><b>My range</b><span class="sm">Lowest to highest</span></button><button class="tile pink" data-to="key"><b>My key</b><span class="sm">For any song</span></button></div>`);
      view.querySelectorAll('[data-to]').forEach(b => on(b, () => turn(b.dataset.to)));
    };
    const turn = m => { quiet(); mode = m; if (m === 'range') { lo = hi = null; } draw(); };
    view.querySelectorAll('[data-mode]').forEach(b => on(b, () => { if (b.dataset.mode === 'key' && mode === 'key') Object.assign(song, { step: 0, home: null, minor: false, lo: null, hi: null }); turn(b.dataset.mode); }));

    const range = () => {
      const T = {}; if (lo) T[lo.m] = 'low'; if (hi) T[hi.m] = 'high'; P.tags(T);
      if (!lo || !hi) {
        pan(lo ? head('Step 2 of 2', 'Now your highest comfortable note', 'Go back to the middle and climb 1 key at a time. Sing "ah" on each. Stop at the last one that is still easy, not the last one you can shout.') + pickBtn('This is my highest') + '<button class="link" id="re">Start again</button>' : head('Step 1 of 2', 'Your lowest comfortable note', 'Tap a key that feels easy and sing "ah" with it. Then go down 1 key at a time. Stop at the last one you can sing clearly without pushing.') + pickBtn('This is my lowest'));
        on('#use', () => { if (!cur) return; if (!lo) { lo = cur; quiet(); set(null); tell(); range(); P.see(lo.m + 9); } else if (cur.m - lo.m < 5) toast('That is very close to your lowest note. Climb a little higher.'); else { hi = cur; quiet(); range(); } }); on('#re', () => turn('range')); return;
      }
      const ear = lo.by === 'tap' || hi.by === 'tap', old = S.range && !S.range.est ? S.range : null; P.band({ lo: lo.m, hi: hi.m });
      pan(`<div class="box deep" style="margin-top:16px"><span class="sm">Your comfortable range</span><p class="big" style="font-size:42px;margin:4px 0">${N(lo.m)} to ${N(hi.m)}</p><p class="sm">That is ${wideSay(hi.m - lo.m)}.${old ? ` Before, it was ${N(old.lo)} to ${N(old.hi)}.` : ''}</p></div>${ear ? '<div class="box pink" style="margin-top:12px"><p class="sm"><b>Check the octave.</b> You matched a key by ear. Many men sing 1 octave under the key they tap without noticing. If you are not sure, start again with "Hear me" on.</p></div>' : ''}<button class="btn" id="sv" style="margin-top:14px">Save my range ${ARROW}</button><button class="link" id="re">Start again</button>`);
      on('#re', () => turn('range'));
      on('#sv', () => { S.range = { lo: lo.m, hi: hi.m }; mine(); setVoices(); const to = afterRange, wait = song.step === 3; pan(`<div class="box mint" style="margin-top:16px"><b class="th">Saved.</b><p class="sm" style="margin-top:4px">Every exercise will now stay between ${N(lo.m)} and ${N(hi.m)}.</p></div><button class="btn" id="nx" style="margin-top:14px">${to ? 'Carry on' : wait ? 'Back to my song' : 'Now find my key'} ${ARROW}</button>${to || wait ? '' : `<button class="link" data-go="${S.takes.length ? 'practise' : 'sing/hold'}">${S.takes.length ? 'Go and practise' : 'Sing your first note'}</button>`}`); on('#nx', () => { if (to) { afterRange = ''; go(to); } else turn('key'); }); });
    };

    const key = () => {
      const s = song, named = s.home === null ? '' : Piano.keyName(s.home, s.minor); if (s.home !== null) P.names(s.home, s.minor); const T = {}; if (s.lo !== null) T[s.lo] = 'low'; if (s.hi !== null) T[s.hi] = 'high'; P.tags(T); set(null); tell();
      const again = '<button class="link" id="re">Try another song</button>', restart = () => { Object.assign(s, { step: 0, home: null, minor: false, lo: null, hi: null }); quiet(); draw(); };
      if (s.step === 0) { pan(head('Step 1', 'Find the home note', 'Sing your song where it feels good. Stop on the note where it sounds finished, usually the very last one. Hold it and find it on the piano.') + pickBtn('This is home')); on('#use', () => { if (cur) { s.home = cur.m; s.step = 1; quiet(); key(); homeChord(); } }); return; }
      if (s.step === 1) {
        pan(`<div class="box deep" style="margin-top:16px"><span class="sm">You are singing in</span><p class="big" style="font-size:42px;margin:4px 0">${named}</p><p class="sm">Your sol-fa is on the keys. ${s.minor ? 'In a minor key, home is lah.' : 'Home is doh.'}</p></div><p class="mute" style="margin:14px 0 10px">Does this chord sit well under your song? If it clashes, try the other one.</p><div class="two">${[['major', false], ['minor', true]].map(([t, v]) => `<button class="opt" data-mi="${+v}" aria-pressed="${s.minor === v}"><b>${t[0].toUpperCase() + t.slice(1)}</b>${spk()}</button>`).join('')}</div><button class="btn" id="fi" style="margin-top:14px">Does this key fit me? ${ARROW}</button><button class="link" id="re">Neither fits. Find home again</button>`);
        view.querySelectorAll('[data-mi]').forEach(b => on(b, () => { s.minor = b.dataset.mi === '1'; key(); homeChord(); })); on('#fi', () => { s.step = 2; quiet(); key(); }); on('#re', restart); return;
      }
      if (s.step === 2) { const low = s.lo === null; pan(head(low ? 'Step 2' : 'Step 3', low ? 'The lowest note in the song' : 'The highest note in the song', `Stay in ${named}. Sing the ${low ? 'lowest' : 'highest'} part of the song and find that note.`) + pickBtn(low ? 'This is the lowest' : 'This is the highest') + again); on('#re', restart); on('#use', () => { if (!cur) return; if (low) s.lo = cur.m; else if (cur.m <= s.lo) return toast('That is not higher than your lowest note.'); else { s.hi = cur.m; s.step = 3; } quiet(); key(); }); return; }
      if (!S.range || S.range.est) { pan(head('Almost there', 'We need your range', `The song runs from ${N(s.lo)} to ${N(s.hi)}. Find your comfortable range and we can tell you if ${named} fits.`) + `<button class="btn" id="gr" style="margin-top:14px">Find my range ${ARROW}</button>` + again); on('#gr', () => turn('range')); on('#re', restart); return; }
      const f = Piano.fit(s.lo, s.hi, S.range), best = Piano.keyName(s.home + f.move, s.minor), move = f.move ? `${f.move < 0 ? 'down' : 'up'} ${semi(Math.abs(f.move))}` : '', others = f.keys.filter(k => k !== f.move).map(k => Piano.keyName(s.home + k, s.minor).split(' ')[0]); P.names(s.home + f.move, s.minor); P.tags({ [s.lo + f.real]: 'low', [s.hi + f.real]: 'high' }); { const d = s.home + f.move, x = s.lo + f.real; P.from(x + Piano.pc(d - x) - (Piano.pc(d - x) > 5 && x + Piano.pc(d - x) - 12 >= Piano.LO + 1 ? 12 : 0)); }
      pan(`<div class="box ${f.wide ? 'sun' : 'deep'}" style="margin-top:16px"><span class="sm">${f.wide ? 'The closest key for you' : f.move ? 'A better key for you' : 'This key fits you'}</span><p class="big" style="font-size:42px;margin:4px 0">${best}</p><p class="sm">${f.move ? `Move the song ${move}, from ${named}.` : `Stay in ${named}.`} There, it runs from ${N(s.lo + f.real)} to ${N(s.hi + f.real)}. Your range is ${N(S.range.lo)} to ${N(S.range.hi)}.</p></div>${f.wide ? `<p style="margin-top:12px">This song is ${semi(f.wide)} wider than your comfortable range, so no key fits all of it.${f.over ? ` The top goes ${semi(f.over)} too high.` : ''}${f.under ? ` The bottom goes ${semi(f.under)} too low.` : ''} Change those lines, or give them to somebody else.</p>` : others.length ? `<p style="margin-top:12px">These keys fit you as well: ${others.join(', ')}.</p>` : '<p style="margin-top:12px">It is the only key that keeps the whole song inside your range.</p>'}<button class="btn" id="hc" style="margin-top:14px">Hear ${best} ${spk()}</button>${again}`);
      on('#hc', () => { const h = s.home; s.home += f.move; homeChord(); s.home = h; }); on('#re', restart);
    };
    draw(); const R = S.range; P.from(R ? Math.floor((R.lo + R.hi) / 24) * 12 : 60); P.paint();
  }
};
/* the way in, on Practise */
const pianoCard = () => `<button class="box card row" data-go="piano" style="width:100%;margin-top:12px"><span class="grow"><b class="th">The piano</b><br><span class="sm">Find your key and your range</span></span><svg width="92" height="50" viewBox="0 0 92 50" aria-hidden="true"><path d="M4 5Q46 2 88 5L87 44Q46 48 5 45z" fill="#FFFBF3" stroke="#1B1712" stroke-width="2.5" stroke-linejoin="round"/><path d="M62 4V46L75 45 75 4z" fill="#EBA72C"/><path d="M18 4V46M32 4V46M47 4V47M61 4V46M75 4V45" stroke="#1B1712" stroke-width="2"/><path d="M13 5h9v22h-9zM28 4h9v22h-9zM57 4h9v22h-9zM71 5h9v22h-9z" fill="#143F3B" stroke="#1B1712" stroke-width="1.5" stroke-linejoin="round"/></svg></button>`;
if (typeof module !== 'undefined') module.exports = Piano;
