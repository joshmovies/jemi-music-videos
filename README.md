# MusicMentor app

A daily singing and music theory app by JEMI. Version 1.

- `index.html`, `app.css`, `app.js`: screens, lesson unlocking, points, streak
- `voice.js`: pitch detection, exercises, scoring and feedback rules (the rubric is in `scoreExercise` and `advise`)
- `lessons.js`: lessons and tests, from the approved Season 1 v2 curriculum. Add a lesson by adding its video and cover to `video/` and one entry here
- `sw.js`: offline copy. Bump `V` on every release

Progress is saved on each singer's phone. Recordings never leave the phone. Lesson videos here are small copies of the ones in the `main` branch.
