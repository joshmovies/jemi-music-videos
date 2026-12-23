/* One singer's progress: checking it, joining two copies of it, and totals.
   The app and the backend run this same file (see backend/build.sh), so update both together.
   Points are counted per phone and per day, so joining two phones never loses or doubles a point. */
'use strict';
const State = (() => {
  const RUB = 2, FACES = ['chioma', 'david', 'amaka', 'tobi', 'esther', 'kelechi', 'ifeanyi', 'blessing'];
  const num = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;
  const isDay = d => /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d), isEx = x => /^[a-z]{1,12}$/.test(x), isTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const newDev = () => { let s = ''; while (s.length < 6) s += Math.floor(Math.random() * 36).toString(36); return s; };
  const fresh = () => ({ name: '', face: 'chioma', time: '19:00', upd: 0, range: null, lessons: {}, takes: [], pts: {}, best: {}, rub: RUB });

  /* takes anything, gives back only what is valid */
  function clean(o, nowMs) {
    const n = fresh(), late = (nowMs || Date.now()) + 2 * 864e5; if (!o || typeof o !== 'object') return n;
    n.name = String(o.name || '').replace(/[\u0000-\u001f<>]/g, '').replace(/^[\s=+@-]+/, '').trim().slice(0, 20);
    if (FACES.includes(o.face)) n.face = o.face;
    if (isTime(o.time)) n.time = o.time;
    if (num(o.upd, 0, late)) n.upd = o.upd;
    const r = o.range; if (r && num(r.lo, 24, 96) && num(r.hi, 24, 96) && r.hi > r.lo) { n.range = { lo: r.lo, hi: r.hi }; if (r.est) n.range.est = 1; }
    for (const i of Object.keys(o.lessons || {})) { const l = o.lessons[i]; if (/^\d{1,3}$/.test(i) && l && num(l.passed, 1, late)) n.lessons[i] = { passed: l.passed, score: num(l.score, 0, 3) ? l.score : 2 }; }
    if (o.rub === RUB) {   /* scores from an older marking system are not comparable, so they are left behind */
      for (const x of Object.keys(o.best || {})) if (isEx(x) && num(o.best[x], 0, 100)) n.best[x] = o.best[x];
      for (const t of Array.isArray(o.takes) ? o.takes : []) if (t && num(t.t, 1, late) && isDay(t.d) && isEx(t.x) && num(t.s, 0, 100)) n.takes.push({ t: t.t, d: t.d, x: t.x, s: t.s });
      n.takes = tidy(n.takes);
    }
    for (const v of Object.keys(o.pts || {}).slice(0, 30)) if (/^[a-z0-9]{1,8}$/.test(v)) for (const d of Object.keys(o.pts[v] || {})) if (isDay(d) && num(o.pts[v][d], 0, 5000)) (n.pts[v] = n.pts[v] || {})[d] = Math.round(o.pts[v][d]);
    return n;
  }
  function tidy(takes) { const seen = {}; return takes.filter(t => { const k = t.t + t.x; if (seen[k]) return false; return seen[k] = true; }).sort((a, b) => a.t - b.t).slice(-300); }

  /* joins two copies: nothing earned is ever dropped; name, face, time and range come from the newer copy */
  function merge(a, b, nowMs) {
    const n = clean(a, nowMs), m = clean(b, nowMs), s = (m.upd > n.upd && m.name) || !n.name ? m : n, o = s === m ? n : m;
    const r = { ...fresh(), name: s.name, face: s.face, time: s.time, upd: Math.max(n.upd, m.upd), range: s.range || o.range };
    for (const q of [n, m]) {
      for (const i of Object.keys(q.lessons)) { const x = r.lessons[i], y = q.lessons[i]; r.lessons[i] = x ? { passed: Math.min(x.passed, y.passed), score: Math.max(x.score, y.score) } : { ...y }; }
      for (const x of Object.keys(q.best)) r.best[x] = Math.max(r.best[x] || 0, q.best[x]);
      for (const v of Object.keys(q.pts)) for (const d of Object.keys(q.pts[v])) { const p = r.pts[v] = r.pts[v] || {}; p[d] = Math.max(p[d] || 0, q.pts[v][d]); }
    }
    r.takes = tidy(n.takes.concat(m.takes)); return r;
  }

  const days = s => { const o = {}; for (const v of Object.keys(s.pts)) for (const d of Object.keys(s.pts[v])) o[d] = (o[d] || 0) + s.pts[v][d]; return o; };
  const shift = (d, k) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
  const monday = d => shift(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
  function stats(s, today) {
    const g = days(s), all = Object.keys(g).sort(), m = monday(today); let d = g[today] === undefined ? shift(today, -1) : today, streak = 0;
    while (g[d] !== undefined) { streak++; d = shift(d, -1); }
    let done = 0; while (s.lessons[done]) done++;
    return { total: all.reduce((n, k) => n + g[k], 0), week: all.filter(k => k >= m).reduce((n, k) => n + g[k], 0), streak, last: all[all.length - 1] || '', first: all[0] || '', done, best: Math.max(0, ...s.takes.map(t => t.s), ...Object.keys(s.best).map(k => s.best[k])) };
  }
  return { RUB, FACES, fresh, clean, merge, days, stats, shift, monday, newDev, isDay, isTime };
})();

