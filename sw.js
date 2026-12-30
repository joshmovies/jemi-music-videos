/* Offline copy of the app. Bump V on every release. Videos always stream. */
const V = 'mm-37';
const FILES = ['./', 'app.css', 'app.js', 'state.js', 'coach.js', 'takes.js', 'voice.js', 'lessons.js', 'levels.js', 'camera.js', 'track.js', 'checkup.js', 'plan.js', 'rhythm.js', 'songs.js', 'extras.js', 'train.js', 'piano.js', 'singing.js', 'guide.js', 'owner.js', 'mylist.js', 'scribe.js', 'notes.js', 'full.js', 'vocal.js', 'lab.js', 'songToNotesService.js', 'full-worker.js', 'split-core.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'fonts/gochi.woff2', 'fonts/newsreader.woff2', 'fonts/inter.woff2', ...['hero', 'night', 'podium', 'chioma_sing', 'mic', 'book', 'ledger', 'av_chioma', 'av_david', 'av_amaka', 'av_tobi', 'av_esther', 'av_kelechi', 'av_ifeanyi', 'av_blessing'].map(n => 'art/' + n + '.webp')];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('mm-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
/* split.html may use more than 1 processor core only when it and its files carry these 2 headers. The rest of the app doesn't need them */
const alone = r => { if (!r || r.type === 'opaque' || r.status === 0) return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && u.origin === location.origin && /\/(split[\w-]*\.(html|js)|lib\/split\/.+)$/.test(u.pathname)) { const big = /\/lib\//.test(u.pathname); e.respondWith((async () => { const k = await caches.open(big ? 'lib-1' : V), c = big && await k.match(e.request, { ignoreSearch: true }); if (c) return alone(c); try { const n = await fetch(e.request.url, { cache: 'no-cache' }); if (n.ok) k.put(e.request.url, n.clone()).catch(() => { }); return alone(n); } catch (x) { return alone(await k.match(e.request.url)) || Response.error(); } })()); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin || /(\.mp4|moved\.json)$/.test(u.pathname)) return;
  /* the camera, PDF and voice files are big and never change under the same name, so they are kept from one release to the next */
  if (/\/lib\/|\/voice\/|\.ttf$/.test(u.pathname)) { e.respondWith(caches.open('lib-1').then(k => k.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(n => { if (n.ok && n.status === 200) k.put(e.request, n.clone()).catch(() => { }); return n; })))); return; }
  if (/\.(webp|png|woff2)$/.test(u.pathname)) { e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(n => { if (n.ok) { const c = n.clone(); caches.open(V).then(k => k.put(e.request, c)); } return n; }))); return; }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(n => { if (n.ok) { const c = n.clone(); caches.open(V).then(k => k.put(e.request, c)); } return n; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
});
/* a reminder arrives empty; the words come from what the app last saved on this phone */
self.addEventListener('push', e => e.waitUntil((async () => {
  let n = {}; try { n = await (await (await caches.open('note')).match('note.json')).json(); } catch (x) { }
  const y = new Date(); y.setDate(y.getDate() - 1); const yest = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0'), who = n.name ? ', ' + n.name : '';
  await self.registration.showNotification(n.streak > 1 && n.last === yest ? `Keep your ${n.streak}-day streak${who}` : `Time to sing${who}`, { body: n.title ? `${n.title} is waiting. Then sing for 1 minute.` : 'Sing for 1 minute and see your score.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'daily' });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(c => c.length ? c[0].focus() : self.clients.openWindow('./'))); });
