/* The owner view: Joshua can open every level, lesson, test and tool without passing the ones before, waiting a day or signing in.
   Ways in: the link with #owner=CODE, or 5 taps on the version line in Settings (or on "Music Mentor" on the first page), then the code.
   It is kept as .own on that phone only, and singers' phones do not change. The code is NOT in this public repo: only its scrambled form (HASH) is.
   To change the code: PBKDF2, SHA-256, salt musicmentor-owner, 200000 rounds, on 10 capital letters and numbers. A new HASH stops the old code for new phones.
   What it cannot open: things that need an account on the backend (live answers from the mentor, the league and challenge tables, app reminders). */
'use strict';
const Owner = (() => {
  const HASH = 'd98514b8ca61222d7fd4870351a6fb175656f264adf817de1aefde112424fb18';
  const link = () => (location.hash.match(/^#owner=([A-Za-z0-9 -]+)$/) || [])[1] || '';
  async function check(c) {
    const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(String(c).toUpperCase().replace(/[^A-Z0-9]/g, '') || '-'), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('musicmentor-owner'), iterations: 200000 }, k, 256);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === HASH;
  }
  function letIn() {
    disk.set('.own', 1); disk.set('.ownok', 1);   /* .ownok: the code was typed here once, so the switch in Settings works without it */
    /* a phone with nobody on it yet: a name and a starting range, so no screen asks for them first. upd stays 0, so an account signed in later wins */
    if (!S.name) S.name = 'Joshua'; if (!S.range) S.range = { lo: 45, hi: 62, est: 1 }; store();
    if (Singing.enable) Singing.enable(); go('owner'); toast('Owner view is on.');
  }
  async function enter(c) { let ok = false; try { ok = await check(c); } catch (e) { } if (ok) letIn(); else toast('That owner code is not right.'); return ok; }
  function start() { const c = link(); if (!c) return; history.replaceState(null, '', location.pathname); enter(c); }
  addEventListener('hashchange', start);
  let taps = []; document.addEventListener('pointerup', e => {
    const p = e.target.closest && e.target.closest('p'); if (!p || !(screen === 'settings' && /^MusicMentor by JEMI\. Version/.test(p.textContent) || screen === 'welcome' && /^Music\s*Mentor$/.test(p.textContent))) return;
    taps = [...taps.filter(t => Date.now() - t < 4000), Date.now()]; if (taps.length >= 5) { taps = []; setTimeout(() => go('owner'), 400); }   /* after the tap has finished, or it would land on the new screen */
  });
  /* the switch in Settings, only on a phone that has had the code. Off = exactly what a singer sees, hidden sections included */
  const settings = () => own() || disk.get('.ownok') ? `<h3 class="sh">Owner</h3><div class="sets"><button class="set" id="osw" role="switch" aria-checked="${own()}">${ic('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>', 26, 2.1)}<span class="grow">Owner view</span><span aria-hidden="true" style="width:52px;height:30px;border:2px solid var(--ink);border-radius:16px;background:${own() ? 'var(--teal)' : 'transparent'};position:relative;flex-shrink:0"><i style="position:absolute;top:3px;${own() ? 'right' : 'left'}:3px;width:20px;height:20px;border-radius:50%;background:${own() ? 'var(--cream)' : 'var(--ink)'}"></i></span></button>${own() ? `<button class="set" data-go="owner"><span class="grow">See everything in one list</span>${ic('<path d="M9 5l7 7-7 7"/>', 18, 2.4)}</button>` : ''}</div>` : '';
  const off = () => { disk.set('.ownok', 1); disk.set('.own', null); disk.set('.singpre', null); location.reload(); };
  document.addEventListener('click', e => { if (e.target.closest('#osw')) own() ? off() : letIn(); });
  return { link, start, enter, letIn, off, settings };
})();
const OwnerScreens = {
  owner() {
    if (!own() && disk.get('.ownok')) return Owner.letIn();
    const out = S.name ? 'settings' : 'welcome';
    if (!own()) {
      show(`${back(out)}<h1 style="font-size:36px">Owner view</h1><p class="mute" style="margin:12px 0 18px">For Joshua only. Type the owner code and the whole app opens on this phone.</p><label for="oc">Owner code</label><input id="oc" type="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="20"><button class="btn" id="og" style="margin-top:16px">Open everything ${ARROW}</button>`, { bare: true });
      on('#og', async () => { const b = $('#og'); b.disabled = true; if (!await Owner.enter($('#oc').value) && b.isConnected) b.disabled = false; }); return;
    }
    const list = l => `<div class="stack" style="gap:10px">${l.map(x => row(...x)).join('')}</div>`;
    show(`${back(out)}<h1 style="font-size:36px">Owner view</h1><p class="say">Everything is open.</p><p class="mute" style="margin:10px 0 4px">Only this phone sees the app like this. Singers still have their locks.</p>
    <h3 class="sh">Lessons</h3>${list(SECTIONS.filter(s => s.les.length).map(s => ['learn/' + s.id, '', s.name, `${s.les.length} lessons, all levels`]).concat([['singing', 'Hidden from singers', 'Singing videos', `${Singing.L.length - 1} lessons in 3 levels`]].map(x => Singing.OPEN ? [x[0], '', x[2], x[3]] : x)))}
    <h3 class="sh">Appraisals</h3>${list([1, 2, 3].map(n => ['appraise/' + n, '', LEVELS[n].name + ' appraisal', '3 exercises and 10 questions']))}
    <h3 class="sh">Singing and tools</h3>${list([['choose', 'What a new singer sees first', 'The opening page', 'How do you want to learn?'], ['practise', '', 'Sing', 'Songs, exercises and tools'], ['tonotes', 'New', 'Song to notes', 'Sing, choose a recording or split a full song'], ['rhythm', '', 'Rhythm', 'Every pattern'], ['piano', '', 'The piano', 'Play, range and key'], ['checkup', '', 'Vocal check-up', 'Questions, singing and camera'], ['progress', '', 'Progress', 'Scores, badges and league'], ['ask', '', 'Ask the mentor', 'Live answers need a sign-in']])}
    <button class="btn line" id="of" style="margin-top:22px">See it as a singer</button><p class="sm mute" style="text-align:center;margin-top:10px">This turns the owner view off. Turn it on again in Settings, under Owner.</p>`, { bare: true });
    on('#of', Owner.off);
  }
};
