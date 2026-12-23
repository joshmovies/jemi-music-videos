/* The 14-day repair plan. Every result of the check-up has one: 4 stages of drills, a listening day in the middle and a re-test at the end.
   Days 1 to 3, 4 to 6, 7 (listen back), 8 to 10, 11 to 13, 14 (re-test). Each stage: h = its name, do = the drill step by step, ex = what to sing (free = own song, hymn = a line of a hymn), n = how many takes.
   Rests on standard voice teaching: semi-occluded sounds (straw, lip trill, hum) to ease the voice, slow matching before speed, small audiences before big ones. Sources are in README.md.
   Joshua's rules: the plan is free and comes before any offer. A sore or hoarse voice gets the get-checked line as well as Joshua. */
'use strict';
const Plan = (() => {
  const LEN = 14, WARM = 1, DRILL = 2, SING = 4;
  const CHECKED = 'If it hurts to sing or talk, or you have been hoarse for more than 3 weeks, get your throat checked as well.';
  const P = {
    pitch: { aim: 'More of your notes land in tune.', st: [
      { h: 'Hear it, then hum it', do: ['Play the note once and keep quiet. Can you still hear it in your head after it stops?', 'Hum it. Slide slowly up or down until your hum and the note sound like one sound.', 'Open the hum into "ah" without moving the note. Do that 5 times.'], ex: 'hold', n: 3 },
      { h: 'Three notes, slowly', do: ['Play doh, me, soh and only listen the first time.', 'Sing them on "noo". Stop on each one and stay until you are sure of it.', 'Sing them again without stopping. Do it 5 times.'], ex: 'dms', n: 3 },
      { h: 'One step at a time', do: ['Sing doh and stop. Hear ray in your head before you sing it.', 'Go on like that up to soh and back down, with a short silence before every note.', 'Take the silences out and sing it in one line. Do it 3 times.'], ex: 'five', n: 3 },
      { h: 'Now the skips', do: ['Sing doh, me. Then ray, fah. Then me, soh. Listen to how far you jump each time.', 'Start each pair from silence, so that you have to find the note by yourself.', 'Sing 1 line of a song you know, very slowly, and listen for the note you usually miss.'], ex: 'thirds', n: 3 }] },
    high: { aim: 'Your high notes stop sagging under the low ones.', st: [
      { h: 'Slide up without weight', do: ['Do a lip trill, or hum through a straw. Slide from a low note up to a comfortable high one and back down. Do it 5 times.', 'Keep it quiet all the way up. If it gets loud, you are pushing.', 'Now do the same slide on "oo", 3 times.'], ex: 'dms', n: 3 },
      { h: 'Breathe before the jump', do: ['Breathe in quietly, wait for 1 count, then sing doh, soh on "noo".', 'Keep your chin level. Pick a spot on the wall at eye level and sing to it.', 'Do it 5 times, and rest for a moment after each one.'], ex: 'leap', n: 3 },
      { h: 'Hold the top', do: ['Sing doh, soh and stay on soh for 4 counts. Keep the air moving until the note is over.', 'Do it once on "noo", once on "ah" and once on "ee".', 'Move everything up by 1 semitone and do it again. Stop as soon as it feels tight.'], ex: 'leap', n: 3 },
      { h: 'Your own high line', do: ['Take the hardest line of a song you sing. Start it 3 semitones lower than usual.', 'When it feels easy 3 times in a row, go up by 1 semitone.', 'Stop at the key where it tightens. That is your key for now, and there is no shame in it.'], ex: 'free', n: 1 }] },
    breath: { aim: 'The long note lasts to the end.', st: [
      { h: 'Low breath', do: ['Lie on your back and put a book on your belly. Breathe in and let the book rise. Your chest and shoulders stay quiet.', 'Let the air out on "sss" for 10 counts, as evenly as you can. Do it 5 times.', 'Stand up and do it 3 more times. Did your shoulders stay down?'], ex: 'hold', n: 3 },
      { h: 'Quick, quiet breaths', do: ['Sing 5 short notes on one pitch, with a quick silent breath after each one.', 'Listen to the breath itself. If you can hear it, your throat is tight.', 'Now "sss" for 15 counts, 3 times.'], ex: 'hold', n: 3 },
      { h: 'Spend it slowly', do: ['Sing 1 easy note through a straw for 8 counts. If you have no straw, a lip trill does the same work.', 'Keep your ribs open as you sing. They should be the last thing to come down.', 'Do it 5 times, then sing the same note on "ah".'], ex: 'five', n: 3 },
      { h: 'Breathe inside a song', do: ['Write out 1 verse and mark where you will breathe. Choose places where the words make sense.', 'Speak the verse with those breaths, then sing it.', 'If a line is still too long, breathe earlier. Never wait until you are empty.'], ex: 'free', n: 1 }] },
    steady: { aim: 'Your long notes stop shaking.', st: [
      { h: 'Let the lips do it', do: ['Do a lip trill on 1 easy note for 8 counts. Your lips keep moving only when the air is even.', 'If the trill stops, use a straw. It does the same work.', 'Do it 5 times.'], ex: 'hold', n: 3 },
      { h: 'One buzzing note', do: ['Sing a long "vv" on an easy note for 8 counts. Can you feel the buzz stay the same?', 'Keep your neck loose. Turn your head slowly from side to side as you hold the note.', 'Open the "vv" into "ah" halfway. The air must not change. Do it 5 times.'], ex: 'hold', n: 3 },
      { h: 'Same size all through', do: ['Sing "ah" for 6 counts at talking volume. Start it and end it at the same size.', 'Record it and look at your line. Where does it start to shake?', 'Take a slightly smaller breath and try again. Too much air shakes a voice as much as too little.'], ex: 'five', n: 3 },
      { h: 'Long notes in a song', do: ['Find the longest notes in a song you sing, and sing only those notes, one after the other.', 'Give each one its full count, with even air.', 'Now sing the verse with all its words.'], ex: 'free', n: 1 }] },
    late: { aim: 'You come in on the beat.', st: [
      { h: 'Clap before you sing', do: ['Count 1, 2, 3, 4 aloud and tap your foot on every number.', 'Clap on 1 and 3, then only on 2 and 4.', 'Keep your foot going when you stop clapping. The beat lives in your body, not in your voice.'], ex: 'dms', n: 3, beat: 1 },
      { h: 'Breathe on the beat', do: ['Count 1, 2, 3, 4 and breathe in on 4. Sing on the next 1.', 'Your mouth should be open before the note arrives.', 'Do it 8 times on 1 easy note.'], ex: 'five', n: 3, beat: 1 },
      { h: 'Say it in time', do: ['Tap Hear it and say the sol-fa in time, without singing.', 'Now count the beat in your head and say it again without the phone.', 'Then sing it.'], ex: 'penta', n: 3, beat: 1 },
      { h: 'A song with a beat', do: ['Play a song you like and walk on the spot to it. Every foot lands on a beat.', 'Sing with it, and make the first word of every line land with your foot.', 'Which line do you always enter late? Do only that one, 5 times.'], ex: 'free', n: 1, beat: 1 }] },
    notes: { aim: 'You know your notes by name, and by sound.', st: [
      { h: 'Doh, me, soh', do: ['Say doh, me, soh. Then sing them with their names.', 'Sing doh, then jump about: soh, me, soh, doh. Say each name as you sing it.', 'Can you find me without starting from doh? Try 5 times.'], ex: 'dms', n: 3 },
      { h: 'Fill in the steps', do: ['Sing doh, ray, me, fah, soh and come back down, always with the names.', 'Me to fah is a small step. Sing only those 2 until they feel close.', 'Stop on any note and name it before you move.'], ex: 'five', n: 3 },
      { h: 'Read it before you hear it', do: ['Write a short line for yourself, like doh, ray, me, doh.', 'Sing it from the paper, then check it with the app or a keyboard.', 'Write 3 new ones. Which jump catches you?'], ex: 'thirds', n: 3 },
      { h: 'A hymn in sol-fa', do: ['Open Hymns in parts and choose a hymn you know.', 'Sing the first line with the sol-fa names, not the words.', 'Then put the words back.'], ex: 'hymn', n: 2 }] },
    parts: { aim: 'You hold your part when somebody else is singing.', st: [
      { h: 'Your part is a tune', do: ['Open Hymns in parts, choose your part and only listen to the first line.', 'Sing it alone until it feels like a tune you have always known.', 'Now sing it with no help.'], ex: 'hymn', n: 2 },
      { h: 'Find your first note', do: ['Play doh. Hum it, then climb or drop to the first note of your part.', 'Do it 5 times from silence. Most people lose their part right there, on the first note.', 'Then sing the line.'], ex: 'hymn', n: 2 },
      { h: 'Somebody else in your ear', do: ['Put your earphones in and tap Hear everybody. Follow only your own part.', 'Now sing your part while the others play.', 'Where did you fall into the tune? Do only that word, 5 times.'], ex: 'hymn', n: 2 },
      { h: 'With a real person', do: ['Ask 1 person to sing the tune while you sing your part. A voice note of the tune also works.', 'Stand apart at first, then stand close together.', 'If you lose it, keep the beat and join again on a note you are sure of.'], ex: 'thirds', n: 3 }] },
    nerves: { aim: 'Your voice stays with you when people are watching.', st: [
      { h: 'Only you', do: ['Breathe in for 4 counts and out for 6. Do it 5 times.', 'Record 1 verse of a song you know by heart. If you make a mistake, carry on to the end.', 'Listen once. Write down 1 thing that worked and 1 thing to fix. Do not delete it.'], ex: 'free', n: 1 },
      { h: 'One person', do: ['Say "I am excited" aloud before you start. In one study it helped nervous singers more than telling themselves to calm down.', 'Sing the verse for 1 person you trust, or send them the recording.', 'Look at them for at least 1 full line.'], ex: 'free', n: 1 },
      { h: 'On your feet', do: ['Stand up and hold something the size of a microphone.', 'Pick 3 spots in the room and sing 1 line to each of them.', 'Film it. Were your eyes open?'], ex: 'free', n: 1 },
      { h: 'A small crowd', do: ['Sing for 3 people or more: your family, your friends or your part of the choir.', 'Decide before you start that you will not stop for a mistake.', 'Afterwards, ask 1 of them what they felt, not whether it was good.'], ex: 'free', n: 1 }] },
    strain: { aim: 'Your voice feels easy after you sing.', soft: 1, st: [
      { h: 'Rest it', do: ['No singing and no shouting for these 3 days. Talk softly and only when you need to.', 'Don\'t whisper. It tires a sore voice too.', 'Drink water through the day, and keep away from smoke.'], ex: '', n: 0 },
      { h: 'Easy sounds only', do: ['Hum 1 comfortable note through a straw for 5 seconds, 5 times. A quiet lip trill is also fine.', 'Stay in the middle of your voice. Nothing high and nothing loud.', 'Does it feel rough or sore? Then stop, and go back to resting.'], ex: 'hold', n: 1 },
      { h: 'Short and soft', do: ['Hum 5 notes up and 5 notes down, at talking volume. Do it 3 times.', 'Sing for 10 minutes at most today, and rest your voice for an hour after it.', 'How does your throat feel after that hour? It should feel the same as before you sang.'], ex: 'dms', n: 1 },
      { h: 'A lower key', do: ['Take a song you sing often and bring it down by 2 or 3 semitones.', 'Sing half a verse at a comfortable volume. Rest, then sing the other half.', 'Notice where your neck tightens. That is the place to show Joshua.'], ex: 'free', n: 1 }] },
    shoulders: { aim: 'Your shoulders stay down when you breathe in.', st: [
      { h: 'Hold the chair', do: ['Sit on a chair and hold the sides of the seat, with your arms straight.', 'Breathe in. Your shoulders can\'t climb now, so where does the air go?', 'Do 10 slow breaths like that, then let go of the chair and do 5 more.'], ex: 'hold', n: 3 },
      { h: 'Hands on your ribs', do: ['Stand in front of a mirror with your hands on your lowest ribs.', 'Breathe in and push your hands apart. Watch your shoulders, not your ribs.', 'Do it 10 times.'], ex: 'hold', n: 3 },
      { h: 'Make it quick', do: ['Breathe in quickly and silently in 1 count, then "sss" for 8.', 'Quick breaths are where shoulders like to jump. Watch the mirror.', 'Do it 8 times.'], ex: 'five', n: 3 },
      { h: 'In a real song', do: ['Sing 1 verse to the mirror and look at your shoulders at every breath.', 'Which line makes you rush the breath? Do that line 5 times.', 'Then film it and check again.'], ex: 'free', n: 1 }] },
    chin: { aim: 'Your chin stays level on high notes.', st: [
      { h: 'Back to the wall', do: ['Stand with your back and the back of your head resting lightly on a wall.', 'Sing doh, soh, doh. If your head leaves the wall, you have moved.', 'Do it 5 times.'], ex: 'leap', n: 3 },
      { h: 'One finger', do: ['Rest 1 finger lightly on your chin and look at a spot at eye level.', 'Sing the jump. Did your finger go up?', 'Bring the sound to the note, not your face. Do it 5 times.'], ex: 'leap', n: 3 },
      { h: 'Free the neck', do: ['Sing soh and nod slowly, like somebody saying yes. The note should not change.', 'Then turn your head slowly from side to side on the same note.', 'If the note wobbles as you move, your neck was holding it.'], ex: 'dms', n: 3 },
      { h: 'Film the side', do: ['Put the phone at your side and sing the highest line of your song.', 'Watch it with no sound. When does your chin start to go up?', 'Sing that line 2 semitones lower with your chin level, then go back up.'], ex: 'free', n: 1 }] },
    mouth: { aim: 'Your mouth opens and the sound comes out.', st: [
      { h: 'Loosen your jaw', do: ['Rub the 2 muscles in front of your ears with your fingers for 30 seconds.', 'Let your jaw hang as if you have just heard shocking news.', 'Say "yah, yah, yah" and let the jaw drop by itself. Do it 10 times.'], ex: 'hold', n: 3 },
      { h: 'Drop, don\'t pull', do: ['Say "ah" in front of a mirror. Can 2 fingers pass between your teeth without any force?', 'If your jaw clicks or hurts, open less. Never force it.', 'Sing doh, me, soh on "yah" and let the jaw drop on each one.'], ex: 'dms', n: 3 },
      { h: 'Tall vowels', do: ['Sing "ah, eh, ee, oh, oo" on 1 note in front of the mirror.', 'Keep your mouth taller than it is wide, even on "ee".', 'Do it 5 times.'], ex: 'five', n: 3 },
      { h: 'Words people can hear', do: ['Speak 1 verse slowly as if the person at the back can\'t hear you.', 'Sing it with that same mouth.', 'Film it. Could you follow the words with the sound off?'], ex: 'free', n: 1 }] },
    ready: { aim: 'From good to clean, on the small things.', st: [
      { h: 'Clean, not fast', do: ['Sing the 5-note run at half speed. Every note must be clear.', 'Record it and look for the weakest note.', 'Sing only that note and the one before it, 5 times.'], ex: 'penta', n: 3 },
      { h: 'Skips without sliding', do: ['Sing the 3rds and start every note from silence.', 'Listen for scooping. Do you reach the note from underneath?', 'Do it 5 times.'], ex: 'thirds', n: 3 },
      { h: 'Learn a harmony part', do: ['Open Hymns in parts and choose a part you don\'t normally sing.', 'Learn 1 line today and add another one tomorrow.', 'Then sing it with the others in your ear.'], ex: 'hymn', n: 2 },
      { h: 'A full song', do: ['Choose the song you will sing next in public.', 'Record a full verse. What would you tell another singer who sang it like that?', 'Fix that 1 thing, then record it again.'], ex: 'free', n: 1 }] }
  };
  const gap = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5);
  /* day 7 is for listening back. It is light on purpose */
  const LISTEN = { h: 'Listen back', do: ['Play your first take, then your latest one. What has changed?', 'Say it aloud in 1 sentence, as if you were talking to a friend.', 'Then sing for fun. No marks today.'], ex: '', n: 0, listen: 1 };
  const stage = (id, n) => { const p = P[id]; return n === 7 ? (p.soft ? { ...LISTEN, do: LISTEN.do.slice(0, 2).concat('Rest your voice for the remaining part of the day.') } : LISTEN) : p.st[n < 4 ? 0 : n < 7 ? 1 : n < 11 ? 2 : 3]; };
  /* what a day needs before it counts */
  const need = (id, n) => { const s = stage(id, n); return s.listen ? DRILL : P[id].soft && n < 4 ? DRILL : WARM | DRILL | (s.n ? SING : 0); };
  /* the days are counted by what was finished, so a missed day waits. The re-test opens on the 14th day whatever happened, or as soon as 13 days are finished */
  function where(p, today) {
    const days = Object.keys(p.d).sort(); let full = 0, last = ''; for (const d of days) if (full < LEN - 1 && (p.d[d] & need(p.id, full + 1)) === need(p.id, full + 1)) { full++; last = d; }
    const since = gap(p.s, today), doneToday = last === today, n = Math.min(LEN - 1, doneToday ? full : full + 1), test = !p.e && (full >= LEN - 1 ? !doneToday : since >= LEN - 1);
    return { n, full, doneToday, test, since, left: Math.max(0, LEN - 1 - since), got: p.d[today] || 0, need: need(p.id, n), stage: stage(p.id, n) };
  }
  const start = (id, c, today, now) => ({ id: P[id] ? id : 'ready', t: now, c, s: today, d: {}, e: 0 });
  /* answers only the singer can give, from best to worst */
  const RANK = { after: ['fine', 'tired', 'hurts'], days: ['never', 'times', 'often'], watch: ['same', 'bit', 'much', 'avoid'] };
  const said = (k, a, b) => { const i = RANK[k].indexOf(a), j = RANK[k].indexOf(b); return i < 0 || j < 0 ? null : Math.sign(i - j); };
  /* b, a: the numbers before and after. A: the answers before and after. cam: what the camera said before and after. Gives 1, 0, -1 or null */
  function verdict(b, a, A, cam) {
    if (b.m === 'nerves') return said('watch', A && A[0] && A[0].watch, A && A[1] && A[1].watch);
    if (b.m === 'strain') { const x = said('after', A && A[0] && A[0].after, A && A[1] && A[1].after), y = said('days', A && A[0] && A[0].days, A && A[1] && A[1].days); return x === null && y === null ? null : (x || 0) < 0 || (y || 0) < 0 ? -1 : (x || 0) > 0 || (y || 0) > 0 ? 1 : 0; }
    if (['shoulders', 'chin', 'mouth'].includes(b.m)) { const f = l => { const n = (l || []).find(x => x.id === b.m); return n ? Math.max(0, n.bad) : null; }, x = cam && f(cam[0]), y = cam && f(cam[1]); return x === null || y === null || x === undefined || y === undefined ? null : Math.sign(x - y); }
    return State.moved(b, a);
  }
  return { P, LEN, WARM, DRILL, SING, CHECKED, stage, need, where, start, verdict, gap, said };
})();
if (typeof module !== 'undefined') { module.exports = Plan; if (typeof State === 'undefined') global.State = require('./state.js'); }
