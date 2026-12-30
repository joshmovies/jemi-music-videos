/* The opening page ("How do you want to learn?"), the 8 questions, and the singer's own list of lessons.
   Loaded before app.js; it uses that file's helpers when a screen opens.

   A list is a route THROUGH the sections. It never moves a lesson: Learn shows every section as before, and a lesson passed in one place counts in both.
   Kept in S.path (state.js): { m: 'list' or 'own', t: when, l: [lesson keys] }. The answers stay on the phone (.qa).
   Since 5.0 (Joshua, 30 December 2026) a new singer sings first: hello() hears their voice for 20 seconds and gives their range before any question. Where and how long they sing
   were dropped from these questions because the list never used them; the check-up still asks them.
   A list opens 1 lesson a day in its own order. Levels still decide how far a singer can go: a harder lesson waits for its appraisal.
   A singing video is 600 + its number. Those lessons join a list by themselves once Joshua opens the section, because hidden ones are filtered out in order().

   "NEXT TIME" AND "LAST TIME" (Joshua, 29 Dec 2026: no lesson video may be remade for this). MARKS holds, for each video, [1 if it opens with "Last time", the second just before it says "Next time"].
   For a lesson on a list the app stops the video there, unless the video is right, and shows the singer's own next lesson. A line above the video says which lesson "last time" means.
   A new video: add its line here (0 = it doesn't say it). source/test_mylist.py checks that every video has one. */
