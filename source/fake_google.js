/* A small stand-in for Google's services, so the backend can be tested without touching the real sheet. */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
module.exports = function make() {
  const props = {}, cache = {}, mail = [], pushes = [], books = {}; let clock = 0, quota = 100, pushCode = 201;
  const sb = a => [...a].map(x => x > 127 ? x - 256 : x);
  class Sheet {
    constructor(n) { this.n = n; this.d = []; }
    getLastRow() { return this.d.length; } getMaxRows() { return 1000; }
    getRange(r, c, h = 1, w = 1) { const s = this, me = { setNumberFormat: () => me, setFontWeight: () => me, setWrapStrategy: () => me,
      getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => (s.d[r - 1 + i] || [])[c - 1 + j] ?? '')), getValue: () => me.getValues()[0][0],
      setValues: v => { if (v.length !== h || v.some(x => x.length !== w)) throw new Error('size'); v.forEach((x, i) => { while (s.d.length < r + i) s.d.push([]); x.forEach((y, j) => { if (String(y).length > 50000) throw new Error('cell'); s.d[r - 1 + i][c - 1 + j] = y; }); }); return me; }, setValue: v => me.setValues([[v]]), clearContent: () => me.setValues(Array.from({ length: h }, () => Array(w).fill(''))) }; return me; }
    appendRow(r) { this.d.push([...r]); } deleteRow(r) { this.d.splice(r - 1, 1); } setFrozenRows() { } setColumnWidth() { }
  }
  class Book { constructor(id) { this.id = id; this.s = [new Sheet('Sheet1')]; } getId() { return this.id; } getUrl() { return 'fake://' + this.id; } getSheetByName(n) { return this.s.find(x => x.n === n) || null; } insertSheet(n) { const s = new Sheet(n); this.s.push(s); return s; } deleteSheet(s) { this.s = this.s.filter(x => x !== s); } }
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(Date.now() + clock); } static now() { return Date.now() + clock; } }
  const realNow = Date.now.bind(Date); D.now = () => realNow() + clock;
  const ctx = { console: { log() { }, warn() { }, error: m => (api.errors.push(String(m))) }, Date: D, JSON, Math, BigInt,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, setProperties: o => Object.assign(props, o), getKeys: () => Object.keys(props), deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] && cache[k].x > D.now() ? cache[k].v : null, put: (k, v, s) => { if (k.length > 250) throw new Error('key'); cache[k] = { v, x: D.now() + s * 1000 }; }, remove: k => { delete cache[k]; }, removeAll: l => l.forEach(k => { delete cache[k]; }) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() { } }) },
    SpreadsheetApp: { create: n => books[n] = new Book(n), openById: id => books[id], flush() { }, WrapStrategy: {} },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() { } }) }) }) },
    MailApp: { getRemainingDailyQuota: () => quota, sendEmail: m => { mail.push(m); quota--; } },
    ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => t }) },
    UrlFetchApp: { fetch: (u, o) => api.ai(u, o), fetchAll: r => r.map(q => { pushes.push(q); return { getResponseCode: () => pushCode }; }) },
    Utilities: { DigestAlgorithm: {}, computeDigest: (_, b) => sb(crypto.createHash('sha256').update(Buffer.from(b)).digest()), newBlob: (s, t, n) => ({ text: s, type: t, name: n, getBytes: () => sb(Buffer.from(s)) }), base64EncodeWebSafe: b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), getUuid: () => crypto.randomUUID(),
      formatDate: (d, z, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); } } };
  vm.createContext(ctx); const R = path.join(__dirname, '..');
  vm.runInContext(fs.readFileSync(R + '/state.js', 'utf8') + '\n' + fs.readFileSync(R + '/coach.js', 'utf8') + '\n' + fs.readFileSync(R + '/backend/Code.gs', 'utf8') + '\n' + fs.readFileSync(R + '/backend/More.gs', 'utf8') + '\nthis.X={setup,remind,jwt_,EC,sound_};', ctx);
  const api = { ai: () => ({ getResponseCode: () => 503 }), props, cache, mail, pushes, books, errors: [], post: o => JSON.parse(ctx.doPost({ postData: { contents: typeof o === 'string' ? o : JSON.stringify(o) } })), skip: ms => { clock += ms; }, now: () => D.now(), quota: q => { quota = q; }, pushCode: c => { pushCode = c; }, X: ctx.X, sheet: n => books[Object.keys(books)[0]].getSheetByName(n).d };
  ctx.X.setup(); return api;
};
