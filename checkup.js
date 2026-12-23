/* The vocal check-up: questions, 3 short exercises, the camera, then what was found, what to work on, and where to go next.
   Every singer gets a free 14-day plan first (plan.js). After it comes 1 offer: ISSUE[].to says which, blueprint, manual or coach (Joshua). A sore or hoarse voice also gets the line about getting the throat checked.
   Scores come from the same marking as everything else; the answers only add what a phone cannot hear. */
'use strict';
const Check = (() => {
  const Q = [
    { id: 'where', q: 'Where do you sing most?', a: [['choir', 'In a choir or group'], ['lead', 'I lead songs'], ['artist', 'As a solo artist'], ['self', 'Just for myself']] },
    { id: 'long', q: 'How long have you been singing seriously?', a: [['new', 'Less than a year'], ['some', '1 to 3 years'], ['years', 'More than 3 years']] },
    { id: 'trouble', many: 1, q: 'What troubles you when you sing?', note: 'Pick all that fit.', a: [['key', 'I go off-key'], ['high', "I can't reach high notes well"], ['breath', 'I run out of breath'], ['hoarse', 'My voice gets hoarse or it hurts'], ['nerves', 'I get nervous in front of people'], ['notes', "I don't know my notes or sol-fa"], ['parts', "I can't hold my harmony part"], ['none', 'Nothing really']] },
    { id: 'after', q: 'How does your voice feel after an hour of singing?', a: [['fine', 'Fine'], ['tired', 'Tired, but it recovers'], ['hurts', 'Hoarse, or it hurts']] },
    { id: 'days', q: 'How often does hoarseness last more than a day?', a: [['never', 'Never'], ['times', 'Sometimes'], ['often', 'Most weeks']] },
    { id: 'watch', q: 'What happens to your voice when people are watching?', a: [['same', 'It stays the same'], ['bit', 'It gets a little worse'], ['much', 'It gets much worse'], ['avoid', 'I avoid singing in front of people']] },
    { id: 'solfa', q: 'Can you sing a new tune from sol-fa?', a: [['yes', 'Yes'], ['some', 'A little'], ['no', 'No']] },
    { id: 'goal', q: 'What do you want most in the next 3 months?', a: [['higher', 'To sing higher with control'], ['brave', 'To be confident in front of people'], ['notes', 'To know my notes'], ['career', 'To sing at a professional level']] }];
  const SING = ['hold', 'five', 'leap'];
  const ISSUE = {
    strain: { to: 'coach', h: 'Your voice is working too hard.', fix: 'Rest it before anything else. Talk softly, don\'t whisper, and don\'t sing on it until it feels normal.', les: [55, 54, 51], ex: 'hold' },
    pitch: { to: 'blueprint', h: 'You are singing before you hear the note.', fix: 'Hear the note in your head first, then slide onto it slowly until the line sits on the bar. Speed comes later.', les: [52, 0, 8], ex: 'dms' },
    nerves: { to: 'manual', h: 'Nerves are taking your voice.', fix: 'Record yourself singing one verse every day, then send it to 1 person you trust. Small audiences first.', les: [207, 51], ex: 'free' },
    high: { to: 'blueprint', h: 'Your high notes are not settled yet.', fix: 'Take the breath before the jump, not on it. Keep your chin level and the air steady to the top note.', les: [51, 3, 4], ex: 'leap' },
    notes: { to: 'blueprint', h: "You don't know your notes yet.", fix: 'Learn doh to soh by name before anything else. Say each name as you sing it.', les: [1, 8, 10], ex: 'five' },
    parts: { to: 'blueprint', h: 'You lose your harmony part.', fix: 'Learn the distance between your note and the tune. Sing doh to me until you can find it without help.', les: [52, 101, 107], ex: 'thirds' },
    breath: { to: 'coach', h: 'Your breath runs out before the phrase ends.', fix: 'Sing 5 short notes on one pitch, with a quick silent breath after each one. Then sing the long note.', les: [51, 11], ex: 'hold' },
    steady: { to: 'coach', h: 'Your long notes shake.', fix: 'Do a lip trill, or sing through a straw, on one easy note for 10 seconds, 3 times. Then hold the note with the same even air.', les: [51], ex: 'hold' },
    late: { to: 'coach', h: 'You come in late.', fix: 'Breathe on the count of 1, so your mouth is already open when your note arrives.', les: [9, 11], ex: 'dms' },
    shoulders: { to: 'coach', h: 'Your shoulders rise when you breathe.', les: [51], ex: 'hold' }, chin: { to: 'coach', h: 'Your chin moves to reach high notes.', les: [51, 4], ex: 'leap' }, mouth: { to: 'coach', h: 'Your mouth hardly opens.', les: [51], ex: 'five' },
    ready: { to: 'coach', h: 'No big fault showed up.', fix: 'You have the basics. Now go after the small things: clean runs, clean skips and a harmony part you can hold.', les: [53, 101], ex: 'penta' }
  };
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  /* c: { ans, sung: { id: result }, cam: { notes } | null, range } */
  function read(c) {
    const A = c.ans, T = A.trouble || [], has = x => T.includes(x), R = Object.values(c.sung), runs = R.filter(r => r.total > 1), found = [], add = (id, w, why) => found.push({ id, w, why }), hits = runs.reduce((n, r) => n + r.hits, 0), total = runs.reduce((n, r) => n + r.total, 0), share = total ? hits / total : 1;
    if (A.after === 'hurts' || A.days === 'often' || (has('hoarse') && (A.after !== 'fine' || A.days !== 'never'))) add('strain', A.after === 'hurts' || A.days === 'often' ? 100 : 82, A.days === 'often' ? 'You told us you are hoarse most weeks.' : A.after === 'hurts' ? 'You told us your voice is hoarse or hurts after an hour of singing.' : 'You told us your voice gets hoarse.');
    if (total && share < .75) add('pitch', share < .5 ? 95 : 72, `${hits} of the ${total} notes you sang were in tune.${has('key') ? ' You told us you go off-key, and we heard it too.' : ''}`); else if (has('key')) add('pitch', 50, `You told us you go off-key. ${total ? `Here you got ${hits} of ${total} notes in tune, so it shows up more in real songs.` : ''}`);
    if (['much', 'avoid'].includes(A.watch)) add('nerves', (A.watch === 'avoid' ? 88 : 78) + (A.goal === 'brave' ? 8 : 0), A.watch === 'avoid' ? 'You told us you avoid singing in front of people.' : 'You told us your voice gets much worse when people watch.'); else if (has('nerves') || A.goal === 'brave') add('nerves', 58 + (has('nerves') && A.goal === 'brave' ? 12 : 0), has('nerves') ? 'You told us you get nervous in front of people.' : 'Confidence is what you want most.');
    const N = runs.flatMap(r => r.notes).filter(n => n.c !== null), lo = N.filter(n => n.s <= 4).map(n => n.c), hi = N.filter(n => n.s >= 7).map(n => n.c), drop = lo.length && hi.length ? mean(lo) - mean(hi) : 0, wide = c.range && !c.range.est ? c.range.hi - c.range.lo : 0;
    if (drop > 35) add('high', 70 + (has('high') || A.goal === 'higher' ? 15 : 0), `Your high notes sat ${drop >= 85 ? 'about a semitone' : drop >= 60 ? 'more than half a semitone' : 'close to half a semitone'} lower than your low ones.`); else if (has('high') || A.goal === 'higher') add('high', 60, `${has('high') ? "You told us you can't reach high notes well." : 'Singing higher is what you want most.'}${wide ? ` Your comfortable range is ${wide} semitones.` : ''}`);
    const h = c.sung.hold; if (h && h.parts.breath < 55) add('breath', 66 + (has('breath') ? 14 : 0), 'The long note sank or stopped before its time.'); else if (has('breath')) add('breath', 48, 'You told us you run out of breath. The long note here was fine, so watch your breath in real songs.');
    if (h && h.parts.steady < 60) add('steady', 55, 'The long note was not steady.'); const tm = runs.map(r => r.parts.timing).filter(x => x !== null); if (tm.length && mean(tm) < 55) add('late', 52, 'You were behind the line in the exercises.');
    if (A.solfa === 'no' || has('notes') || A.goal === 'notes') add('notes', (A.solfa === 'no' ? 50 : 40) + (has('notes') ? 10 : 0) + (A.goal === 'notes' ? 14 : 0), A.solfa === 'no' ? "You told us you can't sing from sol-fa yet." : 'You told us you want to know your notes.');
    if (has('parts')) add('parts', 54, "You told us you can't hold your harmony part.");
    for (const n of c.cam && c.cam.notes || []) if (n.bad >= 2 && ISSUE[n.id]) add(n.id, n.bad > 2 ? 57 : 44, n.h);
    found.sort((a, b) => b.w - a.w); if (!found.length || found[0].w < 40) found.unshift({ id: 'ready', w: 39, why: total ? `${hits} of the ${total} notes you sang were in tune${R.length > 1 && h && h.parts.breath >= 75 ? ' and your breath held' : ''}.` : 'Your answers showed no big problem.' });
    const list = found.slice(0, 4).map(f => { const cam = (c.cam && c.cam.notes || []).find(n => n.id === f.id); return { ...f, h: ISSUE[f.id].h, fix: ISSUE[f.id].fix || (cam && cam.t) || '', to: ISSUE[f.id].to, ex: ISSUE[f.id].ex }; }), les = [...new Set(list.flatMap(f => ISSUE[f.id].les))].slice(0, 5);
    const n0 = x => x === null || x === undefined ? -1 : Math.round(x);
    return { list, les, to: list[0].to, num: { b: h ? n0(h.parts.breath) : -1, s: h ? n0(h.parts.steady) : -1, l: tm.length ? n0(mean(tm)) : -1, g: Math.round(Math.max(-2400, Math.min(2400, drop))) }, hits, total, avg: R.length ? Math.round(mean(R.map(r => r.score))) : 0, good: (c.cam && c.cam.notes || []).filter(n => n.bad < 0).map(n => n.h) };
  }
  return { Q, SING, ISSUE, read };
})();
if (typeof module !== 'undefined') module.exports = Check;
