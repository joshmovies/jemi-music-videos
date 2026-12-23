/* The 3 levels and their reading lessons (no video). Standard and sources: "MusicMentor marking standard" doc.
   Keys: 51+ Beginner extras, 101+ Intermediate, 201+ Advanced. Video lessons keep keys 0 to 49, in lessons.js.
   path = the order a singer takes them in. body = [text, notes to hear, button label]. A list inside the notes is a chord. In each test the first option is the right one. */
/* When a curriculum video is ready:
   - same topic as a lesson below: put L17.mp4 and L17.webp in /video and add  video: 'L17'  to that lesson. Its text and test stay
   - a new topic: add it to lessons.js as before, then put its key (lesson number minus 1) in the path of the right level
   Which videos match: 101 = 17, 102 = 17 or 22, 103 = 19, 104 = 19 and 21, 105 = 26, 106 = 22, 107 = 24, 201 = 36, 202 = 28, 203 = 31,
   204 = 18, 205 = 29 and 30. Singing strand: 51 = S7 to S10, 52 = S22 and S24, 206 = S20, 207 = S53 and S54, 208 = S51. */
'use strict';
const LEVELS = [null,
  { name: 'Beginner', limit: 'half a semitone', path: [0, 51, 1, 52, 2, 53, 3, 4, 54, 5, 6, 7, 55, 8, 9, 10, 11, 12, 13, 14, 15], about: 'Steps, 3rds, 4ths and 5ths. You see your voice on the line as you sing.' },
  { name: 'Intermediate', limit: 'about a third of a semitone', path: [101, 102, 103, 104, 105, 106, 107, 108], about: 'Octaves, 6ths and scales. You hear the tune once and see your line after you sing.' },
  { name: 'Advanced', limit: 'less than a third of a semitone', path: [201, 202, 203, 204, 205, 206, 207, 208], about: '7ths, semitones, off-beat rhythm and runs. You get doh and read the rest.' }];
