/* MusicMentor app, version 1. Progress is saved on this phone only. */
'use strict';
const $ = s => document.querySelector(s), view = $('#view'), nav = $('#nav');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'musicmentor.v1', FACES = ['chioma', 'david', 'amaka', 'tobi', 'esther', 'kelechi', 'ifeanyi', 'blessing'];
const fresh = () => ({ name: '', face: 'chioma', time: '19:00', range: null, lessons: {}, takes: [], log: [], best: {}, alarm: '', rub: 2 });
let S = fresh(), saveOk = true;
try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) S = { ...S, rub: 0, ...o }; } catch (e) { }
if (S.rub !== 2) { if (S.takes.length) S.oldTakes = S.takes; S.takes = []; S.best = {}; S.rub = 2; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { if (saveOk) toast('This phone is not letting us save. Turn off Private Browsing.'); saveOk = false; } };

/* ---- dates, streak, points ---- */
const now = () => new Date();
const day = (d = now()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const plus = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; };
const monday = () => { const d = now(); return plus(d, -((d.getDay() + 6) % 7)); };
const clock = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? 'am' : 'pm'); };
const active = () => new Set(S.log.map(l => l.d));
function streak() { const a = active(); let d = now(), n = 0; if (!a.has(day(d))) d = plus(d, -1); while (a.has(day(d))) { n++; d = plus(d, -1); } return n; }
const weekPts = () => { const m = day(monday()); return S.log.filter(l => l.d >= m).reduce((s, l) => s + l.p, 0); };
const allPts = () => S.log.reduce((s, l) => s + l.p, 0);
function earn(p, why) { S.log.push({ d: day(), p, why }); save(); }

/* ---- lessons: the next one opens the day after you pass, at your chosen time ---- */
const passed = i => S.lessons[i] && S.lessons[i].passed;
const cur = () => { let i = 0; while (i < LESSONS.length && passed(i)) i++; return i; };
function opens(i) { if (i === 0) return null; const p = passed(i - 1); if (!p) return undefined; const [h, m] = S.time.split(':').map(Number), d = plus(new Date(p), 1); d.setHours(h, m, 0, 0); return d; }
const isOpen = i => { const o = opens(i); return o === null || (o && now() >= o); };
function when(i) { const o = opens(i); if (!o) return ''; const t = clock(S.time); return day(o) === day() ? 'Opens today at ' + t : day(o) === day(plus(now(), 1)) ? 'Opens tomorrow at ' + t : 'Opens ' + o.toLocaleDateString('en-GB', { weekday: 'long' }) + ' at ' + t; }

/* ---- drawings ---- */
const ic = (d, w = 24, sw = 2.3, vb = 24) => `<svg width="${w}" height="${w}" viewBox="0 0 ${vb} ${vb}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ARROW = '<svg width="28" height="17" viewBox="0 0 30 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10C10 8 18 9 27 9M19 2l8 7-7 7"/></svg>';
const ring = (fill, inner, c = '#1B1712', dash = '') => `<svg viewBox="0 0 36 36" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 3C9 2 3 9 3 18c0 9 7 15 16 15 9 0 14-7 14-15 0-9-6-15-17-14" fill="${fill}" ${dash}/>${inner}</svg>`;
const DONE = ring('#7FB5AC', '<path d="M11 19c2 2 3 4 5 6 3-6 6-11 11-15" stroke-width="3"/>'), MISS = ring('none', '<path d="M12 12c4 4 8 8 13 12M24 11c-4 5-8 9-12 14" stroke-width="3"/>', '#AE3F10');
const TODAY = ring('none', '', '#1B1712', 'stroke-dasharray="4 5"'), LATER = ring('none', '', '#CDBFA5'), LOCK = ring('none', '<path d="M12 17h12v9H12zM14.5 17v-3a3.5 3.5 0 0 1 7 0v3"/>', '#5F5443');
const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="#1F7A73" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M4 13c2 2 4 5 6 7 3-7 7-12 11-16"/></svg>', BANG = '<svg viewBox="0 0 24 24" fill="none" stroke="#AE3F10" stroke-width="3.6" stroke-linecap="round" aria-hidden="true"><path d="M12 3c0 5 0 8-.5 12M11.5 20.5v.4"/></svg>';
const GEAR = '<circle cx="12" cy="12" r="3"/><path d="M10.1 5.0L10.3 2.1L13.7 2.1L13.9 5.0L15.6 5.8L17.8 3.9L20.1 6.2L18.2 8.4L19.0 10.1L21.9 10.3L21.9 13.7L19.0 13.9L18.2 15.6L20.1 17.8L17.8 20.1L15.6 18.2L13.9 19.0L13.7 21.9L10.3 21.9L10.1 19.0L8.4 18.2L6.2 20.1L3.9 17.8L5.8 15.6L5.0 13.9L2.1 13.7L2.1 10.3L5.0 10.1L5.8 8.4L3.9 6.2L6.2 3.9L8.4 5.8Z"/>';
const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
const TABS = { today: ['Today', '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'], learn: ['Learn', '<path d="M12 6C9 3 5 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-7-1-10 2v14"/>'], practise: ['Practise', MIC], league: ['Points', '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'], progress: ['Progress', '<path d="M3 3v18h18M7 15l4-4 3 3 5-6"/>'] };
const back = to => `<button class="back" data-go="${to}" aria-label="Back"><svg width="30" height="22" viewBox="0 0 30 22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M27 11C18 10 11 12 3 11M12 3l-9 8 9 8"/></svg></button>`;

/* ---- moving between screens ---- */
let leave = null, screen = '', home = 'today';
function show(html, { tab = '', bare = false } = {}) {
  view.className = bare ? 'bare' : ''; view.innerHTML = (tab ? `<div class="top"><span class="hand">MusicMentor</span><button data-go="settings" aria-label="Settings">${ic(GEAR, 27, 2.1)}</button></div>` : '') + `<div class="in">${html}</div>`; view.scrollTop = 0; nav.hidden = !tab;
  if (tab) nav.innerHTML = Object.entries(TABS).map(([k, [n, d]]) => k === 'practise' ? `<button class="mic" data-go="practise" aria-label="Practise"${tab === k ? ' aria-current="page"' : ''} style="color:var(--ink)">${ic(d, 27)}</button>` : `<button data-go="${k}"${tab === k ? ' aria-current="page"' : ''}>${ic(d, 24, 2.2)}${n}</button>`).join('');
}
function go(to) { if (leave) { const f = leave; leave = null; f(); } const [n, a] = to.split('/'); screen = n; if (TABS[n] || n === 'settings') home = n; (Screens[n] || Screens.today)(a); }
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); go(b.dataset.go); } });
const on = (s, f) => { const e = typeof s === 'string' ? $(s) : s; if (e) e.addEventListener('click', f); };
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => t.className = '', 3200); }
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let prompt0 = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt0 = e; });

/* opens Google Calendar with a daily event already filled in; no file is downloaded */
function calendarLink() {
  const [h, m] = S.time.split(':').map(Number), z = n => String(n).padStart(2, '0'), d = day().replace(/-/g, ''), e = Math.min(h * 60 + m + 15, 1439);
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (x) { }
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('MusicMentor: sing a little') + `&dates=${d}T${z(h)}${z(m)}00/${d}T${z(Math.floor(e / 60))}${z(e % 60)}00` + (tz ? '&ctz=' + encodeURIComponent(tz) : '') + '&recur=RRULE:FREQ%3DDAILY&details=' + encodeURIComponent('Your lesson and practice are ready. Open MusicMentor.');
}