/* MusicMentor backend. Runs in Joshua's Google Apps Script. paste.gs is state.js plus this file: run build.sh, then paste it in.
   First time: run setup(). Update: Deploy > Manage deployments > Edit > New version (never a new deployment). */
const COLS = ['Email', 'Name', 'Lessons passed', 'Points this week', 'Points in all', 'Streak', 'Best score', 'Last sang', 'Reminder time', 'Time zone', 'Joined', 'Last seen', 'Progress data (do not edit)'];
const DATA = COLS.length, P = PropertiesService.getScriptProperties();
const TABS = { Singers: COLS, 'Sign-ins': ['Key', 'Email', 'Since', 'Last used'], Phones: ['Address', 'Email', 'Since', 'Last reminder', 'Failures'] };
const APP = 'https://joshmovies.github.io/jemi-music-videos/';
const DAILY_CODES = 40, KEEP_MAIL = 30;

function setup() {
  let id = P.getProperty('SHEET'), ss;
  if (id) ss = SpreadsheetApp.openById(id); else { ss = SpreadsheetApp.create('MusicMentor – Singers'); P.setProperty('SHEET', ss.getId()); }
  Object.keys(TABS).forEach(n => {
    let sh = ss.getSheetByName(n); if (!sh) sh = ss.insertSheet(n);
    const h = TABS[n]; sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold'); sh.setFrozenRows(1);
    if (n === 'Singers') { sh.setColumnWidth(1, 220); sh.getRange(1, DATA, sh.getMaxRows(), 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP); }
  });
  const blank = ss.getSheetByName('Sheet1'); if (blank) ss.deleteSheet(blank);
  if (!P.getProperty('VAPID')) { const d = secret_(); P.setProperties({ VAPID: d.toString(16), VAPID_PUB: b64_(EC.pub(d)), SALT: hex_(rand_()) }); }
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'remind') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('remind').timeBased().everyMinutes(5).create();
  console.log('Ready: ' + ss.getUrl() + ' | emails left today: ' + MailApp.getRemainingDailyQuota());
}

