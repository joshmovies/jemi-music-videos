# MusicMentor app

A daily singing and music theory app by JEMI.

- `index.html`, `app.css`, `app.js`: screens, lesson unlocking, points, streak
- `voice.js`: pitch detection, exercises, scoring and feedback rules (the rubric is in `scoreExercise` and `advise`)
- `state.js`: a singer's progress: checking it, joining 2 copies, totals. Also part of the backend
- `coach.js`: the coach's note, which looks across recent takes for a repeated fault. Also part of the backend
- `takes.js`: keeps recordings on the phone (first, best and last 3 of each exercise)
- `lessons.js`: lessons and tests, from the approved Season 1 v2 curriculum. Add a lesson by adding its video and cover to `video/` and one entry here
- `sw.js`: offline copy. Bump `V` on every release

`moved.json`: leave `to` empty. To move singers to a new address, put the app there first, then set `to` to that address here and keep this old address online. Each singer gets a one-tap button that carries their progress.

Progress is saved on each singer's phone, and online once they sign in with an email. Recordings never leave the phone.

## Backend

`backend/` is the Google Apps Script "MusicMentor backend". It emails sign-in codes, keeps progress in the Google Sheet "MusicMentor – Singers" and sends daily reminders. To change it: edit `Code.gs`, run `build.sh`, put `paste.gs` into the script, then Deploy > Manage deployments > Edit > New version. Never make a new deployment, or the address changes.

Tests: `node source/test_backend.js`, `python3 source/test_online.py`, `python3 source/test_app.py`.

Lesson videos here are small copies of the ones in the `main` branch.
