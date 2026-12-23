/* MusicMentor backend. Runs in Joshua's Google Apps Script. paste.gs is state.js, coach.js and this file: run build.sh, then paste it in.
   First time: run setup(). Update: Deploy > Manage deployments > Edit > New version (never a new deployment). */
const COLS = ['Email', 'Name', 'Lessons passed', 'Points this week', 'Points in all', 'Streak', 'Best score', 'Last sang', 'Reminder time', 'Time zone', 'Joined', 'Last seen', 'Progress data (do not edit)', 'In the league'];
const DATA = 13, WIDE = COLS.length, P = PropertiesService.getScriptProperties();
const TABS = { Singers: COLS, 'Sign-ins': ['Key', 'Email', 'Since', 'Last used'], Phones: ['Address', 'Email', 'Since', 'Last reminder', 'Failures'], Winners: ['Week starting', 'League', 'Place', 'Name', 'Email', 'Points'] };
const APP = 'https://joshmovies.github.io/jemi-music-videos/';
const DAILY_CODES = 40, KEEP_MAIL = 30, GROUP = 25, OPEN = 3, DAY_CAP = 150, AI_DAY = 60;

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
    const raw = e && e.postData && e.postData.contents || ''; if (!raw || raw.length > 900000) stop_('bad');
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
      if (!all) P.getKeys().filter(x => /^d\d{4}-/.test(x) && x.slice(0, 11) !== day).forEach(x => P.deleteProperty(x));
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
  /* this week's table for the singer's league, and last week's top 3 */
  league: q => {
    const me = hash_(who_(q)).slice(0, 12), all = board_(), i = all.findIndex(x => x.id === me), g = i < 0 ? 0 : Math.floor(i / GROUP), last = JSON.parse(P.getProperty('LAST') || '{}');
    if (i < 0 || all.length < OPEN) return { in: i >= 0, count: all.length, open: OPEN };
    const list = all.slice(g * GROUP, (g + 1) * GROUP).sort((a, b) => b.p - a.p || a.n.localeCompare(b.n)).map(x => ({ n: x.n, f: x.f, p: x.p, ...(x.id === me ? { me: 1 } : {}) }));
    return { in: true, count: all.length, open: OPEN, list, last: (last.top || {})[g] || [] };
  },
  /* puts the coach's note in warmer words. The facts come from the saved takes, never from the request, and no name is sent */
  coach: q => {
    const m = who_(q), key = P.getProperty('GEMINI'), c = CacheService.getScriptCache(); if (!key) return {};
    const sh = tab_('Singers'), r = row_(sh, m); if (!r) return {};
    const f = Coach.note(State.clean(JSON.parse(sh.getRange(r, DATA).getValue() || '{}'))); if (!f.id || f.id === 'none') return {};
    const k = 'a' + hash_(m + f.h + f.why), hit = c.get(k); if (hit) return { id: f.id, why: f.why, text: hit };
    const day = 'd' + today_('UTC') + 'ai', n = +(P.getProperty(day) || 0), mine = 'b' + hash_(m), used = +(c.get(mine) || 0); if (n >= AI_DAY || used >= 3) return {};
    P.setProperty(day, String(n + 1)); c.put(mine, String(used + 1), 21600);
    const text = ai_(key, f); if (!text) return {}; c.put(k, text, 21600); return { id: f.id, why: f.why, text };
  },
  out: q => { who_(q); return locked_(() => { const sh = tab_('Sign-ins'), h = hash_(q.key), r = row_(sh, h); if (r) sh.deleteRow(r); CacheService.getScriptCache().remove('k' + h); return {}; }); },
  /* removes everything with the singer's email on it, except the record of a payment. A session still to come is cancelled and Joshua is told */
  erase: q => { const m = who_(q); return locked_(() => { const lost = gone_(m); for (const [n, col] of [['Singers', 0], ['Sign-ins', 1], ['Phones', 1], ['Winners', 4], ['Bookings', 4], ['Waiting list', 3], ['Access', 0], ['Challenge', 1]]) { const sh = tab_(n); if (!sh) continue; const r = rows_(sh, col + 1); for (let i = r.length - 1; i >= 0; i--) if (r[i][col] === m) { if (n === 'Sign-ins') CacheService.getScriptCache().remove('k' + r[i][0]); sh.deleteRow(i + 2); } } CacheService.getScriptCache().removeAll(['board', 'proof']); lost.forEach(tell_); return {}; }); }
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
  const sh = tab_('Singers'), r = row_(sh, m), old = r ? sh.getRange(r, 1, 1, WIDE).getValues()[0] : null, z = tz_(zone);
  let had = null; if (old && old[DATA - 1]) had = JSON.parse(old[DATA - 1]);   /* unreadable data stops here, so it is never overwritten */
  const s = had ? State.merge(had, state) : State.clean(state), t = State.stats(s, today_(z)), json = JSON.stringify(s); if (json.length > 49000) stop_('big');
  const line = [m, s.name, String(t.done), String(t.week), String(t.total), String(t.streak), String(t.best), t.last, s.time, z, old ? String(old[10]) : stamp_(), stamp_(), json, s.league ? 'yes' : ''];
  if (String(old ? old[WIDE - 1] : '') !== line[WIDE - 1]) CacheService.getScriptCache().remove('board');
  if (r) sh.getRange(r, 1, 1, WIDE).setValues([line]); else put_(sh, line);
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

