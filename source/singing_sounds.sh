# The sung examples of the singing lessons. From the video repo (ai-sales-video-kit, branch music-theory-wip), source/voices/heart/sung: sl-f- = a woman, sl-m- = a man.
# "plain" is cut from the app's own voices (her-2, him-2), because the first "straight" clip in the video repo carried a vibrato.
# The man's full vibrato clip is left out: its pitch jumps about, so men hear the woman's. All from VocalSet, CC BY 4.0. on_ and try_ are the 3 onsets of lesson 7, a woman only. The m_ clips are spoken, not sung.
# A changed file needs a new name, because phones keep the old one.
K=${1:-/home/claude/ai-sales-video-kit/source/voices/heart/sung}; cd "$(dirname "$0")/.."; A="volume=7dB,alimiter=limit=0.9:level=false"
for f in $K/*.flac $K/m/*.flac; do n=$(basename $f .flac); w=f; case $f in */m/*) w=m;; esac; case $w-$n in *-straight|m-vibrato_real|m-to_vibrato|*-cmp_*) continue;; esac
 ffmpeg -v error -y -i $f -af "$A" -ac 1 -ar 32000 -b:a 64k voice/sl-$w-$n.mp3; done
ffmpeg -v error -y -ss 50.3151 -t 3 -i voice/her-2.mp3 -af "afade=in:d=0.03,afade=out:st=2.88:d=0.12,volume=3.5dB" -ac 1 -ar 32000 -b:a 64k voice/sl-f-plain.mp3
ffmpeg -v error -y -ss 25.3838 -t 3 -i voice/him-2.mp3 -af "afade=in:d=0.03,afade=out:st=2.88:d=0.12,volume=3.5dB" -ac 1 -ar 32000 -b:a 64k voice/sl-m-plain.mp3
