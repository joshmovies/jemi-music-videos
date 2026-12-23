cd /home/claude/raw
B=https://raw.githubusercontent.com/joshmovies/jemi-music-videos/main/theory
i=1
for n in L01_What_is_a_note L02_Naming_the_notes L03_What_the_black_keys_are_really_for L04_Octaves_and_middle_C L05_Your_voice_type L06_The_stave_and_ledger_lines L07_The_treble_clef_and_the_bass_clef L08_Finding_your_part_on_the_music_sheet L09_The_major_scale L10_The_beat; do
 o=/home/claude/app/video/$(printf L%02d $i); i=$((i+1))
 curl -s -o t.mp4 $B/$n.mp4; curl -s -o t.png $B/${n}_cover.png
 ffmpeg -v error -y -i t.mp4 -vf scale=720:-2,fps=30 -c:v libx264 -preset veryfast -crf 28 -maxrate 900k -bufsize 1800k -pix_fmt yuv420p -c:a aac -b:a 80k -movflags +faststart $o.mp4
 ffmpeg -v error -y -i t.png -vf scale=540:-2 -quality 80 $o.webp
 echo $o $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 $o.mp4)
done; rm t.*; echo DONE
