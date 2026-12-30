/* MusicMentor app. Progress lives on this phone, and online too once the singer signs in with an email. */
'use strict';
const API = window.MM_API || 'https://script.google.com/macros/s/AKfycby7o7gswQOh9Shcitx6GILXaDN47PyLYNhJ_2-meuI0ZrCCyYCAJkCfg2oC_VdjNhMr2g/exec';
const $ = s => document.querySelector(s), view = $('#view'), nav = $('#nav');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'musicmentor.v1', FACES = State.FACES, ANY = 9e15;   /* ANY: never judge this phone's own progress by its clock */
const disk = { get(k) { try { return JSON.parse(localStorage.getItem(KEY + k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(KEY + k) : localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
const fresh = () => ({ ...State.fresh(), alarm: '' });
const DEV = disk.get('.dev') || State.newDev(); disk.set('.dev', DEV);
/* progress saved by versions 1.0 to 1.4 */
function upgrade(o) {
  if (!Array.isArray(o.log)) return o; const { log, ...n } = o, g = {}; log.forEach(l => { g[l.d] = (g[l.d] || 0) + l.p; });
  n.pts = { [DEV]: g }; n.upd = Date.now(); if (n.rub !== State.RUB) { n.takes = []; n.best = {}; n.rub = State.RUB; }
  n.takes = (n.takes || []).map((t, i) => ({ t: new Date(t.d + 'T12:00').getTime() + i, ...t })); return n;
}
let S = fresh(), saveOk = true, acct = disk.get('.acct');   /* acct: { m: email, key, at: last saved, push: reminder address } */
{ const o = disk.get(''); if (o) { const u = upgrade(o); S = { ...State.clean(u, ANY), alarm: u.alarm || '' }; } }
const store = () => { if (!disk.set('', S)) { if (saveOk) toast('This phone is not letting us save. Turn off Private Browsing.'); saveOk = false; } };
const save = () => { store(); note(); queueSync(); };
const mine = () => { S.upd = Date.now(); save(); };   /* after changing name, face, time or range */

/* ---- dates, streak, points ---- */
const now = () => new Date();
const day = (d = now()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const plus = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; };
const monday = () => { const d = now(); return plus(d, -((d.getDay() + 6) % 7)); };
const clock = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? 'am' : 'pm'); };
const active = () => new Set(Object.keys(State.days(S))), stats = () => State.stats(S, day()), begun = () => Object.keys(S.pts).length > 0;
const streak = () => stats().streak, weekPts = () => stats().week, allPts = () => stats().total;
/* streak freezes (5.0): 1 for every 150 points, 2 kept at most. When the app opens after 1 or 2 missed days, they fill the gap so the streak lives on.
   A frozen day is kept as 0 points under the name frz in S.pts, so it syncs and joins like any other day, and the backend needs no change */
const FRZ = 150, frozen = () => Object.keys(S.pts.frz || {}).length, freezes = () => Math.max(0, Math.min(2, Math.floor(allPts() / FRZ) - frozen()));
function useFreezes() {
  if (disk.get('.frzchk') === day() || !begun()) return; disk.set('.frzchk', day()); const g = State.days(S), y = State.shift(day(), -1); if (g[y] !== undefined || g[day()] !== undefined) return;
  const gap = [y]; if (g[State.shift(day(), -2)] === undefined) gap.push(State.shift(day(), -2)); const before = State.shift(gap[gap.length - 1], -1); if (g[before] === undefined || freezes() < gap.length) return;
  const was = State.stats(S, before).streak; S.pts.frz = S.pts.frz || {}; gap.forEach(d => { S.pts.frz[d] = 0; }); save(); disk.set('.froze', { d: day(), n: gap.length, s: was });
}
const frozeCard = () => { const f = disk.get('.froze'); return f && f.d === day() ? `<div class="box mint"><p class="hand" style="font-size:21px">Streak saved</p><p class="sm" style="margin-top:2px">You missed ${f.n === 1 ? 'a day' : '2 days'}, so ${f.n === 1 ? 'a streak freeze' : '2 streak freezes'} kept your ${f.s}-day streak alive. Sing today to keep it going.</p></div>` : ''; };
function earn(p) { const g = S.pts[DEV] = S.pts[DEV] || {}; g[day()] = (g[day()] || 0) + p; save(); }

/* ---- lessons: the next one opens the day after you pass, at your chosen time ---- */
const passed = i => S.lessons[i] && S.lessons[i].passed;
const L = k => k < 50 ? LESSONS[k] : MORE[k], level = () => Coach.level(S), clip = k => k > 600 && k < 900 && Singing.ORD,   /* a singing video, 600 + its number */
  lvl = k => Math.max(1, clip(k) ? Singing.ORD.findIndex(l => l && l.includes(k - 600)) : LEVELS.findIndex(v => v && v.path.includes(k))), sec = k => SECTIONS.find(s => s.les.includes(k)) || SECTIONS[k > 600 ? 0 : 1], no = k => clip(k) ? Singing.ORD[lvl(k)].indexOf(k - 600) + 1 : sec(k).les.indexOf(k) + 1,   /* the place in the section, across levels. In Music theory it is the number of the video */
  called = k => clip(k) ? `Singing video, ${Singing.label(k - 600)}` : `${sec(k).short} lesson ${no(k)}`, prev = k => { const q = sec(k).les[no(k) - 2]; return q !== undefined && lvl(q) === lvl(k) ? q : undefined; };   /* undefined for the first lesson of a section at each level */
const appraised = n => S.lessons[900 + n], still = z => z.les.find(k => lvl(k) === level() && !passed(k)),
  lastIn = () => { const k = LEVELS[level()].path.filter(passed).sort((a, b) => passed(b) - passed(a))[0]; return k === undefined ? null : sec(k); },   /* the section of the last lesson passed at this level */
  cur = () => { const mine = MyList.next(); if (mine !== undefined) return mine; const z = lastIn(), n = z ? still(z) : undefined; if (n !== undefined) return n; const l = LEVELS[level()].path.filter(k => !passed(k)), k = l.find(isOpen); return k === undefined ? l[0] : k; },   /* carries on in the same section, so what a video says comes next is what comes next. Undefined when the level's lessons are finished */
  other = () => { const c = cur(); return c === undefined || MyList.has(c) ? undefined : LEVELS[level()].path.find(k => sec(k) !== sec(c) && still(sec(k)) === k && isOpen(k)); };   /* the next open lesson of another section, for a singer who wants a change */
const count = n => LEVELS[n].path.filter(passed).length;
/* lessons 53 to 55 joined the path on 24 December 2026. A lesson that was already open to somebody then stays open */
const ADDED = [53, 54, 55, 109, 110, 111, 113, 114, 209, 210, 211, 212], JOINED = Date.UTC(2026, 11, 25);
/* the sections of 25 December 2026 changed what comes before these 4. Anybody who had passed the old one keeps the lesson open */
const WAS = { 103: 102, 105: 104, 106: 105 }, SECTIONED = Date.UTC(2026, 11, 26);
/* the levels of 26 December 2026: the same promise. 107 was the first harmony lesson of its level, so it stays open to anybody who was already there */
const WAS2 = { 105: 102, 110: 109, 212: 207 }, LEVELLED = Date.UTC(2026, 11, 28);
/* by the section or by the singer's own list, whichever comes first */
function opens(i) { const a = clip(i) ? null : bySection(i), b = MyList.opens(i); return a === null || b === null ? null : a && b ? (a < b ? a : b) : a || b; }
function bySection(i) { if (lvl(i) < level() || prev(i) === undefined || (i === 107 && appraised(1) && appraised(1).passed < LEVELLED)) return null; const q = prev(i), old = ADDED.includes(q) && !passed(q) && passed(prev(q)), was = passed(WAS[i]), was2 = passed(WAS2[i]), p = passed(q) || (old && old < JOINED ? old : 0) || (was && was < SECTIONED ? was : 0) || (was2 && was2 < LEVELLED ? was2 : 0); if (!p) return undefined; const [h, m] = S.time.split(':').map(Number), d = plus(new Date(p), 1); d.setHours(h, m, 0, 0); return d; }
/* the first 2 lessons for the fault a singer is working on open at once, wherever they sit on the path */
const planLes = () => { const id = S.plan && !S.plan.e ? S.plan.id : ckDone() ? Check.read(ckDone()).list[0].id : ''; return id ? Check.ISSUE[id].les.filter(k => lvl(k) <= level()).slice(0, 2) : []; };
/* the owner view: Joshua sees every level, lesson and test without waiting (owner.js) */
const own = () => !!disk.get('.own');
const isOpen = i => { if (own()) return true; if (lvl(i) > level()) return false; if (passed(i) || planLes().includes(i) || MyList.lastOf(i)) return true; const o = opens(i); return o === null || (o && now() >= o); };
function when(i) { const o = opens(i); if (!o) return ''; const t = clock(S.time); return day(o) === day() ? 'Opens today at ' + t : day(o) === day(plus(now(), 1)) ? 'Opens tomorrow at ' + t : 'Opens ' + o.toLocaleDateString('en-GB', { weekday: 'long' }) + ' at ' + t; }

/* ---- drawings ---- */
const ic = (d, w = 24, sw = 2.3, vb = 24) => `<svg width="${w}" height="${w}" viewBox="0 0 ${vb} ${vb}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const FLAME = '<svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true" style="vertical-align:-3px"><path d="M8 1c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-5 1-9z" fill="#D9531E" stroke="#1B1712" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 11c1 2 2.500 3 2.500 5a2.500 2.500 0 0 1-5 0c0-1.500 1-2 1.500-3 .500 1 1 1.500 1 2 0-1.500 0-2.500 0-4z" fill="#EBA72C"/></svg>'.replace(/(\.\d)00/g, '$1');
const ARROW = '<svg width="28" height="17" viewBox="0 0 30 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10C10 8 18 9 27 9M19 2l8 7-7 7"/></svg>';
const ring = (fill, inner, c = '#1B1712', dash = '') => `<svg viewBox="0 0 36 36" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 3C9 2 3 9 3 18c0 9 7 15 16 15 9 0 14-7 14-15 0-9-6-15-17-14" fill="${fill}" ${dash}/>${inner}</svg>`;
const DONE = ring('#7FB5AC', '<path d="M11 19c2 2 3 4 5 6 3-6 6-11 11-15" stroke-width="3"/>'), MISS = ring('none', '<path d="M12 12c4 4 8 8 13 12M24 11c-4 5-8 9-12 14" stroke-width="3"/>', '#AE3F10');
const TODAY = ring('none', '', '#1B1712', 'stroke-dasharray="4 5"'), LATER = ring('none', '', '#CDBFA5'), LOCK = ring('none', '<path d="M12 17h12v9H12zM14.5 17v-3a3.5 3.5 0 0 1 7 0v3"/>', '#5F5443');
const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="#1F7A73" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M4 13c2 2 4 5 6 7 3-7 7-12 11-16"/></svg>', BANG = '<svg viewBox="0 0 24 24" fill="none" stroke="#AE3F10" stroke-width="3.6" stroke-linecap="round" aria-hidden="true"><path d="M12 3c0 5 0 8-.5 12M11.5 20.5v.4"/></svg>';
const GEAR = '<circle cx="12" cy="12" r="3"/><path d="M10.1 5.0L10.3 2.1L13.7 2.1L13.9 5.0L15.6 5.8L17.8 3.9L20.1 6.2L18.2 8.4L19.0 10.1L21.9 10.3L21.9 13.7L19.0 13.9L18.2 15.6L20.1 17.8L17.8 20.1L15.6 18.2L13.9 19.0L13.7 21.9L10.3 21.9L10.1 19.0L8.4 18.2L6.2 20.1L3.9 17.8L5.8 15.6L5.0 13.9L2.1 13.7L2.1 10.3L5.0 10.1L5.8 8.4L3.9 6.2L6.2 3.9L8.4 5.8Z"/>';
const CHATI = '<path d="M4 5h16v11h-9l-5 4v-4H4z"/><path d="M9.600 9.200a2.400 2.400 0 1 1 3 2.300c-.4.1-.6.4-.6.8M12 13.900v.1"/>'.replace(/(\.\d)00/g, '$1');
const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
const TABS = { today: ['Today', '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'], learn: ['Learn', '<path d="M12 6C9 3 5 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-7-1-10 2v14"/>'], practise: ['Sing', MIC], progress: ['Progress', '<path d="M3 3v18h18M7 15l4-4 3 3 5-6"/>'] };
const back = to => `<button class="back" data-go="${to}" aria-label="Back"><svg width="30" height="22" viewBox="0 0 30 22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M27 11C18 10 11 12 3 11M12 3l-9 8 9 8"/></svg></button>`;

/* ---- moving between screens ---- */
let leave = null, screen = '', home = 'today';
function show(html, { tab = '', bare = false } = {}) {
  view.className = bare ? 'bare' : ''; view.innerHTML = (tab ? `<div class="top"><span class="hand">MusicMentor</span><span class="row" style="gap:0"><button class="men" data-go="ask">${ic(CHATI, 25, 2.1)}<span class="hand">Ask</span></button><button data-go="settings" aria-label="Settings">${ic(GEAR, 27, 2.1)}</button></span></div>` : '') + `<div class="in">${html}</div>`; view.scrollTop = 0; nav.hidden = !tab;
  if (tab) nav.innerHTML = Object.entries(TABS).map(([k, [n, d]]) => k === 'practise' ? `<button class="sg" data-go="practise"${tab === k ? ' aria-current="page"' : ''}><i>${ic(d, 25)}</i>${n}</button>` : `<button data-go="${k}"${tab === k ? ' aria-current="page"' : ''}>${ic(d, 24, 2.2)}${n}</button>`).join('');
}
let learnAt = ''; const here = () => screen === 'learn' && learnAt ? 'learn/' + learnAt : screen;   /* the section a singer is looking at, so coming back to the app does not close it */
function go(to) { if (leave) { const f = leave; leave = null; f(); } const [n, ...q] = to.split('/'), a = q.length ? q.join('/') : undefined; screen = n; quitTo = ''; MyList.went(n); if (n !== 'range' && n !== 'piano') afterRange = ''; if (TABS[n] || n === 'settings') home = n; (Screens[n] || Screens.today)(a); Full.paint(); }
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
  const o = { v: 3, n: S.name, f: S.face, t: S.time, u: S.upd, r: S.range, l: S.lessons, b: S.best, k: S.takes.slice(-40).map(t => [t.t, t.x, t.s]), g: S.pts, m: S.miss, c: S.checks, p: S.plan, w: S.path };
  return 'MM1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
}
function readCode(c) {
  const m = c.replace(/\s+/g, '').match(/MM1\.([A-Za-z0-9+/=]+)/); if (!m) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), x => x.charCodeAt(0)))), now3 = o.v === 3, k = Array.isArray(o.k) ? o.k : [];
    const n = State.clean({ name: o.n, face: o.f, time: o.t, upd: now3 ? o.u : 1, range: o.r, lessons: o.l, best: o.b, miss: o.m, checks: o.c, plan: o.p, path: o.w, rub: o.v >= 2 ? State.RUB : 0, pts: now3 ? o.g : { code2: o.g || {} },
      takes: k.map((q, i) => now3 ? { t: q[0], d: day(new Date(q[0])), x: q[1], s: q[2] } : { t: new Date(q[0] + 'T12:00').getTime() + i, d: q[0], x: q[1], s: q[2] }) }, ANY);
    return n.name ? { ...n, alarm: '' } : null;
  } catch (e) { return null; }
}
/* the same singer's progress is joined; somebody else's replaces what is here, after asking */
function takeIn(n) {
  if (begun() && n.name.toLowerCase() !== S.name.toLowerCase()) { if (!confirm(`This is ${n.name}'s progress. Replace ${S.name}'s progress on this phone with it?`)) return false; forget(); disk.set('.ap', null); disk.set('.apfail', null); Takes.clear().catch(() => { }); S = n; }
  else S = { ...State.merge(S, n, ANY), alarm: S.alarm };
  save(); return true;
}