/* ---- requests from the app ---- */
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const stop_ = code => { const e = new Error(code); e.say = code; throw e; };
function doGet() { return out_({ ok: true, app: 'MusicMentor' }); }
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents || ''; if (!raw || raw.length > 60000) stop_('bad');
    let q; try { q = JSON.parse(raw); } catch (x) { stop_('bad'); }
    if (!q || !Object.prototype.hasOwnProperty.call(ACTIONS, q.a)) stop_('bad');
    return out_({ ok: true, ...ACTIONS[q.a](q) });
  } catch (x) { if (!x.say) console.error(x && x.stack || x); return out_({ ok: false, why: x.say || 'busy' }); }
}
const ACTIONS = {
  hello: () => ({ key: P.getProperty('VAPID_PUB') }),
  /* 1. email a 6-digit code */
  code: q => {
    const m = email_(q.email), c = CacheService.getScriptCache(), k = hash_(m);
    locked_(() => {
      const n = +(c.get('n' + k) || 0), day = 'd' + today_('UTC'), all = +(P.getProperty(day) || 0);
      if (n >= 4) stop_('slow'); if (all >= DAILY_CODES || MailApp.getRemainingDailyQuota() <= KEEP_MAIL) stop_('full');
      c.put('n' + k, String(n + 1), 3600);
      if (!all) P.getKeys().filter(x => /^d\d{4}-/.test(x) && x !== day).forEach(x => P.deleteProperty(x));
      P.setProperty(day, String(all + 1));
    });
    const code = String(1e6 + Number(BigInt('0x' + hex_(rand_())) % BigInt(1000000))).slice(1);
    c.put('c' + k, JSON.stringify({ h: hash_(m + code), n: 0 }), 900);
    MailApp.sendEmail({ to: m, name: 'MusicMentor', subject: code + ' is your MusicMentor code', body: 'Your MusicMentor code is ' + code + '\n\nType it into the app to save your progress. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email.\n\nMusicMentor by JEMI' });
    return {};
  },
  /* 2. check it, join the phone's progress with what is saved online */
  verify: q => {
    const m = email_(q.email), c = CacheService.getScriptCache(), k = 'c' + hash_(m);
    return locked_(() => {
      const s = JSON.parse(c.get(k) || 'null'); if (!s) stop_('old');
      if (s.h !== hash_(m + String(q.code || '').replace(/\D/g, ''))) { if (++s.n >= 5) { c.remove(k); stop_('old'); } c.put(k, JSON.stringify(s), 900); stop_('wrong'); }
      c.remove(k); const key = hex_(rand_()) + hex_(rand_()).slice(0, 16), t = stamp_();
      put_(tab_('Sign-ins'), [hash_(key), m, t, t]);
      return { key, state: keep_(m, q.state, q.tz) };
    });
  },
  sync: q => { const m = who_(q); return locked_(() => ({ state: keep_(m, q.state, q.tz) })); },
  /* 3. this phone wants reminders */
  phone: q => {
    const m = who_(q), u = push_(q.address);
    return locked_(() => { const sh = tab_('Phones'), r = row_(sh, u); if (r) sh.getRange(r, 1, 1, 5).setValues([[u, m, stamp_(), '', '0']]); else { if (rows_(sh, 2).filter(x => x[1] === m).length >= 6) stop_('many'); put_(sh, [u, m, stamp_(), '', '0']); } return {}; });
  },
  noPhone: q => { const m = who_(q); return locked_(() => { const sh = tab_('Phones'), r = row_(sh, String(q.address || '')); if (r && sh.getRange(r, 2).getValue() === m) sh.deleteRow(r); return {}; }); },
  test: q => {
    const m = who_(q), c = CacheService.getScriptCache(), k = 't' + hash_(m), n = +(c.get(k) || 0), u = push_(q.address); if (n >= 5) stop_('slow'); c.put(k, String(n + 1), 3600);
    if (!rows_(tab_('Phones'), 2).some(x => x[0] === u && x[1] === m)) stop_('nophone');
    const code = send_([u])[0]; if (code < 200 || code > 299) { console.warn('test push ' + code); stop_('push'); } return {};
  },
  out: q => { who_(q); return locked_(() => { const sh = tab_('Sign-ins'), h = hash_(q.key), r = row_(sh, h); if (r) sh.deleteRow(r); CacheService.getScriptCache().remove('k' + h); return {}; }); },
  /* removes the singer's row, sign-ins and phones */
  erase: q => { const m = who_(q); return locked_(() => { for (const [n, col] of [['Singers', 0], ['Sign-ins', 1], ['Phones', 1]]) { const sh = tab_(n), r = rows_(sh, col + 1); for (let i = r.length - 1; i >= 0; i--) if (r[i][col] === m) { if (n === 'Sign-ins') CacheService.getScriptCache().remove('k' + r[i][0]); sh.deleteRow(i + 2); } } return {}; }); }
};

