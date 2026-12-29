/* The heavy work of split.html, away from the screen. Messages in: { L, R, gpu }. Out: { say }, { load }, { step }, { done } or { bad } */
import './split-core.js';
const S = globalThis.Split, LIB = new URL('lib/split/', self.location.href).href, post = (m, t) => self.postMessage(m, t || []);
async function get(f, a, b) {   /* with a download bar */
  const r = await fetch(LIB + f); if (!r.ok) throw new Error('load'); const all = +r.headers.get('content-length') || 0, rd = r.body && r.body.getReader(); if (!rd) return new Uint8Array(await r.arrayBuffer()); const l = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; l.push(value); n += value.length; if (all) post({ load: Math.min(1, a + (b - a) * n / all) }); } const o = new Uint8Array(n); let p = 0; for (const c of l) { o.set(c, p); p += c.length; } return o;
}
self.onmessage = async e => {
  let { L, R, gpu } = e.data, way = gpu ? 'gpu' : 'cpu';
  try {
    const ort = await import(LIB + (gpu ? 'ort.webgpu.min.mjs' : 'ort.wasm.min.mjs')); ort.env.wasm.wasmPaths = LIB; ort.env.logLevel = 'error'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
    post({ say: 'model' }); let bytes = await get('demucs.onnx', 0, 1); post({ say: 'start' });
    const s = await ort.InferenceSession.create(bytes, { executionProviders: gpu ? ['webgpu'] : ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); bytes = null; const T = (d, dims) => new ort.Tensor('float32', d, dims);
    const run = async (m, p) => { const r = await s.run({ mix: T(m, [1, 2, S.LEN]), spec: T(p, [1, 2, 2048, 168, 2]) }); return { freq: r.freq.data, time: r.time.data }; };
    post({ say: 'split', way, threads: ort.env.wasm.numThreads }); const t0 = Date.now(), o = await S.song(run, L, R, ['vocals', 'bass'], q => post({ step: q, ms: Date.now() - t0 })); await s.release();
    post({ say: 'chords' }); const x = S.half(L, R), c = await ort.InferenceSession.create(await get('btc_majmin.onnx', 0, 1), { executionProviders: ['wasm'] }), ch = await S.chords(async (f, P) => (await c.run({ feature: T(f, [P, 108, 144]) })).logits.data, x, () => new Promise(r => setTimeout(r))); await c.release();
    const [vl, vr] = o.parts.vocals, [bl, br] = o.parts.bass, bass = S.half(bl, br); for (let i = 0; i < L.length; i++) { L[i] -= vl[i]; R[i] -= vr[i]; }
    post({ done: 1, vl, vr, il: L, ir: R, bass, ch, fit: o.fit, way, ms: Date.now() - t0 }, [vl.buffer, vr.buffer, L.buffer, R.buffer, bass.buffer]);
  } catch (x) { post({ bad: x && x.message === 'load' ? 'load' : x && x.message === 'sum' ? 'sum' : 'run', why: String(x && x.message || x).slice(0, 200), way }); }
};
