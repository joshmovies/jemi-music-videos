/* Visual coaching. The camera picture is read on the singer's phone with MediaPipe (lib/vision) and is never saved or sent.
   Seen from the front only, so it says nothing about the belly, the ribs or how far forward the head is. Since 5.0 a side view (sideLook) follows the belly and the ribs, and a performance video is read frame by frame (both, stage).
   The limits in LIM are ours, set from what a camera can measure; no study gives them. Change them after watching real singers. */
'use strict';
const Cam = (() => {
  /* rise: shoulders towards the ears, as a share of shoulder width. chin, tilt: degrees. level: slope of the shoulders in degrees. mouth: gap between the lips as a share of face height */
  const LIM = { rise: [.06, .1], chin: [10, 16], tilt: 9, level: 7, mouth: [.06, .03], seen: .5 };
  let pose = null, face = null, loading = null;
  const load = () => loading = loading || (async () => {
    const base = new URL('lib/vision/', location.href).href, V = await import(base + 'vision_bundle.mjs'), F = await V.FilesetResolver.forVisionTasks(base + 'wasm');
    pose = await V.PoseLandmarker.createFromOptions(F, { baseOptions: { modelAssetPath: base + 'pose_landmarker_lite.task', delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 });
    face = await V.FaceLandmarker.createFromOptions(F, { baseOptions: { modelAssetPath: base + 'face_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numFaces: 1, outputFacialTransformationMatrixes: true, outputFaceBlendshapes: true });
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
  /* ---- 5.0: a performance video, read frame by frame. Both readers on every frame, and the face's expression (MediaPipe's blendshapes) ---- */
  const bs = (r, n) => { const c = r.faceBlendshapes && r.faceBlendshapes[0] && r.faceBlendshapes[0].categories; if (!c) return 0; const o = c.find(q => q.categoryName === n); return o ? o.score : 0; };
  function both(v, at) {
    const w = v.videoWidth, h = v.videoHeight; if (!w || !pose || !face) return null; clockT = Math.max(clockT + 1, Math.round(at || performance.now()));
    const o = { t: v.currentTime }, l = pose.detectForVideo(v, clockT).landmarks[0];
    if (l) { const [a, b] = [l[11], l[12]], sw = dist(a, b, w, h), sure = Math.min(a.visibility ?? 1, b.visibility ?? 1); if (sure > .5 && sw > w * .08) o.p = { level: deg(Math.atan2((a.y - b.y) * h, Math.abs(a.x - b.x) * w)), mid: [(a.x + b.x) / 2 * w / sw, (a.y + b.y) / 2 * h / sw], hands: [l[15], l[16]].filter(q => (q.visibility ?? 1) > .5 && q.y < (l[23].y + a.y) / 2).length, wr: [l[15], l[16]].map(q => [q.x * w / sw, q.y * h / sw]) }; }
    clockT++; const r = face.detectForVideo(v, clockT), f = r.faceLandmarks[0], m = r.facialTransformationMatrixes[0];
    if (f && m) { const d = m.data; o.f = { chin: deg(Math.atan2(d[9], Math.hypot(d[8], d[10]))), yaw: deg(Math.atan2(-d[2], d[10])), tilt: deg(Math.atan2(d[1], d[0])), smile: (bs(r, 'mouthSmileLeft') + bs(r, 'mouthSmileRight')) / 2, brow: bs(r, 'browInnerUp'), shut: Math.min(bs(r, 'eyeBlinkLeft'), bs(r, 'eyeBlinkRight')), down: (bs(r, 'eyeLookDownLeft') + bs(r, 'eyeLookDownRight')) / 2 }; }
    return o;
  }
  /* what a performance looked like. hi: the moments of the highest notes. Advice only (BETA): these limits are our own and no study gives them */
  const STAGE = { shut: .45, down: .45, away: .5, still: .02, flat: .06, tilt: 9, level: 7, chin: 12 };
  function stage(L, hi = []) {
    const F = L.filter(o => o.f).map(o => o.f), P = L.filter(o => o.p).map(o => o.p); if (F.length < 10) return { ok: false };
    const share = f => F.filter(f).length / F.length, sdv = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
    const out = [], add = (bad, h, t) => out.push({ bad, h, t });
    const shut = share(f => f.shut > .5), down = share(f => f.chin < -12 || f.down > .5), away = share(f => Math.abs(f.yaw) > 30), feel = sdv(F.map(f => f.smile)) + sdv(F.map(f => f.brow)), smile = share(f => f.smile > .3);
    if (shut > STAGE.shut) add(2, `Your eyes were closed for ${Math.round(shut * 100)}% of the song.`, 'Closing your eyes can help you feel the song, and in worship that has its place. But your listeners connect through your eyes, so open them for the lines you want people to receive.');
    if (down > STAGE.down) add(2, 'You looked down a lot.', 'Lift your eyes to the back of the room. If you need the words, learn them first, or put them at eye level.');
    if (away > STAGE.away) add(1, 'You were turned away from the camera much of the time.', 'Face the people you sing to. A small turn is fine; your face should still be seen.');
    if (feel < STAGE.flat) add(2, 'Your face stayed the same all the way through.', 'Let the words show on your face. Say one line to a friend as if you mean it, then sing it with the same face.');
    else add(-1, 'Your face moved with the song.', '');
    if (P.length >= 10) {
      const mv = []; for (let i = 1; i < P.length; i++) mv.push(Math.hypot(P[i].mid[0] - P[i - 1].mid[0], P[i].mid[1] - P[i - 1].mid[1])); const move = mv.reduce((a, b) => a + b, 0) / mv.length;
      const hands = P.filter(p => p.hands).length / P.length;
      if (move < STAGE.still && hands < .1) add(1, 'You stood very still, with your hands down.', 'Stillness can be strong, but let your body and hands follow the song now and then, especially in the big moments.');
      const lv = P.map(p => p.level).sort((a, b) => a - b)[P.length >> 1]; if (Math.abs(lv) > STAGE.level) add(1, 'One shoulder sat higher than the other.', 'Put your weight on both feet and let both shoulders drop.');
    }
    const tilt = F.map(f => f.tilt).sort((a, b) => a - b)[F.length >> 1]; if (Math.abs(tilt) > STAGE.tilt) add(1, 'You sang with your head leaning to one side.', 'Bring it back to the middle, so both sides of your neck are free.');
    const hiF = L.filter((o, i) => o.f && hi.includes(i)).map(o => o.f.chin), base = F.map(f => f.chin).sort((a, b) => a - b)[F.length >> 1];
    if (hiF.length >= 3) { const by = hiF.sort((a, b) => a - b)[hiF.length >> 1] - base; if (by > STAGE.chin) add(2, 'Your chin went up on the high notes.', 'Lifting the chin stretches the front of your neck and does not make the note easier. Keep your eyes level and think the note forward, not up.'); else add(-1, 'Your chin stayed level on the high notes.', ''); }
    if (smile > .15) add(-1, 'You smiled where the song allowed it.', '');
    out.sort((a, b) => b.bad - a.bad); return { ok: true, beta: true, notes: out, shut: +shut.toFixed(2), down: +down.toFixed(2), feel: +feel.toFixed(3) };
  }
  /* ---- 5.0: breathing seen from the side (BETA). The pose reader with the person's outline, so the front of the body can be followed ---- */
  let side = null, sideLoading = null;
  const loadSide = () => sideLoading = sideLoading || (async () => {
    const base = new URL('lib/vision/', location.href).href, V = await import(base + 'vision_bundle.mjs'), F = await V.FilesetResolver.forVisionTasks(base + 'wasm');
    side = await V.PoseLandmarker.createFromOptions(F, { baseOptions: { modelAssetPath: base + 'pose_landmarker_lite.task', delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: true });
  })().catch(e => { sideLoading = null; throw e; });
  /* one look from the side: where the front of the body is at rib height and at belly height, and how high the shoulder sits, all as a share of the body's length from shoulder to hip */
  function sideLook(v) {
    if (!side || !v.videoWidth) return null; clockT = Math.max(clockT + 1, Math.round(performance.now())); const r = side.detectForVideo(v, clockT), l = r.landmarks[0], m = r.segmentationMasks && r.segmentationMasks[0];
    try {
      if (!l || !m) return { ok: 0 }; const W = m.width, H = m.height, d = m.getAsFloat32Array(), sh = (l[11].visibility ?? 1) > (l[12].visibility ?? 1) ? l[11] : l[12], hip = (l[23].visibility ?? 1) > (l[24].visibility ?? 1) ? l[23] : l[24], nose = l[0];
      const len = (hip.y - sh.y) * H; if (len < H * .15) return { ok: 0 }; const dir = nose.x > sh.x ? 1 : -1;
      const edge = f => { const y = Math.round((sh.y + f * (hip.y - sh.y)) * H), x0 = Math.round((sh.x + hip.x) / 2 * W); let x = x0; while (x > 0 && x < W - 1 && d[y * W + x] > .5) x += dir; return (x - x0) * dir / len; };
      return { ok: 1, rib: edge(.35), belly: edge(.8), sh: -sh.y * H / len };
    } finally { if (m && m.close) m.close(); }
  }
  /* L: looks with ph 'in' or 'out' and the breath number. Gives how much the belly, the ribs and the shoulder moved on each breath in */
  function sideJudge(L) {
    const by = (n, ph) => L.filter(o => o.ok && o.n === n && o.ph === ph), med2 = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; }, R = [];
    for (let n = 1; n <= 3; n++) { const a = by(n, 'out'), b = by(n, 'in'); if (a.length < 3 || b.length < 3) continue; const end = b.slice(-Math.max(3, b.length >> 2)), st = a.slice(-Math.max(3, a.length >> 2)); R.push({ belly: med2(end.map(o => o.belly)) - med2(st.map(o => o.belly)), rib: med2(end.map(o => o.rib)) - med2(st.map(o => o.rib)), sh: med2(end.map(o => o.sh)) - med2(st.map(o => o.sh)) }); }
    if (R.length < 2) return { ok: false }; const m = k => med2(R.map(r => r[k])), belly = m('belly'), rib = m('rib'), sh = m('sh'), out = [];
    if (sh > .03) out.push({ bad: 3, h: 'Your shoulders lifted as you breathed in.', t: 'That is breathing high in the chest. It fills only the top of your lungs and tightens your neck. Keep the shoulders still and let the breath drop low.' });
    if (belly > .012 && belly >= rib * .7) out.push({ bad: -1, h: 'Your belly moved out as you breathed in.', t: 'That is the low breath singers want. Keep it, and let your lower ribs widen too.' });
    else if (rib > .012) out.push({ bad: 1, h: 'Your chest moved more than your belly.', t: 'Breathe lower. Put a hand on your belly and let it move out first as the air comes in, with the ribs widening around it.' });
    else out.push({ bad: 2, h: 'We saw very little movement as you breathed in.', t: 'Take a slower, fuller breath through your nose and mouth, and let your belly and lower ribs move out. If you did, stand side-on to the camera and try again.' });
    out.sort((a, b) => b.bad - a.bad); return { ok: true, beta: true, notes: out, belly: +belly.toFixed(3), rib: +rib.toFixed(3), sh: +sh.toFixed(3), breaths: R.length };
  }
  return { load, look, judge, LIM, both, stage, STAGE, loadSide, sideLook, sideJudge };
})();
if (typeof module !== 'undefined') module.exports = Cam;
