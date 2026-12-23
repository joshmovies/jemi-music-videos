/* Visual coaching. The camera picture is read on the singer's phone with MediaPipe (lib/vision) and is never saved or sent.
   Seen from the front only, so it says nothing about the belly, the ribs or how far forward the head is.
   The limits in LIM are ours, set from what a camera can measure; no study gives them. Change them after watching real singers. */
'use strict';
const Cam = (() => {
  /* rise: shoulders towards the ears, as a share of shoulder width. chin, tilt: degrees. level: slope of the shoulders in degrees. mouth: gap between the lips as a share of face height */
  const LIM = { rise: [.06, .1], chin: [10, 16], tilt: 9, level: 7, mouth: [.06, .03], seen: .5 };
  let pose = null, face = null, loading = null;
  const load = () => loading = loading || (async () => {
    const base = new URL('lib/vision/', location.href).href, V = await import(base + 'vision_bundle.mjs'), F = await V.FilesetResolver.forVisionTasks(base + 'wasm');
    pose = await V.PoseLandmarker.createFromOptions(F, { baseOptions: { modelAssetPath: base + 'pose_landmarker_lite.task', delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 });
    face = await V.FaceLandmarker.createFromOptions(F, { baseOptions: { modelAssetPath: base + 'face_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numFaces: 1, outputFacialTransformationMatrixes: true });
  })().catch(e => { loading = null; throw e; });
  let clockT = 0, turn = 0; const dist = (a, b, w, h) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h), deg = r => r * 180 / Math.PI;
  /* one look at the picture. The two readers take turns, so the voice is never kept waiting for both */
  function look(v) {
    const w = v.videoWidth, h = v.videoHeight; if (!w || !pose || !face) return null; clockT = Math.max(clockT + 1, Math.round(performance.now()));
    if (turn++ % 2) {
      const l = pose.detectForVideo(v, clockT).landmarks[0]; if (!l) return { k: 'p' }; const [a, b] = [l[11], l[12]], ears = [l[7], l[8]], sure = Math.min(a.visibility ?? 1, b.visibility ?? 1), sw = dist(a, b, w, h);
      if (sure < .6 || sw < w * .12 || a.y > 1 || b.y > 1) return { k: 'p' }; const slope = deg(Math.atan2((a.y - b.y) * h, Math.abs(a.x - b.x) * w));
      return { k: 'p', ok: 1, neck: ((a.y + b.y) / 2 - (ears[0].y + ears[1].y) / 2) * h / sw, level: slope, a, b };
    }
    const r = face.detectForVideo(v, clockT), l = r.faceLandmarks[0], m = r.facialTransformationMatrixes[0]; if (!l || !m) return { k: 'f' }; const d = m.data;   /* column by column */
    return { k: 'f', ok: 1, chin: deg(Math.atan2(d[9], Math.hypot(d[8], d[10]))), tilt: deg(Math.atan2(d[1], d[0])), mouth: dist(l[13], l[14], w, h) / dist(l[10], l[152], w, h) };
  }
  const med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; }, pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
  /* L: looks, each with its phase: still, breath or sing, and hi on the top notes. Gives back what to say, worst first */
  function judge(L) {
    const g = (k, ph, f) => L.filter(o => o.k === k && o.ok && o.ph === ph).map(o => o[f]), n = L.filter(o => o.ok).length; if (L.length < 12 || n / L.length < LIM.seen) return { ok: false };
    const out = [], add = (id, bad, h, t) => out.push({ id, bad, h, t });
    const neck = med(g('p', 'still', 'neck')), br = g('p', 'breath', 'neck'), chin0 = med(g('f', 'still', 'chin')), chinB = med(g('f', 'breath', 'chin'));
    if (neck !== null && br.length >= 4) {
      const rise = neck - pct(br, .15), moved = chin0 !== null && chinB !== null && Math.abs(chinB - chin0) > 8;
      if (moved) add('shoulders', 0, 'We could not judge your breath.', 'Your head moved as you breathed in. Keep it still next time.');
      else if (rise > LIM.rise[0]) add('shoulders', rise > LIM.rise[1] ? 3 : 2, rise > LIM.rise[1] ? 'Your shoulders climbed when you breathed in.' : 'Your shoulders rose a little when you breathed in.', 'That is clavicular breathing. The breath stays high and your neck gets tight. Breathe in again and let your belly and lower ribs open while your shoulders stay down.');
      else add('shoulders', -1, 'Your shoulders stayed down as you breathed in.', '');
    }
    const hi = L.filter(o => o.k === 'f' && o.ok && o.ph === 'sing' && o.hi).map(o => o.chin), all = g('f', 'sing', 'chin');
    if (chin0 !== null && (hi.length >= 2 || all.length >= 4)) {
      const by = med(hi.length >= 2 ? hi : all) - chin0, up = by > 0, a = Math.abs(by);
      if (a > LIM.chin[0]) add('chin', a > LIM.chin[1] ? 3 : 2, up ? 'Your chin went up to reach the high notes.' : 'You tucked your chin in on the high notes.', up ? 'Lifting the chin stretches the front of your neck and does not make the note easier. Pick a spot at eye level and sing the jump to that spot.' : 'Tucking in squeezes your throat. Pick a spot at eye level and sing the jump to that spot.');
      else add('chin', -1, 'Your chin stayed level.', '');
    }
    const mouth = med(L.filter(o => o.k === 'f' && o.ok && o.ph === 'sing' && o.v).map(o => o.mouth));
    if (mouth !== null) { if (mouth < LIM.mouth[0]) add('mouth', mouth < LIM.mouth[1] ? 3 : 2, 'Your mouth hardly opened on "ah".', 'The sound is staying inside. Let your jaw drop as if you are about to bite an apple, then sing it again.'); else add('mouth', -1, 'Your mouth opened well on "ah".', ''); }
    const tilt = med(g('f', 'sing', 'tilt')); if (tilt !== null && Math.abs(tilt) > LIM.tilt) add('tilt', 1, 'You sang with your head leaning to one side.', 'Bring it back to the middle, so both sides of your neck are free.');
    const lv = med(g('p', 'sing', 'level')); if (lv !== null && Math.abs(lv) > LIM.level) add('level', 1, 'One shoulder sat higher than the other.', 'Check that the phone is standing straight. If it is, put your weight on both feet and let both shoulders drop.');
    if (!out.length) return { ok: false }; out.sort((a, b) => b.bad - a.bad); return { ok: true, notes: out };
  }
  return { load, look, judge, LIM };
})();
if (typeof module !== 'undefined') module.exports = Cam;
