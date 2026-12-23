const make = require('./fake_google.js'), State = require('../state.js'), crypto = require('crypto');
let bad = 0; const ok = (n, c, x) => { console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x ?? ''); if (!c) bad++; };
const g = make(), today = new Date(g.now() + 36e5).toISOString().slice(0, 10), code = () => g.mail[g.mail.length - 1].body.match(/\d{6}/)[0];
const mk = o => ({ ...State.fresh(), name: 'Ada', upd: 5, ...o });
// signature
const { X } = g, t = X.jwt_('https://web.push.apple.com'), [h, p, s] = t.split('.'), pub = Buffer.from(g.props.VAPID_PUB, 'base64url');
const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
ok('reminder signature accepted by a standard checker', crypto.verify('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
let all = true; for (let i = 0; i < 40; i++) { const m = crypto.randomBytes(20), d = BigInt('0x' + g.props.VAPID), sig = X.EC.sign(BigInt('0x' + crypto.createHash('sha256').update(m).digest('hex')), d); all = all && crypto.verify('sha256', m, { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig)); } ok('40 more signatures', all);
// sign in
ok('bad email refused', g.post({ a: 'code', email: 'x@y' }).why === 'email'); ok('junk refused', g.post('{{').why === 'bad' && g.post({ a: 'constructor' }).why === 'bad' && g.post({ a: '__proto__' }).why === 'bad');
ok('no key refused', ['sync', 'phone', 'erase', 'test', 'out', 'noPhone'].every(a => g.post({ a, key: 'f'.repeat(80), address: 'https://web.push.apple.com/a' }).why === 'signin'));
ok('code sent', g.post({ a: 'code', email: ' Ada@Example.com ' }).ok && g.mail[0].to === 'ada@example.com');
const c1 = code(), wrong = c1 === '000000' ? '111111' : '000000'; ok('wrong code', g.post({ a: 'verify', email: 'ada@example.com', code: wrong }).why === 'wrong');
const A = mk({ lessons: { 0: { passed: 1000, score: 3 } }, pts: { aaa: { [today]: 30 } }, takes: [{ t: 10, d: today, x: 'hold', s: 60 }], best: { hold: 60 } });
const v = g.post({ a: 'verify', email: 'ada@example.com', code: c1, state: A, tz: 'Africa/Lagos' }); ok('right code signs in', v.ok && v.key.length === 80, v); ok('code works once', g.post({ a: 'verify', email: 'ada@example.com', code: c1 }).why === 'old');
ok('sheet row readable', g.sheet('Singers')[1].slice(0, 7).join() === `ada@example.com,Ada,1,30,30,1,60`, g.sheet('Singers')[1]); ok('no raw key in sheet', !JSON.stringify(g.sheet('Sign-ins')).includes(v.key));
// second phone
g.post({ a: 'code', email: 'ada@example.com' }); const B = mk({ upd: 9, name: 'Ada B', lessons: { 0: { passed: 900, score: 2 }, 1: { passed: 2000, score: 2 } }, pts: { bbb: { [today]: 15 } }, takes: [{ t: 11, d: today, x: 'hold', s: 80 }], best: { hold: 80 } });
const w = g.post({ a: 'verify', email: 'ada@example.com', code: code(), state: B, tz: 'Africa/Lagos' }); ok('2 phones joined: 45 points, 2 lessons, 2 takes, best 80, newest name', State.stats(w.state, today).total === 45 && w.state.lessons[1] && w.state.lessons[0].score === 3 && w.state.takes.length === 2 && w.state.best.hold === 80 && w.state.name === 'Ada B', w.state);
const y = g.post({ a: 'sync', key: v.key, state: A, tz: 'Africa/Lagos' }); ok('first phone gets it all, nothing doubled', State.stats(y.state, today).total === 45); ok('an empty phone cannot wipe it', State.stats(g.post({ a: 'sync', key: v.key, state: {}, tz: 'x' }).state, today).total === 45);
ok('merge is the same either way round', JSON.stringify(State.stats(State.merge(A, B), today)) === JSON.stringify(State.stats(State.merge(B, A), today)));
const evil = State.clean({ name: '=IMPORTXML("x")<b>', face: 'x', time: '99:99', pts: { a: { '2026-12-23': 1e9 } }, lessons: { x: 1, 3: { passed: -1 } }, best: { hold: 900 }, takes: 'no', rub: 2 }, g.now()); ok('nonsense cleaned out', evil.name === 'IMPORTXML("x")b' && !Object.keys(evil.pts).length && !Object.keys(evil.lessons).length && !Object.keys(evil.best).length, evil);
// size
const big = mk({ pts: {}, takes: [] }); for (const d of ['a', 'b', 'c']) { big.pts[d] = {}; for (let i = 0; i < 400; i++) big.pts[d][State.shift('2026-01-01', i)] = 100; } for (let i = 0; i < 300; i++) big.takes.push({ t: 1766470000000 + i, d: today, x: 'scale', s: 50 }); const z = JSON.stringify(State.clean(big)).length; ok('3 phones, 13 months, 300 takes fits a cell: ' + z, z < 49000);
// limits
for (let i = 0; i < 6; i++) g.post({ a: 'code', email: 'bo@example.com' }); ok('4 codes an hour each', g.mail.filter(m => m.to === 'bo@example.com').length === 4);
let last; for (let i = 0; i < 6; i++) last = g.post({ a: 'verify', email: 'bo@example.com', code: 'abc' }); ok('5 wrong tries ends the code', last.why === 'old' && g.post({ a: 'verify', email: 'bo@example.com', code: code() }).why === 'old');
g.quota(30); ok('stops before it eats your email allowance', g.post({ a: 'code', email: 'cy@example.com' }).why === 'full'); g.quota(100);
// reminders
const url = 'https://web.push.apple.com/abc'; ok('strange push address refused', ['https://evil.com/a', 'http://web.push.apple.com/a', 'https://web.push.apple.com.evil.com/a', 'https://evil.com/?https://web.push.apple.com/a'].every(a => g.post({ a: 'phone', key: v.key, address: a }).why === 'bad'));
ok('phone saved', g.post({ a: 'phone', key: v.key, address: url }).ok); ok('test push', g.post({ a: 'test', key: v.key, address: url }).ok && g.pushes[0].headers.Authorization.startsWith('vapid t='));
const at = m => { const d = new Date(g.now() + 36e5 + m * 6e4); return d.toISOString().slice(11, 16); }; const n0 = g.pushes.length;
const set = (m, s) => g.post({ a: 'sync', key: v.key, state: { ...s, upd: g.now(), time: at(m) }, tz: 'Africa/Lagos' });
set(0, y.state); g.X.remind(); ok('already sang today: no reminder', g.pushes.length === n0);
g.skip(26 * 36e5); set(10, y.state); g.X.remind(); ok('not before the time', g.pushes.length === n0, g.pushes.length - n0); g.skip(12 * 6e4); g.X.remind(); ok('sent on time', g.pushes.length === n0 + 1, g.sheet('Phones')); g.skip(5 * 6e4); g.X.remind(); ok('only once a day', g.pushes.length === n0 + 1);
g.skip(864e5 - 5 * 6e4); g.pushCode(410); g.X.remind(); ok('dead phone removed', g.sheet('Phones').length === 1);
ok('sign out ends the key', g.post({ a: 'out', key: w.key }).ok && g.post({ a: 'sync', key: w.key }).why === 'signin');
ok('erase removes everything', g.post({ a: 'erase', key: v.key }).ok && ['Singers', 'Sign-ins', 'Phones'].every(n => g.sheet(n).length === 1) && g.post({ a: 'sync', key: v.key }).why === 'signin');
ok('no hidden errors', !g.errors.length, g.errors); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
