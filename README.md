# MusicMentor app

A daily singing and music theory app by JEMI.

- `index.html`, `app.css`, `app.js`: screens, lesson unlocking, points, streak
- `voice.js`: pitch detection, exercises, scoring and feedback rules (the rubric is in `scoreExercise` and `advise`)
- `state.js`: a singer's progress: checking it, joining 2 copies, totals. Also part of the backend
- `coach.js`: the coach's note, which looks across recent takes for a repeated fault. Also part of the backend
- `takes.js`: keeps recordings on the phone (first, best and last 3 of each exercise)
- `lessons.js`: lessons and tests, from the approved Season 1 v2 curriculum. Add a lesson by adding its video and cover to `video/` and one entry here
- `levels.js`: the 3 levels, which lessons belong to each and in what order, and the reading lessons (text and sound). A curriculum video can be added on top of a reading lesson; the note at the top of the file says how and which match
- Marking limits per level are in `RULE` in `voice.js` and `LIM` in `coach.js`; change both together. Passed appraisals are kept as lessons 901, 902 and 903, so they travel with the rest of a singer's progress
- Weak topics: a question answered wrongly is kept in `miss` (state.js, `answered` and `due`) as lesson.place, for example `101.2`. It comes back after 1, 3 and 7 days, at the start of the next lesson's test or from the card on Today, and is learnt after 3 right answers. So never change the order of the 3 questions in a test. An exercise under 60 in both of its last 2 takes comes back as the next exercise (`weakEx` in app.js)
- `checkup.js`: the vocal check-up. `Q` = questions, `ISSUE` = what can be found, its fix, lessons and where the singer is sent (`to`: blueprint, manual or coach = Joshua), `read` = the rules and their weights. Joshua's rule: anybody not sent to a product is sent to him. Never add "see a doctor" or "you don't need to buy" lines
- `camera.js`: visual coaching with MediaPipe, on the phone. Limits in `LIM` are our own guesses until real singers are watched
- `track.js`: key and tuning of a backing track. `extras.js`: every screen for these, plus ask the mentor, booking, courses, challenge, badges and the PDF
- `lib/`: MediaPipe tasks-vision 1.5.0 and jsPDF 4.2.1, unchanged. The phone keeps them between releases; if one is ever replaced, change `lib-1` in sw.js
- `sw.js`: offline copy. Bump `V` on every release

`moved.json`: leave `to` empty. To move singers to a new address, put the app there first, then set `to` to that address here and keep this old address online. Each singer gets a one-tap button that carries their progress.

Progress is saved on each singer's phone, and online once they sign in with an email. Recordings never leave the phone.

## Backend

`backend/` is the Google Apps Script "MusicMentor backend". It emails sign-in codes, keeps progress in the Google Sheet "MusicMentor – Singers" and sends daily reminders. To change it: edit `Code.gs`, run `build.sh`, put `paste.gs` into `Code.gs` and `More.gs` into `More.gs`, then Deploy > Manage deployments > Edit > New version. Never make a new deployment, or the address changes.

Joshua runs these from the Sheet, without code: prices and what is on sale (tab Shop), his free times (My free times, Days off), switches and the challenge prize (Settings), access codes (Access codes). Script properties he types himself: GEMINI (mentor and coach's note) and PAYSTACK (secret key). Without them those parts stay off and say so.

Tests: `node source/test_backend.js`, `python3 source/test_online.py`, `python3 source/test_app.py`, `python3 source/test_levels.py` (about 5 minutes), `node source/test_drift.js`, `python3 source/test_weak.py`, `node source/test_more.js`, `node source/test_checkup.js`, `node source/test_track.js`, `python3 source/test_extras.py`, `python3 source/test_camera.py`, `python3 source/test_chin.py`.

Lesson videos here are small copies of the ones in the `main` branch.