/* ---- the weekly league: singers who chose to join, by points earned since Monday ---- */
const joined_ = () => { const sh = tab_('Singers'), n = sh.getLastRow() - 1; return n < 1 ? [] : sh.getRange(2, 1, n, WIDE).getValues().filter(r => r[WIDE - 1] === 'yes' && r[DATA - 1]).map(r => { try { return { m: String(r[0]), s: State.clean(JSON.parse(r[DATA - 1])) }; } catch (e) { return null; } }).filter(Boolean); };
const points_ = (s, from, to) => { const g = State.days(s); return Object.keys(g).filter(d => d >= from && d < to).reduce((k, d) => k + Math.min(g[d], DAY_CAP), 0); };
function board_() {
  const c = CacheService.getScriptCache(), hit = c.get('board'); if (hit) return JSON.parse(hit);
  const w = State.monday(today_('Africa/Lagos')), l = joined_().map(x => ({ id: hash_(x.m).slice(0, 12), n: x.s.name, f: x.s.face, p: points_(x.s, w, State.shift(w, 8)) })), j = JSON.stringify(l);
  if (j.length < 90000) c.put('board', j, 60); return l;
}
/* Monday from 6am: writes last week's top 3 of each league into the Winners tab */
function closeWeek_() {
  const w = State.monday(today_('Africa/Lagos')), was = P.getProperty('WEEK'); if (was === w || (was && +Utilities.formatDate(new Date(), 'Africa/Lagos', 'HH') < 6)) return;
  if (was) locked_(() => {
    if (P.getProperty('WEEK') === w) return; const from = State.shift(w, -7), all = joined_().map(x => ({ m: x.m, n: x.s.name, f: x.s.face, p: points_(x.s, from, w) })), top = {};
    if (all.length >= OPEN) for (let g = 0; g * GROUP < all.length; g++) { top[g] = all.slice(g * GROUP, (g + 1) * GROUP).filter(x => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 3); top[g].forEach((x, i) => put_(tab_('Winners'), [from, String(g + 1), String(i + 1), x.n, x.m, String(x.p)])); top[g] = top[g].map(x => ({ n: x.n, f: x.f, p: x.p })); }
    P.setProperty('LAST', JSON.stringify({ week: from, top }));
    P.setProperty('WEEK', w);
  }); else P.setProperty('WEEK', w);
}

/* ---- Gemini: only rewords what the coach's note already says ---- */
function ai_(key, f) {
  const ask = 'You are a blunt, warm singing coach in Nigeria writing to one singer. Reword the finding below in 2 or 3 short plain sentences, 55 words at most. British English. Say what keeps happening and why it matters when they sing. Do not add facts, numbers, exercises, praise, greetings or names. Do not use dashes or the word journey.\n\nFinding: ' + f.h + ' ' + f.why;
  for (const model of ['gemini-flash-lite-latest', 'gemini-flash-latest']) {
    try {
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key }, payload: JSON.stringify({ contents: [{ parts: [{ text: ask }] }], generationConfig: { temperature: 0.7, maxOutputTokens: 1200 } }) });
      if (r.getResponseCode() !== 200) { console.warn(model + ' ' + r.getResponseCode()); continue; }
      const p = ((JSON.parse(r.getContentText()).candidates || [])[0] || {}).content, t = (p && p.parts || []).filter(x => !x.thought).map(x => x.text || '').join('').replace(/[*_#`"]/g, '').replace(/\s+/g, ' ').trim();
      if (sound_(t, f)) return t; console.warn(model + ' reply not used');
    } catch (e) { console.warn(model + ' ' + e.message); }
  }
  return '';
}
/* a reply is used only if it is short, clean and brings in no number that was not in the finding */
const sound_ = (t, f) => { const known = (f.h + ' ' + f.why).match(/\d+/g) || [], w = t.split(' ').length; return w >= 8 && w <= 75 && !/[<>{}\u2013\u2014]|https?:/.test(t) && (t.match(/\d+/g) || []).every(n => known.includes(n)); };

/* ---- reminders: every 5 minutes, to singers whose time has come and who have not sung today ---- */
function remind() {
  try { closeWeek_(); } catch (e) { console.error(e && e.stack || e); }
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