/* ---- the sheet ---- */
let book; const tab_ = n => (book = book || SpreadsheetApp.openById(P.getProperty('SHEET'))).getSheetByName(n);
const rows_ = (sh, w) => { const n = sh.getLastRow() - 1; return n > 0 ? sh.getRange(2, 1, n, w).getValues().map(r => r.map(String)) : []; };
/* plain text cells, so Google never turns 19:00 or a date into something else */
const put_ = (sh, line) => { const r = sh.getLastRow() + 1; if (r > sh.getMaxRows()) sh.insertRowsAfter(r - 1, 50); sh.getRange(r, 1, 1, line.length).setNumberFormat('@').setValues([line]); };
const row_ = (sh, key) => { const i = rows_(sh, 1).findIndex(r => r[0] === key); return i < 0 ? 0 : i + 2; };
function locked_(f) { const l = LockService.getScriptLock(); if (!l.tryLock(20000)) stop_('busy'); try { const r = f(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }
const tz_ = z => { try { Utilities.formatDate(new Date(), String(z), 'HH'); return /^[A-Za-z_+\-0-9]+(\/[A-Za-z_+\-0-9]+){0,2}$/.test(z) ? z : 'Africa/Lagos'; } catch (e) { return 'Africa/Lagos'; } };
const today_ = z => Utilities.formatDate(new Date(), z, 'yyyy-MM-dd'), stamp_ = () => Utilities.formatDate(new Date(), 'Africa/Lagos', 'yyyy-MM-dd HH:mm');
function keep_(m, state, zone) {
  const sh = tab_('Singers'), r = row_(sh, m), old = r ? sh.getRange(r, 1, 1, DATA).getValues()[0] : null, z = tz_(zone);
  let had = null; if (old && old[DATA - 1]) had = JSON.parse(old[DATA - 1]);   /* unreadable data stops here, so it is never overwritten */
  const s = had ? State.merge(had, state) : State.clean(state), t = State.stats(s, today_(z)), json = JSON.stringify(s); if (json.length > 49000) stop_('big');
  const line = [m, s.name, String(t.done), String(t.week), String(t.total), String(t.streak), String(t.best), t.last, s.time, z, old ? String(old[10]) : stamp_(), stamp_(), json];
  if (r) sh.getRange(r, 1, 1, DATA).setValues([line]); else put_(sh, line);
  return s;
}

/* ---- who is asking ---- */
const email_ = m => { m = String(m || '').trim().toLowerCase(); if (m.length > 100 || !/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(m)) stop_('email'); return m; };
function who_(q) {
  const k = String(q.key || ''); if (!/^[0-9a-f]{80}$/.test(k)) stop_('signin');
  const h = hash_(k), c = CacheService.getScriptCache(), hit = c.get('k' + h); if (hit) return hit;
  const sh = tab_('Sign-ins'), r = row_(sh, h); if (!r) stop_('signin');
  const m = String(sh.getRange(r, 2).getValue()); sh.getRange(r, 4).setValue(stamp_()); c.put('k' + h, m, 21600); return m;
}
const push_ = u => { u = String(u || ''); if (u.length > 700 || !/^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/[^\s]+$/.test(u)) stop_('bad'); return u; };

/* ---- reminders: every 5 minutes, to singers whose time has come and who have not sung today ---- */
function remind() {
  const ph = tab_('Phones'), phones = rows_(ph, 5); if (!phones.length) return;
  const who = {}; rows_(tab_('Singers'), DATA - 1).forEach(r => who[r[0]] = r);
  const due = [], now = new Date();
  phones.forEach((p, i) => {
    const s = who[p[1]]; if (!s || !State.isTime(s[8])) return;
    const [d, h, m] = Utilities.formatDate(now, tz_(s[9]), 'yyyy-MM-dd HH mm').split(' '), late = (+h * 60 + +m) - (+s[8].slice(0, 2) * 60 + +s[8].slice(3));
    if (late >= 0 && late < 45 && p[3] !== d && s[7] !== d) due.push({ u: p[0], d, bad: +p[4] || 0 });
  });
  if (!due.length) return;
  const codes = send_(due.map(x => x.u));
  locked_(() => due.forEach((x, i) => { const r = row_(ph, x.u); if (!r) return; const c = codes[i];
    if (c === 404 || c === 410) ph.deleteRow(r); else if (c >= 200 && c < 300) ph.getRange(r, 4, 1, 2).setValues([[x.d, '0']]); else { console.warn('push ' + c); ph.getRange(r, 5).setValue(String(x.bad + 1)); } }));
}
function send_(list) {
  const auth = {}; list.forEach(u => { const o = u.match(/^https:\/\/[^/]+/)[0]; auth[o] = auth[o] || jwt_(o); });
  const req = list.map(u => ({ url: u, method: 'post', muteHttpExceptions: true, headers: { TTL: '7200', Urgency: 'high', Authorization: 'vapid t=' + auth[u.match(/^https:\/\/[^/]+/)[0]] + ', k=' + P.getProperty('VAPID_PUB') } }));
  try { return UrlFetchApp.fetchAll(req).map(r => r.getResponseCode()); } catch (e) { console.error(e); return list.map(() => 0); }
}
function jwt_(aud) {
  const c = CacheService.getScriptCache(), k = 'j' + aud, hit = c.get(k); if (hit) return hit;
  const t = b64_(str_('{"typ":"JWT","alg":"ES256"}')) + '.' + b64_(str_(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 43200, sub: APP })));
  const j = t + '.' + b64_(EC.sign(BigInt('0x' + hex_(sha_(str_(t)))), BigInt('0x' + P.getProperty('VAPID')))); c.put(k, j, 21600); return j;
}