const MORE = {
  51: { title: 'Breathing for singing', mins: 3, body: [
    ['Put one hand on your belly and one on your chest, then breathe in. Which hand moved first? If your chest and shoulders went up, that is clavicular breathing. It is shallow, and it makes your neck tight.'],
    ['Now breathe in slowly through your mouth as if you are about to yawn. Let your belly and lower ribs open while your shoulders stay down. That is the breath you want.'],
    ['Next is control. When you sing, don\'t let your ribs fall in at once. Keep them open and let the air go out evenly until the phrase is over.'],
    ['One warning. Singing should never hurt. If your throat hurts or your voice goes hoarse, stop and rest it. If it keeps hurting, or you stay hoarse for more than 3 weeks, get your throat checked.']],
    points: ['Breathe low, with your shoulders still.', 'Make the breath quiet. A noisy breath usually means a tight throat.', 'Let the air go evenly to the end of the phrase.'],
    sing: 'Breathe before the line starts, not when it starts.', home: 'Sing 5 short notes on one pitch, with a quick silent breath after each one. Were your shoulders still?',
    test: [
      { q: 'You breathe in and your shoulders rise. What is that called?', a: ['Clavicular breathing', 'Low breathing', 'Vibrato'], why: 'The breath stayed high in the chest, so it is shallow.' },
      { q: 'What should your breath sound like before a phrase?', a: ['Quiet', 'Loud, so people know you are ready', 'Like a gasp'], why: 'A noisy breath usually means the throat is tight.' },
      { q: 'Your throat starts to hurt while you practise. What do you do?', a: ['Stop and rest', 'Sing louder to clear it', 'Finish the song first'], why: 'Singing should not hurt. Pain is a sign to stop.' }] },
  52: { title: 'How to match a note', mins: 3, body: [
    ['Many people who say "I can\'t sing" have never learnt to match a note. It is a skill, and you can train it.'],
    ['Listen to this note and keep quiet. Can you still hear it in your head after it stops?', [60], 'Hear the note'],
    ['Now sing it. If you are not on it, don\'t jump about. Slide slowly up or down until your voice and the note sound like one sound.', [60, 60], 'Hear it again'],
    ['Use the line in Practise. If your line is under the yellow bar, you are flat, so slide up. If it is above the bar, you are sharp, so slide down.']],
    points: ['Hear the note in your head before you sing it.', 'Flat means too low. Sharp means too high.', 'Slide slowly until you are on it, then hold.'],
    sing: 'The first note decides the line. Get doh right before you move.', home: 'Go to Practise and sing Hold one note 3 times. Did your line stay on the yellow bar?',
    test: [
      { q: 'Your line is below the yellow bar. What are you?', a: ['Flat', 'Sharp', 'Too loud'], why: 'Below the note is flat. Above it is sharp.' },
      { q: 'You are close to the note but not on it. What is the best move?', a: ['Slide slowly until it matches', 'Sing louder', 'Jump to another note'], why: 'A slow slide lets your ear find the exact place.' },
      { q: 'Listen. Is the second note higher, lower or the same?', play: [64, 60], a: ['Lower', 'Higher', 'The same'], why: 'It dropped from me down to doh.' }] },
  53: { title: 'Warm up before you sing', mins: 3, body: [
    ['Would you jump out of bed and run 100 metres? Your voice is made of muscle too. A warm-up takes it from resting to working without a shock.'],
    ['Start with your body. Roll your shoulders, turn your head slowly from side to side and rub the muscles in front of your ears.'],
    ['Then make easy sounds with your mouth nearly closed: a lip trill, a hum, or singing through a straw. Voice teachers call these semi-occluded sounds. They let the vocal folds move with less force.'],
    ['After that, small tunes in the middle of your voice. Go up by 1 semitone each time, and only then to your higher notes.', [57, 59, 61, 59, 57, 58, 60, 62, 60, 58], 'Hear it climb'],
    ['4 or 5 minutes is enough on an ordinary day. The warm-up in Practise takes you through all of it.']],
    points: ['Body first, then easy sounds, then small tunes.', 'A lip trill, a hum and a straw let your voice work with less force.', 'Start in the middle of your voice and climb by semitones.'],
    sing: 'Never let your first note of the day be your highest one.', home: 'Do the warm-up in Practise, then sing a verse. Tomorrow, sing the same verse cold. What is different?',
    test: [
      { q: 'What do you do first in a warm-up?', a: ['Loosen your body', 'Sing your highest note', 'Sing a full song loudly'], why: 'A tight neck and jaw make a tight sound, so free them first.' },
      { q: 'Which of these is a semi-occluded sound?', a: ['A lip trill', 'A shout', 'A wide open "ah"'], why: 'Your mouth is nearly closed, so the folds meet with less force.' },
      { q: 'Listen. How far does the little tune climb the second time?', play: [57, 59, 61, 59, 57, 58, 60, 62, 60, 58], a: ['1 semitone', 'An octave', 'It does not move'], why: 'It started again from the very next key.' }] },
  54: { title: 'Look after your voice', mins: 3, body: [
    ['A guitarist can buy new strings. You can\'t. Your voice is inside you, so the way you live gets into the way you sing.'],
    ['Water works slowly. The water you drink does not touch your vocal folds. It has to go round your body first, so drink through the day and not only 5 minutes before you sing.'],
    ['Rest it between long sessions. If you led praise in the morning and you have rehearsal in the evening, talk less in the afternoon.'],
    ['Smoke dries and irritates your throat, and that includes other people\'s cigarettes and generator fumes. In harmattan the air is dry too, so drink more water.'],
    ['Does very peppery food give you heartburn? The acid can climb to your throat and make it sore. Then eat it early, and not just before you lie down.']],
    points: ['Drink water through the whole day.', 'Rest your voice between long sessions.', 'Keep away from smoke, and watch any food that gives you heartburn.'],
    sing: 'Talk softly before you sing. Shouting over loud speakers uses up the voice you came to sing with.', home: 'Count how many cups of water you drink today. Was most of it before evening?',
    test: [
      { q: 'You sing at 6pm. When should you start drinking water?', a: ['From the morning', '5 minutes before', 'Only when you finish'], why: 'It goes round your body before it reaches the throat, and that takes time.' },
      { q: 'You have 2 rehearsals in 1 day. What do you do between them?', a: ['Talk less and rest your voice', 'Practise your high notes', 'Whisper all afternoon'], why: 'The rest is what gets you through the second one.' },
      { q: 'Why can heartburn trouble a singer?', a: ['Acid can climb to the throat', 'It makes you sing sharp', 'It makes your ears weak'], why: 'Stomach acid irritates the throat, and the voice sits right there.' }] },
  55: { title: 'When your voice is hoarse', mins: 3, body: [
    ['You wake up on Sunday and your voice is rough. What do you do? Many singers drink something hot, clear their throat ten times and sing anyway. That is how a small problem gets bigger.'],
    ['Hoarse means the vocal folds are not closing cleanly, often because they are swollen. If you keep singing on them, they stay swollen.'],
    ['So rest. Talk little and talk softly. Don\'t whisper, because whispering strains the voice too. Drink water, and swallow when you want to clear your throat.'],
    ['When it comes back, start with hums and lip trills for a day or 2 before you sing full songs.'],
    ['Get your throat checked if you have been hoarse for more than 3 weeks. Go at once if it hurts to talk or swallow, if you are coughing blood, if it is hard to breathe, if you feel a lump in your neck, or if your voice has gone completely for more than a few days.']],
    points: ['A hoarse voice needs rest, not effort.', 'Don\'t whisper and don\'t keep clearing your throat.', 'Hoarse for more than 3 weeks? Get your throat checked.'],
    sing: 'It is better to miss 1 Sunday than to sing hoarse for 3 months.', home: 'Who could take your place if you woke up hoarse on the day? Teach that person 1 of your songs.',
    test: [
      { q: 'You are hoarse on the morning you should sing. What is best?', a: ['Rest and let somebody else sing', 'Whisper until it comes back', 'Sing louder to open it up'], why: 'The folds are likely swollen. Singing on them keeps them that way.' },
      { q: 'Why is whispering not a rest?', a: ['It strains the voice too', 'It makes you flat', 'It uses no breath'], why: 'Soft, normal talking is easier on the voice than a whisper.' },
      { q: 'How long can you be hoarse before you must get it checked?', a: ['3 weeks at most', '6 months', '1 year'], why: 'After 3 weeks, somebody should look at your throat. If it hurts, go sooner.' }] },
  101: { title: 'What is an interval?', mins: 5, video: 'L17', body: [
    ['An interval is the distance between 2 notes. To name it, count every step from the first note to the last, and count both ends.'],
    ['Doh to me is doh, ray, me. That is 3 names, so it is a 3rd.', [60, 64], 'Hear a 3rd'],
    ['Doh to soh is doh, ray, me, fah, soh. That is 5 names, so it is a 5th.', [60, 67], 'Hear a 5th'],
    ['When you know the sound of each interval, you stop guessing the next note. You already know how far you are going.']],
    points: ['An interval is the distance between 2 notes.', 'Count both ends when you name it.', 'Doh to me is a 3rd. Doh to soh is a 5th.'],
    sing: 'Before a jump, hear where you are going to land.', home: 'Pick a song you know well. What is the interval between the first 2 different notes?',
    test: [
      { q: 'What interval is doh up to soh?', a: ['A 5th', 'A 4th', 'A 3rd'], why: 'Doh, ray, me, fah, soh. That is 5 names.' },
      { q: 'What interval is ray up to fah?', a: ['A 3rd', 'A 2nd', 'A 4th'], why: 'Ray, me, fah. That is 3 names, counting both ends.' },
      { q: 'Listen. Which jump is bigger?', play: [60, 64, 60, 67], a: ['The second one', 'The first one', 'They are the same'], why: 'The first was doh to me, a 3rd. The second was doh to soh, a 5th.' }] },
  102: { title: 'Major and minor 3rds', mins: 3, body: [
    ['There are 2 kinds of 3rd, and the difference is 1 semitone. A major 3rd is 4 semitones. Doh to me is one.', [60, 64], 'Hear a major 3rd'],
    ['A minor 3rd is 3 semitones. Lah up to doh is one, and so is ray to fah.', [57, 60], 'Hear a minor 3rd'],
    ['Here they are from the same note. Most people hear the major as brighter and the minor as darker.', [60, 64, 60, 63], 'Hear both']],
    points: ['A major 3rd is 4 semitones.', 'A minor 3rd is 3 semitones.', 'Doh to me is major. Ray to fah and lah to doh are minor.'],
    sing: 'Much of the harmony in church is built on 3rds. If yours is flat, the whole chord sounds sour.', home: 'Sing doh to me, then ray to fah. Can you feel that the second one is smaller?',
    test: [
      { q: 'How many semitones are in a major 3rd?', a: ['4', '3', '5'], why: 'Doh to me is 2 tones, which is 4 semitones.' },
      { q: 'Which of these is a minor 3rd?', a: ['Ray to fah', 'Doh to me', 'Fah to lah'], why: 'Ray to fah is 3 semitones. The other 2 are 4 each.' },
      { q: 'Listen. Is this 3rd major or minor?', play: [62, 65], a: ['Minor', 'Major', 'It is not a 3rd'], why: 'It was ray to fah, 3 semitones.' }] },
  103: { title: '4ths and 5ths', mins: 3, body: [
    ['A perfect 4th is 5 semitones. Doh to fah is one.', [60, 65], 'Hear a 4th'],
    ['A perfect 5th is 7 semitones. Doh to soh is one.', [60, 67], 'Hear a 5th'],
    ['Now the useful part. From soh up to the high doh is also a 4th, so a 4th and a 5th together make an octave.', [60, 67, 72], 'Hear a 5th, then a 4th'],
    ['Many tunes start by jumping up a 4th from soh to doh. Listen to how it feels like coming home.', [55, 60], 'Hear soh to doh']],
    points: ['A perfect 4th is 5 semitones.', 'A perfect 5th is 7 semitones.', 'A 5th plus a 4th makes an octave.'],
    sing: 'Land in the middle of the note. Don\'t scoop up to it from below.', home: 'Sing doh, soh, doh, fah, doh with no instrument. Then check the last doh. Did it stay where it started?',
    test: [
      { q: 'What interval is soh up to the high doh?', a: ['A 4th', 'A 5th', 'An octave'], why: 'Soh, lah, te, doh. That is 4 names.' },
      { q: 'How many semitones are in a perfect 5th?', a: ['7', '5', '8'], why: 'Doh to soh is 7 semitones.' },
      { q: 'Listen. Is this a 4th or a 5th?', play: [60, 65], a: ['A 4th', 'A 5th', 'An octave'], why: 'It was doh to fah, 5 semitones.' }] },
  104: { title: '6ths and octaves', mins: 3, body: [
    ['An octave is 12 semitones, from one doh to the next. The 2 notes feel like the same note, one high and one low.', [60, 72], 'Hear an octave'],
    ['A major 6th is 9 semitones. Doh to lah is one.', [60, 69], 'Hear a major 6th'],
    ['A minor 6th is 8 semitones. Me up to the high doh is one.', [64, 72], 'Hear a minor 6th'],
    ['These jumps are wide, so singers often push and go sharp, or hold back and land flat. Take your breath before the jump and keep your chin level.']],
    points: ['An octave is 12 semitones.', 'A major 6th is 9 semitones. A minor 6th is 8.', 'Breathe before the jump, not on it.'],
    sing: 'Don\'t lift your chin to reach the top note.', home: 'Record yourself from the side while you sing doh to the high doh. Did your chin go up?',
    test: [
      { q: 'What interval is doh up to lah?', a: ['A major 6th', 'A perfect 5th', 'An octave'], why: 'Doh, ray, me, fah, soh, lah. That is 6 names.' },
      { q: 'When do you breathe for a big jump?', a: ['Before the jump', 'On the high note', 'After the high note'], why: 'The breath has to be ready before you need it.' },
      { q: 'Listen. Which one is this?', play: [60, 72], a: ['An octave', 'A 6th', 'A 5th'], why: 'Doh to the next doh, 12 semitones.' }] },
  105: { title: 'The minor scale: lah to lah', mins: 3, body: [
    ['You know doh to doh, the major scale. If you sing the same notes but start and finish on lah, you get the natural minor scale.', [57, 59, 60, 62, 64, 65, 67, 69], 'Hear lah to lah'],
    ['Nothing was changed. Only home moved. The small steps are still te to doh and me to fah.'],
    ['Compare them. Major first, then minor.', [60, 62, 64, 65, 67, 57, 59, 60, 62, 64], 'Hear both'],
    ['A minor uses the same notes as C major, so musicians call A the relative minor of C.']],
    points: ['The natural minor scale runs from lah to lah.', 'The semitones are still te to doh and me to fah.', 'A minor is the relative minor of C major.'],
    sing: 'In a minor song, lah is home. Keep it strong in your head.', home: 'Think of 3 songs you sing in church or at home. Which one feels like it ends on lah?',
    test: [
      { q: 'Which note is home in the natural minor scale?', a: ['Lah', 'Doh', 'Soh'], why: 'The minor scale starts and ends on lah.' },
      { q: 'What is the relative minor of C major?', a: ['A minor', 'C minor', 'G minor'], why: 'Lah in C major is A.' },
      { q: 'Listen. Is this major or minor?', play: [57, 59, 60, 62, 64], a: ['Minor', 'Major', 'Neither'], why: 'It climbed lah, te, doh, ray, me.' }] },
  106: { title: 'What a chord is made of', mins: 3, body: [
    ['A chord is 3 or more notes sounding together. The simplest kind is a triad, which has 3 notes.'],
    ['Doh, me and soh make a major triad. First you will hear them one by one, then together.', [60, 64, 67, [60, 64, 67]], 'Hear a major triad'],
    ['Lah, doh and me make a minor triad.', [57, 60, 64, [57, 60, 64]], 'Hear a minor triad'],
    ['The bottom note names the chord and is called the root. The middle note is the 3rd, and it decides whether the chord is major or minor.']],
    points: ['A triad has 3 notes: root, 3rd and 5th.', 'Doh me soh is major. Lah doh me is minor.', 'The 3rd decides major or minor.'],
    sing: 'If you are singing the 3rd, your tuning colours the whole choir.', home: 'With 2 friends, sing doh, me and soh together. Who is singing the 3rd?',
    test: [
      { q: 'How many notes are in a triad?', a: ['3', '2', '4'], why: 'Root, 3rd and 5th.' },
      { q: 'Which note decides whether a triad is major or minor?', a: ['The 3rd', 'The root', 'The 5th'], why: 'A major 3rd makes it major. A minor 3rd makes it minor.' },
      { q: 'Listen. Is this chord major or minor?', play: [[57, 60, 64]], a: ['Minor', 'Major', 'It is not a chord'], why: 'It was lah, doh and me together.' }] },
  107: { title: 'Holding your harmony part', mins: 3, body: [
    ['Harmony is a second tune that fits with the first. A common one stays a 3rd above the melody.'],
    ['Here is a melody: doh, ray, me, ray, doh.', [60, 62, 64, 62, 60], 'Hear the melody'],
    ['Here is the part a 3rd above it: me, fah, soh, fah, me.', [64, 65, 67, 65, 64], 'Hear the harmony'],
    ['Now both together. Can you follow the top part from start to finish without falling into the melody?', [[60, 64], [62, 65], [64, 67], [62, 65], [60, 64]], 'Hear both']],
    points: ['Harmony is a tune of its own. Learn it alone first.', 'A 3rd above doh, ray, me is me, fah, soh.', 'Listen to the other part, but keep singing yours.'],
    sing: 'Know your first note before the song starts. Most people lose their part right there.', home: 'Record a simple melody, then play it back and sing a 3rd above it. Where did you fall into the melody?',
    test: [
      { q: 'The melody sings doh, ray, me. What is a 3rd above it?', a: ['Me, fah, soh', 'Soh, lah, te', 'Ray, me, fah'], why: 'A 3rd above doh is me, above ray is fah, above me is soh.' },
      { q: 'What is the best first step when you learn a harmony part?', a: ['Sing it alone until it is a tune you know', 'Sing it with the whole choir at once', 'Follow whoever is loudest'], why: 'If you can\'t sing it alone, you won\'t hold it against another part.' },
      { q: 'Listen. How many notes sound together each time?', play: [[60, 64], [62, 65]], a: ['2', '1', '3'], why: 'The melody and one harmony part a 3rd above.' }] },
  108: { title: 'Staying in key with no instrument', mins: 3, body: [
    ['When a choir sings without a keyboard, the key often sinks bit by bit. The worst part is that the singers may not notice until the keyboardist comes back in.'],
    ['Here is doh, a short line, and doh again at the end. The last doh is the same as the first.', [60, 64, 67, 65, 62, 60], 'Hear a line that stays'],
    ['This time the last doh is a semitone low. Did you catch it?', [60, 64, 67, 64, 61, 59], 'Hear a line that sinks'],
    ['Falling lines are the usual place to sink. Keep the steps down small and the steps up full.']],
    points: ['Keep doh in your head for the whole song.', 'Falling lines are where the key usually sinks.', 'Check your last note against the first.'],
    sing: 'On repeated notes, sing each one as if it is slightly higher. That stops the slow sink.', home: 'Play a doh, sing a full verse with no music, then play that doh again. How far did you move?',
    test: [
      { q: 'Where does a choir usually lose the key?', a: ['On falling lines', 'On the first note', 'On rests'], why: 'Steps going down are easy to make too big.' },
      { q: 'How can you check that you stayed in key?', a: ['Play the first doh again at the end', 'Ask who sang loudest', 'Sing it faster'], why: 'If the doh has moved, the key moved.' },
      { q: 'Listen to the first and last notes. Are they the same?', play: [60, 64, 62, 59], a: ['No, the last is lower', 'Yes, they are the same', 'No, the last is higher'], why: 'It started on C and ended a semitone below.' }] },
  201: { title: 'Sight-singing from sol-fa', mins: 4, body: [
    ['Sight-singing means you see the music and sing it, without anybody teaching you the tune first.'],
    ['Before you sing, do 3 things. Find doh. Sing doh, me, soh, me, doh in your head so the key is fixed. Then look through the line for jumps.', [60, 64, 67, 64, 60], 'Fix the key'],
    ['Now try this one before you listen: doh, me, ray, fah, me, doh.', [60, 64, 62, 65, 64, 60], 'Check yourself'],
    ['When you miss a note, don\'t stop. Keep the beat and join again on the next note you are sure of. In a choir, stopping is worse than one wrong note.']],
    points: ['Find doh, fix the key, then look for jumps.', 'Keep the beat even when you miss a note.', 'Look one or two notes ahead of your voice.'],
    sing: 'Your eyes should be ahead of your mouth.', home: 'Open a hymn in sol-fa that you don\'t know. Sing the first line, then check it with a keyboard app.',
    test: [
      { q: 'What do you find first before you sight-sing?', a: ['Doh', 'The highest note', 'The last note'], why: 'Every other note is measured from doh.' },
      { q: 'You miss a note while sight-singing with a choir. What next?', a: ['Keep the beat and join again', 'Stop and start over', 'Slow down'], why: 'The choir won\'t wait. Find the next note you are sure of.' },
      { q: 'Listen. Which line is this?', play: [60, 64, 62, 65], a: ['Doh me ray fah', 'Doh ray me fah', 'Doh soh fah me'], why: 'It went up a 3rd, down a step, then up a 3rd.' }] },
  202: { title: '7ths: the notes that pull', mins: 3, body: [
    ['A major 7th is 11 semitones. Doh up to te is one. It sits 1 semitone under the octave, so it wants to rise.', [60, 71, 72], 'Hear te pull to doh'],
    ['A minor 7th is 10 semitones. Soh up to the fah above it is one.', [55, 65], 'Hear a minor 7th'],
    ['Put te and ray inside that jump and you get the chord soh, te, ray, fah. It is called the dominant 7th, and it pulls strongly back to doh.', [55, 59, 62, 65, [55, 59, 62, 65], [55, 60, 64]], 'Hear it go home']],
    points: ['A major 7th is 11 semitones. A minor 7th is 10.', 'Te pulls up to doh.', 'Soh te ray fah is the dominant 7th chord.'],
    sing: 'For a 7th, think of the octave first, then come down a little.', home: 'Sing doh to the high doh, then doh to te. Was your te close enough to doh?',
    test: [
      { q: 'How many semitones are in a major 7th?', a: ['11', '10', '12'], why: 'It is 1 semitone short of an octave.' },
      { q: 'Where does te want to go?', a: ['Up to doh', 'Down to soh', 'It wants to stay'], why: 'It is only a semitone below doh.' },
      { q: 'Which notes make the dominant 7th chord?', a: ['Soh te ray fah', 'Doh me soh te', 'Lah doh me soh'], why: 'It is built on soh, the 5th note of the scale.' }] },
  203: { title: 'Chromatic notes', mins: 3, body: [
    ['Chromatic notes are the ones outside the key. They sit between the sol-fa notes you already know.'],
    ['When a note is raised, its name ends in "e". Doh becomes de, ray becomes re, fah becomes fe and soh becomes se.', [60, 61, 62, 63, 64], 'Hear doh de ray re me'],
    ['When te is lowered it becomes ta. You hear ta often in gospel and highlife.', [72, 71, 72, 70], 'Hear te, then ta'],
    ['Most singers make these steps too big. A semitone is very small, so move less than you think.']],
    points: ['Chromatic notes are outside the key.', 'Raised notes end in "e": de, re, fe, se.', 'Lowered te is called ta.'],
    sing: 'Hear the note after the chromatic one. It tells you where to aim.', home: 'Sing doh, de, ray slowly with a keyboard app. Did de sit in the middle, or did you jump to ray?',
    test: [
      { q: 'What is fah called when it is raised a semitone?', a: ['Fe', 'Ta', 'Se'], why: 'Raised notes end in "e", so fah becomes fe.' },
      { q: 'What is ta?', a: ['Te lowered by a semitone', 'Lah lowered by a semitone', 'Doh raised by a semitone'], why: 'Ta sits between lah and te.' },
      { q: 'Listen. Did the tune move by tones or semitones?', play: [60, 61, 62, 63], a: ['Semitones', 'Tones', '3rds'], why: 'Each step went to the very next key.' }] },
  204: { title: 'Singing off the beat', mins: 5, video: 'L18', body: [
    ['When you put the weight between the beats, or on a weak beat, that is called syncopation. Afrobeats, highlife and gospel are full of it.'],
    ['Clap a steady 1, 2, 3, 4. Now say "and" between each clap: 1 and 2 and 3 and 4 and. The "ands" are the off-beats.'],
    ['Some songs also start before beat 1, like Oh When the Saints. Those early notes are called an upbeat, or pickup. If you wait for beat 1 there, you will come in late.'],
    ['The mistake is to rush. Singers feel the gap and come in early. Keep the beat going in your body, and place the note exactly on the "and".']],
    points: ['Syncopation puts weight off the main beat.', 'An upbeat, or pickup, comes before the first beat 1.', 'Keep the beat in your body so you don\'t rush.'],
    sing: 'Tap your foot on the beat while your voice comes in on the "and".', home: 'Play a highlife or Afrobeats song. Clap the beat and say only the "ands". How long did you last?',
    test: [
      { q: 'What is syncopation?', a: ['Weight placed off the main beat', 'Singing very fast', 'Changing the key'], why: 'The weight falls between the beats or on a weak one.' },
      { q: 'You count "1 and 2 and". Which words are the off-beats?', a: ['The "ands"', 'The numbers', 'All of them'], why: 'The numbers are the beats. The "ands" fall between them.' },
      { q: 'What usually goes wrong with off-beat singing?', a: ['The singer rushes', 'The singer goes flat', 'The singer runs out of breath'], why: 'People feel the gap and come in too early.' }] },
  205: { title: 'Clean runs', mins: 3, body: [
    ['A run is many notes on one syllable. A good run is a set of clear notes. A bad one is a slide that only sounds like a run.'],
    ['Many gospel runs come from 5 notes: doh, ray, me, soh and lah. That is the major pentatonic scale.', [60, 62, 64, 67, 69, 67, 64, 62, 60], 'Hear the 5 notes'],
    ['Learn it slowly, in groups of 3 or 4 notes. Speed up only when every note is clear. If the notes blur, go back to the last speed that was clean.'],
    ['Then ask yourself whether the song needs it. A run on every line tires the listener.']],
    points: ['Every note in a run must be clear.', 'The major pentatonic is doh ray me soh lah.', 'Learn it slowly, then build the speed.'],
    sing: 'Stay light. Heavy volume slows a run down.', home: 'Sing the 5-note run at 3 speeds and record each one. At which speed did the notes start to blur?',
    test: [
      { q: 'Which notes make the major pentatonic scale?', a: ['Doh ray me soh lah', 'Doh ray me fah soh', 'Doh me soh te doh'], why: 'It leaves out fah and te.' },
      { q: 'Your run is blurring. What do you do?', a: ['Go back to a speed where every note is clear', 'Sing it louder', 'Sing it faster to hide it'], why: 'Speed is built on clean slow practice.' },
      { q: 'How many different notes are in this run?', play: [60, 62, 64, 67, 69], a: ['5', '4', '7'], why: 'Doh, ray, me, soh, lah.' }] },
  206: { title: 'Vibrato and style', mins: 3, body: [
    ['Vibrato is a small, regular wave in the pitch of a held note. In trained voices it is usually about 5 to 7 waves a second.'],
    ['Slower than about 5 can sound tired. Faster than about 8 can sound nervous.'],
    ['It is a choice of style. Classical singers use it on most long notes. Many pop and gospel singers hold the note straight, then let the vibrato in at the end.'],
    ['Don\'t make it by shaking your jaw or your belly. It comes when the breath is steady and the throat is free.']],
    points: ['Vibrato is a regular wave in the pitch.', 'About 5 to 7 waves a second is usual.', 'A straight note is also correct. It depends on the style.'],
    sing: 'First hold the note straight and in tune. Vibrato will not hide a flat note.', home: 'Listen to 2 singers you admire. Do they start the long notes straight or with vibrato?',
    test: [
      { q: 'What is vibrato?', a: ['A small regular wave in the pitch', 'A slide from one note to another', 'A very loud note'], why: 'The pitch moves slightly above and below the note, evenly.' },
      { q: 'About how fast is normal vibrato?', a: ['5 to 7 waves a second', '1 to 2 waves a second', '15 to 20 waves a second'], why: 'Slower sounds like a wobble. Much faster sounds nervous.' },
      { q: 'A singer holds a long note with no vibrato. Is that wrong?', a: ['No, it is a choice of style', 'Yes, always', 'Yes, except in church'], why: 'Many styles use straight notes on purpose.' }] },
  207: { title: 'Stage and microphone', mins: 3, body: [
    ['Hold the microphone by the handle, close to your mouth, and point the top at your mouth. If you cover the head with your hand, the sound gets muddy and it is more likely to whistle.'],
    ['Come very close and your voice sounds deeper and warmer. Move back a little for your loudest notes so they don\'t distort.'],
    ['That whistle is called feedback. It happens when the microphone picks up its own sound from a speaker. Don\'t point it at the speakers, and don\'t walk in front of them with it.'],
    ['Now look up. Choose 3 people in different parts of the room and sing to each of them. If your eyes are closed all through, people feel left out.']],
    points: ['Hold the handle, not the head of the microphone.', 'Move back slightly for loud notes.', 'Never point the microphone at a speaker.'],
    sing: 'Practise holding something the size of a microphone, so your hand learns its place.', home: 'Record a full song on video. How many times did you look up?',
    test: [
      { q: 'What causes the loud whistle called feedback?', a: ['The microphone picks up the speaker', 'Singing out of tune', 'A weak battery'], why: 'The sound goes round and round between the speaker and the microphone.' },
      { q: 'What do you do with the microphone on your loudest note?', a: ['Move it back a little', 'Press it to your lips', 'Cover the head'], why: 'A little distance stops the sound from distorting.' },
      { q: 'Where do you hold a handheld microphone?', a: ['On the handle', 'Around the head', 'At the very end of the cable'], why: 'Covering the head changes the sound and invites feedback.' }] },
  208: { title: 'Leading other singers', mins: 4, body: [
    ['When you lead, your job is to make it easy for other people to sing. That starts with the key.'],
    ['Test the highest note of the song with ordinary singers, not your best soprano. If they strain, bring the key down.'],
    ['Then give a clear start. Play or sing doh, give the speed, and breathe where everybody can see you. People come in on your breath.', [60, 64, 67, 60], 'Hear a key being given'],
    ['Teach one part at a time, in short pieces. Sing it, let them sing it back, and correct one thing. If you correct 5 things at once, they will remember none.']],
    points: ['Choose a key that ordinary singers can reach.', 'Give doh, the speed and a clear breath.', 'Correct one thing at a time.'],
    sing: 'Sing the melody simply when people need to follow you. Keep the runs for later.', home: 'Teach somebody one line of a song in under 3 minutes. What did you have to repeat?',
    test: [
      { q: 'Who should you test the highest note with?', a: ['Ordinary singers', 'Your best soprano', 'The keyboardist'], why: 'The key has to suit the people who will sing it.' },
      { q: 'How do you bring everybody in together?', a: ['Give doh, the speed and a clear breath', 'Shout "go"', 'Start and let them catch up'], why: 'They get the note, the speed and the moment to start.' },
      { q: 'Your singers made 4 mistakes. What do you correct first?', a: ['One thing', 'All 4 at once', 'Nothing'], why: 'People fix one clear thing faster than 4 at once.' }] }
};
if (typeof module !== 'undefined') module.exports = { LEVELS, MORE };