const VERSION = '5.1';
/* ---- online: sign in with an email, keep both copies the same ---- */
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos'; } catch (e) { return 'Africa/Lagos'; } })();
const SAY = { email: 'Check the email address and try again.', wrong: 'That code is not right. Check it and try again.', old: 'That code has expired. Ask for a new one.', slow: 'Too many tries. Wait an hour, then try again.', full: 'Too many people are signing in today. Try again tomorrow. Your progress is safe on this phone.', signin: 'You have been signed out. Sign in again.', denied: 'Notifications are blocked for MusicMentor. Turn them on in your phone settings.', push: 'The reminder could not be sent. Turn it off, then on again.', nophone: 'Turn the reminder off, then on again.', taken: 'Somebody just took that time. Pick another one.', two: 'You already have 2 sessions booked with this email.', name: 'Type your name.', askfull: 'The mentor has answered a lot today. Try again tomorrow.', nocode: 'That code does not work. Check it with whoever gave it to you.', usedcode: 'You have already used that code.', nosale: 'This is not on sale yet.', many: 'Too many phones on this account. Turn the reminder off on one of them.' };
const saying = e => SAY[e && e.why] || (navigator.onLine === false ? 'You are offline. Try again when you have data.' : 'That did not go through. Try again in a moment.');
async function api(a, o = {}, ms = 30000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const j = await (await fetch(API, { method: 'POST', body: JSON.stringify({ a, ...o }), signal: c.signal })).json(); if (!j.ok) { const e = new Error(j.why); e.why = j.why; throw e; } return j; } finally { clearTimeout(t); }
}
const keepAcct = () => disk.set('.acct', acct);
const forget = () => { acct = null; keepAcct(); disk.set('.until', null); };
let syncT = 0, syncing = false, dirty = false;
function queueSync(ms = 1500) { if (!acct) return; dirty = true; clearTimeout(syncT); syncT = setTimeout(sync, ms); }
async function sync() {
  if (!acct || syncing || !S.name) return; clearTimeout(syncT); syncing = true; dirty = false; const key = acct.key; let ok = false;
  try {
    const j = await api('sync', { key, state: S, tz: TZ });
    if (acct && acct.key === key) { const was = JSON.stringify(State.clean(S, ANY)); S = { ...State.merge(S, j.state, ANY), alarm: S.alarm }; store(); note(); acct.at = Date.now(); keepAcct(); ok = true; if (JSON.stringify(State.clean(S, ANY)) !== was && !playing && ['today', 'learn', 'progress', 'league'].includes(screen)) go(here()); if (screen === 'account') go('account'); }
  } catch (e) { dirty = true; if (e.why === 'signin' && acct && acct.key === key) { forget(); toast(SAY.signin); } }
  syncing = false; if (ok && dirty) queueSync();
}
addEventListener('online', () => { if (acct) sync(); });
/* what the reminder should say; the service worker reads it when a reminder arrives */
function note() { if (!('caches' in window) || !S.name) return; const i = cur(), t = stats(); caches.open('note').then(c => c.put('note.json', new Response(JSON.stringify({ name: S.name, lesson: i === undefined ? 0 : no(i), title: i === undefined ? '' : L(i).title || L(i).t, streak: t.streak, last: t.last })))).catch(() => { }); }

