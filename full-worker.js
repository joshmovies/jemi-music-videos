/* The heavy work of full.js, away from the screen, so the rest of the app can be used at the same time.
   In: { L, R, pieces }. Every finished piece is put away in this phone's storage (musicmentor-split), so a song that was stopped carries on from there. Out: { step, say }, then { pieces } from the first helper and { done } from the second, or { bad } */
'use strict';
importScripts('voice.js', 'scribe.js', 'split-core.js');
const LIB = new URL('lib/split/', self.location.href).href, post = (m, t) => self.postMessage(m, t || []);
const db = new Promise((ok, no) => { const r = indexedDB.open('musicmentor-split', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const box = async (mode, f) => { const d = await db; return new Promise((ok, no) => { const tx = d.transaction('a', mode), q = f(tx.objectStore('a')); tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error); }); };
async function get(f, say) { const r = await fetch(LIB + f); if (!r.ok) throw new Error('load'); const all = +r.headers.get('content-length') || 0; if (!r.body) return new Uint8Array(await r.arrayBuffer()); const rd = r.body.getReader(), l = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; l.push(value); n += value.length; if (all && say) post({ load: Math.min(1, n / all) }); } const o = new Uint8Array(n); let p = 0; for (const c of l) { o.set(c, p); p += c.length; } return o; }
self.onmessage = async e => {
  const { L, R, pieces } = e.data, t0 = Date.now(), n = L.length;   /* L, R: Int16Array */
  try {
    const ort = await import(LIB + 'ort.wasm.min.mjs').catch(() => { throw new Error('load'); }); ort.env.wasm.wasmPaths = LIB; ort.env.logLevel = 'error'; ort.env.wasm.numThreads = 1; const open = b => ort.InferenceSession.create(b, { executionProviders: ['wasm'] }), key1 = q => box('readonly', b => b.getKey('m' + q)).catch(() => null);
    if (!pieces) {   /* first helper: finds the voice. It stops after that, which gives its memory back to the phone */
      let s = null; const run = async x => { if (!s) s = await open(await get('voice.onnx', 1).catch(() => { throw new Error('load'); })); const r = await s.run({ x: new ort.Tensor('float32', x, [2, 1, 512, 1024]) }); return r.y.data; };
      const P = await Split.quick(run, L, R, { have: key1, keep: (q, m) => box('readwrite', b => b.put(m, 'm' + q)), tick: q => post({ step: q * .6 }) }); return post({ pieces: P, L, R, ms: Date.now() - t0 }, [L.buffer, R.buffer]);
    }
    post({ say: 'chords', step: .6 }); let x = Split.half(L, R); const c = await open(await get('btc_majmin.onnx').catch(() => { throw new Error('load'); })), ch = await Split.chords(async (f, P) => (await c.run({ feature: new ort.Tensor('float32', f, [P, 108, 144]) })).logits.data, x, q => post({ step: .6 + q * .1 })); await c.release(); x = null;
    post({ say: 'sound', step: .7 }); const [vl, vr] = await Split.apply(L, R, pieces, q => box('readonly', b => b.get('m' + q)), q => post({ step: .7 + q * .12 }));
    post({ say: 'notes', step: .82 }); const v = await Scribe.run([vl, vr], Split.SR, q => post({ step: .82 + q * .1 })), lead = v.notes, few = lead.length < 5, key = few ? ch.length ? Split.home(ch[0].r, ch) : 0 : v.key.sure ? v.key.t : Split.home(v.key.t, ch); if (!few && key !== v.key.t) Scribe.retune(lead, key);
    /* the bass is lower than the listener can hear, so it is read twice as fast, an octave up, then put back */
    const B = await Scribe.run([Split.low(Split.half(L, R), Split.SR / 2)], Split.SR, q => post({ step: .92 + q * .06 })), bass = B.notes.map(n => ({ m: n.m - 12, at: +(n.at * 2).toFixed(2), len: +(n.len * 2).toFixed(2) }));
    const parts = { lead: few ? [] : lead, above: few ? [] : Split.part(lead, ch, key, 1), below: few ? [] : Split.part(lead, ch, key, -1), bass };
    post({ done: 1, few, key, sure: v.key.sure || key !== v.key.t ? 1 : 0, alt: [...new Set([key, v.key.t, ...v.key.alt])].slice(0, 3), parts, chords: ch, small: Split.wav(vl, vr, true), voice: Split.wav(vl, vr), band: Split.wav(L, R), ms: Date.now() - t0, dur: n / Split.SR });
  } catch (x) { post({ bad: x && x.message === 'load' ? 'load' : 'run', why: String(x && x.message || x).slice(0, 200) }); }
};