/* ---- small tools ---- */
const str_ = s => Utilities.newBlob(s).getBytes(), sha_ = b => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b);
const hex_ = b => b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('');
const b64_ = b => Utilities.base64EncodeWebSafe(b).replace(/=+$/, '');
const rand_ = () => sha_(str_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()));
const hash_ = s => hex_(sha_(str_((P.getProperty('SALT') || '') + s)));
const secret_ = () => { for (; ;) { const d = BigInt('0x' + hex_(rand_())); if (d > 0 && d < EC.n) return d; } };

/* signs reminders the way phones expect (P-256), so no paid or outside push service is needed */
const EC = (() => {
  const B = BigInt, p = B('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), n = B('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
  const G = [B('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), B('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')];
  const O = B(0), I = B(1), T = B(2), H = B(3), E = B(8), F = B(4), mod = (a, m) => { a %= m; return a < O ? a + m : a; };
  const inv = (a, m) => { let [r, s, x, y] = [mod(a, m), m, I, O]; while (r > I) { const q = s / r;[r, s, x, y] = [s - q * r, r, y - q * x, x]; } return mod(x, m); };
  const dbl = ([X, Y, Z]) => { if (!Z) return [X, Y, Z]; const d = mod(Z * Z, p), g = mod(Y * Y, p), b = mod(X * g, p), a = mod(H * (X - d) * (X + d), p), x = mod(a * a - E * b, p); return [x, mod(a * (F * b - x) - E * g * g, p), mod((Y + Z) * (Y + Z) - g - d, p)]; };
  const add = (P1, [x, y]) => { const [X, Y, Z] = P1; if (!Z) return [x, y, I]; const z2 = mod(Z * Z, p), h = mod(x * z2 - X, p), r = mod(y * z2 * Z - Y, p); if (!h) return r ? [I, I, O] : dbl(P1); const h2 = mod(h * h, p), h3 = mod(h2 * h, p), v = mod(X * h2, p), a = mod(r * r - h3 - T * v, p); return [a, mod(r * (v - a) - Y * h3, p), mod(Z * h, p)]; };
  const mul = k => { let R = [I, I, O]; for (const c of k.toString(2)) { R = dbl(R); if (c === '1') R = add(R, G); } const i = inv(R[2], p), j = mod(i * i, p); return [mod(R[0] * j, p), mod(R[1] * j * i, p)]; };
  const bytes = a => { const h = a.toString(16).padStart(64, '0'), o = []; for (let i = 0; i < 64; i += 2) { const v = parseInt(h.substr(i, 2), 16); o.push(v > 127 ? v - 256 : v); } return o; };
  return { n, pub: d => { const [x, y] = mul(d); return [4].concat(bytes(x), bytes(y)); },
    sign: (z, d) => { for (; ;) { const k = secret_(), r = mod(mul(k)[0], n), s = mod(inv(k, n) * (z + r * d), n); if (r && s) return bytes(r).concat(bytes(s)); } } };
})();
