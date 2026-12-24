/* The singing lessons: every lesson is whole, and the measures agree with real singers. Clips are voice/sl-*.mp3, turned into samples with ffmpeg. */
const S = require('../singing.js'), V = require('../voice.js'), St = require('../state.js'), { execFileSync } = require('child_process'), path = require('path'); let bad = 0;
const ok = (n, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const SR = 48000, raw = n => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(__dirname, '../voice/sl-' + n + '.mp3'), '-ar', String(SR), '-ac', '1', '-f', 'f32le', '-'], { maxBuffer: 1e8 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const cat = l => { const o = new Float32Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; l.forEach(x => { o.set(x, i); i += x.length; }); return o; }, quiet = s => new Float32Array(Math.round(s * SR));
const pts = x => { const o = []; for (let i = 0; i + 2048 < x.length; i += 800) { const p = V.pitch(x.subarray(i, i + 2048), SR); o.push({ t: i / SR, f: p.f, rms: p.rms }); } return o; };
const M = (n, x) => S.measure(S.L[n], pts(x)), D = n => ({ ...S.L[n] });
/* lessons */
const text = l => [...l.body.map(b => b[0]), ...l.points, l.sing, l.home, ...l.test.map(t => t.why)].join('\n'), sung = require('fs').readdirSync(path.join(__dirname, '../voice'));
ok('25 lessons', S.L.length === 26);
S.L.slice(1).forEach((l, i) => {
  const n = i + 1, e = []; if (l.test.length !== 3 || l.test.some(t => t.a.length !== 3 || new Set(t.a).size !== 3 || !t.why)) e.push('test'); if (l.points.length !== 3 || !l.sing || !l.home) e.push('points'); if (l.rec.q.length < 3 || l.rec.q.length > 4 || l.rec.q.some(q => q.length < 3 || q.slice(1).some(a => a.length !== 3 || ![0, 1, 2].includes(a[1]) || (a[1] !== 1 && !a[2])))) e.push('questions');
  if (text(l).length > 3400) e.push('too long for the mentor: ' + text(l).length); if (/[\u2013\u2014]/.test(JSON.stringify(l))) e.push('long dash');
  [...l.n.flatMap(x => x[2] || []), ...(l.ex.hear || [])].map(x => x[1]).concat((l.ex.plan || []).map(p => p[3]).filter(Boolean)).forEach(c => { if (!sung.includes('sl-f-' + c + '.mp3')) e.push('no clip ' + c); });
  ['a', 'b'].forEach(s => { const c = St.clean({ name: 'x', rub: St.RUB, best: { [S.id(n, s)]: 50 }, lessons: { [600 + n]: { passed: 5, score: 3 } }, miss: { [(600 + n) + '.1']: { n: 0, d: '2026-12-24', u: 5 } } }); if (!c.best[S.id(n, s)] || !c.lessons[600 + n] || !c.miss[(600 + n) + '.1']) e.push('progress would be lost'); });
  ok('lesson ' + n + ' ' + l.title, !e.length, e);
});
/* measures against real singers */
for (const w of ['f', 'm']) { const a = M(15, raw(w + '-siren')), b = M(15, raw(w + '-siren_flip')); ok(w + ' smooth siren has no flip', a.ok && a.c.jump < 1.6, a); ok(w + ' flipped siren is caught', b.ok && b.c.jump >= 1.6 && b.score < a.score, b); ok(w + ' comparing says it is gone', /gone|smaller/.test(S.compare('siren', b.c, a.c).say)); }
{ const a = M(5, raw('f-plain')); ok('a straight note is steady', a.ok && a.score >= 60 && a.fix && /stopped/.test(a.fix.text), a); }
{ const v = M(22, raw('f-vibrato_real')), s = M(22, raw('f-plain')), z = M(22, raw('m-plain')); ok('and the man', /straight tone/.test(z.say.join()) && z.score > 60, z); ok('real vibrato is counted at 5 to 7', /turned about [567]/.test(v.say.join()), v.say); ok('a straight tone is called straight', /straight tone/.test(s.say.join()), s.say); }
for (const w of ['f', 'm']) { const a = S.ring(raw(w + '-ah'), SR), b = S.ring(raw(w + '-ah_bright'), SR), c = S.compare('shine', a, b); ok(w + ' the bright ah rings more', c.d >= 1.5, [a, b]); }
{ const h = M(18, cat([quiet(.5), raw('f-hey1'), quiet(.5), raw('f-hey2'), quiet(.5), raw('f-hey3'), quiet(.5)])); ok('3 heys climbing', h.ok && h.lab[0][1] === '3' && h.lab[1][1] === '2 of 2', h); }
{ const g = raw('f-ah_balanced'), s = M(7, cat([quiet(.4), g, quiet(.5), g, quiet(.5), g, quiet(.5), g, quiet(.5), g, quiet(.4)])); ok('5 clean starts', s.ok && s.lab[0][1] === '5' && s.score >= 80, s); }
{ const u = x => { const a = new Float32Array(Math.round(SR * x.reduce((n, y) => n + y[1], 0))); let i = 0, ph = 0; for (const [m, len, drop = 0] of x) { const n = Math.round(len * SR); for (let k = 0; k < n && i < a.length; k++, i++) { if (m) { ph += 2 * Math.PI * V.hz(m - drop / 100 * k / n) / SR; a[i] = .2 * (Math.sin(ph) + .5 * Math.sin(2 * ph) + .3 * Math.sin(3 * ph)); } } } return a; };
  const up = [[0, .3], [60, .5], [62, .5], [64, 1], [0, .6], [62, .5], [60, .5], [57, 1], [0, .6], [60, .5], [64, .5], [62, 1], [0, .4]], dn = up.map(x => x[1] === 1 ? [...x, 90] : x), a = M(11, u(up)), b = M(11, u(dn)); ok('line endings that stay up', a.ok && a.lab[2][1] === '3 of 3', a); ok('line endings that drop', b.ok && b.lab[2][1] === '0 of 3' && b.score < a.score, b);
  const l = S.measure(S.L[6], pts(u(up))); ok('counts phrases and breaks', /3 phrases with 2 breaks/.test(l.say[0]), l.say); ok('silence is refused', !S.measure(S.L[1], pts(quiet(3))).ok); }
{ const m = { good: '', fix: null, score: 80 }; const L = S.L[16], a = S.appraise(L, m, [0, 0, 0, 1]); ok('pain comes before everything', a.next.by === 'stop'); ok('nothing wrong moves on', S.appraise(L, m, [0, 0, 0, 0]).next.by === 'on'); ok('the most important answer is the 1 thing', /step 2/.test(S.appraise(L, m, [1, 1, 1, 0]).next.text)); }
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