/* ---- progress code: carries a singer's progress to a new phone or a new web address ---- */
function makeCode() {
  const by = {}; S.log.forEach(l => { by[l.d] = (by[l.d] || 0) + l.p; });
  const o = { v: 2, n: S.name, f: S.face, t: S.time, r: S.range, l: S.lessons, b: S.best, k: S.takes.slice(-40).map(t => [t.d, t.x, t.s]), g: by };
  return 'MM1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
}
function readCode(c) {
  const m = c.replace(/\s+/g, '').match(/MM1\.([A-Za-z0-9+/=]+)/); if (!m) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), x => x.charCodeAt(0)))), isD = d => /^\d{4}-\d\d-\d\d$/.test(d), num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, n = fresh(), ids = ['free', ...Voice.EX.map(e => e.id)];
    n.name = String(o.n || '').slice(0, 20); if (!n.name) return null;
    if (FACES.includes(o.f)) n.face = o.f; if (/^\d\d:\d\d$/.test(o.t)) n.time = o.t;
    if (o.r && num(o.r.lo, 24, 96) && num(o.r.hi, 24, 96) && o.r.hi > o.r.lo) n.range = { lo: o.r.lo, hi: o.r.hi, ...(o.r.est ? { est: 1 } : {}) };
    LESSONS.forEach((_, i) => { const l = o.l && o.l[i]; if (l && num(l.passed, 1, Date.now() + 864e5)) n.lessons[i] = { passed: l.passed, score: num(l.score, 0, 3) ? l.score : 2 }; });
    if (o.v !== 2) { o.b = {}; o.k = []; }
    ids.forEach(i => { if (o.b && num(o.b[i], 0, 100)) n.best[i] = o.b[i]; });
    (Array.isArray(o.k) ? o.k : []).forEach(([d, x, s]) => { if (isD(d) && ids.includes(x) && num(s, 0, 100)) n.takes.push({ d, x, s }); });
    Object.keys(o.g || {}).filter(d => isD(d) && num(o.g[d], 0, 1000)).sort().forEach(d => n.log.push({ d, p: o.g[d], why: 'moved' }));
    return n;
  } catch (e) { return null; }
}

const VERSION = '1.4';
/* ---- moving to a new address: moved.json names it, the button carries the singer's progress in the link ---- */
let newHome = '';
const okHome = u => { try { const x = new URL(u); return x.protocol === 'https:' && (x.hostname === 'joshmovies.github.io' || x.hostname === 'joshuaediale.com' || x.hostname.endsWith('.joshuaediale.com')) && x.href.split('#')[0] !== location.href.split('#')[0] ? x.href.split('#')[0] : ''; } catch (e) { return ''; } };
const checkMoved = () => fetch('moved.json', { cache: 'no-store' }).then(q => q.json()).then(j => { newHome = okHome(j.to); if (newHome && S.name && screen === 'today') go('moved'); }).catch(() => { });
const mark = c => { let h = 0; for (const x of c) h = (h * 31 + x.charCodeAt(0)) | 0; return String(h); };

