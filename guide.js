/* "Watch this first": the pop-up that covers the app the moment it opens, with an 80-second video that shows how to use it.
   Joshua (25 Dec 2026): it must interrupt everybody, straight away. So it opens for every singer, new or not, each time the app opens, until they have watched it to the end.
   Since 4.4 the opening page (mylist.js) comes before it, as he asked on 27 Dec 2026: a new singer first says how they want to learn, then the video plays.
   Closing it early does not count. After that it stays in Settings, under Help. It keeps off 2 pages only: typing a sign-in code, and coming back from paying. ON = false switches it off.
   The video is made by guide.py in ai-sales-video-kit (lessons/GUIDE); a changed video needs a new name, because phones keep the old one */
const Guide = (() => {
  const ON = true, KEY1 = '.guide', V = 'video/guide-2';
  let box = null, last = null, seen = false;
  const on1 = () => ON || location.hash === '#guide';
  function close(to) {
    if (!box) return; const v = box.querySelector('video'); v.pause(); v.removeAttribute('src'); v.load(); box.remove(); box = null; document.getElementById('app').inert = false;
    if (seen) disk.set(KEY1, 1); if (location.hash === '#guide') history.replaceState(null, '', location.pathname);
    if (to) go(to); else if (last && last.isConnected) last.focus();
  }
  function open() {
    if (box) return; seen = false; last = document.activeElement;
    /* in Safari on an iPhone the singer goes back to the first page, which says to add the app to the Home Screen before anything else */
    const fresh1 = !S.name, safari = isIOS && !installed(), next = fresh1 && !safari ? 'setup' : '';
    box = document.createElement('div'); box.className = 'gd'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'gdh');
    box.innerHTML = `<div class="gd-in"><div class="row between"><h2 id="gdh" tabindex="-1">Watch this first</h2><button class="gd-x" aria-label="Close">${ic('<path d="M6 6l12 12M18 6L6 18"/>', 26, 2.6)}</button></div>
      <p class="mute gd-s">In 80 seconds, you'll know how to use the app.</p>
      <div class="gd-v"><video playsinline preload="none" poster="${V}.webp" src="${V}.mp4"></video><button class="gd-p" aria-label="Play the video"><svg width="44" height="44" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg></button></div>
      <p class="sm mute gd-e" role="alert" hidden>The video needs data to load. You can carry on without it: open Today and do what's in the yellow box.</p>
      <button class="btn gd-go">${fresh1 ? "Let's sing" : 'Carry on'} ${ARROW}</button></div>`;
    document.body.appendChild(box); document.getElementById('app').inert = true;
    const v = box.querySelector('video'), p = box.querySelector('.gd-p'), b = box.querySelector('.gd-go');
    const play = () => { box.classList.add('on'); p.hidden = true; v.play().catch(() => { if (!v.error) { p.hidden = false; } }); };
    p.addEventListener('click', play); v.addEventListener('click', () => { if (v.paused) return play(); v.pause(); p.hidden = false; });   /* no player bar, because it hides the captions: a tap on the video stops it, another carries on */
    v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime > v.duration * .9) { seen = true; disk.set(KEY1, 1); } });
    v.addEventListener('ended', () => { seen = true; disk.set(KEY1, 1); b.classList.add('pop', 'gd-now'); b.focus(); p.hidden = false; p.setAttribute('aria-label', 'Play the video again'); });
    v.addEventListener('error', () => { if (!box) return; p.hidden = true; box.querySelector('.gd-e').hidden = false; });
    b.addEventListener('click', () => close(next)); box.querySelector('.gd-x').addEventListener('click', () => close());
    box.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }); box.querySelector('#gdh').focus({ preventScroll: true });
  }
  /* called once, when the app opens */
  const start = () => { if (location.hash === '#guide' || (ON && !disk.get(KEY1))) open(); };
  document.addEventListener('click', e => { if (e.target.closest('[data-guide]')) open(); });
  addEventListener('hashchange', () => { if (location.hash === '#guide') open(); });
  return { open, start, get shown() { return on1(); } };
})();
