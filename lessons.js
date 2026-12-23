/* Season 1, from the approved JEMI Music Theory curriculum (Season 1 v2).
   To add a lesson: put its video and cover in /video, then add one entry here.
   In each test the first option is the right one; the app shuffles them. play = notes to hear (60 is middle C). */
'use strict';
const LESSONS = [
  { title: 'What is a note?', mins: 2, points: ['A note is a musical sound with a particular pitch.', 'Pitch is how high or low a sound is.', 'Pitch is not volume. Higher does not mean louder.'],
    sing: 'Keep the volume steady as you climb.', home: 'Sing your lowest and highest comfortable notes. That gap is your own staircase.',
    test: [
      { q: 'What does pitch tell you?', a: ['How high or low a sound is', 'How loud or soft a sound is', 'How long a sound lasts'], why: 'Loudness is volume. Pitch is only about high and low.' },
      { q: 'Listen. Which note is higher?', play: [60, 67], a: ['The second one', 'The first one', 'They are the same'], why: 'The second note climbed from C up to G.' },
      { q: 'You are climbing to a high note. What should your volume do?', a: ['Stay steady', 'Get louder with every step', 'Drop to a whisper'], why: 'Singing higher does not mean singing louder.' }] },
  { title: 'Naming the notes', mins: 2, points: ['Notes are named with 7 letters: A B C D E F G.', 'After G the letters start again from A, at a higher pitch.', 'In C major, C is doh.'],
    sing: "When the keyboardist says 'we're in G', you know which letter is home.", home: 'Play the white keys of a keyboard app from left to right. Did the sound climb?',
    test: [
      { q: 'How many letters are used to name the notes?', a: ['7', '8', '12'], why: 'A B C D E F G, then you start again from A.' },
      { q: 'Which letter comes after G?', a: ['A', 'H', 'C'], why: 'Like the days of the week: after Sunday you go back to Monday.' },
      { q: 'In the key of C major, which note is doh?', a: ['C', 'A', 'G'], why: 'Doh is the home note of the key, and here home is C.' }] },
  { title: 'What the black keys are really for', mins: 2, points: ['A semitone is one key to the very next key, black or white.', 'A tone is 2 semitones.', 'A sharp raises a note by a semitone. A flat lowers it by a semitone.'],
    sing: "When the music director says 'take it up a semitone', you know exactly how far that is.", home: 'Find every C. Then play C to C♯ and C to D. Which step is bigger?',
    test: [
      { q: 'What do we call one key to the very next key?', a: ['A semitone', 'A tone', 'An octave'], why: 'British books say semitone. Americans say half step.' },
      { q: "The MD says 'take it up a tone'. How many semitones is that?", a: ['2', '1', '4'], why: 'A tone is 2 semitones.' },
      { q: 'C♯ is the same key on the keyboard as…', a: ['D♭', 'B♭', 'E'], why: 'One key, two names.' }] },
  { title: 'Octaves and middle C', mins: 2, points: ['An octave is the distance to the next note with the same letter, 12 semitones away.', 'The higher note vibrates twice as fast.', 'Middle C is the C nearest the middle of the piano. It is also called C4.'],
    sing: "When men and women sing the 'same' tune, they are usually an octave apart. That is normal.", home: 'Find middle C, then sing it, or the C an octave below or above. Which one sits best in your voice?',
    test: [
      { q: 'How many semitones are in an octave?', a: ['12', '7', '8'], why: 'Count every key, black and white.' },
      { q: 'Listen. Are these two notes an octave apart?', play: [60, 72], a: ['Yes, same note on a higher floor', 'No, they are different letters'], why: 'Both are C, 12 semitones apart.' },
      { q: 'A is 440 Hz. What is the A an octave above?', a: ['880 Hz', '441 Hz', '660 Hz'], why: 'Up an octave means twice as fast.' }] },
  { title: 'Your voice type', mins: 2, points: ['Choirs group voices into soprano, alto, tenor and bass.', 'Your voice type depends on where your voice is comfortable and on its colour.', 'It is not decided by the highest note you can reach.'],
    sing: 'Singing in the right part saves your voice and makes the whole section sound better.', home: 'Find your lowest and highest comfortable notes. Which part do they sit in?',
    test: [
      { q: 'What decides your voice type?', a: ['Where your voice is comfortable, and its colour', 'The highest note you can squeeze out', 'How loud you can sing'], why: 'Like shoe size: it is what fits all day.' },
      { q: 'Which of these parts is the lowest?', a: ['Bass', 'Alto', 'Tenor'], why: 'From high to low: soprano, alto, tenor, bass.' },
      { q: 'You touched one very high note once. Are you now a soprano?', a: ['No, one note does not decide it', 'Yes, that settles it'], why: 'Comfort over the whole song matters more than one note.' }] },
  { title: 'The stave and ledger lines', mins: 2, points: ['A stave has 5 lines and 4 spaces, counted from the bottom.', 'The higher a note sits, the higher its pitch.', 'Ledger lines are short extra lines for notes that do not fit.'],
    sing: 'You can see where the melody climbs or drops before you sing a note.', home: 'Take any hymn copy and look at the first few notes of your part. Is the first move a step, a skip or the same note?',
    test: [
      { q: 'How many lines does a stave have?', a: ['5', '4', '7'], why: '5 lines with 4 spaces between them.' },
      { q: 'A note moves from a line to the very next space. What is that?', a: ['A step', 'A skip', 'A repeat'], why: 'Line to next space is the next note. Line to next line is a skip.' },
      { q: 'What are ledger lines for?', a: ['Notes too high or low for the stave', 'Showing where to breathe', 'Marking the end of the song'], why: 'They are extra rungs tied onto a short ladder.' }] },
  { title: 'The treble clef and the bass clef', mins: 2, points: ['The treble clef curls around the 2nd line and makes it G.', 'The bass clef has 2 dots around the 4th line and makes it F.', 'Middle C sits just below the treble stave and just above the bass stave.'],
    sing: 'Sopranos and altos read the treble clef. Tenors and basses mostly read the bass clef.', home: 'Without looking, write the lines and spaces of your own clef. Then mark middle C.',
    test: [
      { q: 'Which line does the treble clef curl around?', a: ['The 2nd line, G', 'The 4th line, F', 'The 1st line, E'], why: 'That is why it is also called the G clef.' },
      { q: 'What do the spaces of the treble clef spell, from the bottom?', a: ['F A C E', 'A C E G', 'E G B D'], why: 'FACE. A C E G is the bass clef.' },
      { q: 'Where is middle C?', a: ['Below the treble stave and above the bass stave', 'On the middle line of the treble stave', 'On the top line of the bass stave'], why: '2 neighbours sharing one gate.' }] },
  { title: 'Finding your part on the music sheet', mins: 2, points: ['In short score, soprano and alto share the treble stave.', 'Tenor and bass share the bass stave.', 'Stems up for the higher part, stems down for the lower.'],
    sing: 'No more following the person next to you. You can find your own line.', home: 'Take any hymn copy and find your part from the stem directions.',
    test: [
      { q: 'In short score, who shares the treble stave?', a: ['Soprano and alto', 'Tenor and bass', 'Alto and tenor'], why: 'The two higher voices live upstairs.' },
      { q: 'Two parts share one stave. Whose stems point up?', a: ['The higher part', 'The lower part'], why: 'Up for the higher part, down for the lower.' },
      { q: 'You see a treble clef with a small 8 under it. What does it mean?', a: ['Sing an octave lower than written', 'Sing it 8 times', 'Sing louder for 8 bars'], why: 'Tenors see this often. Same address, one floor down.' }] },
  { title: 'The major scale: the pattern behind doh ray me', mins: 2, points: ['Doh to doh is called the major scale.', 'Most of its steps are tones. 2 of them are semitones.', 'The small steps are me to fah and te to doh.'],
    sing: 'Me to fah and te to doh are where tuning slips. Sing them close.', home: 'With a keyboard app, sing doh to doh slowly. Can you feel how close me and fah are?',
    test: [
      { q: 'Where are the 2 small steps in the major scale?', a: ['Me to fah, and te to doh', 'Doh to ray, and soh to lah', 'Ray to me, and lah to te'], why: 'Those are the semitones. The rest are tones.' },
      { q: 'Listen. Is this step a tone or a semitone?', play: [64, 65], a: ['A semitone', 'A tone'], why: 'That was E to F, which is me to fah in C.' },
      { q: 'Which pattern makes a major scale?', a: ['T T S T T T S', 'T S T T S T T', 'S S T T T S T'], why: 'T is a tone and S is a semitone.' }] },
  { title: 'The beat and tempo', mins: 2, points: ['The beat is the steady heartbeat of music.', 'Tempo is how fast the beat goes.', 'We count tempo in beats per minute, or BPM.'],
    sing: 'Choirs that feel the same beat come in together and stop rushing.', home: 'Tap along to a song and count the beats in 15 seconds. Times 4 is its BPM.',
    test: [
      { q: 'What is the beat?', a: ['The steady pulse of the music', 'The words of the song', 'The loudest note'], why: 'It is what your foot taps to.' },
      { q: 'What does tempo tell you?', a: ['How fast the beat goes', 'How high the song is', 'How many singers you need'], why: 'Same heart, different speed.' },
      { q: 'A song is at 60 BPM. How long is each beat?', a: ['1 second', 'Half a second', '6 seconds'], why: '60 beats in 60 seconds.' }] },
  { title: 'Doh is home: movable doh and keys', mins: 2, points: ['Doh is the home note, where the tune feels settled.', 'When the key changes, doh moves. That is why we call it movable doh.', "'We're in G' means G is your doh."],
    sing: 'When the key changes, find the new doh first. Every other note takes its place around it.', home: 'Ask your keyboardist for doh and sing doh, me, soh, doh. Then ask for a different doh and sing it again. What stayed the same?',
    test: [
      { q: "The keyboardist says 'we're in G'. Which note is your doh?", a: ['G', 'C', 'A'], why: 'The key takes its name from its home note.' },
      { q: 'What is the formal name for the home note of a key?', a: ['The tonic', 'The octave', 'The clef'], why: 'Tonic, or keynote. In a major key, sol-fa calls it doh.' },
      { q: 'Listen. The same tune starts from 2 different places. What changed?', play: [60, 64, 67, 67, 71, 74], a: ['Only the key', 'The tune itself', 'The sol-fa names'], why: 'Both were doh, me, soh. Home moved, and the distances stayed the same.' }] },
  { title: 'How long to hold a note', mins: 2, points: ['Say 1 beat is a crotchet, or quarter note.', 'A minim lasts 2 beats and a semibreve lasts 4.', 'A quaver lasts half a beat.'],
    sing: 'When you are told to hold it for 4, count 1, 2, 3, 4 and stop when the next beat arrives.', home: 'Pick a chorus you know and tap your foot. Count how many beats you hold the last note, then hold it for exactly 4.',
    test: [
      { q: 'The crotchet is 1 beat. How long is a semibreve?', a: ['4 beats', '2 beats', '1 beat'], why: 'It is the whole loaf. Americans call it a whole note.' },
      { q: 'Which note lasts 2 beats?', a: ['A minim', 'A quaver', 'A semibreve'], why: 'A minim is half of a semibreve, so Americans call it a half note.' },
      { q: 'How many quavers fill 1 crotchet beat?', a: ['2', '4', '8'], why: 'Each quaver is half a beat.' }] },
  { title: 'Changing the key: up a semitone, up a tone', mins: 2, points: ['Moving a whole song to a different key is called transposing.', 'Every note moves by the same distance, so the tune stays the same.', 'Up a semitone is the very next key. Up a tone is 2 semitones.'],
    sing: 'Your sol-fa stays the same in the new key. Listen for the new doh, then find your note from it.', home: 'On a keyboard app, find the first note of a chorus and sing it through. Then start 2 keys higher, counting black keys too. Did the tune change?',
    test: [
      { q: 'What do we call moving a whole song to a different key?', a: ['Transposing', 'Tuning', 'Harmonising'], why: 'Every note moves the same way and by the same distance.' },
      { q: "You are in C. The MD says 'take it up a tone'. What is the new key?", a: ['D', 'C♯', 'E'], why: 'A tone is 2 semitones: C to C♯, then C♯ to D.' },
      { q: 'Your line was soh, me, doh in C. What is it in D?', a: ['Still soh, me, doh', 'Lah, fah, ray', 'You need new sol-fa names'], why: 'Your notes moved with doh, so their names stay the same.' }] },
  { title: 'Time signatures made simple', mins: 2, points: ['Beats come in groups. Each group is a bar, or measure, and beat 1 is the strong one.', '4/4 counts to 4 in every bar. 3/4 counts to 3.', 'The top number is how many beats are in a bar. A 4 at the bottom means the crotchet gets 1 beat.'],
    sing: "If your clapping fights the drummer, check whether you are both counting to the same number.", home: 'Sing Amazing Grace and count 1, 2, 3 under it. Then sing your favourite praise song. Is it in 4/4 or 3/4?',
    test: [
      { q: 'What does the top number of a time signature tell you?', a: ['How many beats are in each bar', 'How fast the song is', 'How many singers are needed'], why: '3 on top means 3 beats in every bar.' },
      { q: 'A song makes you count 1, 2, 3, 1, 2, 3. What is the time signature?', a: ['3/4', '4/4', '1/4'], why: '3 crotchet beats in each bar. Amazing Grace moves like that.' },
      { q: 'What do we call one group of beats?', a: ['A bar', 'A key', 'A scale'], why: 'Americans call it a measure.' }] },
  { title: "What the band's finger signs mean", mins: 2, points: ['Each note of the scale has a number: doh 1, ray 2, me 3, fah 4, soh 5, lah 6, te 7.', 'When 4 fingers go up, the band plays the chord built on fah.', 'The number stays the same in every key. Only the letter changes.'],
    sing: 'When you see 1, 4 or 5, you already have a note that fits: doh, fah or soh.', home: "At your next rehearsal, watch the music director's hand. When he shows 1, 4 or 5, sing doh, fah or soh. Did it fit?",
    test: [
      { q: 'The music director raises 4 fingers. Which chord does he want?', a: ['The chord built on fah', 'The chord built on soh', 'The chord built on me'], why: 'Doh 1, ray 2, me 3, fah 4.' },
      { q: 'Which number is soh?', a: ['5', '4', '6'], why: 'Soh is the 5th note of the scale, so it gets your whole hand.' },
      { q: 'The key changes from C to G. What happens to the 4?', a: ['It is still 4, but it is now C', 'It becomes 5', 'It is still F'], why: 'In C, the 4 is F. In G, the 4 is C. The number does not change.' }] },
  { title: 'Rests, dots and cut-offs', mins: 2, points: ['A rest is silence that you count.', 'A dot makes a note longer by half, so a dotted minim is 3 beats.', 'A clean cut-off is when everybody stops together on the same beat.'],
    sing: 'A rest is often a good place to breathe, but keep counting.', home: 'Pick a song where your part has to wait. Count the silence before you come back in. Were you early, late or on time?',
    test: [
      { q: 'What do you do during a rest?', a: ['Stay silent and keep counting', 'Stop counting', 'Hold the last note'], why: 'If you stop counting, you will come back in at the wrong time.' },
      { q: 'How many beats is a dotted minim, when a crotchet is 1 beat?', a: ['3', '2', '4'], why: 'A minim is 2 beats, and the dot adds half of that.' },
      { q: 'What makes a cut-off clean?', a: ['Everybody stops on the same beat', 'Everybody gets softer', 'The loudest singer decides'], why: 'Agree on the beat before you start.' }] }
];
