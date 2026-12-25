# MusicMentor app

A daily singing and music theory app by JEMI.

- `index.html`, `app.css`, `app.js`: screens, lesson unlocking, points, streak
- `voice.js`: pitch detection, exercises, scoring and feedback rules (the rubric is in `scoreExercise` and `advise`)
- `state.js`: a singer's progress: checking it, joining 2 copies, totals. Also part of the backend
- `coach.js`: the coach's note, which looks across recent takes for a repeated fault. Also part of the backend
- `takes.js`: keeps recordings on the phone (first, best and last 3 of each exercise)
- `lessons.js`: lessons and tests, from the approved Season 1 v2 curriculum. Add a lesson by adding its video and cover to `video/` and one entry here
- `levels.js`: the 3 levels, which lessons belong to each and in what order (53 to 55 are warm-up and voice care, added in 3.0; 109 to 114 and 209 to 212 joined in 3.2, with videos 19 to 23 on 103, 113, 104, 106 and 114; `ADDED` in app.js keeps lessons that were already open from closing), and the reading lessons (text and sound). A curriculum video can be added on top of a reading lesson; the note at the top of the file says how and which match
- Marking limits per level are in `RULE` in `voice.js` and `LIM` in `coach.js`; change both together. Advanced went from 25 to 30 cents in 3.0; the reason and sources are above `RULE`, and `source/test_limit.js` shows what each limit does to a trained singer. Passed appraisals are kept as lessons 901, 902 and 903, so they travel with the rest of a singer's progress
- Weak topics: a question answered wrongly is kept in `miss` (state.js, `answered` and `due`) as lesson.place, for example `101.2`. It comes back after 1, 3 and 7 days, at the start of the next lesson's test or from the card on Today, and is learnt after 3 right answers. So never change the order of the 3 questions in a test. An exercise under 60 in both of its last 2 takes comes back as the next exercise (`weakEx` in app.js)
- `checkup.js`: the vocal check-up. `Q` = questions, `ISSUE` = what can be found, its fix, lessons and where the singer is sent (`to`: blueprint, manual or coach = Joshua), `read` = the rules and their weights. Joshua's rules (23 Dec 2026): the free 14-day plan comes first and 1 offer comes after it. Anybody not sent to a product is sent to him. A singer with pain or lasting hoarseness also gets the line about getting the throat checked (`Plan.CHECKED`), and is still sent to him
- `plan.js`: the 14-day repair plans, 1 for every result in `ISSUE`, the day count and the verdict of the re-test. A fault added to `ISSUE` needs a plan here
- `train.js`: the 3.0 screens: plan, re-test, then and now, warm-up, rhythm, hymns, who sings to you, privacy, delete, league demo
- `rhythm.js`: 10 patterns and how taps are marked. `songs.js`: 5 public-domain hymns in soprano, alto and tenor, made by `source/make_songs.py` from the Open Hymnal Project. Only public-domain hymns or Joshua's own songs may be added
- `voice/`: real singers. `him-2.mp3` and `her-2.mp3` hold an "ah" on every semitone (F2 to G#4, G3 to A5), cut from VocalSet (singers male1 and female2, CC BY 4.0; the credit in Settings > Who sings to you must stay) by `source/voice_notes.py` then `source/build_voice.py`. No voice software: each note is only played slightly faster or slower to reach its pitch. The script writes `voice2.json`, which goes into `BANK` in voice.js. `hymn-*.mp3` are real people singing a first verse, listed in `SUNG` in train.js with their credits (CC BY 2.5, must stay). `trill-*.mp3` are lip trills from VocalSet. A changed file needs a new name, because phones keep the old one
- Layout since 3.5: 4 tabs (Today, Learn, Sing, Progress; the Sing screen is still called `practise` in the code). Today shows 1 big step at a time (`todaySteps` in app.js): warm up, lesson, sing, or the 14-day plan in place of sing. Each feature has 1 home: songs and tools on Sing; the check-up, range, scores, badges and league on Progress; the mentor is the Ask button at the top. New singers see `firstSteps` first. The Learn screen has room for a Singing lessons section: define `Singing.entry()` in singing.js and its card appears above the levels
- `piano.js`: the piano (Sing > The piano, and Find your range > Use the piano): play, find a range, find the key of a song and the keys that fit the singer (`fit`). `voice/piano-1.mp3` is a real grand, Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0 (the credit on the screen must stay), made by `source/build_piano.py`. Key letters are in the serif font because the handwritten G looks like a 6. `Voice.pitch` stops at 1200 Hz, so a sung note above D6 is heard an octave low
- `camera.js`: visual coaching with MediaPipe, on the phone. Limits in `LIM` are our own guesses until real singers are watched
- `track.js`: key and tuning of a backing track. `extras.js`: every screen for these, plus ask the mentor, booking, courses, challenge, badges and the PDF
- `singing.js`: the 25 singing lessons (video, notes, exercise, test, assignment, appraisal). It is hidden from singers until `OPEN` at the top is true; the note there explains the switch, Joshua's private way in (tap the version line in Settings 5 times), and how marks are kept. The app shows `Singing.entry()` at the top of Learn. To add a video: put `S02.mp4` and `S02.webp` from `app_copies/` of ai-sales-video-kit in `video/`, add 2 to `VIDEOS`, bump `V` in sw.js. Videos are streamed and never kept offline. Never change the order of the 3 test questions. `voice/sl-*.mp3` are the sung examples, made by `source/singing_sounds.sh` (VocalSet, CC BY 4.0; the credit on the screen must stay)
- `lib/`: MediaPipe tasks-vision 1.5.0 and jsPDF 4.2.1, unchanged. The phone keeps them between releases; if one is ever replaced, change `lib-1` in sw.js
- `sw.js`: offline copy. Bump `V` on every release

`moved.json`: leave `to` empty. To move singers to a new address, put the app there first, then set `to` to that address here and keep this old address online. Each singer gets a one-tap button that carries their progress.

Progress is saved on each singer's phone, and online once they sign in with an email. Recordings never leave the phone.

## Backend

`backend/` is the Google Apps Script "MusicMentor backend". It emails sign-in codes, keeps progress in the Google Sheet "MusicMentor – Singers" and sends daily reminders. To change it: edit `Code.gs`, run `build.sh`, put `paste.gs` into `Code.gs` and `More.gs` into `More.gs`, then Deploy > Manage deployments > Edit > New version. Never make a new deployment, or the address changes.

Joshua runs these from the Sheet, without code: prices and what is on sale (tab Shop), his free times (My free times, Days off), switches and the challenge prize (Settings), access codes (Access codes). Script properties he types himself: GEMINI (mentor and coach's note) and PAYSTACK (secret key). Without them those parts stay off and say so.

Tests: `node source/test_singing.js`, `python3 source/test_singing_pages.py`, `node source/test_backend.js`, `python3 source/test_online.py`, `python3 source/test_app.py`, `python3 source/test_levels.py` (about 5 minutes), `node source/test_drift.js`, `python3 source/test_weak.py`, `node source/test_more.js`, `node source/test_checkup.js`, `node source/test_track.js`, `python3 source/test_extras.py`, `python3 source/test_camera.py`, `python3 source/test_chin.py`, `node source/test_plan.js`, `node source/test_rhythm.js`, `node source/test_erase.js`, `python3 source/test_layout.py`, `python3 source/test_piano.py`, `python3 source/test_train.py` (the 14 days from start to finish).

Sources for the health lines and drills: NIDCD "Hoarseness" and "Taking care of your voice", NHS "Laryngitis" (don't whisper), Brooks 2014 ("I am excited"), reviews of semi-occluded vocal tract exercises (Pozzali 2024; Mendes 2020), Agawu 2006 and King 1960 (12/8 bell).

Check-up answers stay on the phone (`.ck`). Only numbers go online (`checks` and `plan` in state.js). The Results tab counts finished plans with no names. If any of this changes, change the privacy screen in train.js as well.

Lesson videos here are small copies of the ones in the `main` branch.
- `guide.js`: the "Watch this first" pop-up with an 80-second video (`video/guide-1.mp4`). It covers the app each time it opens, for everybody, until they have watched it to the end. `ON` at the top is the switch. `source/serve_test.js` keeps it out of the other tests unless GUIDE=1. Test: `source/test_guide.py`. The video is made in ai-sales-video-kit (branch music-theory-wip): `lessons/GUIDE`