/* ---- reminders sent by the app ---- */
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no worker')), 10000))]);
const bytes = b => Uint8Array.from(atob(b.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function remindOn() {
  if (await Notification.requestPermission() !== 'granted') { const e = new Error('denied'); e.why = 'denied'; throw e; }
  const { key } = await api('hello'), reg = await swReady(); let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options && sub.options.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) !== String(bytes(key))) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await api('phone', { key: acct.key, address: sub.endpoint }); acct.push = sub.endpoint; keepAcct(); queueSync(0);
}
async function remindOff() {
  const a = acct && acct.push; if (acct) { if (a) await api('noPhone', { key: acct.key, address: a }); delete acct.push; keepAcct(); }
  try { const sub = await (await swReady()).pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { }
}
/* phones sometimes change their reminder address; tell the backend when that happens */
async function checkPush() { if (!acct || !acct.push || !canPush()) return; try { const sub = await (await swReady()).pushManager.getSubscription(); if (sub && sub.endpoint !== acct.push) { await api('phone', { key: acct.key, address: sub.endpoint }); acct.push = sub.endpoint; keepAcct(); } else if (!sub || Notification.permission !== 'granted') { const a = acct.push; delete acct.push; keepAcct(); await api('noPhone', { key: acct.key, address: a }); } } catch (e) { } }

/* ---- moving to a new address: moved.json names it, the button carries the singer's progress in the link ---- */
let newHome = '';
const okHome = u => { try { const x = new URL(u); return x.protocol === 'https:' && (x.hostname === 'joshmovies.github.io' || x.hostname === 'joshuaediale.com' || x.hostname.endsWith('.joshuaediale.com')) && x.href.split('#')[0] !== location.href.split('#')[0] ? x.href.split('#')[0] : ''; } catch (e) { return ''; } };
const checkMoved = () => fetch('moved.json', { cache: 'no-store' }).then(q => q.json()).then(j => { newHome = okHome(j.to); if (newHome && S.name && screen === 'today') go('moved'); }).catch(() => { });
const mark = c => { let h = 0; for (const x of c) h = (h * 31 + x.charCodeAt(0)) | 0; return String(h); };

/* the night picture with the lesson time on it */
function nightTop(setup, to) {
  const [h, m] = S.time.split(':').map(Number);
  return `<div class="hero" style="background:var(--deep);color:var(--cream)">${setup ? '' : `<div style="padding:12px 22px 0;height:44px">${back(to)}</div>`}<div style="padding:${setup ? 18 : 4}px 26px 0;height:min(42vh,370px);display:flex;flex-direction:column"><p class="hand" style="font-size:23px;line-height:1.05;transform:rotate(-4deg);transform-origin:left">Same time.<br>Every day.</p><p style="font:18px var(--serif);margin-top:10px;line-height:1.2">Your lesson opens at</p><p class="big" style="font-size:${(h % 12 || 12) > 9 ? 56 : 72}px;margin-top:8px">${(h % 12 || 12) + ':' + String(m).padStart(2, '0')}<span style="font-size:26px;letter-spacing:0"> ${h < 12 ? 'am' : 'pm'}</span></p></div><img src="art/night.webp" alt="" style="position:absolute;left:0;right:0;bottom:0;width:100%;max-height:none"></div>`;
}

const Screens = {
  moved() {
    show(`<div style="text-align:center;padding-top:5vh"><img src="art/chioma_sing.webp" alt="" style="width:220px;margin:0 auto"><h1 style="margin-top:16px">MusicMentor has a new home.</h1><p class="mute" style="margin:12px auto 24px;max-width:310px">Tap once. Your lessons, scores, points and streak go with you.</p><a class="btn" id="mv" href="${esc(newHome)}#move=${encodeURIComponent(makeCode())}" target="_blank" rel="noopener">Move me and my progress ${ARROW}</a><button class="link" data-go="stay">Not now</button></div>`, { bare: true });
  },
  stay() { newHome = ''; go('today'); },
  arrived() {
    const ios = isIOS && !installed();
    show(`<div style="text-align:center;padding-top:4vh"><img src="art/av_${S.face}.webp" alt="" class="pop" style="width:130px;margin:0 auto"><h1 style="margin-top:16px">Welcome back, ${esc(S.name)}.</h1><p class="mute" style="margin:10px auto 18px;max-width:320px">Your progress is here: ${stats().done} lesson${stats().done === 1 ? '' : 's'} passed and ${allPts()} points.</p></div>${ios ? `<div class="box card"><b class="hand" style="font-weight:400;font-size:23px">Put it on your Home Screen</b>${['Tap the <strong>Share</strong> button.', 'Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.', 'Open MusicMentor from the new icon. Your progress will be inside.', 'Delete the old icon.'].map((t, i) => `<p class="step"><b>${i + 1}</b><span style="padding-top:3px">${t}</span></p>`).join('')}</div>` : ''}<button class="${ios ? 'link' : 'btn'}" data-go="today" style="margin-top:14px">Carry on ${ios ? 'here' : 'singing ' + ARROW}</button>${ios || acct ? '' : '<button class="link" data-go="account">Sign in to keep saving online</button>'}`, { bare: true });
  },
  welcome() {
    const inst = !installed() && isIOS ? `<div class="box card sm" style="margin-top:14px"><b>On iPhone, do this first.</b> Tap the Share button in Safari, choose <b>Add to Home Screen</b>, then open MusicMentor from there. Progress made in Safari does not move across.</div>` : '';
    show(`<div class="hero"><p class="hand" style="position:absolute;left:24px;top:calc(env(safe-area-inset-top) + 10px);font-size:24px;line-height:1.05;transform:rotate(-6deg)">Music<br>Mentor</p><img src="art/hero.webp" width="1170" height="1320" alt="A singer in a yellow headwrap singing into a microphone"></div>
    <h1 style="font-size:46px;margin-top:14px">Sing a little,</h1><p class="hand" style="font-size:37px;line-height:1.05;color:var(--orange);transform:rotate(-2deg);transform-origin:left">every single day.</p>
    <p class="mute" style="margin-top:12px">A short lesson, a quick test and honest feedback on your voice.</p>${inst}<button class="btn" data-go="setup" style="margin-top:16px">Let's sing ${ARROW}</button><button class="link" data-go="account">I already have an account</button><button class="link" data-go="privacy" style="min-height:36px;font-size:14px">Your privacy</button>`, { bare: true });
  },
  setup() {
    const first = !S.name;
    show(`${back(first ? 'welcome' : 'settings')}<h1>${first ? 'Who is singing?' : 'Name and face'}</h1><div class="stack" style="margin-top:22px;gap:22px">
    <div><label for="nm">Your first name</label><input id="nm" type="text" maxlength="20" autocomplete="given-name" value="${esc(S.name)}"></div>
    <div><label id="fl">Pick a face</label><div class="faces" role="group" aria-labelledby="fl">${FACES.map((f, i) => `<button data-f="${f}" aria-label="Face ${i + 1}" aria-pressed="${f === S.face}"><img src="art/av_${f}.webp" width="300" height="300" alt=""></button>`).join('')}</div></div>
    ${first ? `<div><label for="tm">What time should your lesson open?</label><input id="tm" type="time" value="${S.time}"><p class="sm mute" style="margin-top:7px">Pick a time you can keep. A new lesson opens the day after you pass the last one.</p></div>` : ''}
    <button class="btn" id="ok">${first ? ASK && !S.path ? 'Next' : 'Next: find your range' : 'Save'} ${ARROW}</button></div>`, { bare: true });
    view.querySelectorAll('[data-f]').forEach(b => on(b, () => { S.face = b.dataset.f; view.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
    on('#ok', () => { const n = $('#nm').value.trim(); if (!n) { toast('Type your first name'); $('#nm').focus(); return; } S.name = n; if (first) S.time = $('#tm').value || '19:00'; mine(); go(first ? MyList.ask() ? 'choose' : 'range' : 'settings'); });
  },
  settings() {
    const line = (d, name, val, to) => `<button class="set" data-go="${to}">${ic(d, 26, 2.1)}<span class="grow">${name}</span><span class="val">${val}</span>${ic('<path d="M9 5l7 7-7 7"/>', 18, 2.4)}</button>`;
    show(`<div class="row between"><h1>Settings</h1></div>
    <button class="box sun row" data-go="setup" style="width:100%;margin-top:16px;border-radius:var(--rough);background:var(--sun);padding:14px 16px"><img src="art/av_${S.face}.webp" alt="" width="64" height="64"><span class="grow"><b style="font:800 24px/1.15 var(--serif)">${esc(S.name)}</b><br><span class="sm">Change name or face</span></span></button>
    <h3 class="sh">Lessons and reminders</h3><div class="sets">${line('<path d="M9 6h12M9 12h12M9 18h12M4 6h.1M4 12h.1M4 18h.1"/>', 'How you learn', MyList.isOn() ? 'My list' : 'I choose', 'choose')}<label class="set" for="st">${ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', 26, 2.1)}<span class="grow">Lessons open at</span><input id="st" type="time" value="${S.time}"></label>${line('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>', 'Daily reminder', acct && acct.push ? clock(S.time) : S.alarm === S.time ? 'Alarm' : 'Not set', 'remind')}</div>
    <h3 class="sh">Your voice</h3><div class="sets"><button class="set" id="snd">${ic('<path d="M4 9v6h4l6 5V4L8 9z"/>' + (disk.get('.quiet') ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M18 8c2 2 2 6 0 8"/>'), 26, 2.1)}<span class="grow">Sounds when you do well</span><span class="val">${disk.get('.quiet') ? 'Off' : 'On'}</span></button><button class="set" id="lsnset">${ic('<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>', 26, 2.1)}<span class="grow">Offer "Let the mentor listen"</span><span class="val">${disk.get('.nolisten') ? 'Off' : 'On'}</span></button>${line('<path d="M4 9v6h4l6 5V4L8 9zM18 8c2 2 2 6 0 8"/>', 'Who sings to you', { auto: 'Closest to you', her: 'A woman', him: 'A man', tone: 'Plain tones' }[disk.get('.voice') || 'auto'], 'voice')}${line(MIC, 'Comfortable range', S.range && !S.range.est ? Voice.noteName(S.range.lo) + ' to ' + Voice.noteName(S.range.hi) : 'Measure it', 'range')}</div>
    <h3 class="sh">Joshua</h3><div class="sets">${line('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', 'Book a 1-on-1', myBooking() ? 'Booked' : '', 'book')}${line('<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>', 'Courses and coaching', '', 'shop')}${shop().gate ? line('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', 'Access', shutOut(2) ? 'Beginner' : 'Full', 'access') : ''}</div>
    <h3 class="sh">Your progress</h3><div class="sets">${line('<path d="M7 18a4.5 4.5 0 0 1-.6-8.9A6 6 0 0 1 18 10.5a3.8 3.8 0 0 1-.5 7.5zM9.5 13.5l2 2 3.5-4"/>', 'Save online', acct ? 'On' : 'Off', 'account')}${line('<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', 'Get a progress code', '', 'backup')}${line('<path d="M12 15V3M7 8l5-5 5 5M4 20h16"/>', 'Restore with a code', '', 'restore')}</div>
    <h3 class="sh">Privacy</h3><div class="sets">${line('<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>'.replace(/500/g, '5'), 'What we keep, and where', '', 'privacy')}<button class="set" data-go="delete" style="color:var(--rust)">${ic('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 26, 2.1)}<span class="grow">Delete my account</span></button></div>
    ${Guide.shown ? `<h3 class="sh">Help</h3><div class="sets"><button class="set" data-guide>${ic('<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z"/>', 26, 2.1)}<span class="grow">Watch how to use the app</span>${ic('<path d="M9 5l7 7-7 7"/>', 18, 2.4)}</button></div>` : ''}
    ${Owner.settings()}
    ${installed() ? '' : `<h3 class="sh">The app</h3><div class="sets">${line('<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 8v6M9 11h6"/>', 'Put it on your Home Screen', '', 'install')}</div>`}
    <p class="sm mute" style="text-align:center;margin-top:20px">MusicMentor by JEMI. Version ${VERSION}</p>`, { tab: 'settings' });
    on('#lsnset', () => { disk.set('.nolisten', disk.get('.nolisten') ? null : 1); go('settings'); });
    on('#snd', () => { disk.set('.quiet', disk.get('.quiet') ? null : 1); go('settings'); if (!disk.get('.quiet')) Fun.chime(); });
    $('#st').addEventListener('change', e => { if (!e.target.value) return; const had = S.alarm; S.time = e.target.value; mine(); go('settings'); toast(acct && acct.push ? 'Lessons and your reminder are now at ' + clock(S.time) : had && had !== S.time ? 'Lessons now open at ' + clock(S.time) + '. Change your alarm too.' : 'Lessons now open at ' + clock(S.time)); });
  },
  install() {
    const st = isIOS ? ['Tap the <strong>Share</strong> button in Safari.', 'Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.', 'Open MusicMentor from the new icon.'] : ['Open your browser menu.', 'Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.', 'Open MusicMentor from the new icon.'];
    show(`${back('settings')}<h1 style="font-size:36px">Put it on your Home Screen.</h1><div style="margin:16px 0">${st.map((t, i) => `<p class="step"><b>${i + 1}</b><span style="padding-top:3px">${t}</span></p>`).join('')}</div>${isIOS && begun() ? (acct ? `<div class="box pink"><p>The new icon starts empty. Open it, tap <b>I already have an account</b> and sign in with ${esc(acct.m)}. Your progress will come back.</p></div>` : `<div class="box pink"><p>You already have progress here in Safari and the new icon starts empty. Save your progress online first, then sign in from the new icon.</p></div><button class="btn" data-go="account" style="margin-top:14px">Save it online ${ARROW}</button>`) : ''}`, { bare: true });
  },
  backup() {
    const c = makeCode();
    show(`${back('settings')}<h1 style="font-size:36px">Keep your progress.</h1><p class="mute" style="margin:12px 0 16px">This code holds your lessons, scores, points and range. Send it to yourself on WhatsApp. Paste it into MusicMentor on a new phone and you carry on from where you stopped.</p><label for="cd">Your progress code</label><textarea id="cd" readonly>${c}</textarea><button class="btn" id="cp" style="margin-top:14px">Copy my code ${ARROW}</button><button class="link" data-go="restore">Paste a code instead</button><p class="sm mute" style="text-align:center">Your recordings are not in it. Make a new code each time you want to save.</p>`, { bare: true });
    on('#cp', async () => { const t = $('#cd'); try { await navigator.clipboard.writeText(c); } catch (e) { t.focus(); t.setSelectionRange(0, c.length); if (!document.execCommand('copy')) return toast('Press and hold the code, then tap Copy'); } toast('Copied. Now send it to yourself.'); });
  },
  account(next) {
    const p = disk.get('.pend'), after = to => { disk.set('.pend', null); if (to) go(to); else go(S.name ? MyList.ask() ? 'choose' : 'account' : 'setup'); };
    if (acct) {
      const at = acct.at ? new Date(acct.at) : null, when = !at ? 'Saving now…' : 'Last saved ' + (day(at) === day() ? 'today' : at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })) + ' at ' + clock(String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0'));
      show(`${back('settings')}<h1 style="font-size:36px">Your progress is saved online.</h1><p class="mute" style="margin:12px 0 18px">Lose this phone or change it, and nothing is gone. Open MusicMentor on the new one and sign in with the same email.</p><div class="box card"><b style="word-break:break-word">${esc(acct.m)}</b><p class="sm mute" style="margin-top:2px">${when}</p></div><button class="btn" id="now" style="margin-top:14px">Save now ${ARROW}</button><button class="link" id="so">Sign out on this phone</button><button class="link" data-go="delete" style="color:var(--rust)">Delete my account</button>`, { bare: true });
      on('#now', async () => { $('#now').disabled = true; const t = acct.at; await sync(); toast(acct && acct.at !== t ? 'Saved.' : saying()); if (screen === 'account') go('account'); });
      on('#so', async () => { if (!confirm('Sign out? Your progress stays on this phone, but it stops saving online.')) return; const k = acct.key; try { await remindOff(); await api('out', { key: k }); } catch (e) { } forget(); go('settings'); toast('Signed out.'); });
      return;
    }
    const step1 = m => {
      show(`${back(S.name ? (next || 'settings') : 'welcome')}<h1 style="font-size:36px">${S.name ? 'Never lose your progress.' : 'Welcome back.'}</h1><p class="mute" style="margin:12px 0 20px">${S.name ? 'Type your email and we will save your lessons, scores and points online. There is no password. We send you a 6-digit code.' : 'Type the email you used before. We will send you a 6-digit code.'}</p><label for="em">Your email</label><input id="em" type="text" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="100" value="${esc(m || '')}"><button class="btn" id="sd" style="margin-top:16px">Send my code ${ARROW}</button>${S.name ? '<p class="sm mute" style="text-align:center;margin-top:12px">We keep your email, first name and progress, only to run MusicMentor. Your recordings stay on this phone. You can delete your account at any time. <button data-go="privacy/account" style="text-decoration:underline">Read the privacy page</button></p>' : '<button class="link" data-go="restore">I have a progress code instead</button>'}`, { bare: true });
      on('#sd', async () => { const b = $('#sd'), v = $('#em').value.trim().toLowerCase(); if (!/^\S+@\S+\.\S{2,}$/.test(v)) return toast(SAY.email); b.disabled = true; b.textContent = 'Sending…'; try { await api('code', { email: v }); disk.set('.pend', { m: v, t: Date.now(), next }); if (screen === 'account') step2(v); } catch (e) { toast(saying(e)); if (screen === 'account') step1(v); } });
    };
    const step2 = m => {
      show(`${back(S.name ? (next || 'settings') : 'welcome')}<h1 style="font-size:36px">Check your email.</h1><p class="mute" style="margin:12px 0 20px">We sent a 6-digit code to <b style="word-break:break-word">${esc(m)}</b>. If you don't see it in 2 minutes, look in Spam.</p><label for="cc">Your code</label><input id="cc" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" style="font:400 34px var(--hand);letter-spacing:.2em"><button class="btn" id="vf" style="margin-top:16px">Sign in ${ARROW}</button><button class="link" id="ag">Change the email or get a new code</button>`, { bare: true });
      on('#ag', () => { disk.set('.pend', null); step1(m); });
      const go2 = async () => {
        const b = $('#vf'), c = $('#cc').value.replace(/\D/g, ''); if (c.length !== 6) return toast('The code has 6 digits.'); if (b.disabled) return; b.disabled = true; b.textContent = 'Checking…';
        try {
          const j = await api('verify', { email: m, code: c, tz: TZ }), n = State.clean(j.state, ANY);
          if (n.name && begun() && n.name.toLowerCase() !== S.name.toLowerCase() && !confirm(`This account belongs to ${n.name}. Join ${S.name}'s progress on this phone to it?`)) { api('out', { key: j.key }).catch(() => { }); return after('settings'); }
          acct = { m, key: j.key, at: 0 }; keepAcct(); S = { ...(begun() || !n.name ? State.merge(S, n, ANY) : { ...n, path: n.path || S.path }), alarm: S.alarm }; store(); note(); sync(); const nm = S.name; after(next); if (nm) toast('Signed in, ' + nm + '.');
        } catch (e) { toast(saying(e)); if (e.why === 'old') { disk.set('.pend', null); return step1(m); } if ($('#vf')) { $('#vf').disabled = false; $('#vf').innerHTML = 'Sign in ' + ARROW; } }
      };
      on('#vf', go2); $('#cc').addEventListener('input', () => { if ($('#cc').value.replace(/\D/g, '').length === 6) go2(); });
    };
    if (p && Date.now() - p.t < 9e5) { next = next || p.next; step2(p.m); } else step1();
  },
  restore() {
    show(`${back(S.name ? 'settings' : 'welcome')}<h1 style="font-size:36px">Bring your progress back.</h1><p class="mute" style="margin:12px 0 16px">Paste the code you saved. It starts with MM1.</p><label for="cd">Progress code</label><textarea id="cd" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="btn" id="rs" style="margin-top:14px">Restore ${ARROW}</button>`, { bare: true });
    on('#rs', () => { const n = readCode($('#cd').value); if (!n) return toast('That code is not complete. Copy all of it and try again.'); if (!takeIn(n)) return; go('today'); toast('Welcome back, ' + S.name + '.'); });
  },
  remind() {
    const setup = !S.range, isOn = acct && acct.push, need = isIOS && !installed(), able = canPush();
    const body = isOn ? `<h2 style="font-size:30px;margin-top:20px">Your reminder is on.</h2><p class="mute" style="margin:8px 0 18px">We will remind you at ${clock(S.time)} every day, unless you have already sung that day.</p><button class="btn" id="ts">Send me a test ${ARROW}</button><button class="link" id="off">Turn it off</button>`
      : need ? `<h2 style="font-size:30px;margin-top:20px">Let us remind you to sing.</h2><p class="mute" style="margin:8px 0 18px">On iPhone, reminders only come from the Home Screen icon. Put MusicMentor there first, open it, then turn the reminder on.</p><button class="btn" data-go="install">Show me how ${ARROW}</button>`
      : able ? `<h2 style="font-size:30px;margin-top:20px">Let us remind you to sing.</h2><p class="mute" style="margin:8px 0 18px">One message a day at ${clock(S.time)}. If you have already sung that day, we leave you alone.</p><button class="btn" id="on">Turn on my reminder ${ARROW}</button>`
      : `<h2 style="font-size:30px;margin-top:20px">Use your phone's alarm.</h2><p class="mute" style="margin:8px 0 18px">This phone can't receive reminders from MusicMentor, but its own alarm will do the job.</p>`;
    show(`${nightTop(setup, 'settings')}${body}${isOn ? '' : `<button class="${able || need ? 'link' : 'btn'}" data-go="alarm">${able || need ? 'Use my phone alarm instead' : 'Show me how ' + ARROW}</button>`}${setup ? '<button class="link" data-go="range">Do this later. It is in Settings.</button>' : ''}`, { bare: true });
    on('#on', async () => {
      if (!acct) return go('account/remind'); const b = $('#on'); b.disabled = true;
      try { await remindOn(); toast('Your reminder is on.'); if (screen === 'remind') go(setup ? 'range' : 'remind'); } catch (e) { toast(saying(e)); if (screen === 'remind') go('remind'); }
    });
    on('#ts', async () => { const b = $('#ts'); b.disabled = true; try { await api('test', { key: acct.key, address: acct.push }); toast('Sent. It should show in a few seconds.'); } catch (e) { toast(saying(e)); } if ($('#ts')) $('#ts').disabled = false; });
    on('#off', async () => { $('#off').disabled = true; try { await remindOff(); toast('Your reminder is off.'); } catch (e) { toast(saying(e)); } if (screen === 'remind') go('remind'); });
  },
  alarm() {
    const setup = !S.range;
    show(`${nightTop(false, 'remind')}<h2 style="font-size:30px;margin-top:20px">Set an alarm to sing.</h2><div style="margin:8px 0 14px">${[isIOS ? 'Open the <strong>Clock</strong> app and tap <strong>Alarms</strong>.' : 'Open the clock app on your phone.', `Tap <strong>+</strong> and set it for <strong>${clock(S.time)}</strong>.`, isIOS ? 'Tap <strong>Repeat</strong> and choose every day.' : 'Set it to repeat every day.', 'Name it <strong>Sing a little</strong> and save.'].map((t, i) => `<p class="step"><b>${i + 1}</b><span style="padding-top:3px">${t}</span></p>`).join('')}</div>
    <button class="btn" id="al">I have set it ${ARROW}</button><a class="link" href="${calendarLink()}" target="_blank" rel="noopener">Or add it to Google Calendar</a>`, { bare: true });
    on('#al', () => { S.alarm = S.time; save(); toast('Alarm noted for ' + clock(S.time)); go(setup ? 'range' : 'settings'); });
  },
  today() {
    const i = cur(), n = i === undefined ? 0 : no(i), lv = level(), a = active(), m = monday(), { streak: st, first } = stats(), t = day(), fin = !n, open = !fin && isOpen(i), hr = now().getHours();
    const line = !a.size ? 'Welcome. Start here.' : a.has(t) ? 'You showed up today!' : st > 1 ? `${st} days in a row!` : st ? 'Come back for day 2.' : 'No wahala, carry on.';
    const text = fin ? (appraised(lv) ? 'You have finished all 3 levels. Keep singing, because a voice goes rusty.' : `You have finished the ${LEVELS[lv].name} lessons. Now prove it in the appraisal.`) : '';
    const wk = [...'MTWTFSS'].map((c, k) => { const d = day(plus(m, k)), s = a.has(d) ? [DONE, 'done'] : d === t ? [TODAY, 'today'] : d < t && a.size && d >= first ? [MISS, 'missed'] : [LATER, '']; return `<div aria-label="${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][k]} ${s[1]}">${c}${s[0]}</div>`; }).join('');
    const F = firstSteps();
    show(`<div class="stack"><div class="row between" style="align-items:flex-start"><div class="grow"><h1>${hr < 12 ? 'Morning' : hr < 16 ? 'Afternoon' : 'Evening'},<br>${esc(S.name)}.</h1><p class="say">${line}</p></div><button data-go="settings" aria-label="Settings" style="text-align:center"><img src="art/av_${S.face}.webp" alt="" width="84" height="84"><span class="hand" style="font-size:18px;white-space:nowrap">${st ? `<span class="flame">${FLAME}</span> ${st}-day streak` : 'Start your streak'}</span></button></div>
    ${F ? stepsCard(F) : (text ? `<p class="mute" style="font-size:15px">${text}</p>` : '') + todayCard()}${MyList.link()}${Guide.card()}${F ? '' : nextUp()}
    ${!F || !passed(0) ? '' : fin ? (appraised(lv) ? '' : apCard(lv)) : `<div class="box sun" style="position:relative"><img src="art/${i === 5 ? 'ledger' : 'book'}.webp" alt="" style="position:absolute;right:12px;top:12px;width:104px"><p class="hand" style="font-size:20px">${open ? 'Ready now' : 'Next lesson'}</p><h2 style="padding-right:112px;min-height:64px">${called(i)}: ${esc(L(i).title)}</h2><p class="sm" style="margin:8px 0 12px">${LEVELS[lv].name} level. ${L(i).mins} min, then a 3-question test</p>${open ? `<button class="btn" data-go="lesson/${i}">Start lesson ${ARROW}</button>` : `<p class="btn line" style="font-size:min(22px,5.3vw)!important;padding:8px!important;gap:8px">${ic('<path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4"/>', 21).replace('<svg', '<svg style="color:inherit"')}${when(i)}</p>`}</div>`}
    <div><h3>This week</h3><div class="week">${wk}</div></div>
    ${frozeCard()}${bookCard()}${F ? planCard() : `${open && !gotToday() ? '' : againCard()}<button class="link" data-go="league" style="justify-content:space-between;padding:0 2px"><span>${weekPts()} points this week</span><span style="text-decoration:underline">League and challenge</span></button>`}
    ${!installed() && isIOS ? '<p class="sm mute">Tip: tap Share, then Add to Home Screen, and open it from there. Progress in Safari stays in Safari.</p>' : ''}</div>`, { tab: 'today' });
    if (!own() && !Owner.link()) Guide.start(); if (!F && !todaySteps().some(x => !x.ok && !x.wait) && disk.get('.doneday') !== day()) { disk.set('.doneday', day()); Fun.win(0, true); }
  },
  /* learn = the sections. learn/theory = the lessons of 1 section at the singer's level. learn/theory/2 = the same at level 2 */
  learn(a) {
    const [id, at] = String(a || '').split('/'), z = SECTIONS.find(s => s.id === id && s.les.length), lv = level(), c = cur(); learnAt = z ? a : '';
    if (!z) {
      const v = LEVELS[lv], d = count(lv), extra = singingEntry() ? Singing.L.length - 1 : 0;
      show(`<div class="row between"><div class="grow"><h1>Your lessons</h1><p class="say">Pick a section.</p></div><img src="art/book.webp" alt="" style="width:92px"></div>
      ${MyList.isOn() ? `<div style="margin-top:14px">${MyList.card()}</div>` : ''}<div class="stack" id="secs" style="gap:12px;margin-top:14px">${SECTIONS.map(s => { const next = c !== undefined && sec(c) === s && !MyList.isOn(), n = s.les.filter(passed).length, all = s.les.length + (s.id === 'singing' ? extra : 0);
        return s.les.length ? row('learn/' + s.id, next ? 'Next for you' : '', s.name, `${s.about}<br><b>${n ? `${n} of ${all} done` : all + ' lessons'}</b>`, next ? 'sun' : 'card') : `<div class="box card mute" data-soon style="border-style:dashed"><b style="font:800 19px/1.2 var(--serif)">${s.name}</b><br><span class="sm">${s.about}<br><b>Coming soon</b></span></div>`; }).join('')}</div>
      <h3 class="sh">Your level: ${v.name}</h3>${appraised(lv) ? `<div class="box card"><p class="sm">Appraisal passed: ${GRADES[appraised(lv).score]}. <button data-go="appraise/${lv}" style="text-decoration:underline">Take it again</button></p></div>` : c === undefined ? apCard(lv) : `<div class="box card"><b>${d} of ${v.path.length} ${v.name} lessons done</b><p class="sm" style="margin-top:4px">Finish them in every section, then the ${v.name} appraisal opens.</p>${lv === 1 ? '<button class="link" data-go="appraise/1" style="text-decoration:underline">Already sing well? Take the Beginner appraisal now</button>' : ''}</div>`}`, { tab: 'learn' });
      return;
    }
    const has = [1, 2, 3].filter(q => z.les.some(k => lvl(k) === q)), n = has.includes(+at) ? +at : has.includes(lv) ? lv : has[has.length - 1], v = LEVELS[n], P = z.les.filter(k => lvl(k) === n), d = P.filter(passed).length, shut = n > lv && !own(), nx = P.find(k => !passed(k)), far = Math.max(0, P.indexOf(nx)) + 3;   /* the next 3 locked lessons show; the rest wait behind a button */
    const more = P.filter((k, i) => i > far && !passed(k) && (shut || !isOpen(k))).length;
    show(`${back('learn')}<div class="row between"><div class="grow"><h1>${z.name}</h1><p class="say">${shut ? `Opens after ${LEVELS[n - 1].name}.` : d === P.length ? 'All done here.' : d ? `${d} down, ${P.length - d} to go.` : `${P.length} ${P.length === 1 ? 'lesson' : 'lessons'} ready.`}</p></div><img src="art/${z.id === 'theory' ? 'book' : 'mic'}.webp" alt="" style="width:${z.id === 'theory' ? 92 : 70}px"></div>
    ${z.id === 'singing' ? singingEntry() : ''}<div class="lv" role="group" aria-label="Level">${has.map(q => `<button data-go="learn/${z.id}/${q}"${q === n ? ' aria-current="true"' : ''}>${LEVELS[q].name}</button>`).join('')}</div>
    <div style="height:16px"></div>
    <ol class="path">${P.map((k, i) => { const l = L(k), line = '<i></i>', s = S.lessons[k], ready = !shut && isOpen(k), kind = l.body && !l.video ? 'Read and listen' : 'Watch';
      if (passed(k)) return `<li><div class="dot">${DONE}${line}</div><button class="txt" data-go="lesson/${k}"><h3>${esc(l.title)}</h3><p class="sm mute">Passed ${s.score}/3. Tap to see it again.</p></button></li>`;
      if (k === nx && ready) return `<li><div class="dot"><div class="num">${no(k)}</div>${line}</div><div class="txt"><div class="box sun"><h2 style="font-size:24px">${esc(l.title)}</h2><p class="sm" style="margin:5px 0 12px">${l.mins} min, then a 3-question test</p><button class="btn" data-go="lesson/${k}">${kind} ${ARROW}</button></div></div></li>`;
      if (ready) return `<li><div class="dot">${LATER}${line}</div><button class="txt" data-go="lesson/${k}"><h3>${esc(l.title)}</h3><p class="sm mute">Open. Take it any time.</p></button></li>`;
      return `<li class="mute${i > far ? ' far" hidden' : '"'}><div class="dot">${LOCK}${line}</div><div class="txt"><h3>${esc(l.title)}</h3><p class="sm">${k === nx ? when(k) : prev(k) !== undefined && !shut ? `Opens after lesson ${no(prev(k))}` : `Opens after the ${LEVELS[n - 1].name} appraisal`}</p></div></li>`; }).join('')}
      ${more > 1 ? `<li id="mr"><div class="dot"><i></i></div><div class="txt"><button class="btn line" id="all" style="min-height:48px;font-size:21px!important">See ${more} more lessons</button></div></li>` : ''}
    </ol>`, { tab: 'learn' });
    const all = () => { view.querySelectorAll('.far').forEach(e => { e.hidden = false; }); const m = $('#mr'); if (m) m.remove(); }; if (more === 1) all(); on('#all', all);
  },
  lesson(n) {
    const i = +n, l = L(i); if (!l || !isOpen(i)) return go(l ? 'learn/' + sec(i).id : 'learn');
    if (l.body) return read(i, l);
    const f = 'video/L' + String(i + 1).padStart(2, '0');
    show(`${back(MyList.home1(i, 'learn/' + sec(i).id))}<p class="hand" style="font-size:21px;color:var(--rust)">${called(i)}</p><h1 style="font-size:32px;margin-bottom:14px">${esc(l.title)}</h1><video controls playsinline preload="none" poster="${f}.webp" src="${f}.mp4"></video><p class="sm mute" id="verr" hidden style="margin-top:8px">The video needs data to load. The points below cover the same lesson.</p>
    ${lessonEnd(i, l)}`, { bare: true });
    const v = $('video'); v.addEventListener('error', () => { $('#verr').hidden = false; }); leave = () => v.pause(); MyList.video(i);
  },
  test(n) {
    const i = +n, l = L(i); if (!l || !isOpen(i)) return go(l ? 'learn/' + sec(i).id : 'learn');
    const old = due().filter(q => q[0] !== i).slice(0, 2), list = [...old, ...[0, 1, 2].map(j => [i, j])]; let k = 0, right = 0;
    const ask = () => {
      const [ql, j] = list[k], was = k < old.length;
      question(ql, j, { to: 'lesson/' + i, at: (k + 1) / list.length, before: was, label: was ? 'From an earlier lesson' : `Question ${j + 1} of 3`, next: k < old.length - 1 ? 'One more from before' : was ? 'Now the test' : j < 2 ? 'Next question' : 'See my result' }, ok => { if (ok && !was) right++; }, () => { k++; k < list.length ? ask() : done(); });
    };
    const done = () => {
      const ok = right >= 2, was = passed(i);
      if (ok) { const o = S.lessons[i] || {}; S.lessons[i] = { passed: o.passed || Date.now(), score: Math.max(o.score || 0, right) }; save(); if (!was) { earn(20); } setTimeout(() => Fun.win(right === 3 ? 90 : 60), 150); }
      show(`<div style="text-align:center;padding-top:7vh"><img src="art/av_${S.face}.webp" alt="" class="pop" style="width:150px;margin:0 auto 18px"><p class="big">${right}/3</p><h1 style="font-size:32px;margin-top:12px">${ok ? (right === 3 ? 'All correct. Sharp!' : 'You passed.') : 'Not yet. Watch it again.'}</h1><p class="mute" style="margin:10px auto 26px;max-width:300px">${ok ? (was ? 'You had already passed this one, so your points stay the same.' : '20 points added. ' + after(i)) : 'You need 2 out of 3 to open the next lesson. Try again straight away if you like.'}</p>${ok ? `${MyList.has(i) ? MyList.on1(i, [S.range ? 'sing/' + nextEx().id : 'range', 'Sing something first']) : `<button class="btn" data-go="${S.range ? 'sing/' + nextEx().id : 'range'}">Now sing something ${ARROW}</button>`}${acct ? '' : '<button class="link" data-go="account" style="color:var(--teal)">Save this online so you never lose it</button>'}${MyList.has(i) ? '' : '<button class="link" data-go="today">Back to Today</button>'}` : `<button class="btn" data-go="lesson/${i}">Watch again ${ARROW}</button><button class="link" data-go="test/${i}">Try the test again</button>`}</div>`, { bare: true });
    };
    ask();
  },
  /* questions missed before, on their own: for a day when no new lesson is open */
  again() {
    const list = due().slice(0, 5); if (!list.length) return go('today'); let k = 0, right = 0;
    const ask = () => { const [i, j] = list[k]; question(i, j, { to: 'today', at: (k + 1) / list.length, before: true, label: `${k + 1} of ${list.length}, from before`, next: k < list.length - 1 ? 'Next question' : 'Finish' }, ok => { if (ok) right++; }, () => { k++; k < list.length ? ask() : done(); }); };
    const done = () => {
      earn(0); const w = weakEx(), all = right === list.length, nx = nextEx();
      show(`<div style="text-align:center;padding-top:7vh"><img src="art/av_${S.face}.webp" alt="" class="pop" style="width:150px;margin:0 auto 18px"><p class="big">${right}/${list.length}</p><h1 style="font-size:32px;margin-top:12px">${all ? 'You got ' + (list.length > 1 ? 'them' : 'it') + ' this time.' : right ? 'Some of it is sticking.' : 'Not yet. Go back to the lesson.'}</h1><p class="mute" style="margin:10px auto 26px;max-width:310px">A question leaves this list when you get it right on 3 different days. The ones you missed come back tomorrow.</p><button class="btn" data-go="${S.range ? 'sing/' + nx.id : 'range'}">${w && w === nx ? 'Now fix ' + w.title : 'Now sing something'} ${ARROW}</button><button class="link" data-go="today">Back to Today</button></div>`, { bare: true });
    };
    ask();
  },
  range() {
    let step = 0, lo = null, hi = null, raf = 0, hold = [];
    const stop = () => { cancelAnimationFrame(raf); Voice.close(); };
    const intro = () => {
      show(`${back(afterRange || (S.range ? home : 'today'))}<div class="row between"><div class="grow"><h1>Find your range.</h1><p class="say">Comfort comes first.</p></div><img src="art/mic.webp" alt="" style="width:92px"></div><div class="stack" style="margin-top:20px;gap:10px"><p class="li">Go somewhere quiet and hold the phone about a hand's length away.</p><p class="li">Sing "ah" and slide down to your lowest comfortable note. Hold it.</p><p class="li">Then slide up to your highest comfortable note and hold that.</p><p class="li">Stop before it hurts or feels tight. This only sets the right key for your exercises.</p></div><button class="btn" id="st" style="margin-top:24px">Turn on the microphone ${ARROW}</button><button class="btn line" data-go="piano/range" style="margin-top:10px">Use the piano</button><button class="link" id="skip">Skip, use a middle range</button><p class="sm mute" style="text-align:center">Your voice is measured on this phone. Nothing is uploaded.</p>`, { bare: true });
      on('#st', async () => { try { await Voice.open(); } catch (e) { return noMic(e); } leave = stop; listen(); });
      on('#skip', skip);
    };
    const skip = () => { show(`${back('range')}<h1 style="font-size:34px">Which one sounds like you?</h1><p class="mute" style="margin:10px 0 20px">This picks a starting key. You can measure it properly later.</p><button class="opt" data-r="0">I sing with the higher voices (soprano, alto)</button><button class="opt" data-r="1" style="margin-top:10px">I sing with the lower voices (tenor, bass)</button>`, { bare: true }); view.querySelectorAll('[data-r]').forEach(b => on(b, () => { S.range = +b.dataset.r ? { lo: 45, hi: 62, est: 1 } : { lo: 57, hi: 74, est: 1 }; mine(); const to = afterRange || (S.takes.length ? 'practise' : 'sing/hold'); afterRange = ''; go(to); })); };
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
    const finish = () => { S.range = { lo, hi }; mine(); const n = hi - lo, to = afterRange; afterRange = ''; show(`<div style="text-align:center;padding-top:7vh"><img src="art/chioma_sing.webp" alt="" style="width:210px;margin:0 auto"><p class="hand" style="font-size:24px;color:var(--rust);margin-top:14px">Your comfortable range</p><p class="big" style="font-size:52px;margin:6px 0">${Voice.noteName(lo)} to ${Voice.noteName(hi)}</p><p class="mute" style="margin:8px auto 26px;max-width:300px">${n >= 12 ? `That is ${Math.floor(n / 12)} octave${n >= 24 ? 's' : ''}${n % 12 ? ` and ${n % 12} semitone${n % 12 > 1 ? 's' : ''}` : ''}.` : `That is ${n} semitones. It will grow as you practise.`} Your exercises will stay inside it.</p><button class="btn" data-go="${to || (S.takes.length ? 'practise' : 'sing/hold')}">${to ? 'Carry on' : S.takes.length ? 'Go and practise' : 'Sing your first note'} ${ARROW}</button><button class="link" id="again">Measure again</button></div>`, { bare: true }); on('#again', () => go('range')); };
    intro();
  },
  practise() {
    if (!S.range) return go('range');
    const nx = nextEx();
    const weak = nx === weakEx(), line = (to, d, h, s, end) => `<button class="set" data-go="${to}">${ic(d, 26, 2.1)}<span class="grow">${h}<br><span class="sm mute" style="font-weight:400">${s}</span></span>${end || ''}${ic('<path d="M9 5l7 7-7 7"/>', 18, 2.4)}</button>`;
    show(`<div class="row between"><div class="grow"><h1>Sing</h1><p class="say">Full voice, no shame.</p></div><img src="art/mic.webp" alt="" style="width:92px"></div>
    <div class="box sun" style="margin-top:16px"><p class="hand" style="font-size:20px">Next for you</p><h2 style="font-size:25px">${nx.title}</h2><p class="sm" style="margin:4px 0 12px">${weak ? `Last time you got ${S.takes.filter(t => t.x === nx.id).pop().s}. Get it to 60.` : nx.sub}${S.best[nx.id] !== undefined && !weak ? '. Your best is ' + S.best[nx.id] : ''}</p><button class="btn" data-go="sing/${nx.id}">Sing it ${ARROW}</button><button class="link" data-go="warm" style="color:var(--ink);text-decoration:underline;margin-bottom:-10px">${warmToday() ? 'You have warmed up today. Do it again' : 'Warm up first, about 4 minutes'}</button></div>
    <h3 class="sh">Songs</h3><div class="sets">${line('songs', '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>', 'Hymns in parts', 'Soprano, alto and tenor')}${line('free', MIC, 'Your own song', 'Sing for up to 1 minute', S.best.free !== undefined ? `<span class="val">Best ${S.best.free}</span>` : '')}${line('track', '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h4v6H4zM16 14h4v6h-4z"/>', 'Over a track', 'A full song with your music playing')}${line('tonotes', '<path d="M4 5h10M4 10h7M4 15h5"/><path d="M17 17V7l4-1M17 17a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.600 0z"/>'.replace('600', '6'), 'Song to notes', 'Sing it and get the sol-fa')}</div>
    <h3 class="sh">Tools</h3><div class="sets">${line('piano', '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M9 12v7M15 12v7M7.500 5v7h3V5M13.500 5v7h3V5"/>'.replace(/500/g, '5'), 'The piano', 'Find your key and your range')}${line('rhythm', '<path d="M8 3h8l3 18H5zM12 16l5-11"/>', 'Rhythm', 'Tap it in time')}${line('camera', '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l1.500-3h5L16 7"/><circle cx="12" cy="13.500" r="3.500"/>'.replace(/500/g, '5'), 'The camera <i class="tag">Beta</i>', 'See how you stand')}${line('exercises', '<path d="M9 6h12M9 12h12M9 18h12M4 6h.1M4 12h.1M4 18h.1"/>', 'All exercises', Voice.EX.length + ' in 3 levels')}${line('lab', '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.500 15h9"/>'.replace('7.500', '7.5'), 'Voice lab', 'Loudness, clean starts, runs, your song, tone, video')}</div>
    <p class="sm mute" style="margin-top:16px">If singing hurts or your voice goes hoarse, stop and rest it. If it still hurts, or you stay hoarse for more than 3 weeks, get your throat checked.</p>${S.range.est ? '<button class="link" data-go="range">We are using a middle range. Measure yours</button>' : ''}`, { tab: 'practise' });
  },
  exercises() { const nx = nextEx(); show(`${back('practise')}<h1>All exercises</h1><p class="say">${Voice.EX.length} in 3 levels.</p><div class="stack" style="gap:10px;margin-top:16px">${[1, 2, 3].map(q => exList(q, nx)).join('')}</div>`, { bare: true }); },
  sing(id, ap) {   /* ap: called from an appraisal, with what to do when the take is marked */
    const ex = ap && ap.ex || Voice.EX.find(e => e.id === id); if (!ex || (!ap && !exOpen(ex))) return go('practise'); if (!S.range) return go('range');
    const ss = ex.notes.map(n => n[0]).filter(s => s !== null), low = Math.min(...ss), span = Math.max(...ss) - low, turn = Math.floor(Date.now() / 864e5) + Voice.EX.indexOf(ex), doh = ap && ap.doh !== undefined ? ap.doh : Voice.doh(S.range, span, turn) - low, tl = Voice.timeline(ex, doh), len = Voice.total(tl);
    /* help shrinks by level: 1 hears it all and sees the live line, 2 hears it once and sees the line afterwards, 3 gets doh and reads sol-fa */
    const help = ap ? ap.help || 0 : ex.lv === 1 ? 3 : ex.lv === 2 ? 2 : 1, flat = ex.lv === 3, look = { IN: Voice.RULE[ex.lv].IN, flat, mute: help < 3 }; let used = false, withAll = false; const oth = ap && ap.others;
    let raf = 0, snd = null, dead = false, timer = 0; const stop = () => { dead = true; cancelAnimationFrame(raf); clearTimeout(timer); snd && snd.stop(); Voice.close(); }; leave = stop;
    show(`${back(ap ? ap.back || 'learn' : home === 'today' ? 'today' : 'practise')}<div class="row between"><div class="grow">${ap ? `<p class="hand" style="font-size:21px;color:var(--rust)">${ap.label}</p>` : ''}<h1 style="font-size:${ap && ap.small ? 28 : 36}px">${esc(ex.title)}</h1><p class="say" id="cue">Doh is ${Voice.noteName(doh)}</p></div></div><div class="box card" style="padding:12px 10px 10px;margin-top:14px"><canvas id="cv" height="${flat ? 110 : 230}"></canvas><div class="key" style="padding:6px 6px 0">${help === 3 ? '<span><i style="height:5px;background:var(--teal)"></i>You</span><span><i style="height:5px;background:var(--rust)"></i>Off the note</span>' : ''}<span><i style="height:10px;background:var(--sun)"></i>${flat ? 'How long to hold' : 'Target'}</span></div></div><p class="mute" style="margin:14px 0 18px">${ap ? ap.text || 'You get doh and nothing else. Take your time before you start.' : ex.tip + (help === 2 ? ' You can hear the tune once. Your line shows after you sing.' : help === 1 ? ' You get doh only. Read the rest.' : '')}</p><div id="ctl"></div>`, { bare: true });
    const g = graph($('#cv'), tl, len, look), pts = [];
    const idle = () => { const all = help === 3 || (help === 2 && !used); $('#ctl').innerHTML = `<div class="two"><button class="btn line" id="hr">${all ? 'Hear it' : 'Hear doh'}</button><button class="btn" id="sg">Sing it</button></div>`; if (oth) { $('#ctl').insertAdjacentHTML('beforeend', `<button class="link" id="ev">Hear everybody</button><button class="opt" id="wa" aria-pressed="${withAll}"><span><b>Sing with the others</b><br><span class="sm">Only with earphones in. Without them we will hear the phone instead of you.</span></span></button>`); on('#ev', () => hear(1)); on('#wa', () => { withAll = !withAll; $('#wa').setAttribute('aria-pressed', withAll); }); } on('#hr', () => all ? hear() : first()); on('#sg', () => sing()); };
    const first = () => { if (snd) snd.stop(); snd = Voice.play([{ m: doh, at: 0, len: 2 }]); };
    const hear = every => { used = true; if (help === 2) idle(); if (snd) snd.stop(); const own = tl.map(n => ({ m: n.m, at: n.at, len: n.len * .96, v: every ? .85 : 1 })); snd = Voice.play(every ? own.concat(oth(.42)) : own); const t0 = performance.now() + 120; cancelAnimationFrame(raf); const f = () => { if (dead) return; const t = (performance.now() - t0) / 1000; g([], Math.min(t, len)); if (t < len) raf = requestAnimationFrame(f); else g([], null); }; f(); };
    const sing = async () => {
      if (snd) snd.stop(); cancelAnimationFrame(raf); g([], null); $('#ctl').innerHTML = '<p class="hand" style="font-size:24px;text-align:center">Turning on the microphone…</p>';
      try { await Voice.open(); } catch (e) { return noMic(e); } if (dead) return Voice.close();
      let n = 3; const b = 60 / ex.bpm * 1000; const cue = $('#cue'); cue.textContent = `First note: ${Voice.solfa(ex.notes[0][0])}`;
      const cnt = () => { if (dead) return; if (n) { $('#ctl').innerHTML = `<p class="big pop" style="text-align:center;font-size:84px">${n--}</p>`; timer = setTimeout(cnt, b); } else run(); }; cnt();
    };
    const run = () => {
      Voice.startRec(); let t0 = performance.now(); if (oth && withAll) { snd = Voice.play(oth(.5), 1); t0 += 120; } $('#ctl').innerHTML = `<button class="stop" id="x" aria-label="Stop"><span style="width:30px;height:30px;background:var(--ink);border-radius:6px"></span></button>`; on('#x', () => ap ? go(ap.quit || 'appraise/' + ex.lv) : go('sing/' + id));
      let now0 = ''; const f = async () => { if (dead) return; const t = (performance.now() - t0) / 1000, p = Voice.read(); if (t >= 0) pts.push({ t, f: p.f, rms: p.rms }); g(pts, Math.max(0, t)); const c = tl.find(n => t >= n.at && t < n.at + n.len), w = c ? 'Sing ' + Voice.solfa(c.s) : ''; if (w && w !== now0) $('#cue').textContent = now0 = w; if (t < len + .15) raf = requestAnimationFrame(f); else { const blob = await Voice.stopRec(); Voice.close(); if (dead) return; leave = null; const r = Voice.scoreExercise(ex, tl, pts); if (ap) return ap.done(r, blob, doh);
        result(id, r, blob, help < 3); const cv = $('#rv'); if (cv) graph(cv, tl, len, { IN: look.IN })(pts, null); } }; f();
    };
    g([], null); idle();
  },
  /* the appraisal: 3 exercises, 2 tries each, then 10 questions. It is kept on this phone as it goes, so a phone call does not spoil it */
  appraise(a) {
    const n = +a, v = LEVELS[n], ap = disk.get('.ap'), w = apWait(n); if (!v || (n > level() && !own()) || !(apOpen(n) || appraised(n))) return go('learn'); if (!S.range) return go('range');
    const on1 = ap && ap.n === n && !ap.end;
    show(`${back('learn')}<div class="row between"><div class="grow"><h1 style="font-size:36px">${v.name} appraisal</h1><p class="say">No help this time.</p></div><img src="art/mic.webp" alt="" style="width:88px"></div>
    <div class="stack" style="margin-top:18px;gap:10px"><p class="li">You sing 3 exercises. You get 2 tries at each, and the better one counts.</p><p class="li">Then you answer 10 questions from the lessons.</p><p class="li">A note counts only within ${v.limit}.</p><p class="li">Pass is 60, Merit is 75, Distinction is 87. You also need at least 7 of the 10 questions.</p><p class="li">Set aside about 10 minutes in a quiet place.</p></div>
    ${w ? `<div class="box pink" style="margin-top:20px"><b>You can try again ${w}.</b><p class="sm" style="margin-top:4px">Use the time on the things you missed.</p></div><button class="btn" data-go="apresult/${n}" style="margin-top:14px">See what to work on ${ARROW}</button>` : `<button class="btn" id="ga" style="margin-top:22px">${on1 ? 'Carry on' : 'Start'} ${ARROW}</button>`}`, { bare: true });
    on('#ga', () => { if (!on1) disk.set('.ap', apNew(n)); apNext(); });
  },
  apresult(a) {
    const n = +a, ap = disk.get('.ap'); if (!ap || ap.n !== n || !ap.end) return go('learn'); const { sung, avg, g } = apMark(ap), v = LEVELS[n], weakEx = ap.ex.filter((x, i) => sung[i] < 60), weakL = [...new Set(ap.miss)];
    show(`${back('learn')}<div style="text-align:center"><img src="art/av_${S.face}.webp" alt="" class="pop" style="width:120px;margin:0 auto 12px"><p class="hand" style="font-size:22px;color:var(--rust)">${v.name} appraisal</p><p class="big">${avg}</p><h1 style="font-size:32px;margin-top:8px">${g ? GRADES[g] + '.' : 'Not yet.'}</h1><p class="mute" style="margin:8px auto 0;max-width:310px">${g ? (n < 3 ? `${LEVELS[n + 1].name} level is open. The marking is stricter there.` : 'You have finished all 3 levels.') : avg < 60 && ap.right < 7 ? 'You needed 60 for singing and 7 of the 10 questions.' : avg < 60 ? 'The questions were fine. You needed 60 for singing.' : 'The singing was fine. You needed 7 of the 10 questions.'}</p></div>
    <div class="box card" style="margin-top:18px">${ap.ex.map((x, i) => `<div class="row between" style="min-height:40px;border-bottom:1.5px dashed #CDBFA5"><span>${exName(x)}<br><span class="sm mute">Tries: ${ap.got[i].join(' and ')}</span></span><b class="hand" style="font-size:24px">${sung[i]}</b></div>`).join('')}<div class="row between" style="min-height:44px"><span>Questions</span><b class="hand" style="font-size:24px">${ap.right}/10</b></div></div>
    ${weakEx.length || weakL.length ? `<h3 style="margin:20px 0 10px">Work on these</h3><div class="stack" style="gap:8px">${weakEx.map(x => `<button class="opt" data-go="sing/${x}"><span><b>Sing ${exName(x)}</b><br><span class="sm">Get it to 60 or more in practice</span></span></button>`).join('')}${weakL.map(k => isOpen(k) ? `<button class="opt" data-go="lesson/${k}"><span><b>${esc(L(k).title)}</b><br><span class="sm">Go through it again</span></span></button>` : `<p class="opt"><span><b>${esc(L(k).title)}</b><br><span class="sm">You will get to this lesson.</span></span></p>`).join('')}</div>${weakL.length ? '<p class="sm mute" style="margin-top:10px">The questions you missed will come back in later tests.</p>' : ''}` : ''}
    ${!g && apWait(n) ? `<p class="mute" style="margin-top:16px">You can try again ${apWait(n)}.</p>` : ''}<button class="btn" data-go="${g && n < 3 ? 'learn' : 'today'}" style="margin-top:20px">${g && n < 3 ? 'See the next level' : 'Back to Today'} ${ARROW}</button>`, { bare: true });
    if (g && disk.get('.lvup') !== n + ':' + ap.end) { disk.set('.lvup', n + ':' + ap.end); setTimeout(() => Fun.win(0, true), 200); }
  },
  free() {
    let raf = 0, dead = false, done = false; const pts = [], stop = () => { dead = true; cancelAnimationFrame(raf); Voice.close(); }; leave = stop;
    show(`${back('practise')}<div class="row between"><div class="grow"><h1 style="font-size:36px">Sing your song.</h1><p class="say">Any line, any key.</p></div><img src="art/mic.webp" alt="" style="width:92px"></div><p class="mute" style="margin:14px 0">Sing without music playing, or put the music in your earphones. We check how clean and steady your notes are. We don't know the tune, so we can't tell you if a note is the wrong one.</p><div class="box card" style="padding:12px 10px"><canvas id="cv" height="150"></canvas></div><div style="text-align:center;margin-top:18px"><p class="big" id="ck">0:00 <span class="mute" style="font:400 20px var(--serif);letter-spacing:0">of 1:00</span></p><div id="ctl" style="margin-top:16px"><button class="btn" id="st">Start singing ${ARROW}</button></div></div>`, { bare: true });
    const g = trail($('#cv')); g([], 0);
    on('#st', async () => {
      try { await Voice.open(); } catch (e) { return noMic(e); } if (dead) return Voice.close();
      Voice.startRec(); const t0 = performance.now(); $('#ctl').innerHTML = `<button class="stop" id="x" aria-label="Stop and get feedback"><span style="width:30px;height:30px;background:var(--ink);border-radius:6px"></span></button><p class="hand" style="font-size:21px;margin-top:8px">Tap to stop</p>`;
      const end = async () => { if (done || dead) return; done = true; cancelAnimationFrame(raf); const blob = await Voice.stopRec(); Voice.close(); leave = null; result('free', Voice.scoreFree(pts, level()), blob); }; on('#x', end);
      const f = () => { if (dead || done) return; const t = (performance.now() - t0) / 1000, p = Voice.read(); pts.push({ t, f: p.f, rms: p.rms }); g(pts, t); $('#ck').firstChild.textContent = Voice.at(t) + ' '; t < 60 ? raf = requestAnimationFrame(f) : end(); }; f();
    });
  },
  progress() {
    const T = S.takes.slice(-20), l = T[T.length - 1], b = Math.max(0, ...S.takes.map(t => t.s));
    const ch = T.length > 1 ? `<svg viewBox="0 0 320 130" style="width:100%;display:block" role="img" aria-label="Your last ${T.length} scores, from ${T[0].s} to ${l.s}">${[0, 50, 100].map(v => `<path d="M26 ${116 - v}H318" stroke="#CDBFA5" stroke-width="1.5"/><text x="20" y="${120 - v}" text-anchor="end" font-size="11" fill="#5F5443" font-family="Inter">${v}</text>`).join('')}<path d="M${T.map((t, i) => `${30 + i * 280 / (T.length - 1)} ${116 - t.s}`).join('L')}" fill="none" stroke="#1F7A73" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="310" cy="${116 - l.s}" r="6" fill="#D9531E" stroke="#1B1712" stroke-width="2"/></svg>` : '<p class="mute">Record 2 takes and your chart starts here.</p>';
    show(`<div class="row between" style="align-items:flex-start"><div class="grow"><h1>Your progress</h1><p class="say">${S.takes.length ? S.takes.length + (S.takes.length > 1 ? ' takes so far.' : ' take so far.') : 'Your first take is waiting.'}</p></div><img src="art/av_${S.face}.webp" width="64" height="64" alt=""></div>
    <h3 class="sh">Your voice</h3><div class="stack">${coachCard()}${planCard()}${ckDone() ? row('report', 'Your check-up', esc(Check.read(ckDone()).list[0].h), 'See it again or get the PDF', 'mint') : checkCard()}<button class="box deep row" data-go="range" style="width:100%"><span class="grow"><span class="sm">Comfortable range</span><span class="big" style="display:block;font-size:30px;margin-top:4px">${S.range && !S.range.est ? Voice.noteName(S.range.lo) + ' to ' + Voice.noteName(S.range.hi) : 'Measure it'}</span></span>${ic('<path d="M9 5l7 7-7 7"/>', 20, 2.4)}</button></div>
    <h3 class="sh">Your scores</h3><div class="stack"><div class="three"><div class="mint"><span class="sm">Best score</span><b>${b || '–'}</b></div><div class="pink"><span class="sm">Streak</span><b>${streak() ? FLAME + ' ' : ''}${streak()}</b></div><div class="mint"><span class="sm">Lessons</span><b>${count(level())}/${LEVELS[level()].path.length}</b></div></div><div class="box card">${ch}</div>${S.takes.length ? row('proof', 'Then and now', 'Your first take next to your latest', '', 'pink') : ''}
    ${S.takes.length ? `<div>${S.takes.slice(-3).reverse().map(t => `<div class="tk"><span class="slot" data-slot="${t.t}"></span><span class="grow">${exName(t.x)}<br><span class="sm mute">${dated(t.d)}</span></span><b class="hand">${t.s}</b></div>`).join('')}<div id="allrec"></div></div>` : `<button class="btn" data-go="practise">Sing now ${ARROW}</button>`}</div>
    <p class="sm mute" style="margin-top:-6px">${freezes() ? `${freezes()} streak freeze${freezes() > 1 ? 's' : ''} ready. A freeze keeps your streak alive on a day you miss.` : `You earn a streak freeze every ${FRZ} points. It keeps your streak alive on a day you miss.`}</p>
    <h3 class="sh">Points and level</h3><div class="stack">${row('league', weekPts() + ' points this week', 'League and challenge', 'See how you earn points', 'sun')}${row('badges', '', badges().filter(b => b.got).length + ' of ' + badges().length + ' badges', 'See what is left', 'card')}<div class="box card"><h3 style="margin-bottom:8px">Your level: ${LEVELS[level()].name}</h3>${[1, 2, 3].map(n => `<div class="row between" style="min-height:36px"><span>${LEVELS[n].name} appraisal</span><b class="hand" style="font-weight:400;font-size:21px">${appraised(n) ? GRADES[appraised(n).score] : 'Not yet'}</b></div>`).join('')}</div></div>`, { tab: 'progress' });
    if (S.takes.length) Takes.all().then(k => { if (screen !== 'progress' || !k.length) return; const near = k.filter(o => $(`[data-slot="${o.t}"]`)); near.forEach(o => { $(`[data-slot="${o.t}"]`).innerHTML = playBtn(o.t, exName(o.x) + ', ' + o.s); }); players(near); $('#allrec').innerHTML = '<button class="btn line" data-go="recordings" style="margin-top:14px">All my recordings</button>'; }).catch(() => { });
  },
  coach() {
    const n = Coach.note(S), bk = home === 'progress' ? 'progress' : 'today'; if (n.need) return go(bk);
    const key = n.h + n.why, kept = disk.get('.coach'), say = c => { const a = Math.abs(c); return a <= 15 ? 'In tune' : (a <= 30 ? 'A touch ' : a <= 50 ? 'Slightly ' : a <= 80 ? 'Clearly ' : 'Very ') + (c < 0 ? 'flat' : 'sharp'); };
    show(`${back(bk)}<div class="row between" style="align-items:flex-start"><div class="grow"><p class="hand" style="font-size:22px;color:var(--rust)">From your last takes</p><h1 style="font-size:34px;margin-top:4px">${esc(n.h)}</h1></div><img src="art/av_chioma.webp" alt="" width="84" height="84"></div>
    <p id="why" style="font-size:17px;line-height:1.45;margin-top:14px">${esc(kept && kept.key === key ? kept.text : n.why)}</p>
    ${n.rows ? `<div class="box card" style="padding:14px 16px;margin-top:16px"><h3>${n.note ? 'Your ' + n.note + ', take by take' : n.id === 'highflat' ? 'High notes against low ones' : 'Take by take'}</h3><p class="sm mute" style="margin:2px 0 8px">Middle is in tune. Left is flat, right is sharp.</p>${n.rows.map(o => `<div class="nb wide"><span class="sm">${dated(o.d)}</span><span class="tr"><i class="l${Math.abs(o.c) <= 30 ? 0 : Math.abs(o.c) <= 50 ? 1 : Math.abs(o.c) <= 80 ? 2 : 3}" style="left:${50 + Math.max(-46, Math.min(46, o.c / 150 * 46))}%"></i></span><span class="sm">${say(o.c)}</span></div>`).join('')}</div>` : ''}
    <div id="hearit"></div>${n.good ? `<div class="pt" style="margin-top:16px">${n.good.includes('dropped') ? BANG : TICK}<p>${esc(n.good)}</p></div>` : ''}
    <div class="box sun" style="margin-top:16px"><p class="hand" style="font-size:23px">Work on this</p><p style="margin:2px 0 12px">${esc(n.fix)}</p><button class="btn" data-go="sing/${n.ex}">Then sing ${exName(n.ex)} ${ARROW}</button></div>
    <p class="sm mute" style="text-align:center;margin-top:14px">This note changes as you sing. It is counted from your last 8 takes.</p>`, { bare: true });
    if (n.t) Takes.all().then(k => { const o = k.find(q => q.t === n.t); if (!o || screen !== 'coach' || !$('#hearit')) return; $('#hearit').innerHTML = `<div class="tk" style="border:0;margin-top:12px">${playBtn(o.t, 'the take where it happened')}<span class="grow">Hear it for yourself<br><span class="sm mute">${exName(o.x)}, ${dated(o.d)}</span></span></div>`; players([o]); }).catch(() => { });
    if (acct && n.id !== 'none' && !(kept && kept.key === key)) sync().then(() => acct && api('coach', { key: acct.key })).then(j => { if (j && j.text && j.id === n.id && j.why === n.why) { disk.set('.coach', { key, text: j.text }); const e = $('#why'); if (e && screen === 'coach') e.textContent = j.text; } }).catch(() => { });
  },
  recordings() {
    show(`${back('progress')}<h1 style="font-size:36px">Your recordings</h1><p class="mute" style="margin:12px 0 18px">For each exercise we keep your first take, your best and your last 3. They stay on this phone and never go online.</p><div id="rl"></div>`, { bare: true });
    Takes.all().then(k => {
      if (screen !== 'recordings') return; const ids = [...new Set([...Voice.EX.map(e => e.id), 'free', ...k.map(o => o.x)])].filter(x => k.some(o => o.x === x));
      $('#rl').innerHTML = ids.length ? ids.map(x => { const l = Takes.pick(k.filter(o => o.x === x)); return `<h3 class="sh">${exName(x)}</h3>${l.map(o => `<div class="tk">${playBtn(o.t, exName(x) + ', ' + dated(o.d) + ', ' + o.s)}<span class="grow">${dated(o.d)}${o.first ? ' <i class="tag">First</i>' : ''}${o.best ? ' <i class="tag b">Best</i>' : ''}</span><b class="hand">${o.s}</b><button class="bin" data-x="${o.t}" aria-label="Delete this recording">${ic('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 22, 2.1)}</button></div>`).join('')}`; }).join('') : `<p>Nothing here yet. Sing something and it will be kept for you.</p><button class="btn" data-go="practise" style="margin-top:16px">Practise now ${ARROW}</button>`;
      const halt = players(k); view.querySelectorAll('[data-x]').forEach(b => on(b, async () => { halt(); if (!confirm('Delete this recording? Its score stays.')) return; try { await Takes.remove(+b.dataset.x); } catch (e) { toast('That did not work. Try again.'); } if (screen === 'recordings') go('recordings'); }));
    }).catch(() => { if (screen === 'recordings') $('#rl').innerHTML = '<p>This phone is not letting us keep recordings. Turn off Private Browsing.</p>'; });
  },
  league() {
    const pay = [['Lesson test passed', 20], ['Appraisal passed', 50], ['Practice take, up to 5 a day', 5], ['Beat your best score', 15], ["First try at the week's challenge", 10]];
    show(`${back(home === 'today' ? 'today' : 'progress')}<h1>${weekPts()} points</h1><p class="say">this week, ${esc(S.name)}.</p><p class="mute" style="font-size:15px;margin:12px 0 8px">Points come from showing up and getting better, not from who has the best voice. The week restarts on Monday.</p><img src="art/podium.webp" alt="" style="width:100%"><div style="border-top:3px solid var(--ink);padding-top:16px" class="stack">${chalCard()}<div id="lg"></div><div><h3 style="margin-bottom:4px">How to earn points</h3>${pay.map(([n, p]) => `<div class="row between" style="min-height:42px;border-bottom:1.5px dashed #CDBFA5"><span>${n}</span><b class="hand" style="font-weight:400;font-size:24px">+${p}</b></div>`).join('')}</div><p class="sm mute">You have ${allPts()} points in all.</p></div>`, { bare: true });
    const box = $('#lg'), put = (h, demo) => { if (!box.isConnected) return; box.innerHTML = h + (demo ? '<div id="ld" style="margin-top:14px"></div>' : ''); if (demo) leagueDemo($('#ld')); };
    const note = (h, p, b) => `<div class="box deep"><p class="hand" style="font-size:24px;line-height:1.15">${h}</p><p class="sm" style="margin-top:4px">${p}</p>${b || ''}</div>`, leaveBtn = '<button class="link" id="lv">Leave the league</button>';
    const wire = () => on('#lv', () => { if (!confirm('Leave the league? Other singers will stop seeing you. Your points stay.')) return; S.league = 0; mine(); sync(); go('league'); toast('You have left the league.'); });
    if (!acct || !S.league) {
      put(note('Join the weekly league.', 'Up to 25 singers, one table, and it starts afresh every Monday. The others will see your first name, your drawn face and your points. They never see your scores or hear your recordings.', `<button class="btn" id="jn" style="margin-top:12px;background:var(--sun)!important;color:var(--ink)!important">${acct ? 'Count me in' : 'Sign in to join'}</button>`), 1);
      return on('#jn', async () => { if (!acct) return go('account/league'); const b = $('#jn'); b.disabled = true; S.league = 1; mine(); await sync(); if (screen === 'league') go('league'); });
    }
    put('<p class="hand mute" style="font-size:21px">Getting the table…</p>');
    (async () => {
      if (dirty) await sync(); const j = await api('league', { key: acct.key });
      const crown = j.last && j.last.length ? `<p class="sm mute" style="margin-top:14px">Last week: ${j.last.map((x, i) => `${i + 1}. ${esc(x.n)}, ${x.p}`).join('  ')}</p>` : '';
      if (!j.list) { const more = j.open - j.count; put(note('You are in.', j.in ? `The table opens when ${j.open} singers have joined. ${more === 1 ? '1 more to go' : more + ' more to go'}, so invite somebody you sing with.` : 'Your place is being saved. Open this page again in a minute.') + leaveBtn, 1); return wire(); }
      const l = j.list.map(x => x.me ? { ...x, p: Math.max(x.p, Math.min(weekPts(), x.p + 150)) } : x).sort((a, b) => b.p - a.p), me = l.findIndex(x => x.me), up = l[me - 1];
      put(`<h3>This week's league</h3><p class="sm mute" style="margin:2px 0 8px">${me === 0 ? (l[0].p ? 'You are leading. Somebody is coming for you.' : 'Nobody has scored yet. Go first.') : `${up.p - l[me].p ? `${up.p - l[me].p} more point${up.p - l[me].p > 1 ? 's' : ''} and you catch ${esc(up.n)}.` : `You are level with ${esc(up.n)}.`}`}</p>${l.map((x, i) => `<div class="lr${x.me ? ' me' : ''}"><b class="hand">${i + 1}</b><img src="art/av_${State.FACES.includes(x.f) ? x.f : 'chioma'}.webp" alt="" width="44" height="44"><span class="grow">${esc(x.n)}${x.me ? ' <span class="sm">(you)</span>' : ''}</span><b class="hand">${x.p}</b></div>`).join('')}${crown}${leaveBtn}`); wire();
    })().catch(e => { put(note('The table did not load.', saying(e))); });
  }
};
const exName = id => { if (id === 'free') return 'Your own song'; if (Lab.name(id)) return Lab.name(id); if (window.singName && singName(id)) return singName(id); const h = hymnOf(id); return h ? `${h.h.title}, ${PARTS[h.p]}` : (Voice.EX.find(e => e.id === id) || rhythmOf(id) || { title: 'Practice' }).title; };
const dated = d => d === day() ? 'Today' : new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.slice(0, 4) === day().slice(0, 4) ? {} : { year: 'numeric' }) });
/* the first 5 minutes: 1 clear thing to do next, in order. It goes away when all 3 are done, or after 3 lessons.
   Since 5.0 (Joshua, 30 December 2026) only 3 things that get a singer singing come first. Saving online, the reminder and the check-up wait until after the first win (nextUp) */
function firstSteps() {
  if (stats().done > 2 || appraised(1)) return null; const i = cur(), first = i === undefined ? 0 : i, mine1 = MyList.has(first);
  const l = [['Find your range', 'So every exercise fits your voice. 1 minute.', !!S.range, 'range'], [mine1 ? 'First on your list: ' + MyList.title(first) : 'Pass your first lesson', 'A few minutes, then 3 questions.', stats().done > 0, 'lesson/' + first], ['Sing your first exercise', 'Hold 1 note and see your score.', S.takes.length > 0, 'sing/hold']];
  return l.every(x => x[2]) ? null : l;
}
/* after the first win, 1 small thing at a time: keep the progress, a reminder, then the check-up */
function nextUp() {
  if (!stats().done && !S.takes.length) return ''; if (!acct) return row('account', 'Keep it safe', 'Save your progress online', 'So you never lose it. It also opens the mentor.', 'card');
  if (!(acct.push || S.alarm === S.time)) return row('remind', 'Never forget', 'Set your daily reminder', 'One message a day, at your lesson time.', 'card');
  return ckDone() ? '' : row('checkup', 'When you are ready', 'Take the vocal check-up', 'Find what is holding your voice back. 5 minutes.', 'card');
}
const stepsCard = l => { const at = l.findIndex(x => !x[2]); return `<div class="box card"><p class="hand" style="font-size:22px;color:var(--rust)">Start here, ${l.filter(x => x[2]).length} of ${l.length} done</p>${l.map(([h, s, ok, to], i) => i === at ? `<div class="box sun" style="margin:8px 0;padding:14px 16px"><b class="th">${h}</b><p class="sm" style="margin:3px 0 10px">${s}</p><button class="btn" data-go="${to}">Do it now ${ARROW}</button></div>` : `<div class="row" style="min-height:42px${ok ? '' : ';color:var(--mute)'}"><span style="width:28px;flex-shrink:0">${(ok ? DONE : LATER).replace('<svg', '<svg width="28" height="28"')}</span><span>${h}</span></div>`).join('')}</div>`; };
/* room on Learn for the Singing lessons section, which lives in singing.js: it only has to define Singing.entry(), returning the HTML of its card. Nothing shows until it does */
const singingEntry = () => { const h = typeof Singing !== 'undefined' && Singing.entry ? Singing.entry() : ''; return h ? `<div id="singing" style="margin-top:16px">${h}</div>` : ''; };   /* empty while the section is hidden */
/* after the first steps: 3 things a day, in order. A singer can tap any of them; the first one not done is the big one. During a 14-day plan, the plan takes the place of the exercise */
const gotToday = () => Object.keys(S.lessons).some(k => S.lessons[k].passed && day(new Date(S.lessons[k].passed)) === day());
function todaySteps() {
  const i = cur(), lv = level(), t = day(), l = [{ h: 'Warm up', s: 'About 4 minutes. Your voice will thank you.', ok: warmToday(), to: 'warm', b: 'Start' }];
  const got = gotToday();
  if (i === undefined) { if (!appraised(lv)) { const w = apWait(lv); l.push(w ? { h: LEVELS[lv].name + ' appraisal', s: 'Try again ' + w, wait: 1, to: 'appraise/' + lv } : { h: LEVELS[lv].name + ' appraisal', s: '3 exercises and 10 questions. No help.', to: 'appraise/' + lv, b: 'Take the appraisal' }); } }
  else if (got) l.push({ h: "Today's lesson", s: `Next: ${MyList.title(i)}. Want more today? Pick a section`, ok: 1, to: 'learn' });   /* 1 lesson a day is suggested, even when another section has one open */
  else if (isOpen(i)) l.push({ h: `${called(i)}: ${MyList.title(i)}`, s: `${MyList.has(i) ? 'From your list' : LEVELS[lv].name + ' level'}. ${L(i).mins || 3} min, then a 3-question test`, to: 'lesson/' + i, b: 'Start lesson', img: 'book', or: other() });
  else l.push({ h: 'Your next lesson', s: `${called(i)}: ${MyList.title(i)}. ${when(i)}`, wait: 1, to: 'learn' });
  const w = planNow(); if (w && !S.plan.e) l.push(w.test ? { h: 'Take your re-test', s: 'Did the 14 days work? Find out now.', to: 'retest', b: 'Start' } : { h: `Your plan, day ${w.n} of 14`, s: w.doneToday ? 'Done for today' : esc(w.stage.h), ok: w.doneToday, to: 'plan', b: 'Open it' });
  else { const nx = nextEx(), c = Coach.note(S); l.push(S.range ? { h: 'Sing', s: `${nx.title}. 1 minute.${c.id && c.id !== 'none' && !c.need ? ' Your coach noticed: ' + esc(c.h) : ''}`, ok: S.takes.some(k => k.d === t), to: 'sing/' + nx.id, b: 'Sing it', img: 'mic' } : { h: 'Find your range', s: 'So every exercise fits your voice. 1 minute.', to: 'range', b: 'Do it now' }); }
  return l;
}
function todayCard() {
  const l = todaySteps(), n = l.filter(x => !x.wait), at = l.findIndex(x => !x.ok && !x.wait), d = n.filter(x => x.ok).length, small = x => `<button class="row" data-go="${x.to}" style="width:100%;min-height:52px${x.ok ? '' : ';color:var(--mute)'}"><span style="width:28px;flex-shrink:0">${(x.ok ? DONE : x.wait ? LOCK : LATER).replace('<svg', '<svg width="28" height="28"')}</span><span class="grow">${x.h}${x.wait || x.ok && ['plan', 'learn'].includes(x.to) ? `<br><span class="sm mute">${x.s}</span>` : ''}</span></button>`;
  return `<div class="box card"><p class="hand" style="font-size:22px;color:var(--rust)">${at < 0 ? 'That is today done. Well done!' : `Today, ${d} of ${n.length} done`}</p>${l.map((x, i) => i === at ? `<div class="box sun" style="margin:8px 0;padding:14px 16px"><div class="row" style="align-items:flex-start"><span class="grow"><h2 style="font-size:23px">${x.h}</h2><p class="sm" style="margin:5px 0 12px">${x.s}</p></span>${x.img ? `<img src="art/${x.img}.webp" alt="" style="width:${x.img === 'mic' ? 58 : 78}px;flex-shrink:0">` : ''}</div><button class="btn" data-go="${x.to}">${x.b} ${ARROW}</button>${x.or === undefined ? '' : `<button class="link" id="or" data-go="lesson/${x.or}" style="white-space:normal;color:var(--ink);text-decoration:underline">Or ${sec(x.or).name}: ${esc(L(x.or).title)}</button>`}</div>` : small(x)).join('')}</div>${at < 0 ? `<p class="mute" style="font-size:15px">Come back tomorrow, or do a little extra:</p>${ckDone() ? chalCard() : checkCard()}` : ''}`;
}
/* play buttons: the sound is loaded before the tap, because an iPhone only plays sound straight after one */
const PLAY = '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M5 2.5l12 7.5-12 7.500z"/></svg>'.replace('7.500', '7.5'), PAUSE = '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>';
let playing = null;
function players(list) {
  const urls = {}, au = new Audio(); list.forEach(k => { urls[k.t] = URL.createObjectURL(new Blob([k.buf], { type: k.type })); });
  const face = () => view.querySelectorAll('[data-p]').forEach(b => { const me = b.dataset.p === playing; b.innerHTML = me ? PAUSE : PLAY; b.setAttribute('aria-pressed', me); });
  const halt = () => { au.pause(); playing = null; face(); }; au.onended = halt; au.onerror = () => { if (playing) { halt(); toast('This recording would not play.'); } };
  view.querySelectorAll('[data-p]').forEach(b => on(b, () => { const t = b.dataset.p; if (playing === t) return halt(); au.pause(); playing = t; au.src = urls[t]; au.play().catch(() => { if (playing === t) { halt(); toast('This recording would not play.'); } }); face(); }));
  leave = () => { au.onerror = null; au.pause(); playing = null; Object.values(urls).forEach(u => URL.revokeObjectURL(u)); }; face(); return halt;
}
const playBtn = (t, n) => `<button class="play" data-p="${t}" aria-label="Play ${esc(n)}">${PLAY}</button>`;
/* the coach's note, as a card. It opens the full note */
const coachCard = () => { const n = Coach.note(S); return n.need ? '' : `<button class="box mint coach" data-go="coach"><img src="art/av_chioma.webp" alt="" width="58" height="58"><span class="grow"><span class="hand" style="font-size:20px">Your coach noticed</span><br><b>${esc(n.h)}</b></span>${ic('<path d="M9 5l7 7-7 7"/>', 20, 2.4)}</button>`; };
/* ---- levels, reading lessons and appraisals ---- */
const GRADES = ['', 'Pass', 'Merit', 'Distinction'], WAIT = 2 * 864e5;
const exOpen = e => own() || e.lv <= level() || S.best[e.id] !== undefined;   /* an exercise already sung stays open */
const exList = (q, nx) => `<h3 class="sh" style="margin:${q > 1 ? 14 : 0}px 0 0">${LEVELS[q].name}</h3>${q > level() && !own() ? `<p class="sm mute">Opens after the ${LEVELS[q - 1].name} appraisal.</p>` : ''}${Voice.EX.filter(e => e.lv === q && exOpen(e)).map(e => `<button class="opt" data-go="sing/${e.id}" ${e === nx ? 'style="background:var(--sun)!important"' : ''}><span><b style="font:800 20px/1.2 var(--serif)">${e.title}</b><br><span class="sm">${e === weakEx() ? `Last time you got ${S.takes.filter(t => t.x === e.id).pop().s}. Get it to 60.` : e.sub}</span></span><span class="hand" style="font-size:24px;text-align:right;white-space:nowrap">${S.best[e.id] !== undefined ? 'Best ' + S.best[e.id] : e === nx ? 'Next' : ''}</span></button>`).join('')}`;
const lessonEnd = (i, l) => `<h3 style="margin:22px 0 10px">Hold on to this</h3><div class="stack" style="gap:8px">${l.points.map(p => `<p class="li">${esc(p)}</p>`).join('')}</div>
    <div class="box pink" style="margin-top:18px"><b class="hand" style="font-weight:400;font-size:22px">When you sing</b><p>${esc(l.sing)}</p></div><div class="box card" style="margin-top:12px"><b class="hand" style="font-weight:400;font-size:22px">Try it today</b><p>${esc(l.home)}</p></div>
    <button class="btn line" data-go="ask/${i}" style="margin-top:20px">Ask the mentor</button><button class="btn" data-go="test/${i}" style="margin-top:10px">Take the test ${ARROW}</button>`;
/* a list inside the notes is a chord, played softer so it does not distort */
const playNotes = a => Voice.play(a.flatMap((m, j) => [].concat(m).map((q, _, c) => ({ m: q, at: j * .8, len: c.length > 1 ? 1.5 : .76, v: c.length > 1 ? 1.15 / c.length : 1 }))));
function read(i, l) {
  let snd = null; leave = () => { snd && snd.stop(); const v = $('video'); if (v) v.pause(); };
  show(`${back(MyList.home1(i, 'learn/' + sec(i).id))}<p class="hand" style="font-size:21px;color:var(--rust)">${LEVELS[lvl(i)].name}, ${called(i).toLowerCase()}</p><h1 style="font-size:32px;margin-bottom:14px">${esc(l.title)}</h1>${l.video ? `<video controls playsinline preload="none" poster="video/${l.video}.webp" src="video/${l.video}.mp4" style="margin-bottom:18px"></video>` : ''}<div class="stack" style="gap:16px;font-size:17px;line-height:1.5">${l.body.map(([t, p, b], j) => `<div><p>${esc(t)}</p>${p ? `<button class="btn line" data-h="${j}" style="margin-top:10px">${ic('<path d="M4 9v6h4l6 5V4L8 9zM18 8c2 2 2 6 0 8"/>', 24).replace('<svg', '<svg style="color:inherit"')}${esc(b)}</button>` : ''}</div>`).join('')}</div>${lessonEnd(i, l)}`, { bare: true });
  view.querySelectorAll('[data-h]').forEach(b => on(b, () => { if (snd) snd.stop(); snd = playNotes(l.body[+b.dataset.h][1]); })); MyList.video(i);
}
/* what comes after lesson i is passed */
function after(i) {
  if (MyList.has(i)) return MyList.after(i);
  if (lvl(i) < level()) return ''; const c = cur(), z = sec(i), k = z.les.find(q => lvl(q) === lvl(i) && !passed(q));
  const u = z.les.find(q => lvl(q) > lvl(i)), v = LEVELS[lvl(i)].name, up = u === undefined ? '' : `${called(u)}, ${esc(L(u).title)}, opens after the ${v} appraisal. `;   /* the next one waits for the next level */
  if (c === undefined) return `That was the last ${v} lesson. ${up}The appraisal is open.`;
  if (k === undefined) return `That was the last ${v} lesson in ${z.name}. ${up}The other sections still have some for you.`;
  return isOpen(k) ? `${called(k)} is open now: ${esc(L(k).title)}.` : `${called(k)}, ${esc(L(k).title)}, opens tomorrow at ${clock(S.time)}.`;
}
/* Beginner can be taken on day 1 by somebody who already sings well */
const apOpen = n => own() || n <= level() && (n === 1 || count(n) === LEVELS[n].path.length);
const apWait = n => { if (own()) return ''; const f = (disk.get('.apfail') || {})[n], o = f && new Date(f + WAIT); return o && now() < o ? (day(o) === day() ? 'later today' : day(o) === day(plus(now(), 1)) ? 'tomorrow' : 'on ' + o.toLocaleDateString('en-GB', { weekday: 'long' })) + ' at ' + clock(String(o.getHours()).padStart(2, '0') + ':' + String(o.getMinutes()).padStart(2, '0')) : ''; };
const apCard = n => { const w = apWait(n); return `<div class="box sun"><p class="hand" style="font-size:20px">${w ? 'Try again ' + w : 'Ready now'}</p><h2 style="font-size:24px">${LEVELS[n].name} appraisal</h2><p class="sm" style="margin:6px 0 12px">3 exercises and 10 questions. No help.</p><button class="btn" data-go="appraise/${n}">${w ? 'What to work on' : 'Take the appraisal'} ${ARROW}</button></div>`; };
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const apNew = n => ({ n, ex: mix(Voice.EX.filter(e => e.lv === n && e.id !== 'hold' && !e.noap).map(e => e.id)).slice(0, 3), got: [[], [], []], at: 0, q: mix(LEVELS[n].path.flatMap(k => [0, 1, 2].map(j => [k, j]))).slice(0, 10), i: 0, right: 0, miss: [], end: 0 });
/* the mark is the average of the 3 best tries; the questions decide only whether it stands */
function apMark(ap) { const sung = ap.got.map(g => Math.max(0, ...g)), avg = Math.round(sung.reduce((a, b) => a + b, 0) / 3); return { sung, avg, g: avg < 60 || ap.right < 7 ? 0 : avg >= 87 ? 3 : avg >= 75 ? 2 : 1 }; }
function apNext() {
  const ap = disk.get('.ap'), keep = () => disk.set('.ap', ap); if (leave) { const f = leave; leave = null; f(); } screen = 'appraising';
  if (ap.at < 3) {
    const id = ap.ex[ap.at], k = ap.got[ap.at].length; screen = 'sing';
    return Screens.sing(id, { label: `Exercise ${ap.at + 1} of 3, try ${k + 1} of 2`, done: (r, blob) => {
      screen = 'appraising'; if (!r.ok) { show(`<h1 style="font-size:34px;margin-top:6vh">We could not hear enough singing.</h1><p class="mute" style="margin:12px 0 22px">That try does not count. Find a quieter place and hold the phone about a hand's length from your mouth.</p><button class="btn" id="n">Try again ${ARROW}</button>`, { bare: true }); return on('#n', apNext); }
      ap.got[ap.at].push(r.score); const t = keepTake(id, r); if (blob && blob.size) Takes.add({ t, x: id, s: r.score, d: day() }, blob).catch(() => { }); earn(0);
      const two = ap.got[ap.at].length > 1, move = () => { ap.at++; keep(); apNext(); }; keep();
      show(`<div style="text-align:center;padding-top:8vh"><p class="hand" style="font-size:22px;color:var(--rust)">${exName(id)}, try ${two ? 2 : 1}</p><p class="big" style="margin:8px 0">${r.score}</p><p class="mute" style="max-width:310px;margin:0 auto 24px">${esc(r.verdict)}</p>${two ? '' : `<button class="btn" id="ag">Use my second try ${ARROW}</button>`}<button class="${two ? 'btn' : 'link'}" id="mv">${two ? `Your best was ${Math.max(...ap.got[ap.at])}. Next` : 'Keep this score and move on'}</button></div>`, { bare: true }); on('#ag', apNext); on('#mv', move);
    } });
  }
  if (ap.i >= 10) {
    ap.end = Date.now(); keep(); const { g } = apMark(ap), was = appraised(ap.n), f = disk.get('.apfail') || {};
    if (g) { S.lessons[900 + ap.n] = { passed: was ? was.passed : Date.now(), score: Math.max(was ? was.score : 0, g) }; delete f[ap.n]; save(); if (!was) earn(50); } else f[ap.n] = Date.now();
    disk.set('.apfail', f); return go('apresult/' + ap.n);
  }
  const [k, j] = ap.q[ap.i], q = L(k).test[j], opts = mix(q.a.map((t, x) => ({ t, ok: !x }))); let snd = null; leave = () => snd && snd.stop();
  show(`${back('learn')}<div class="bar" role="img" aria-label="Question ${ap.i + 1} of 10"><i style="width:${(ap.i + 1) * 10}%"></i></div><p class="hand mute" style="font-size:20px;margin:16px 0 4px">Question ${ap.i + 1} of 10</p><h1 style="font-size:30px;line-height:1.14;margin-bottom:20px">${esc(q.q)}</h1>${q.play ? '<button class="btn line" id="hear" style="margin-bottom:14px">Play the notes</button>' : ''}<div class="stack" style="gap:10px">${opts.map((o, x) => `<button class="opt" data-o="${x}">${esc(o.t)}</button>`).join('')}</div>`, { bare: true });
  on('#hear', () => { if (snd) snd.stop(); snd = playNotes(q.play); });
  view.querySelectorAll('.opt').forEach(b => on(b, () => { view.querySelectorAll('.opt').forEach(x => { x.disabled = true; }); const ok = opts[+b.dataset.o].ok; if (ok) ap.right++; else ap.miss.push(k); mind(k, j, ok); ap.i++; keep(); apNext(); }));
}
/* ---- weak topics come back ---- */
/* missed questions due today, as [lesson, place in its test]. One from a lesson not reached yet waits until it has been taught */
const due = () => State.due(S, day()).map(i => i.split('.').map(Number)).filter(([k, j]) => L(k) && L(k).test[j] && (passed(k) || lvl(k) < level()));
function mind(k, j, right) { const was = JSON.stringify(S.miss); State.answered(S, k + '.' + j, right, day(), Date.now()); if (JSON.stringify(S.miss) !== was) save(); }
/* an exercise left under 60 in both of its last 2 takes, on an earlier day. The one waiting longest comes first */
function weakEx() { const last = {}; S.takes.forEach(t => { (last[t.x] = last[t.x] || []).push(t); }); return Voice.EX.filter(e => last[e.id] && exOpen(e)).map(e => ({ e, l: last[e.id].slice(-2) })).filter(o => o.l.every(t => t.s < 60) && o.l[o.l.length - 1].d < day()).sort((a, b) => a.l[a.l.length - 1].t - b.l[b.l.length - 1].t).map(o => o.e)[0]; }
const againCard = () => { const n = due().length; return n ? `<button class="box card row" data-go="again" style="width:100%"><span class="grow"><span class="hand" style="font-size:20px;color:var(--rust)">Back again</span><br><b>${n > 1 ? n + ' questions you missed' : 'A question you missed'}</b><br><span class="sm">Can you get ${n > 1 ? 'them' : 'it'} right this time?</span></span>${ic('<path d="M9 5l7 7-7 7"/>', 20, 2.4)}</button>` : ''; };
/* one question on the screen, marked as soon as it is answered */
function question(i, j, o, answered, next) {
  const q = L(i).test[j], opts = mix(q.a.map((t, x) => ({ t, ok: !x }))); let snd = null; leave = () => snd && snd.stop();
  show(`${back(o.to)}<div class="bar" role="img" aria-label="${o.label}"><i style="width:${o.at * 100}%"></i></div><p class="hand mute" style="font-size:20px;margin:16px 0 4px${o.before ? ';color:var(--rust)' : ''}">${o.label}</p><h1 style="font-size:31px;line-height:1.12;margin-bottom:20px">${esc(q.q)}</h1>${q.play ? `<button class="btn line" id="hear" style="margin-bottom:14px">${ic('<path d="M4 9v6h4l6 5V4L8 9zM18 8c2 2 2 6 0 8"/>', 26).replace('<svg', '<svg style="color:inherit"')}Play the notes</button>` : ''}<div class="stack" style="gap:10px">${opts.map((p, x) => `<button class="opt" data-o="${x}">${esc(p.t)}</button>`).join('')}</div><div id="why" style="margin-top:18px">${o.before && o.to !== 'today' ? '<p class="sm mute">You missed this one before. It does not count towards this test.</p>' : ''}</div>`, { bare: true });
  on('#hear', () => { if (snd) snd.stop(); snd = playNotes(q.play); });
  view.querySelectorAll('.opt').forEach(b => on(b, () => {
    const p = opts[+b.dataset.o]; mind(i, j, p.ok); answered(p.ok);
    view.querySelectorAll('.opt').forEach((x, y) => { x.disabled = true; if (opts[y].ok) { x.classList.add('right'); x.insertAdjacentHTML('beforeend', `<span style="width:24px;flex-shrink:0">${TICK}</span>`); } else if (x === b) x.classList.add('wrong'); });
    const m = S.miss[i + '.' + j], back1 = !p.ok ? 'You will see this question again on another day.' : o.before && m ? (m.n > 2 ? 'That is 3 times now. You know this one.' : `It comes back in ${m.n === 1 ? 3 : 7} days, to be sure.`) : '';
    $('#why').innerHTML = `<p class="hand" style="font-size:26px;color:${p.ok ? 'var(--teal)' : 'var(--rust)'}">${p.ok ? 'Correct!' : 'Not that one.'}</p><p style="margin:2px 0 ${back1 ? 6 : 16}px">${esc(q.why)}</p>${back1 ? `<p class="sm mute" style="margin-bottom:16px">${back1}</p>` : ''}<button class="btn" id="nx">${o.next} ${ARROW}</button>${o.before && !p.ok ? `<button class="link" data-go="lesson/${i}">Go back to ${esc(L(i).title)}</button>` : ''}`;
    on('#nx', next); $('#nx').scrollIntoView({ block: 'end', behavior: 'smooth' });
  }));
}
/* the next exercise: what the coach is working on, else one left weak on an earlier day, else the first not yet scored 70, else the lowest best score */
function nextEx() { const n = Coach.note(S); if (n.id && n.id !== 'none') return Voice.EX.find(e => e.id === n.ex); const w = weakEx(); if (w) return w; const l = Voice.EX.filter(e => e.lv === level()); return l.find(e => (S.best[e.id] || 0) < 70) || l.sort((a, b) => S.best[a.id] - S.best[b.id])[0]; }
function noMic(e) {
  leave = null; Voice.close(); const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
  show(`${back('practise')}<h1 style="font-size:34px">${denied ? 'The microphone is switched off.' : 'We could not find a microphone.'}</h1><p class="mute" style="margin:12px 0 22px">${denied ? (isIOS ? 'Close MusicMentor completely, open it again and tap Allow when it asks. If it does not ask, open the iPhone Settings app, tap Apps, tap Safari, tap Microphone and choose Ask or Allow.' : 'Allow the microphone for this site in your browser settings, then try again.') : 'Check that no other app or call is using it, then try again.'}</p><button class="btn" data-go="practise">Try again ${ARROW}</button>${screen === 'range' ? '<button class="link" data-go="piano/range">Find my range on the piano instead</button>' : ''}`, { bare: true });
}

function keepTake(id, r) {
  S.best[id] = Math.max(S.best[id] || 0, r.score); const t = Date.now(); S.takes.push({ t, d: day(), x: id, s: r.score, p: ['pitch', 'steady', 'breath', 'timing'].map(k => r.parts[k] === null ? -1 : r.parts[k]), ...(r.notes.length ? { c: r.notes.map(n => n.c === null ? Coach.NONE : Math.round(Math.max(-2400, Math.min(2400, n.c)))) } : {}) }); if (S.takes.length > 300) S.takes.shift(); save(); return t;
}
/* o: { again, back, next: [screen, words] } for things that are not one of the exercises in Voice.EX */
function result(id, r, blob, pic, o = {}) {
  screen = 'result'; const again = o.again || (id === 'free' ? 'free' : 'sing/' + id), bk = o.back || (home === 'today' ? 'today' : 'practise');
  if (!r.ok) { show(`${back(bk)}<h1 style="font-size:34px;margin-top:10px">We could not hear enough singing.</h1><div class="stack" style="margin:16px 0 24px;gap:10px"><p class="li">Move away from noise, fans and generators.</p><p class="li">Hold the phone about a hand's length from your mouth.</p><p class="li">Sing on "ah" all the way through.</p></div><button class="btn" data-go="${again}">Try again ${ARROW}</button>`, { bare: true }); return; }
  const prev = S.best[id], better = prev !== undefined && r.score > prev, n = S.takes.filter(t => t.d === day()).length; let pts = 0;
  if (n < 5) { earn(5); pts += 5; } if (better) { earn(15); pts += 15; }
  const tid = keepTake(id, r);
  const lab = v => v >= 90 ? 'Excellent' : v >= 75 ? 'Good' : v >= 55 ? 'Fair' : v >= 30 ? 'Weak' : 'Poor', col = v => v >= 75 ? 'mint' : v >= 55 ? 'sun' : 'pink', p = r.parts;
  const head = r.score >= 90 ? ['That was clean.', 'Now do it again.'] : r.score >= 75 ? ['Good take.', 'Fix one thing.'] : r.score >= 55 ? ['Some of it is working.', 'Not all of it.'] : r.score >= 30 ? ['Not there yet.', 'Be patient with it.'] : ['This was out of tune.', 'Slow down and listen first.'];
  const bars = r.notes.length > 1 ? `<div class="box card" style="padding:14px 16px"><h3>Note by note</h3><p class="sm mute" style="margin:2px 0 8px">Middle is in tune. Left is flat, right is sharp.</p>${r.notes.map(n => `<div class="nb"><b>${Voice.solfa(n.s)}</b><span class="tr">${n.c === null ? '' : `<i class="l${n.level}" style="left:${50 + Math.max(-46, Math.min(46, n.c / 150 * 46))}%"></i>`}</span><span class="sm">${n.say}</span></div>`).join('')}</div>` : '';
  const url = blob && blob.size ? URL.createObjectURL(blob) : null;
  if (url) Takes.add({ t: tid, x: id, s: r.score, d: day() }, blob).then(() => 'Saved on this phone. You can hear it again under Progress.', () => 'This phone could not keep the recording, so listen before you leave this page.').then(m => { const e = $('#kept'); if (e) e.textContent = m; }); leave = () => { url && URL.revokeObjectURL(url); };
  const third = p.timing === null ? ['Breath', p.breath] : ['Timing', p.timing];
  show(`<div class="score"><div style="padding-bottom:18px" class="grow">${back(bk)}<p class="big pop" style="transform-origin:left">${r.score}</p><p class="sm" style="margin-top:6px">out of 100${better ? `, up ${r.score - prev} on your best` : prev !== undefined ? `. Your best is ${S.best[id]}` : ''}</p></div><img src="art/chioma_sing.webp" alt=""></div>
  <div class="stack" style="padding-top:16px;gap:14px"><div><h2 style="font-size:30px">${head[0]}</h2><p class="hand" style="font-size:25px;color:var(--orange);line-height:1.1;margin-top:2px">${head[1]}${pts ? ` <span style="color:var(--teal);white-space:nowrap">+${pts} points</span>` : ''}</p></div>
  <div class="three">${r.total > 1 && p.pitch < 55 ? `<div class="pink"><span class="sm">Pitch</span><b>${lab(p.pitch)}</b></div><div class="pink"><span class="sm">In tune</span><b>${r.hits} of ${r.total}</b></div><div class="pink"><span class="sm">Average miss</span><b style="font-size:21px">${r.avg >= 85 ? (r.avg / 100).toFixed(1).replace('.0', '') + (r.avg < 105 ? ' semitone' : ' semitones') : r.avg >= 60 ? 'Over half' : 'Under half'}</b></div>` : `<div class="${col(p.pitch)}"><span class="sm">${r.free ? 'Clean notes' : 'Pitch'}</span><b>${lab(p.pitch)}</b></div><div class="${col(p.steady)}"><span class="sm">Steady</span><b>${lab(p.steady)}</b></div><div class="${col(third[1])}"><span class="sm">${third[0]}</span><b>${lab(third[1])}</b></div>`}</div>
  ${url ? `<audio controls src="${url}" style="width:100%;height:44px" aria-label="Your recording"></audio>` : ''}
  ${pic ? '<div class="box card" style="padding:12px 10px 10px"><canvas id="rv" height="190"></canvas><p class="sm mute" style="padding:4px 6px 0">Your voice against the notes</p></div>' : ''}<p style="font-size:17px;line-height:1.45">${esc(r.verdict)}</p>${bars}${r.vib ? `<p class="sm">${esc(r.vib)}</p>` : ''}${r.good ? `<div class="pt">${TICK}<p>${esc(r.good)}</p></div>` : ''}${r.fix ? `<div class="pt">${BANG}<p>At <b>${r.fix.when}</b>: ${esc(r.fix.text)}</p></div>` : ''}
  <div class="box sun"><p class="hand" style="font-size:23px">Your drill</p><p style="margin:2px 0 12px">${esc(r.drill)}</p><button class="btn" data-go="${r.easier ? 'sing/' + r.easier : again}">${r.easier ? 'Start with ' + exName(r.easier) : 'Sing it again'} ${ARROW}</button>${r.easier ? `<button class="link" data-go="${again}" style="color:var(--ink)">Sing this one again</button>` : ''}</div>
  <div id="tonebox"></div>${url ? Lab.listenBtn() : ''}
  ${planCard() && !o.next ? planCard() : id === 'free' || o.next || Coach.note(S).id === 'none' ? '' : coachCard()}
  ${o.next ? `<button class="btn line" data-go="${o.next[0]}">${o.next[1]}</button>${S.plan && !S.plan.e ? '<button class="link" data-go="plan">Back to my plan</button>' : ''}` : `<button class="link" data-go="${nextEx().id === id || id === 'free' ? 'practise' : 'sing/' + nextEx().id}">${nextEx().id === id || id === 'free' ? 'Choose another exercise' : 'Next: ' + nextEx().title}</button>${home === 'today' ? '<button class="btn line" data-go="today">Back to Today</button>' : ''}`}<p class="sm mute" style="text-align:center">${url ? '<span id="kept">Saving your recording…</span>' : ''}</p></div>`, { bare: true });
  if (url) { Lab.wireListen(blob, `${exName(id)}: scored ${r.score} out of 100. ${r.verdict}`); Lab.toneBox(blob, $('#tonebox')); }
  Fun.win(r.score);
}

/* ---- live graphs ---- */
function fit(cv) { const h = +cv.getAttribute('height'), w = cv.clientWidth || 320, r = Math.min(devicePixelRatio || 1, 3); cv.style.height = h + 'px'; cv.width = w * r; cv.height = h * r; const c = cv.getContext('2d'); c.scale(r, r); c.lineCap = c.lineJoin = 'round'; return [c, w, h]; }
/* o.IN: cents that count as in tune. o.flat: names and lengths only, no heights, for singers who read sol-fa. o.mute: no live line */
function graph(cv, tl, len, o = {}) {
  const [c, w, h] = fit(cv), lo = Math.min(...tl.map(n => n.m)) - 2.5, hi = Math.max(...tl.map(n => n.m)) + 2.5, L = 10, IN = o.IN || 50, tag = s => s < 0 ? Voice.SOLFA[((s % 12) + 12) % 12] + ',' : Voice.solfa(s), Y = m => o.flat ? h / 2 + 8 : y(m), x = t => L + t / len * (w - L * 2), y = m => h - 12 - (m - lo) / (hi - lo) * (h - 24), th = Math.min(18, (h - 24) / (hi - lo) * .95);
  return (pts, t) => {
    c.clearRect(0, 0, w, h); c.lineWidth = 1.2; c.strokeStyle = '#DDD0B8'; if (!o.flat) for (let m = Math.ceil(lo); m <= hi; m++) { c.beginPath(); c.moveTo(4, y(m)); c.lineTo(w - 4, y(m)); if ((m - tl[0].m + 24) % 12 in { 0: 1, 4: 1, 7: 1 }) c.stroke(); }
    for (const [i, n] of tl.entries()) { c.strokeStyle = '#EBA72C'; c.lineWidth = th; c.beginPath(); c.moveTo(x(n.at) + th / 2, Y(n.m)); c.lineTo(Math.max(x(n.at) + th / 2 + 1, x(n.at + n.len) - th / 2 - 2), Y(n.m)); c.stroke(); c.fillStyle = '#1B1712'; c.font = '17px Gochi, cursive'; c.textAlign = 'center'; c.fillText(tag(n.s), x(n.at + n.len / 2), Y(n.m) + ((o.flat || tl.length > 9) && i % 2 ? th / 2 + 18 : -th / 2 - 5)); }
    c.lineWidth = 4; let last = null; const oct = Voice.octave(pts, tl);
    if (!o.mute) for (const p of pts) { if (!p.f || p.t > len) { last = null; continue; } const n = tl.find(q => p.t < q.at + q.len) || tl[tl.length - 1], dev = (Voice.midi(p.f) - n.m - oct) * 100, q = { x: x(p.t), y: y(Math.max(lo + .3, Math.min(hi - .3, n.m + dev / 100))), dev }; if (last && Math.abs(last.y - q.y) < 40) { c.strokeStyle = Math.abs(dev) > IN ? '#AE3F10' : '#1F7A73'; c.beginPath(); c.moveTo(last.x, last.y); c.lineTo(q.x, q.y); c.stroke(); } last = q; }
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

/* ---- the screens in extras.js, and the lock on paid levels ---- */
Object.assign(Screens, MoreScreens, TrainScreens, PianoScreens, OwnerScreens, ListScreens, NoteScreens, FullScreens, LabScreens);
for (const [n, lv] of [['lesson', k => lvl(+k)], ['test', k => lvl(+k)], ['appraise', k => +k], ['sing', k => (Voice.EX.find(e => e.id === k) || {}).lv]]) { const f = Screens[n]; Screens[n] = function (a, o) { return shutOut(lv(a)) ? go('access') : f.call(this, a, o); }; }

/* ---- start ---- */
document.addEventListener('visibilitychange', () => { if (document.hidden && ['swell', 'onset', 'myriff', 'mysong', 'siren', 'vowels', 'diction', 'side', 'hello'].includes(screen)) go(screen === 'hello' ? 'hello' : 'lab'); else if (document.hidden && ['sing', 'free', 'range', 'camera', 'track', 'beat', 'warm', 'tonotes1'].includes(screen)) go(screen === 'tonotes1' ? 'tonotes' : quitTo || afterRange || (screen === 'warm' ? 'warm' : screen === 'beat' ? 'rhythm' : 'practise')); else if (!document.hidden) { if (['today', 'learn'].includes(screen)) go(here()); if (acct) sync(); } else if (dirty) sync(); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist && S.name) navigator.storage.persist();
/* arriving from the old address with progress in the link */
const inbound = (() => { const m = location.hash.match(/^#move=(.+)$/); if (!m) return ''; try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } })();
let arrived = false;
if (inbound) {
  const seen = disk.get('.from');
  const n = String(seen) === mark(inbound) ? null : readCode(inbound);
  if (n && takeIn(n)) { arrived = true; disk.set('.from', mark(inbound)); }
  /* on an iPhone the link keeps the code, so the new Home Screen icon opens with the progress inside it */
  if (!isIOS || installed()) history.replaceState(null, '', location.pathname);
}
useFreezes();
const pend = disk.get('.pend');   /* the app may restart while the singer is reading the code in their mail */
const wantTo = new URLSearchParams(location.search).get('paid') ? 'paid' : /^#(tonotes|tune\/\d+)$/.test(location.hash) ? location.hash.slice(1) : /^#(book|shop)$/.test(location.hash) ? location.hash.slice(1) : ''; if (wantTo) history.replaceState(null, '', location.pathname);
go(arrived ? 'arrived' : wantTo ? wantTo : !acct && pend && Date.now() - pend.t < 9e5 ? 'account' : S.name ? MyList.ask() ? 'choose' : 'today' : 'welcome');
if (!['account', 'paid', 'choose'].includes(screen) && !(ASK && !S.path) && !own() && !Owner.link()) Guide.start();   /* the "Watch this first" pop-up, in guide.js */
if (!arrived) checkMoved();
note(); if (acct) { sync(); checkPush(); } getShop(); setTimeout(setVoices, 400); Owner.start(); setTimeout(() => Full.resume(), 800);
