---
title: MusicMentor stems
emoji: 🎤
colorFrom: green
colorTo: yellow
sdk: gradio
app_file: app.py
pinned: false
license: mit
---
Takes the voice off a song for the MusicMentor app. Demucs (htdemucs) by Meta AI, MIT licence.
Endpoint: `/separate`. In: 1 audio file. Out: the voice and the band, as WAV files. Nothing is kept: files are deleted within the hour.
