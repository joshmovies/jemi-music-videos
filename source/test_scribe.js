/* how often the notes written down are the notes that were sung. Real singers, tunes we know. usage: node source/test_scribe.js */
const S = require('../scribe.js'), V = require('../voice.js'), H = require('../songs.js'), { execSync } = require('child_process'), fs = require('fs');
const wav = f => { const b = execSync(`ffmpeg -v error -i ${f} -ac 1 -ar 44100 -f f32le -`, { maxBuffer: 1e9, cwd: __dirname + '/..' }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
/* the fewest changes that turn one row of notes into the other: right, wrong, missed, extra */
function match(got, want) { const n = got.length, m = want.length, D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i ? j ? 0 : i : j)); for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + (got[i - 1] === want[j - 1] ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1); let i = n, j = m, ok = 0, bad = 0, miss = 0, extra = 0; while (i || j) { if (i && j && D[i][j] === D[i - 1][j - 1] + (got[i - 1] === want[j - 1] ? 0 : 1)) { got[i - 1] === want[j - 1] ? ok++ : bad++; i--; j--; } else if (i && D[i][j] === D[i - 1][j] + 1) { extra++; i--; } else { miss++; j--; } } return { ok, bad, miss, extra, all: m }; }
module.exports = { match, wav };
if (require.main === module) (async () => {
  let fail = 0; const T = [['voice/hymn-grace-1.mp3', 'grace'], ['voice/hymn-grace-2.mp3', 'grace'], ['voice/hymn-friend-1.mp3', 'friend'], ['voice/sl-f-run_slow.mp3', [9, 7, 4, 2, 0]], ['voice/sl-f-run_mid.mp3', [9, 7, 4, 2, 0]], ['voice/sl-f-run_ah.mp3', [9, 7, 4, 2, 0]]];
  for (const [f, w] of T) {
    if (!fs.existsSync(__dirname + '/../' + f)) continue; const x = wav(f), t0 = Date.now(), o = await S.run([x], 44100), l = o.notes, k = o.key, want = Array.isArray(w) ? w : H.find(h => h.id === w).parts.s.flat().filter(n => n[0] !== null).map(n => n[0]); let best = null;
    for (let d = 30; d < 90; d++) { const r = match(l.map(n => n.m - d), want); if (!best || r.ok - r.extra - r.bad > best.ok - best.extra - best.bad) best = { ...r, d }; }
    console.log(f, `${l.length} notes,`, JSON.stringify(best), 'key', V.noteName(60 + k.t), k.mode, k.sure, 'drift', o.drift, 'clear', o.clear.toFixed(2), 'true doh', V.noteName(best.d), Date.now() - t0 + 'ms', process.argv[2] ? '\n' + S.lines(l).map(a => a.map(n => V.SOLFA[((n.m - best.d) % 12 + 12) % 12] + (n.len > .5 ? '-' : '')).join(' ')).join('\n') : '');
  }
})();