const Screens = {
  moved() {
    show(`<div style="text-align:center;padding-top:5vh"><img src="art/chioma_sing.webp" alt="" style="width:220px;margin:0 auto"><h1 style="margin-top:16px">MusicMentor has a new home.</h1><p class="mute" style="margin:12px auto 24px;max-width:310px">Tap once. Your lessons, scores, points and streak go with you.</p><a class="btn" id="mv" href="${esc(newHome)}#move=${encodeURIComponent(makeCode())}" target="_blank" rel="noopener">Move me and my progress ${ARROW}</a><button class="link" data-go="stay">Not now</button></div>`, { bare: true });
  },
  stay() { newHome = ''; go('today'); },
  arrived() {
    const ios = isIOS && !installed();
    show(`<div style="text-align:center;padding-top:4vh"><img src="art/av_${S.face}.webp" alt="" class="pop" style="width:130px;margin:0 auto"><h1 style="margin-top:16px">Welcome back, ${esc(S.name)}.</h1><p class="mute" style="margin:10px auto 18px;max-width:320px">Your progress is here: ${cur()} lesson${cur() === 1 ? '' : 's'} passed and ${allPts()} points.</p></div>${ios ? `<div class="box card"><b class="hand" style="font-weight:400;font-size:23px">Put it on your Home Screen</b>${['Tap the <strong>Share</strong> button.', 'Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.', 'Open MusicMentor from the new icon. Your progress will be inside.', 'Delete the old icon.'].map((t, i) => `<p class="step"><b>${i + 1}</b><span style="padding-top:3px">${t}</span></p>`).join('')}</div>` : ''}<button class="${ios ? 'link' : 'btn'}" data-go="today" style="margin-top:14px">Carry on ${ios ? 'here' : 'singing ' + ARROW}</button>`, { bare: true });
  },
  welcome() {
    const inst = !installed() && isIOS ? `<div class="box card sm" style="margin-top:14px"><b>On iPhone, do this first.</b> Tap the Share button in Safari, choose <b>Add to Home Screen</b>, then open MusicMentor from there. Progress made in Safari does not move across.</div>` : '';
    show(`<div class="hero"><p class="hand" style="position:absolute;left:24px;top:calc(env(safe-area-inset-top) + 10px);font-size:24px;line-height:1.05;transform:rotate(-6deg)">Music<br>Mentor</p><img src="art/hero.webp" width="1170" height="1320" alt="A singer in a yellow headwrap singing into a microphone"></div>
    <h1 style="font-size:46px;margin-top:14px">Sing a little,</h1><p class="hand" style="font-size:37px;line-height:1.05;color:var(--orange);transform:rotate(-2deg);transform-origin:left">every single day.</p>
    <p class="mute" style="margin-top:12px">A short lesson, a quick test and honest feedback on your voice.</p>${inst}<button class="btn" data-go="setup" style="margin-top:16px">Let's sing ${ARROW}</button><button class="link" data-go="restore">I have a progress code</button>`, { bare: true });
  },
  setup() {
    const first = !S.name;
    show(`${back(first ? 'welcome' : 'settings')}<h1>${first ? 'Who is singing?' : 'Name and face'}</h1><div class="stack" style="margin-top:22px;gap:22px">
    <div><label for="nm">Your first name</label><input id="nm" type="text" maxlength="20" autocomplete="given-name" value="${esc(S.name)}"></div>
    <div><label id="fl">Pick a face</label><div class="faces" role="group" aria-labelledby="fl">${FACES.map((f, i) => `<button data-f="${f}" aria-label="Face ${i + 1}" aria-pressed="${f === S.face}"><img src="art/av_${f}.webp" width="300" height="300" alt=""></button>`).join('')}</div></div>
    ${first ? `<div><label for="tm">What time should your lesson open?</label><input id="tm" type="time" value="${S.time}"><p class="sm mute" style="margin-top:7px">Pick a time you can keep. A new lesson opens the day after you pass the last one.</p></div>` : ''}
    <button class="btn" id="ok">${first ? 'Next' : 'Save'} ${ARROW}</button></div>`, { bare: true });
    view.querySelectorAll('[data-f]').forEach(b => on(b, () => { S.face = b.dataset.f; view.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
    on('#ok', () => { const n = $('#nm').value.trim(); if (!n) { toast('Type your first name'); $('#nm').focus(); return; } S.name = n; if (first) S.time = $('#tm').value || '19:00'; save(); go(first ? 'remind' : 'settings'); });
  },
  settings() {
    const line = (d, name, val, to) => `<button class="set" data-go="${to}">${ic(d, 26, 2.1)}<span class="grow">${name}</span><span class="val">${val}</span>${ic('<path d="M9 5l7 7-7 7"/>', 18, 2.4)}</button>`;
    show(`<div class="row between"><h1>Settings</h1></div>
    <button class="box sun row" data-go="setup" style="width:100%;margin-top:16px;border-radius:var(--rough);background:var(--sun);padding:14px 16px"><img src="art/av_${S.face}.webp" alt="" width="64" height="64"><span class="grow"><b style="font:800 24px/1.15 var(--serif)">${esc(S.name)}</b><br><span class="sm">Change name or face</span></span></button>
    <h3 class="sh">Lessons and reminders</h3><div class="sets"><label class="set" for="st">${ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', 26, 2.1)}<span class="grow">Lessons open at</span><input id="st" type="time" value="${S.time}"></label>${line('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>', 'Daily reminder', S.alarm === S.time ? clock(S.time) : 'Not set', 'remind')}</div>
    <h3 class="sh">Your voice</h3><div class="sets">${line(MIC, 'Comfortable range', S.range && !S.range.est ? Voice.noteName(S.range.lo) + ' to ' + Voice.noteName(S.range.hi) : 'Measure it', 'range')}</div>
    <h3 class="sh">Your progress</h3><div class="sets">${line('<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', 'Save my progress', '', 'backup')}${line('<path d="M12 15V3M7 8l5-5 5 5M4 20h16"/>', 'Restore with a code', '', 'restore')}<button class="set" id="wipe" style="color:var(--rust)">${ic('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 26, 2.1)}<span class="grow">Delete everything on this phone</span></button></div>
    ${installed() ? '' : `<h3 class="sh">The app</h3><div class="sets">${line('<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 8v6M9 11h6"/>', 'Put it on your Home Screen', '', 'install')}</div>`}
    <p class="sm mute" style="text-align:center;margin-top:20px">MusicMentor by JEMI. Version ${VERSION}</p>`, { tab: 'settings' });
    $('#st').addEventListener('change', e => { if (!e.target.value) return; const had = S.alarm; S.time = e.target.value; save(); go('settings'); toast(had && had !== S.time ? 'Lessons now open at ' + clock(S.time) + '. Change your alarm too.' : 'Lessons now open at ' + clock(S.time)); });
    on('#wipe', () => { if (confirm('Delete your lessons, scores and points from this phone? This cannot be undone.')) { S = fresh(); try { localStorage.removeItem(KEY); } catch (e) { } go('welcome'); } });
  },
  install() {
    const st = isIOS ? ['Tap the <strong>Share</strong> button in Safari.', 'Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.', 'Open MusicMentor from the new icon.'] : ['Open your browser menu.', 'Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.', 'Open MusicMentor from the new icon.'];
    show(`${back('settings')}<h1 style="font-size:36px">Put it on your Home Screen.</h1><div style="margin:16px 0">${st.map((t, i) => `<p class="step"><b>${i + 1}</b><span style="padding-top:3px">${t}</span></p>`).join('')}</div>${isIOS && S.log.length ? `<div class="box pink"><p>You already have progress here in Safari. The new icon starts empty, so copy your code first and restore it there.</p></div><button class="btn" data-go="backup" style="margin-top:14px">Get my code ${ARROW}</button>` : ''}`, { bare: true });
  },
  backup() {
    const c = makeCode();
    show(`${back('settings')}<h1 style="font-size:36px">Keep your progress.</h1><p class="mute" style="margin:12px 0 16px">This code holds your lessons, scores, points and range. Send it to yourself on WhatsApp. Paste it into MusicMentor on a new phone and you carry on from where you stopped.</p><label for="cd">Your progress code</label><textarea id="cd" readonly>${c}</textarea><button class="btn" id="cp" style="margin-top:14px">Copy my code ${ARROW}</button><button class="link" data-go="restore">Paste a code instead</button><p class="sm mute" style="text-align:center">Your recordings are not in it. Make a new code each time you want to save.</p>`, { bare: true });
    on('#cp', async () => { const t = $('#cd'); try { await navigator.clipboard.writeText(c); } catch (e) { t.focus(); t.setSelectionRange(0, c.length); if (!document.execCommand('copy')) return toast('Press and hold the code, then tap Copy'); } toast('Copied. Now send it to yourself.'); });
  },
  restore() {
    show(`${back(S.name ? 'settings' : 'welcome')}<h1 style="font-size:36px">Bring your progress back.</h1><p class="mute" style="margin:12px 0 16px">Paste the code you saved. It starts with MM1.</p><label for="cd">Progress code</label><textarea id="cd" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="btn" id="rs" style="margin-top:14px">Restore ${ARROW}</button>`, { bare: true });
    on('#rs', () => { const n = readCode($('#cd').value); if (!n) return toast('That code is not complete. Copy all of it and try again.'); if (S.log.length && !confirm('Replace the progress on this phone with the one in the code?')) return; S = n; save(); go('today'); toast('Welcome back, ' + n.name + '.'); });
  },
  remind() {
    const [h, m] = S.time.split(':').map(Number);
    const setup = !S.range; show(`<div class="hero" style="background:var(--deep);color:var(--cream)">${setup ? '' : `<div style="padding:12px 22px 0;height:44px">${back('settings')}</div>`}<div style="padding:${setup ? 18 : 4}px 26px 0;height:min(42vh,370px);display:flex;flex-direction:column"><p class="hand" style="font-size:23px;line-height:1.05;transform:rotate(-4deg);transform-origin:left">Same time.<br>Every day.</p><p style="font:18px var(--serif);margin-top:10px;line-height:1.2">Your lesson opens at</p><p class="big" style="font-size:${(h % 12 || 12) > 9 ? 56 : 72}px;margin-top:8px">${(h % 12 || 12) + ':' + String(m).padStart(2, '0')}<span style="font-size:26px;letter-spacing:0"> ${h < 12 ? 'am' : 'pm'}</span></p></div><img src="art/night.webp" alt="" style="position:absolute;left:0;right:0;bottom:0;width:100%;max-height:none"></div>
    <h2 style="font-size:30px;margin-top:20px">Set an alarm to sing.</h2><div style="margin:8px 0 14px">${[isIOS ? 'Open the <strong>Clock</strong> app and tap <strong>Alarms</strong>.' : 'Open the clock app on your phone.', `Tap <strong>+</strong> and set it for <strong>${clock(S.time)}</strong>.`, isIOS ? 'Tap <strong>Repeat</strong> and choose every day.' : 'Set it to repeat every day.', 'Name it <strong>Sing a little</strong> and save.'].map((t, i) => `<p class="step"><b>${i + 1}</b><span style="padding-top:3px">${t}</span></p>`).join('')}</div>
    <button class="btn" id="al">I have set it ${ARROW}</button>${S.range ? '' : '<button class="link" data-go="range">Do this later. It is in Settings.</button>'}<a class="link" href="${calendarLink()}" target="_blank" rel="noopener">Or add it to Google Calendar</a>`, { bare: true });
    on('#al', () => { S.alarm = S.time; save(); toast('Reminder noted for ' + clock(S.time)); go(S.range ? 'settings' : 'range'); });
  },
  today() {
    const i = cur(), a = active(), m = monday(), st = streak(), t = day(), fin = i >= LESSONS.length, open = !fin && isOpen(i), hr = now().getHours();
    const line = !a.size ? 'Welcome. Start here.' : a.has(t) ? 'You showed up today!' : st > 1 ? `${st} days in a row!` : st ? 'Come back for day 2.' : 'No wahala, carry on.';
    const text = fin ? 'You have passed every lesson so far. New ones are on the way, so keep practising.' : open ? (i ? `You passed lesson ${i}. Lesson ${i + 1} is waiting for you.` : 'Your first lesson takes about 2 minutes. Then a quick test.') : `You passed lesson ${i}. Practise a little while you wait for the next one.`;
    const wk = [...'MTWTFSS'].map((c, k) => { const d = day(plus(m, k)), s = a.has(d) ? [DONE, 'done'] : d === t ? [TODAY, 'today'] : d < t && a.size && d >= S.log[0].d ? [MISS, 'missed'] : [LATER, '']; return `<div aria-label="${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][k]} ${s[1]}">${c}${s[0]}</div>`; }).join('');
    const nx = nextEx();
    show(`<div class="stack"><div class="row between" style="align-items:flex-start"><div class="grow"><h1>${hr < 12 ? 'Morning' : hr < 16 ? 'Afternoon' : 'Evening'},<br>${esc(S.name)}.</h1><p class="say">${line}</p></div><button data-go="settings" aria-label="Settings" style="text-align:center"><img src="art/av_${S.face}.webp" alt="" width="84" height="84"><span class="hand" style="font-size:18px;white-space:nowrap">${st}-day streak</span></button></div>
    <p class="mute" style="font-size:15px">${text}</p>
    ${fin ? '' : `<div class="box sun" style="position:relative"><img src="art/${i === 5 ? 'ledger' : 'book'}.webp" alt="" style="position:absolute;right:12px;top:12px;width:104px"><p class="hand" style="font-size:20px">${open ? 'Ready now' : 'Next lesson'}</p><h2 style="padding-right:112px;min-height:64px">Lesson ${i + 1}: ${esc(LESSONS[i].title)}</h2><p class="sm" style="margin:8px 0 12px">${LESSONS[i].mins} min, then a 3-question test</p>${open ? `<button class="btn" data-go="lesson/${i}">Start lesson ${ARROW}</button>` : `<p class="btn line" style="font-size:22px!important;padding:8px!important">${ic('<path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4"/>', 21).replace('<svg', '<svg style="color:inherit"')}${when(i)}</p>`}</div>`}
    <div><h3>This week</h3><div class="week">${wk}</div></div>
    <div class="two"><button class="tile pink" data-go="${S.range ? 'sing/' + nx.id : 'range'}"><b>Practise</b><span class="sm">${S.range ? nx.title + '. 1 min.' : 'First, find your range. 1 min.'}</span></button><button class="tile deep" data-go="league"><b>${weekPts()} points</b><span class="sm">this week</span></button></div>
    ${!installed() && isIOS ? '<p class="sm mute">Tip: tap Share, then Add to Home Screen, and open it from there. Progress in Safari stays in Safari.</p>' : ''}</div>`, { tab: 'today' });
  },
  learn() {
    const c = cur(), left = LESSONS.length - c;
    show(`<div class="row between"><div class="grow"><h1>Your lessons</h1><p class="say">${c ? `${c} down, ${left} to go.` : `${left} lessons ready.`}</p></div><img src="art/book.webp" alt="" style="width:108px"></div><p class="mute" style="font-size:15px;margin:10px 0 18px">Each new lesson opens the day after you pass the last test. More are being made.</p>
    <ol class="path">${LESSONS.map((l, i) => { const p = passed(i), line = i < LESSONS.length - 1 ? '<i></i>' : ''; const s = S.lessons[i];
      if (p) return `<li><div class="dot">${DONE}${line}</div><button class="txt" data-go="lesson/${i}"><h3>${esc(l.title)}</h3><p class="sm mute">Passed ${s.score}/3. Tap to watch again.</p></button></li>`;
      if (i === c && isOpen(i)) return `<li><div class="dot"><div class="num">${i + 1}</div>${line}</div><div class="txt"><div class="box sun"><h2 style="font-size:24px">${esc(l.title)}</h2><p class="sm" style="margin:5px 0 12px">${l.mins} min, then a 3-question test</p><button class="btn" data-go="lesson/${i}">Watch lesson ${ARROW}</button></div></div></li>`;
      return `<li class="mute"><div class="dot">${LOCK}${line}</div><div class="txt"><h3>${esc(l.title)}</h3><p class="sm">${i === c ? when(i) : `Opens after lesson ${i}`}</p></div></li>`; }).join('')}</ol>`, { tab: 'learn' });
  },
  lesson(n) {
    const i = +n, l = LESSONS[i]; if (!l || (!passed(i) && (i !== cur() || !isOpen(i)))) return go('learn');
    const f = 'video/L' + String(i + 1).padStart(2, '0');
    show(`${back('learn')}<p class="hand" style="font-size:21px;color:var(--rust)">Lesson ${i + 1}</p><h1 style="font-size:32px;margin-bottom:14px">${esc(l.title)}</h1><video controls playsinline preload="none" poster="${f}.webp" src="${f}.mp4"></video><p class="sm mute" id="verr" hidden style="margin-top:8px">The video needs data to load. The points below cover the same lesson.</p>
    <h3 style="margin:22px 0 10px">Hold on to this</h3><div class="stack" style="gap:8px">${l.points.map(p => `<p class="li">${esc(p)}</p>`).join('')}</div>
    <div class="box pink" style="margin-top:18px"><b class="hand" style="font-weight:400;font-size:22px">When you sing</b><p>${esc(l.sing)}</p></div><div class="box card" style="margin-top:12px"><b class="hand" style="font-weight:400;font-size:22px">Try it today</b><p>${esc(l.home)}</p></div>
    <button class="btn" data-go="test/${i}" style="margin-top:20px">Take the test ${ARROW}</button>`, { bare: true });
    const v = $('video'); v.addEventListener('error', () => { $('#verr').hidden = false; }); leave = () => v.pause();
  },
  test(n) {
    const i = +n, l = LESSONS[i]; if (!l || (!passed(i) && (i !== cur() || !isOpen(i)))) return go('learn');
    let k = 0, right = 0, snd = null; leave = () => snd && snd.stop();
    const ask = () => {
      const q = l.test[k], opts = q.a.map((t, j) => ({ t, ok: j === 0 })).sort(() => Math.random() - .5);
      show(`${back('lesson/' + i)}<div class="bar" role="img" aria-label="Question ${k + 1} of 3"><i style="width:${(k + 1) / 3 * 100}%"></i></div><p class="hand mute" style="font-size:20px;margin:16px 0 4px">Question ${k + 1} of 3</p><h1 style="font-size:31px;line-height:1.12;margin-bottom:20px">${esc(q.q)}</h1>${q.play ? `<button class="btn line" id="hear" style="margin-bottom:14px">${ic('<path d="M4 9v6h4l6 5V4L8 9zM18 8c2 2 2 6 0 8"/>', 26).replace('<svg', '<svg style="color:inherit"')}Play the notes</button>` : ''}<div class="stack" style="gap:10px">${opts.map((o, j) => `<button class="opt" data-o="${j}">${esc(o.t)}</button>`).join('')}</div><div id="why" style="margin-top:18px"></div>`, { bare: true });
      on('#hear', () => { if (snd) snd.stop(); snd = Voice.play(q.play.map((m, j) => ({ m, at: j * .9, len: .85 }))); });
      view.querySelectorAll('.opt').forEach(b => on(b, () => {
        const o = opts[+b.dataset.o]; if (o.ok) right++;
        view.querySelectorAll('.opt').forEach((x, j) => { x.disabled = true; if (opts[j].ok) { x.classList.add('right'); x.insertAdjacentHTML('beforeend', `<span style="width:24px;flex-shrink:0">${TICK}</span>`); } else if (x === b) x.classList.add('wrong'); });
        $('#why').innerHTML = `<p class="hand" style="font-size:26px;color:${o.ok ? 'var(--teal)' : 'var(--rust)'}">${o.ok ? 'Correct!' : 'Not that one.'}</p><p style="margin:2px 0 16px">${esc(q.why)}</p><button class="btn" id="nx">${k < 2 ? 'Next question' : 'See my result'} ${ARROW}</button>`;
        on('#nx', () => { k++; k < 3 ? ask() : done(); }); $('#nx').scrollIntoView({ block: 'end', behavior: 'smooth' });
      }));
    };
    const done = () => {
      const ok = right >= 2, was = passed(i);
      if (ok) { const o = S.lessons[i] || {}; S.lessons[i] = { passed: o.passed || Date.now(), score: Math.max(o.score || 0, right) }; save(); if (!was) { earn(10, 'lesson'); earn(10, 'test'); } }
      show(`<div style="text-align:center;padding-top:7vh"><img src="art/av_${S.face}.webp" alt="" class="pop" style="width:150px;margin:0 auto 18px"><p class="big">${right}/3</p><h1 style="font-size:32px;margin-top:12px">${ok ? (right === 3 ? 'All correct. Sharp!' : 'You passed.') : 'Not yet. Watch it again.'}</h1><p class="mute" style="margin:10px auto 26px;max-width:300px">${ok ? (was ? 'You had already passed this one, so your points stay the same.' : '20 points added. ' + (i + 1 < LESSONS.length ? `Lesson ${i + 2} opens tomorrow at ${clock(S.time)}.` : 'That was the last lesson for now.')) : 'You need 2 out of 3 to open the next lesson. Try again straight away if you like.'}</p>${ok ? `<button class="btn" data-go="${S.range ? 'sing/' + nextEx().id : 'range'}">Now sing something ${ARROW}</button><button class="link" data-go="today">Back to Today</button>` : `<button class="btn" data-go="lesson/${i}">Watch again ${ARROW}</button><button class="link" data-go="test/${i}">Try the test again</button>`}</div>`, { bare: true });
    };
    ask();
  },
  range() {
    let step = 0, lo = null, hi = null, raf = 0, hold = [];
    const stop = () => { cancelAnimationFrame(raf); Voice.close(); };
    const intro = () => {
      show(`${back(S.range ? home : 'today')}<div class="row between"><div class="grow"><h1>Find your range.</h1><p class="say">Comfort comes first.</p></div><img src="art/mic.webp" alt="" style="width:92px"></div><div class="stack" style="margin-top:20px;gap:10px"><p class="li">Go somewhere quiet and hold the phone about a hand's length away.</p><p class="li">Sing "ah" and slide down to your lowest comfortable note. Hold it.</p><p class="li">Then slide up to your highest comfortable note and hold that.</p><p class="li">Stop before it hurts or feels tight. This only sets the right key for your exercises.</p></div><button class="btn" id="st" style="margin-top:24px">Turn on the microphone ${ARROW}</button><button class="link" id="skip">Skip, use a middle range</button><p class="sm mute" style="text-align:center">Your voice is measured on this phone. Nothing is uploaded.</p>`, { bare: true });
      on('#st', async () => { try { await Voice.open(); } catch (e) { return noMic(e); } leave = stop; listen(); });
      on('#skip', skip);
    };
    const skip = () => { show(`${back('range')}<h1 style="font-size:34px">Which one sounds like you?</h1><p class="mute" style="margin:10px 0 20px">This picks a starting key. You can measure it properly later.</p><button class="opt" data-r="0">I sing with the higher voices (soprano, alto)</button><button class="opt" data-r="1" style="margin-top:10px">I sing with the lower voices (tenor, bass)</button>`, { bare: true }); view.querySelectorAll('[data-r]').forEach(b => on(b, () => { S.range = +b.dataset.r ? { lo: 45, hi: 62, est: 1 } : { lo: 57, hi: 74, est: 1 }; save(); go('practise'); })); };
    const listen = () => {
      hold = [];
      show(`<div style="text-align:center;padding-top:5vh"><p class="hand" style="font-size:22px;color:var(--rust)">Step ${step + 1} of 2</p><h1 style="font-size:34px;margin:6px 0 26px">${step ? 'Now your highest comfortable note' : 'Your lowest comfortable note'}</h1><p class="big" id="nn" style="font-size:104px;min-height:110px">…</p><p id="hs" class="mute" style="min-height:48px;margin:6px 0 14px">Sing "ah" and ${step ? 'climb' : 'slide down'}, then hold.</p><div class="box card" style="text-align:center"><p class="sm mute">${step ? 'Highest' : 'Lowest'} note you held</p><p class="hand" id="bn" style="font-size:40px;line-height:1.1">none yet</p></div><button class="btn" id="use" disabled style="margin-top:20px">Use this note ${ARROW}</button><button class="link" id="re">Clear and try again</button></div>`, { bare: true });
      let best = null;
      on('#re', () => { best = null; hold = []; $('#bn').textContent = 'none yet'; $('#use').disabled = true; });
      on('#use', () => { if (step === 0) { lo = best; step = 1; cancelAnimationFrame(raf); listen(); } else if (best - lo < 5) toast('That is very close to your lowest note. Climb a little higher.'); else { hi = best; stop(); leave = null; finish(); } });
      const tick = () => {
        const p = Voice.read(), t = performance.now();
        if (p.f) { const m = Voice.midi(p.f); hold.push({ t, m }); $('#nn').textContent = Voice.noteName(m); } else if (hold.length && t - hold[hold.length - 1].t > 200) { hold = []; $('#nn').textContent = '…'; }
        hold = hold.filter(h => t - h.t < 700);
        if (hold.length > 12 && t - hold[0].t > 600) { const md = Voice.median(hold.map(h => h.m)); if (hold.filter(h => Math.abs(h.m - md) < .8).length / hold.length > .9) { const r = Math.round(md); if (r >= 33 && r <= 91 && (best === null || (step ? r > best : r < best))) { best = r; $('#bn').textContent = Voice.noteName(r); $('#use').disabled = false; $('#hs').textContent = step ? 'Got it. Go higher only if it is still easy.' : 'Got it. Go lower only if it is still easy.'; } } }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const finish = () => { S.range = { lo, hi, d: day() }; save(); const n = hi - lo; show(`<div style="text-align:center;padding-top:7vh"><img src="art/chioma_sing.webp" alt="" style="width:210px;margin:0 auto"><p class="hand" style="font-size:24px;color:var(--rust);margin-top:14px">Your comfortable range</p><p class="big" style="font-size:52px;margin:6px 0">${Voice.noteName(lo)} to ${Voice.noteName(hi)}</p><p class="mute" style="margin:8px auto 26px;max-width:300px">${n >= 12 ? `That is ${Math.floor(n / 12)} octave${n >= 24 ? 's' : ''}${n % 12 ? ` and ${n % 12} semitone${n % 12 > 1 ? 's' : ''}` : ''}.` : `That is ${n} semitones. It will grow as you practise.`} Your exercises will stay inside it.</p><button class="btn" data-go="sing/hold">Sing your first exercise ${ARROW}</button><button class="link" id="again">Measure again</button></div>`, { bare: true }); on('#again', () => go('range')); };
    intro();
  },
  practise() {
    if (!S.range) return go('range');
    const nx = nextEx();
    show(`<div class="row between"><div class="grow"><h1>Practise</h1><p class="say">Full voice, no shame.</p></div><img src="art/mic.webp" alt="" style="width:92px"></div><div class="stack" style="gap:10px;margin-top:16px">${Voice.EX.map(e => `<button class="opt" data-go="sing/${e.id}" ${e === nx ? 'style="background:var(--sun)!important"' : ''}><span><b style="font:800 20px/1.2 var(--serif)">${e.title}</b><br><span class="sm">${e.sub}</span></span><span class="hand" style="font-size:24px;text-align:right;white-space:nowrap">${S.best[e.id] !== undefined ? 'Best ' + S.best[e.id] : e === nx ? 'Next' : ''}</span></button>`).join('')}<button class="opt" data-go="free" style="background:var(--pink)!important"><span><b style="font:800 20px/1.2 var(--serif)">Your own song</b><br><span class="sm">Sing up to 1 minute of anything</span></span><span class="hand" style="font-size:24px;white-space:nowrap">${S.best.free !== undefined ? 'Best ' + S.best.free : ''}</span></button></div><button class="link" data-go="range">Your range: ${Voice.noteName(S.range.lo)} to ${Voice.noteName(S.range.hi)}. ${S.range.est ? 'Measure it' : 'Change'}</button>`, { tab: 'practise' });
  },
  sing(id) {
    const ex = Voice.EX.find(e => e.id === id); if (!ex) return go('practise'); if (!S.range) return go('range');
    const span = Math.max(...ex.notes.map(n => n[0])), doh = Voice.doh(S.range, span), tl = Voice.timeline(ex, doh), len = Voice.total(tl);
    let raf = 0, snd = null, dead = false, timer = 0; const stop = () => { dead = true; cancelAnimationFrame(raf); clearTimeout(timer); snd && snd.stop(); Voice.close(); }; leave = stop;
    show(`${back('practise')}<div class="row between"><div class="grow"><h1 style="font-size:36px">${ex.title}</h1><p class="say" id="cue">Doh is ${Voice.noteName(doh)}</p></div></div><div class="box card" style="padding:12px 10px 10px;margin-top:14px"><canvas id="cv" height="230"></canvas><div class="key" style="padding:6px 6px 0"><span><i style="height:5px;background:var(--teal)"></i>You</span><span><i style="height:5px;background:var(--rust)"></i>Off the note</span><span><i style="height:10px;background:var(--sun)"></i>Target</span></div></div><p class="mute" style="margin:14px 0 18px">${ex.tip}</p><div id="ctl"></div>`, { bare: true });
    const g = graph($('#cv'), tl, len), pts = [];
    const idle = () => { $('#ctl').innerHTML = `<div class="two"><button class="btn line" id="hr">Hear it</button><button class="btn" id="sg">Sing it</button></div>`; on('#hr', hear); on('#sg', () => sing()); };
    const hear = () => { if (snd) snd.stop(); snd = Voice.play(tl.map(n => ({ m: n.m, at: n.at, len: n.len * .96 }))); const t0 = performance.now() + 120; cancelAnimationFrame(raf); const f = () => { if (dead) return; const t = (performance.now() - t0) / 1000; g([], Math.min(t, len)); if (t < len) raf = requestAnimationFrame(f); else g([], null); }; f(); };
    const sing = async () => {
      if (snd) snd.stop(); cancelAnimationFrame(raf); g([], null); $('#ctl').innerHTML = '<p class="hand" style="font-size:24px;text-align:center">Turning on the microphone…</p>';
      try { await Voice.open(); } catch (e) { return noMic(e); } if (dead) return Voice.close();
      let n = 3; const b = 60 / ex.bpm * 1000; const cue = $('#cue'); cue.textContent = `First note: ${Voice.solfa(ex.notes[0][0])}`;
      const cnt = () => { if (dead) return; if (n) { $('#ctl').innerHTML = `<p class="big pop" style="text-align:center;font-size:84px">${n--}</p>`; timer = setTimeout(cnt, b); } else run(); }; cnt();
    };
    const run = () => {
      Voice.startRec(); const t0 = performance.now(); $('#ctl').innerHTML = `<button class="stop" id="x" aria-label="Stop"><span style="width:30px;height:30px;background:var(--ink);border-radius:6px"></span></button>`; on('#x', () => go('sing/' + id));
      let now0 = ''; const f = async () => { if (dead) return; const t = (performance.now() - t0) / 1000, p = Voice.read(); pts.push({ t, f: p.f, rms: p.rms }); g(pts, t); const c = tl.find(n => t >= n.at && t < n.at + n.len), w = c ? 'Sing ' + Voice.solfa(c.s) : ''; if (w && w !== now0) $('#cue').textContent = now0 = w; if (t < len + .15) raf = requestAnimationFrame(f); else { const blob = await Voice.stopRec(); Voice.close(); if (dead) return; leave = null; result(id, Voice.scoreExercise(ex, tl, pts), blob); } }; f();
    };
    g([], null); idle();
  },
  free() {
    let raf = 0, dead = false, done = false; const pts = [], stop = () => { dead = true; cancelAnimationFrame(raf); Voice.close(); }; leave = stop;
    show(`${back('practise')}<div class="row between"><div class="grow"><h1 style="font-size:36px">Sing your song.</h1><p class="say">Any line, any key.</p></div><img src="art/mic.webp" alt="" style="width:92px"></div><p class="mute" style="margin:14px 0">Sing without music playing, or put the music in your earphones. We check how clean and steady your notes are. We don't know the tune, so we can't tell you if a note is the wrong one.</p><div class="box card" style="padding:12px 10px"><canvas id="cv" height="150"></canvas></div><div style="text-align:center;margin-top:18px"><p class="big" id="ck">0:00 <span class="mute" style="font:400 20px var(--serif);letter-spacing:0">of 1:00</span></p><div id="ctl" style="margin-top:16px"><button class="btn" id="st">Start singing ${ARROW}</button></div></div>`, { bare: true });
    const g = trail($('#cv')); g([], 0);
    on('#st', async () => {
      try { await Voice.open(); } catch (e) { return noMic(e); } if (dead) return Voice.close();
      Voice.startRec(); const t0 = performance.now(); $('#ctl').innerHTML = `<button class="stop" id="x" aria-label="Stop and get feedback"><span style="width:30px;height:30px;background:var(--ink);border-radius:6px"></span></button><p class="hand" style="font-size:21px;margin-top:8px">Tap to stop</p>`;
      const end = async () => { if (done || dead) return; done = true; cancelAnimationFrame(raf); const blob = await Voice.stopRec(); Voice.close(); leave = null; result('free', Voice.scoreFree(pts), blob); }; on('#x', end);
      const f = () => { if (dead || done) return; const t = (performance.now() - t0) / 1000, p = Voice.read(); pts.push({ t, f: p.f, rms: p.rms }); g(pts, t); $('#ck').firstChild.textContent = Voice.at(t) + ' '; t < 60 ? raf = requestAnimationFrame(f) : end(); }; f();
    });
  },
  progress() {
    const T = S.takes.slice(-20), l = T[T.length - 1], b = Math.max(0, ...S.takes.map(t => t.s));
    const ch = T.length > 1 ? `<svg viewBox="0 0 320 130" style="width:100%;display:block" role="img" aria-label="Your last ${T.length} scores, from ${T[0].s} to ${l.s}">${[0, 50, 100].map(v => `<path d="M26 ${116 - v}H318" stroke="#CDBFA5" stroke-width="1.5"/><text x="20" y="${120 - v}" text-anchor="end" font-size="11" fill="#5F5443" font-family="Inter">${v}</text>`).join('')}<path d="M${T.map((t, i) => `${30 + i * 280 / (T.length - 1)} ${116 - t.s}`).join('L')}" fill="none" stroke="#1F7A73" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="310" cy="${116 - l.s}" r="6" fill="#D9531E" stroke="#1B1712" stroke-width="2"/></svg>` : '<p class="mute">Record 2 takes and your chart starts here.</p>';
    show(`<div class="row between" style="align-items:flex-start"><div class="grow"><h1>Your progress</h1><p class="say">${S.takes.length ? S.takes.length + (S.takes.length > 1 ? ' takes so far.' : ' take so far.') : 'Your first take is waiting.'}</p></div><img src="art/av_${S.face}.webp" width="64" height="64" alt=""></div>
    <div class="stack" style="margin-top:16px"><div class="box card"><h3 style="margin-bottom:10px">Practice scores</h3>${ch}</div><div class="three"><div class="mint"><span class="sm">Best score</span><b>${b || '–'}</b></div><div class="pink"><span class="sm">Streak</span><b>${streak()}</b></div><div class="mint"><span class="sm">Lessons</span><b>${cur()}/${LESSONS.length}</b></div></div>
    <button class="box deep" data-go="range" style="padding:16px 18px;border-radius:var(--rough);background:var(--deep);color:var(--cream)"><span class="sm">Comfortable range</span><span class="big" style="display:block;font-size:34px;margin-top:4px">${S.range && !S.range.est ? Voice.noteName(S.range.lo) + ' to ' + Voice.noteName(S.range.hi) : 'Measure it'}</span></button>
    ${S.takes.length ? `<div><h3 style="margin-bottom:6px">Last takes</h3>${S.takes.slice(-5).reverse().map(t => `<div class="row between" style="min-height:44px;border-bottom:1.5px dashed #CDBFA5"><span>${exName(t.x)}</span><span class="row"><span class="sm mute">${t.d === day() ? 'Today' : new Date(t.d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><b class="hand" style="font-weight:400;font-size:24px;width:36px;text-align:right">${t.s}</b></span></div>`).join('')}</div>` : `<button class="btn" data-go="practise">Practise now ${ARROW}</button>`}</div>`, { tab: 'progress' });
  },
  league() {
    const r = [['Lesson finished', 10], ['Test passed', 10], ['Practice take, up to 5 a day', 5], ['Beat your best score', 15]];
    show(`<h1>${weekPts()} points</h1><p class="say">this week, ${esc(S.name)}.</p><p class="mute" style="font-size:15px;margin:12px 0 8px">Points come from showing up and getting better, not from who has the best voice. The week restarts on Monday.</p><img src="art/podium.webp" alt="" style="width:100%"><div style="border-top:3px solid var(--ink);padding-top:14px" class="stack"><div>${r.map(([n, p]) => `<div class="row between" style="min-height:42px;border-bottom:1.5px dashed #CDBFA5"><span>${n}</span><b class="hand" style="font-weight:400;font-size:24px">+${p}</b></div>`).join('')}</div><div class="box deep"><p class="hand" style="font-size:23px;line-height:1.15">The league is coming.</p><p class="sm" style="margin-top:4px">Weekly leagues start when there are enough singers to compete with. You have ${allPts()} points in all.</p></div></div>`, { tab: 'league' });
  }
};
const exName = id => id === 'free' ? 'Your own song' : (Voice.EX.find(e => e.id === id) || { title: 'Practice' }).title;
/* the next exercise: the first not yet scored 70, else the lowest best score */
function nextEx() { return Voice.EX.find(e => (S.best[e.id] || 0) < 70) || [...Voice.EX].sort((a, b) => S.best[a.id] - S.best[b.id])[0]; }
function noMic(e) {
  leave = null; Voice.close(); const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
  show(`${back('practise')}<h1 style="font-size:34px">${denied ? 'The microphone is switched off.' : 'We could not find a microphone.'}</h1><p class="mute" style="margin:12px 0 22px">${denied ? (isIOS ? 'Close MusicMentor completely, open it again and tap Allow when it asks. If it does not ask, open the iPhone Settings app, tap Apps, tap Safari, tap Microphone and choose Ask or Allow.' : 'Allow the microphone for this site in your browser settings, then try again.') : 'Check that no other app or call is using it, then try again.'}</p><button class="btn" data-go="practise">Try again ${ARROW}</button>`, { bare: true });
}

function result(id, r, blob) {
  screen = 'result'; const again = id === 'free' ? 'free' : 'sing/' + id;
  if (!r.ok) { show(`${back('practise')}<h1 style="font-size:34px;margin-top:10px">We could not hear enough singing.</h1><div class="stack" style="margin:16px 0 24px;gap:10px"><p class="li">Move away from noise, fans and generators.</p><p class="li">Hold the phone about a hand's length from your mouth.</p><p class="li">Sing on "ah" all the way through.</p></div><button class="btn" data-go="${again}">Try again ${ARROW}</button>`, { bare: true }); return; }
  const prev = S.best[id], better = prev !== undefined && r.score > prev, n = S.takes.filter(t => t.d === day()).length; let pts = 0;
  if (n < 5) { earn(5, 'take'); pts += 5; } if (better) { earn(15, 'best'); pts += 15; }
  S.best[id] = Math.max(prev || 0, r.score); S.takes.push({ d: day(), x: id, s: r.score }); if (S.takes.length > 300) S.takes.shift(); save();
  const lab = v => v >= 90 ? 'Excellent' : v >= 75 ? 'Good' : v >= 55 ? 'Fair' : v >= 30 ? 'Weak' : 'Poor', col = v => v >= 75 ? 'mint' : v >= 55 ? 'sun' : 'pink', p = r.parts;
  const head = r.score >= 90 ? ['That was clean.', 'Now do it again.'] : r.score >= 75 ? ['Good take.', 'Fix one thing.'] : r.score >= 55 ? ['Some of it is working.', 'Not all of it.'] : r.score >= 30 ? ['Not there yet.', 'Be patient with it.'] : ['This was out of tune.', 'Slow down and listen first.'];
  const bars = r.notes.length > 1 ? `<div class="box card" style="padding:14px 16px"><h3>Note by note</h3><p class="sm mute" style="margin:2px 0 8px">Middle is in tune. Left is flat, right is sharp.</p>${r.notes.map(n => `<div class="nb"><b>${Voice.solfa(n.s)}</b><span class="tr">${n.c === null ? '' : `<i class="l${n.level}" style="left:${50 + Math.max(-46, Math.min(46, n.c / 150 * 46))}%"></i>`}</span><span class="sm">${n.say}</span></div>`).join('')}</div>` : '';
  const url = blob ? URL.createObjectURL(blob) : null; leave = () => { url && URL.revokeObjectURL(url); };
  const third = p.timing === null ? ['Breath', p.breath] : ['Timing', p.timing];
  show(`<div class="score"><div style="padding-bottom:18px" class="grow">${back('practise')}<p class="big pop" style="transform-origin:left">${r.score}</p><p class="sm" style="margin-top:6px">out of 100${better ? `, up ${r.score - prev} on your best` : prev !== undefined ? `. Your best is ${S.best[id]}` : ''}</p></div><img src="art/chioma_sing.webp" alt=""></div>
  <div class="stack" style="padding-top:16px;gap:14px"><div><h2 style="font-size:30px">${head[0]}</h2><p class="hand" style="font-size:25px;color:var(--orange);line-height:1.1;margin-top:2px">${head[1]}${pts ? ` <span style="color:var(--teal);white-space:nowrap">+${pts} points</span>` : ''}</p></div>
  <div class="three">${r.total > 1 && p.pitch < 55 ? `<div class="pink"><span class="sm">Pitch</span><b>${lab(p.pitch)}</b></div><div class="pink"><span class="sm">In tune</span><b>${r.hits} of ${r.total}</b></div><div class="pink"><span class="sm">Average miss</span><b style="font-size:21px">${r.avg >= 85 ? (r.avg / 100).toFixed(1).replace('.0', '') + (r.avg < 105 ? ' semitone' : ' semitones') : r.avg >= 60 ? 'Over half' : 'Under half'}</b></div>` : `<div class="${col(p.pitch)}"><span class="sm">${r.free ? 'Clean notes' : 'Pitch'}</span><b>${lab(p.pitch)}</b></div><div class="${col(p.steady)}"><span class="sm">Steady</span><b>${lab(p.steady)}</b></div><div class="${col(third[1])}"><span class="sm">${third[0]}</span><b>${lab(third[1])}</b></div>`}</div>
  ${url ? `<audio controls src="${url}" style="width:100%;height:44px" aria-label="Your recording"></audio>` : ''}
  <p style="font-size:17px;line-height:1.45">${esc(r.verdict)}</p>${bars}${r.good ? `<div class="pt">${TICK}<p>${esc(r.good)}</p></div>` : ''}${r.fix ? `<div class="pt">${BANG}<p>At <b>${r.fix.when}</b>: ${esc(r.fix.text)}</p></div>` : ''}
  <div class="box sun"><p class="hand" style="font-size:23px">Your drill</p><p style="margin:2px 0 12px">${esc(r.drill)}</p><button class="btn" data-go="${r.easier ? 'sing/' + r.easier : again}">${r.easier ? 'Start with ' + exName(r.easier) : 'Sing it again'} ${ARROW}</button>${r.easier ? `<button class="link" data-go="${again}" style="color:var(--ink)">Sing this one again</button>` : ''}</div>
  <button class="link" data-go="${nextEx().id === id || id === 'free' ? 'practise' : 'sing/' + nextEx().id}">${nextEx().id === id || id === 'free' ? 'Choose another exercise' : 'Next: ' + nextEx().title}</button><p class="sm mute" style="text-align:center">Your recording stays on this phone and is deleted when you leave this page.</p></div>`, { bare: true });
}

/* ---- live graphs ---- */
function fit(cv) { const h = +cv.getAttribute('height'), w = cv.clientWidth || 320, r = Math.min(devicePixelRatio || 1, 3); cv.style.height = h + 'px'; cv.width = w * r; cv.height = h * r; const c = cv.getContext('2d'); c.scale(r, r); c.lineCap = c.lineJoin = 'round'; return [c, w, h]; }
function graph(cv, tl, len) {
  const [c, w, h] = fit(cv), lo = Math.min(...tl.map(n => n.m)) - 2.5, hi = Math.max(...tl.map(n => n.m)) + 2.5, L = 10, x = t => L + t / len * (w - L * 2), y = m => h - 12 - (m - lo) / (hi - lo) * (h - 24), th = Math.min(18, (h - 24) / (hi - lo) * .95);
  return (pts, t) => {
    c.clearRect(0, 0, w, h); c.lineWidth = 1.2; c.strokeStyle = '#DDD0B8'; for (let m = Math.ceil(lo); m <= hi; m++) { c.beginPath(); c.moveTo(4, y(m)); c.lineTo(w - 4, y(m)); if ((m - tl[0].m + 24) % 12 in { 0: 1, 4: 1, 7: 1 }) c.stroke(); }
    for (const n of tl) { c.strokeStyle = '#EBA72C'; c.lineWidth = th; c.beginPath(); c.moveTo(x(n.at) + th / 2, y(n.m)); c.lineTo(Math.max(x(n.at) + th / 2 + 1, x(n.at + n.len) - th / 2 - 2), y(n.m)); c.stroke(); c.fillStyle = '#1B1712'; c.font = '17px Gochi, cursive'; c.textAlign = 'center'; c.fillText(Voice.solfa(n.s), x(n.at + n.len / 2), y(n.m) - th / 2 - 5); }
    c.lineWidth = 4; let last = null; const oct = Voice.octave(pts, tl);
    for (const p of pts) { if (!p.f || p.t > len) { last = null; continue; } const n = tl.find(q => p.t < q.at + q.len) || tl[tl.length - 1], dev = (Voice.midi(p.f) - n.m - oct) * 100, q = { x: x(p.t), y: y(Math.max(lo + .3, Math.min(hi - .3, n.m + dev / 100))), dev }; if (last && Math.abs(last.y - q.y) < 40) { c.strokeStyle = Math.abs(dev) > 50 ? '#AE3F10' : '#1F7A73'; c.beginPath(); c.moveTo(last.x, last.y); c.lineTo(q.x, q.y); c.stroke(); } last = q; }
    if (t !== null) { c.strokeStyle = '#1B1712'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x(t), 4); c.lineTo(x(t), h - 4); c.stroke(); }
  };
}
function trail(cv) {
  const [c, w, h] = fit(cv); let mid = null;
  return (pts, t) => {
    c.clearRect(0, 0, w, h); const v = pts.filter(p => p.t > t - 6), f = v.filter(p => p.f); if (f.length) { const m = Voice.median(f.map(p => Voice.midi(p.f))); mid = mid === null ? m : mid + (m - mid) * .04; }
    c.lineWidth = 1.2; c.strokeStyle = '#DDD0B8'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(4, 14 + i * (h - 28) / 5); c.lineTo(w - 4, 14 + i * (h - 28) / 5); c.stroke(); }
    if (mid === null) { c.fillStyle = '#5F5443'; c.font = '19px Gochi, cursive'; c.textAlign = 'center'; c.fillText('Your voice will draw a line here', w / 2, h / 2 + 5); return; }
    c.strokeStyle = '#1F7A73'; c.lineWidth = 4; let last = null; for (const p of v) { if (!p.f) { last = null; continue; } const q = { x: 8 + (p.t - t + 6) / 6 * (w - 16), y: Math.max(6, Math.min(h - 6, h / 2 - (Voice.midi(p.f) - mid) * h / 22)) }; if (last && Math.abs(q.y - last.y) < 30) { c.beginPath(); c.moveTo(last.x, last.y); c.lineTo(q.x, q.y); c.stroke(); } last = q; }
  };
}

/* ---- start ---- */
document.addEventListener('visibilitychange', () => { if (document.hidden && ['sing', 'free', 'range'].includes(screen)) go('practise'); else if (!document.hidden && ['today', 'learn'].includes(screen)) go(screen); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist && S.name) navigator.storage.persist();
/* arriving from the old address with progress in the link */
const inbound = (() => { const m = location.hash.match(/^#move=(.+)$/); if (!m) return ''; try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } })();
let arrived = false;
if (inbound) {
  let seen = ''; try { seen = localStorage.getItem(KEY + '.from') || ''; } catch (e) { }
  const n = seen === mark(inbound) ? null : readCode(inbound);
  if (n && (!S.log.length || confirm('Replace the progress on this phone with the one you are bringing?'))) { S = n; save(); arrived = true; try { localStorage.setItem(KEY + '.from', mark(inbound)); } catch (e) { } }
  /* on an iPhone the link keeps the code, so the new Home Screen icon opens with the progress inside it */
  if (!isIOS || installed()) history.replaceState(null, '', location.pathname);
}
go(arrived ? 'arrived' : S.name ? 'today' : 'welcome');
if (!arrived) checkMoved();