'use strict';
const ASK = true;   /* false = never show the opening page by itself; the other tests run without it */
const MARKS = { L01: [0, 77.08], L02: [1, 84], L03: [1, 93.57], L04: [1, 89.92], L05: [1, 86.5], L06: [1, 93.88], L07: [1, 115.48], L08: [1, 0], L09: [1, 93.6], L10: [1, 104.02], L11: [1, 98.84], L12: [1, 104.02], L13: [1, 94.54], L14: [1, 105.04], L15: [1, 98.88], L16: [1, 95.65], L17: [1, 102.48], L18: [1, 103.5], L19: [1, 108.12], L20: [1, 107.98], L21: [1, 98.38], L22: [1, 101.64], L23: [1, 0], S01: [0, 168.64], S02: [1, 167.46], S03: [1, 180.22], S04: [1, 187.98], S05: [1, 176.84], S06: [1, 161.44], S07: [1, 177.46], S08: [1, 166.96], S09: [1, 160.94], S10: [0, 158.64], S11: [1, 162.85], S12: [1, 161.68], S13: [1, 168.16], S14: [1, 153.21], S15: [1, 170.2], S16: [1, 160.94], S17: [0, 175.17], S18: [1, 159.28], S19: [1, 153.76], S20: [1, 172.74], S21: [1, 162.44], S22: [1, 173.21], S23: [1, 0], S24: [1, 0], S25: [1, 163.17] };
const MyList = (() => {
  const Q = [
    { id: 'trouble', many: 1, q: 'What troubles you when you sing?', note: 'Pick all that fit.', a: [['key', 'I go off-key'], ['high', "I can't reach high notes well"], ['breath', 'I run out of breath'], ['hoarse', 'My voice gets hoarse or it hurts'], ['nerves', 'I get nervous in front of people'], ['notes', "I don't know my notes or sol-fa"], ['parts', "I can't hold my harmony part"], ['time', 'I miss the beat or come in late'], ['words', "People can't hear my words"], ['none', 'Nothing really']] },
    { id: 'want', many: 1, q: 'What do you want to learn?', note: 'Pick all that fit.', a: [['higher', 'To sing higher with control'], ['runs', 'Clean runs and riffs'], ['harmony', 'To sing harmony'], ['read', 'To read music'], ['band', 'Keys, chords and what the band is saying'], ['stage', 'To hold a stage and an audience'], ['style', 'To sing with more feeling'], ['studio', 'To record in a studio'], ['none', 'A bit of everything']] },
    { id: 'solfa', q: 'Can you sing a new tune from sol-fa?', a: [['yes', 'Yes'], ['some', 'A little'], ['no', 'No']] },
    { id: 'after', q: 'How does your voice feel after an hour of singing?', a: [['fine', 'Fine'], ['tired', 'Tired, but it recovers'], ['hurts', 'Hoarse, or it hurts']] },
    { id: 'days', q: 'How often does hoarseness last more than a day?', a: [['never', 'Never'], ['times', 'Sometimes'], ['often', 'Most weeks']] },
    { id: 'watch', q: 'What happens to your voice when people are watching?', a: [['same', 'It stays the same'], ['bit', 'It gets a little worse'], ['much', 'It gets much worse'], ['avoid', 'I avoid singing in front of people']] }];
  /* what helps with what: k = lessons, best first, v = singing videos (their first number) */
  const T = {
    strain: { k: [55, 54, 53], v: [12] }, key: { k: [52, 8, 51, 102], v: [11] }, high: { k: [51, 4, 109, 209], v: [16, 14, 15] }, breath: { k: [51, 111], v: [4, 5, 6] }, nerves: { k: [207, 53], v: [24] },
    notes: { k: [1, 8, 10, 201], v: [] }, parts: { k: [52, 4, 102, 107], v: [] }, time: { k: [9, 11, 13, 15, 204], v: [] }, words: { k: [110], v: [19, 8] },
    runs: { k: [52, 8, 205, 211], v: [23] }, harmony: { k: [52, 102, 107, 210], v: [] }, read: { k: [5, 6, 7, 11, 201], v: [] }, band: { k: [10, 12, 14, 114], v: [] }, stage: { k: [207, 112, 208], v: [21, 25] }, style: { k: [112, 206, 211], v: [22] }, studio: { k: [212, 112], v: [] } };
  const BASIC = [51, 52, 8, 9, 53, 1, 54, 10, 111, 4], MOST = 10, LEAST = 5, VIDS = 6;
  function topics(A) {
    const t = A.trouble || [], w = A.want || [], o = [], add = x => { if (!o.includes(x)) o.push(x); };
    if (t.includes('hoarse') || A.after === 'hurts' || A.days === 'often') add('strain');   /* a sore voice comes before everything */
    ['breath', 'key', 'high', 'time', 'notes', 'parts', 'words', 'nerves'].forEach(x => { if (t.includes(x)) add(x); }); if (['much', 'avoid'].includes(A.watch)) add('nerves');
    ['higher', 'runs', 'harmony', 'read', 'band', 'stage', 'style', 'studio'].forEach(x => { if (w.includes(x)) add(x === 'higher' ? 'high' : x); });
    if (A.solfa === 'no' && o.some(x => ['read', 'harmony', 'runs', 'parts', 'key'].includes(x))) add('notes'); return o;
  }
  /* takes 1 lesson from each topic in turn, so every answer gets something early. Easier levels come first, and lessons of the same section keep the section's order */
  function build(A, done = () => false) {
    const o = topics(A), got = [], vids = [], take = k => { if (!got.includes(k) && !done(k)) got.push(k); };
    for (let r = 0; r < 5; r++) for (const x of o) { if (T[x].k[r] !== undefined && got.length < MOST) take(T[x].k[r]); const v = T[x].v[r]; if (v && vids.length < VIDS && !vids.includes(600 + v) && !done(600 + v)) vids.push(600 + v); }
    for (const k of BASIC) if (got.filter(x => lvl(x) === 1).length < LEAST) take(k);
    const all = []; got.forEach((k, i) => { all.push(k); if (vids[i]) all.push(vids[i]); }); vids.slice(got.length).forEach(k => all.push(k));
    const at = k => k > 600 ? Singing.ORD ? Singing.ORD.flat().filter(Boolean).indexOf(k - 600) : k : sec(k).les.indexOf(k), group = k => k > 600 ? 'v' : sec(k).id;
    const care = o[0] === 'strain' ? all.filter(k => T.strain.k.includes(k)) : [];   /* looking after a sore voice comes before any singing */
    return care.concat([1, 2, 3].flatMap(q => { const l = all.filter(k => lvl(k) === q && !care.includes(k)), next = {}; l.forEach(k => (next[group(k)] = next[group(k)] || []).push(k)); Object.values(next).forEach(g => g.sort((a, b) => at(a) - at(b))); return l.map(k => next[group(k)].shift()); }));
  }
  const isOn = () => !!(S.path && S.path.m === 'list' && S.path.l.length), order = () => isOn() ? S.path.l.filter(k => L(k)) : [], has = k => order().includes(+k), can = k => lvl(k) <= level();
  const next = i => { const o = order(), at = i === undefined ? -1 : o.indexOf(i), ok = k => !passed(k) && (can(k) || own()) && k !== i; const a = o.slice(at + 1).find(ok); return a === undefined ? o.find(ok) : a; };
  /* when a lesson opens because of the list: null = now, a date, or undefined = not by the list */
  function opens(k) {
    const o = order(), at = o.indexOf(k); if (at < 0 || !can(k)) return undefined; const b = o.slice(0, at).filter(can); if (b.some(x => !passed(x))) return undefined; if (!b.length) return null;
    const [h, m] = S.time.split(':').map(Number), d = plus(new Date(Math.max(...b.map(passed))), 1); d.setHours(h, m, 0, 0); return d;
  }
  /* the lesson a video means by "last time", and the one it means by "next time" */
  const near = (k, by) => { if (k > 600) { const l = Singing.ORD && Singing.ORD.find(x => x && x.includes(k - 600)), n = l && l[l.indexOf(k - 600) + by]; return n && MORE[600 + n] ? 600 + n : undefined; } return sec(k).les[sec(k).les.indexOf(k) + by]; };
  const ready = k => { const o = opens(k); return passed(k) || o === null || (o && now() >= o); };
  const lastOf = i => order().some(k => { const n = MARKS[vid(k)]; return n && n[0] && near(k, -1) === i && ready(k); });   /* a singer may look at the lesson that "last time" means */
  const vid = k => k > 600 ? 'S' + String(k - 600).padStart(2, '0') : k < 50 ? 'L' + String(k + 1).padStart(2, '0') : (L(k) || {}).video || '';
  const place = k => k > 600 ? 'Singing videos' : sec(k).name, title = k => esc(L(k).title || L(k).t);
  const says = k => isOpen(k) ? 'Open now.' : when(k) ? when(k) + '.' : '';

  /* a lesson on the list: the line above the video, the card under it, and the stop */
  function video(i) {
    if (!has(i)) return; const v = $('video'), n = next(i), m = v && MARKS[vid(i)], b = m && m[0] ? near(i, -1) : undefined;
    /* 1 tap goes on: to the next lesson if it is open, to the test if this one is not passed yet, or to the list */
    const ready1 = n !== undefined && isOpen(n), to = ready1 ? 'lesson/' + n : n !== undefined && !passed(i) ? (i > 600 ? 'singtest/' + (i - 600) : 'test/' + i) : 'mylist';
    const card = `<button class="box mint row" id="mynext" data-go="${to}" style="width:100%;text-align:left;margin-top:12px"><span class="grow">${n === undefined ? '<b class="hand" style="font-weight:400;font-size:22px">This is the last one on your list for now.</b><br><span class="sm">Back to your list</span>' : `<span class="hand" style="font-size:21px">Next on your list</span><br><b class="th">${title(n)}</b><br><span class="sm">${place(n)}. ${ready1 ? 'Open now. Tap to go there.' : passed(i) ? says(n) : 'Tap to take the test first. It is 3 questions.'}</span>`}</span>${ic('<path d="M9 5l7 7-7 7"/>', 20, 2.4)}</button>`;
    if (!v) { const h = view.querySelector('h1'); if (h) h.insertAdjacentHTML('afterend', card); return; }
    if (b !== undefined && !passed(b)) v.insertAdjacentHTML('beforebegin', `<div class="box card sm" id="mylast" style="margin-bottom:12px">"Last time" in this video means <button data-go="${b > 600 ? 'singles/' + (b - 600) : 'lesson/' + b}" style="text-decoration:underline;min-height:30px;text-align:left"><b>${title(b)}</b></button>. You can watch it first, or carry on.</div>`);
    v.insertAdjacentHTML('afterend', card); if (!m || !m[1] || near(i, 1) === n) return;   /* the video is right, so it plays to the end */
    let raf = 0; const at = m[1];
    const stop = () => { v.pause(); v.currentTime = at; try { if (v.webkitDisplayingFullscreen) v.webkitExitFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { } const c = $('#mynext'); if (c) { c.classList.add('pop'); c.scrollIntoView({ behavior: 'smooth', block: 'center' }); } };
    const look = () => { cancelAnimationFrame(raf); if (!v.isConnected || v.paused) return; if (v.currentTime >= at) return stop(); raf = requestAnimationFrame(look); };
    v.addEventListener('play', () => { if (v.currentTime >= at - .3) v.currentTime = 0; look(); }); v.addEventListener('timeupdate', () => { if (!v.paused && v.currentTime >= at) stop(); });   /* timeupdate still comes when an iPhone shows the video on the full screen */
  }
  const after = i => {
    const n = next(i); if (n !== undefined) return `Next on your list: ${title(n)}. ${says(n)}`;
    const w = order().find(k => !passed(k)), v = LEVELS[level()].name; return w === undefined ? 'That was the last lesson on your list. Well done!' : `That was the last ${v} lesson on your list. ${title(w)} opens after the ${v} appraisal.`;
  };
  /* where a lesson on the list goes back to: the list, unless the singer came to it through a section */
  let via = ''; const went = n => { if (n === 'mylist' || n === 'today') via = 'list'; else if (n === 'learn') via = 'section'; }, home1 = (i, other) => has(i) && via !== 'section' ? 'mylist' : other;
  /* the buttons after a passed test: straight to the next lesson on the list, or back to the list */
  const on1 = (i, sing) => { const n = next(i), go1 = n !== undefined && isOpen(n), s = sing ? `<button class="${go1 ? 'link' : 'btn line'}" data-go="${sing[0]}"${go1 ? '' : ' style="margin-top:12px"'}>${sing[1]}</button>` : ''; return (go1 ? `<button class="btn" id="nxl" data-go="lesson/${n}"><span>Next: ${title(n)}</span> ${ARROW}</button><button class="btn line" data-go="mylist" style="margin-top:12px">Back to my list</button>` : `<button class="btn" data-go="mylist">Back to my list ${ARROW}</button>`) + s; };
  const count = () => [order().filter(passed).length, order().length];
  const card = () => { if (!isOn()) return ''; const [d, n] = count(), k = next(); return row('mylist', 'Made for you', 'Your list', `${d} of ${n} done${k === undefined ? '' : `. Next: ${title(k)}`}`, 'mint'); };
  const link = () => { if (!isOn()) return ''; const [d, n] = count(); return `<button class="link" data-go="mylist" style="justify-content:space-between;padding:0 2px"><span>Your list, ${d} of ${n} done</span><span style="text-decoration:underline">See it</span></button>`; };
  const choose = (m, l = []) => { S.path = { m, t: Math.max(Date.now(), S.path ? S.path.t + 1 : 1), l }; save(); };
  return { Q, T, topics, build, isOn, order, has, next, opens, lastOf, near, vid, video, after, card, link, choose, went, home1, on1, place, title, says, ask: () => ASK && !!S.name && !S.path };
})();

const ListScreens = {
  choose() {
    const known = !!S.path, m = known ? S.path.m : '', B = (id, h, s, cls, img) => `<button class="box ${cls} row" id="${id}" style="width:100%;text-align:left;padding:20px 18px;align-items:center"><span class="grow"><b style="font:800 24px/1.15 var(--serif)">${h}</b><br><span style="display:block;margin-top:6px;line-height:1.35">${s}</span></span><img src="art/${img}.webp" alt="" style="width:78px;flex-shrink:0"></button>`;
    show(`${known ? back(home === 'settings' ? 'settings' : 'learn') : ''}<p class="hand" style="font-size:24px;color:var(--rust);margin-top:${known ? 0 : 26}px">Hello, ${esc(S.name)}.</p><h1 style="font-size:40px;margin-top:4px">How do you want to learn?</h1><div class="stack" style="margin-top:24px;gap:14px">${B('c1', m === 'list' ? 'Make me a new list' : 'Choose my lessons for me', 'Answer ' + MyList.Q.length + ' quick questions and get your own list.', 'sun', 'chioma_sing')}${B('c2', "I'll choose for myself", 'Go straight to all the lessons.', 'card', 'book')}</div><p class="sm mute" style="text-align:center;margin-top:18px">${m === 'list' ? 'What you have passed stays passed.' : 'You can change this later in Settings.'}</p>`, { bare: true });
    /* a new singer sings first (5.0): their voice, then the questions or the lessons */
    on('#c1', () => { disk.set('.qa', { ...(disk.get('.qa') || {}), step: 1 }); if (!known && !S.range) { disk.set('.hello', 'list'); return go('hello'); } go('questions'); });
    on('#c2', () => { if (!known && !S.range) { disk.set('.hello', 'own'); return go('hello'); } MyList.choose('own'); go('learn'); if (!known && ASK) Guide.start(); });
  },
  /* "First, let me hear you": 20 seconds of singing before anything else. It sets the range the exercises use, names the voice type it most looks like, and says one honest thing */
  hello() {
    const then = () => { const w = disk.get('.hello'); disk.set('.hello', null); if (w === 'own') { MyList.choose('own'); go('learn'); if (ASK) Guide.start(); } else go('questions'); };
    show(`<p class="hand" style="font-size:24px;color:var(--rust);margin-top:22px">Before any question,</p><h1 style="font-size:40px;margin-top:4px">let me hear you.</h1><div class="stack" style="margin:16px 0;gap:10px"><p class="li">Sing "ah" and slide slowly from your lowest comfortable note to your highest.</p><p class="li">Then hold any note you like until the time runs out. 20 seconds.</p><p class="li">Stop before anything hurts. Nothing is uploaded.</p></div><div class="box card" style="padding:12px;text-align:center"><p class="big" id="nn" style="font-size:72px;min-height:80px">…</p><canvas id="cv" height="120"></canvas></div><div id="ctl" style="margin-top:14px"><button class="btn" id="go1">Sing ${ARROW}</button><button class="link" id="sk">Skip for now</button></div>`, { bare: true });
    const g = trail($('#cv')); g([], 0); on('#sk', then);
    on('#go1', async () => {
      $('#ctl').innerHTML = '<button class="btn line" id="dn" disabled>Done</button>'; const rec = Lab.record(20, (t, p, pts) => { g(pts, t); const n = $('#nn'); if (n && p.f) n.textContent = Voice.noteName(Voice.midi(p.f)); if (t > 6 && $('#dn')) $('#dn').disabled = false; }); leave = () => rec.stop(); on('#dn', () => rec.stop());
      const r = await rec.end; leave = null; if (r.err) return noMic(r.err);
      /* steady notes: 0.4 s or more within 0.8 of a semitone */
      const v = r.pts.filter(p => p.f), held = []; let a = 0; for (let i = 1; i <= v.length; i++) { const seg = v.slice(a, i), m = Voice.median(seg.map(p => Voice.midi(p.f))); if (i === v.length || Math.abs(Voice.midi(v[i].f) - m) > .8 || v[i].t - v[i - 1].t > .2) { if (seg.length && seg[seg.length - 1].t - seg[0].t >= .4) held.push({ m, len: seg[seg.length - 1].t - seg[0].t, w: Voice.sd(seg.map(p => 100 * (Voice.midi(p.f) - m))) }); a = i; } }
      if (held.length < 2) { show(`<h1 style="font-size:34px;margin-top:8vh">We could not hear enough singing.</h1><p class="mute" style="margin:12px 0 22px">Find a quiet place, hold the phone a hand's length away, and sing a little louder.</p><button class="btn" data-go="hello">Try again ${ARROW}</button><button class="link" id="sk2">Skip for now</button>`, { bare: true }); return on('#sk2', then); }
      const lo = Math.round(Math.min(...held.map(h => h.m))), hi = Math.round(Math.max(...held.map(h => h.m))), long = held.sort((p, q) => q.len - p.len)[0];
      if (hi - lo >= 5) { S.range = { lo, hi }; mine(); }
      /* the voice type whose usual range this one fits best (choir ranges; the colour of the voice matters too, so it is a starting point only) */
      const T = [['soprano', 60, 81], ['mezzo-soprano', 57, 77], ['alto', 53, 74], ['tenor', 48, 69], ['baritone', 45, 65], ['bass', 40, 64]], c = (lo + hi) / 2, type = hi - lo >= 5 ? T.map(([n, a1, b1]) => ({ n, d: Math.abs(c - (a1 + b1) / 2) + .3 * Math.max(0, a1 - lo) + .3 * Math.max(0, hi - b1) })).sort((p, q) => p.d - q.d)[0].n : '';
      const steady = long.w < 15 ? `Your longest note, ${Voice.noteName(long.m)}, was steady. That's a good start.` : long.w < 35 ? `Your longest note, ${Voice.noteName(long.m)}, wobbled a little. The exercises will steady it.` : `Your longest note, ${Voice.noteName(long.m)}, wobbled quite a lot. That's the first thing we'll work on.`;
      earn(0); Fun.win(0, true);
      show(`<div style="text-align:center;padding-top:4vh"><img src="art/chioma_sing.webp" alt="" class="pop" style="width:190px;margin:0 auto"><p class="hand" style="font-size:24px;color:var(--rust);margin-top:12px">Nice to hear you, ${esc(S.name)}.</p>${hi - lo >= 5 ? `<h1 style="font-size:38px;margin-top:6px">${Voice.noteName(lo)} to ${Voice.noteName(hi)}</h1><p class="mute" style="margin-top:6px">Your comfortable range, ${hi - lo} semitones.</p>` : `<h1 style="font-size:32px;margin-top:6px">We heard you.</h1><p class="mute" style="margin-top:6px">Slide a little wider next time and we will measure your range.</p>`}</div>
      <div class="stack" style="gap:10px;margin-top:18px">${type ? `<div class="box sun"><p class="hand" style="font-size:20px">Your range sits where a ${type} usually sings</p><p class="sm" style="margin-top:4px">The colour of your voice matters too, so take it as a starting point, not a label.</p></div>` : ''}<div class="box card"><p>${esc(steady)}</p></div></div>
      <button class="btn" id="nx" style="margin-top:18px">${disk.get('.hello') === 'own' ? 'Go to the lessons' : 'Now a few questions'} ${ARROW}</button>`, { bare: true }); on('#nx', then);
    });
  },
  questions() {
    const D = disk.get('.qa') || {}, a = D.a || {}, at = Math.min(Math.max(1, D.step || 1), MyList.Q.length), q = MyList.Q[at - 1], pick = new Set([].concat(a[q.id] || [])), keep = o => disk.set('.qa', { ...D, ...o }), N = MyList.Q.length;
    show(`${at > 1 ? '<button class="back" id="pv" aria-label="Back one question"><svg width="30" height="22" viewBox="0 0 30 22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M27 11C18 10 11 12 3 11M12 3l-9 8 9 8"/></svg></button>' : back('choose')}<div class="bar" role="img" aria-label="Question ${at} of ${N}"><i style="width:${at / N * 100}%"></i></div><p class="hand mute" style="font-size:20px;margin:16px 0 4px">Question ${at} of ${N}</p><h1 style="font-size:31px;line-height:1.12;margin-bottom:${q.note ? 6 : 20}px">${esc(q.q)}</h1>${q.note ? `<p class="mute" style="margin-bottom:16px">${q.note}</p>` : ''}<div class="stack" style="gap:10px">${q.a.map(([k, t]) => `<button class="opt" data-a="${k}" aria-pressed="${pick.has(k)}">${esc(t)}</button>`).join('')}</div>${q.many ? `<button class="btn" id="nx" style="margin-top:16px" ${pick.size ? '' : 'disabled'}>Next ${ARROW}</button>` : ''}`, { bare: true });
    const next = v => { const all = { ...a, [q.id]: v }; if (at < N) { keep({ a: all, step: at + 1 }); return go('questions'); } keep({ a: all, step: 1, t: Date.now() }); MyList.choose('list', MyList.build(all, k => passed(k))); go('mylist/new'); };
    view.querySelectorAll('[data-a]').forEach(b => on(b, () => { const k = b.dataset.a; if (!q.many) return next(k); if (k === 'none') { if (!pick.has(k)) pick.clear(); } else pick.delete('none'); pick.has(k) ? pick.delete(k) : pick.add(k); view.querySelectorAll('[data-a]').forEach(x => x.setAttribute('aria-pressed', pick.has(x.dataset.a))); $('#nx').disabled = !pick.size; }));
    on('#nx', () => next([...pick])); on('#pv', () => { keep({ step: at - 1 }); go('questions'); });
  },
  mylist(a) {
    if (!MyList.isOn()) return go('choose'); const O = MyList.order(), nx = MyList.next(), d = O.filter(passed).length, fresh1 = a === 'new', A = (disk.get('.qa') || {}).a || {}, sore = MyList.topics(A).includes('strain'); let was = 1;
    show(`${fresh1 ? '' : back(home === 'today' ? 'today' : 'learn')}<h1 style="font-size:38px${fresh1 ? ';margin-top:26px' : ''}">${fresh1 ? `${esc(S.name)}, here are your lessons.` : 'Your list'}</h1><p class="say">${fresh1 ? 'Picked from your answers.' : d === O.length ? 'All done. Well done!' : d ? `${d} down, ${O.length - d} to go.` : '1 lesson a day.'}</p>
    ${sore && fresh1 ? `<div class="box pink" style="margin-top:14px"><p>${esc(Plan.CHECKED)}</p></div>` : ''}<ol class="path" style="margin-top:18px">${O.map((k, i) => { const line = i < O.length - 1 ? '<i></i>' : '', q = lvl(k), head = q !== was && q > level() ? `<li class="mute"><div class="dot">${LOCK}<i></i></div><div class="txt"><b class="hand" style="font-weight:400;font-size:21px">${LEVELS[q].name}: opens after the ${LEVELS[q - 1].name} appraisal</b></div></li>` : ''; was = q; const mins = L(k).mins || 3;
      const li = passed(k) ? `<li><div class="dot">${DONE}${line}</div><button class="txt" data-go="lesson/${k}"><h3>${MyList.title(k)}</h3><p class="sm mute">${MyList.place(k)}. Passed.</p></button></li>`
        : k === nx && isOpen(k) ? `<li><div class="dot"><div class="num">${i + 1}</div>${line}</div><div class="txt"><div class="box sun"><h2 style="font-size:24px">${MyList.title(k)}</h2><p class="sm" style="margin:5px 0 12px">${MyList.place(k)}. ${mins} min, then a 3-question test</p><button class="btn" data-go="lesson/${k}">Start ${ARROW}</button></div></div></li>`
        : isOpen(k) ? `<li><div class="dot">${LATER}${line}</div><button class="txt" data-go="lesson/${k}"><h3>${MyList.title(k)}</h3><p class="sm mute">${MyList.place(k)}. Open.</p></button></li>`
        : `<li class="mute"><div class="dot">${LOCK}${line}</div><div class="txt"><h3>${MyList.title(k)}</h3><p class="sm">${MyList.place(k)}${k === nx ? '. ' + when(k) : ''}</p></div></li>`; return head + li; }).join('')}</ol>
    <p class="mute" style="font-size:15px;margin-top:4px">${nx === undefined && d < O.length ? `Finish the ${LEVELS[level()].name} lessons and pass the appraisal to open the rest.` : 'A new one opens each day after you pass. Every other lesson is still under Learn.'}</p>${fresh1 ? `<button class="btn line" data-go="today" style="margin-top:14px">Go to Today</button>` : '<button class="link" data-go="choose">Change my list</button>'}`, { bare: true });
  }
};
