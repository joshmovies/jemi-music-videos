/* Keeps recordings on this phone, by themselves. Nothing here ever goes online.
   For each exercise it keeps the first take, the best take, the last 3, and the ones sung in a check-up (pin: the first and the last 2); the rest are cleared. */
'use strict';
const Takes = (() => {
  let db = null;
  const open = () => db = db || new Promise((ok, no) => { const r = indexedDB.open('musicmentor', 1); r.onupgradeneeded = () => r.result.createObjectStore('takes', { keyPath: 't' }); r.onsuccess = () => { r.result.onclose = () => { db = null; }; ok(r.result); }; r.onerror = () => { db = null; no(r.error); }; });
  const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const tx = d.transaction('takes', mode), q = f(tx.objectStore('takes')); tx.oncomplete = () => ok(q && q.result); tx.onerror = tx.onabort = () => no(tx.error); }); };
  const all = async () => (await run('readonly', s => s.getAll())).sort((a, b) => a.t - b.t);
  /* which takes of one exercise to keep, oldest first in, with the reason */
  function pick(list) {
    const l = [...list].sort((a, b) => a.t - b.t), best = l.reduce((b, k) => !b || k.s >= b.s ? k : b, null), last = l.slice(-3), pins = l.filter(k => k.pin), stay = pins.length > 3 ? [pins[0], ...pins.slice(-2)] : pins;
    return l.filter(k => k === l[0] || k === best || last.includes(k) || stay.includes(k)).map(k => ({ ...k, first: l.length > 1 && k === l[0], best: l.length > 1 && k === best }));
  }
  async function add(k, blob) {
    const buf = await blob.arrayBuffer(); await run('readwrite', s => s.put({ ...k, type: blob.type, buf }));
    const same = (await all()).filter(o => o.x === k.x), keep = pick(same).map(o => o.t), old = same.filter(o => !keep.includes(o.t));
    if (old.length) await run('readwrite', s => { old.forEach(o => s.delete(o.t)); });
  }
  return { add, all, pick, remove: t => run('readwrite', s => s.delete(t)), clear: () => run('readwrite', s => s.clear()) };
})();
