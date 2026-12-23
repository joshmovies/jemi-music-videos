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
      { q: 'A song is at 60 BPM. How long is each beat?', a: ['1 second', 'Half a second', '6 seconds'], why: '60 beats in 60 seconds.' }] }
];
