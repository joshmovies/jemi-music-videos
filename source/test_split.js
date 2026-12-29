/* the quick splitter: what it gives back must add up to the song, and the voice must be the voice. usage: node source/test_split.js <onnxruntime-web folder> <voice.wav> <band.wav> */
const S = require('../split-core.js'), fs = require('fs'), { execSync } = require('child_process'), ort = require(process.argv[2]); ort.env.wasm.numThreads = 1;
const wav = f => { const b = execSync(`ffmpeg -v error -i "${f}" -ac 2 -ar 44100 -t 30 -f f32le -`, { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
(async () => {
  const v = wav(process.argv[3]), b = wav(process.argv[4]), n = Math.min(v.length, b.length) >> 1, L = new Int16Array(n), R = new Int16Array(n), e = x => { let s = 0; for (let i = 0; i < 2 * n; i++) s += x[i] ** 2; return s; }, g = Math.sqrt(e(b) / e(v)), V = new Float32Array(n), K = [];
  for (let i = 0; i < n; i++) { V[i] = .35 * g * v[2 * i] * 32767; L[i] = V[i] + .35 * b[2 * i] * 32767; R[i] = .35 * (g * v[2 * i + 1] + b[2 * i + 1]) * 32767; } const L0 = L.slice(), s = await ort.InferenceSession.create(new Uint8Array(fs.readFileSync(__dirname + '/../lib/split/voice.onnx')));
  const P = await S.quick(async x => (await s.run({ x: new ort.Tensor('float32', x, [2, 1, 512, 1024]) })).y.data, L, R, { have: q => K[q], keep: (q, m) => { K[q] = m; } }), [vl] = await S.apply(L, R, P, q => K[q]); let a = 0, z = 0, off = 0; for (let i = 0; i < n; i++) { a += V[i] ** 2; z += (V[i] - vl[i]) ** 2; off = Math.max(off, Math.abs(vl[i] + L[i] - L0[i])); }
  const db = 10 * Math.log10(a / z); console.log(`voice ${db.toFixed(1)} dB clean, voice + band is off the song by at most ${off} of 32768`); if (db < 11 || off > 2) { console.log('FAILED'); process.exit(1); } console.log('ALL GOOD');
})();
