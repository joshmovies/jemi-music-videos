cd /home/claude/raw
B=https://raw.githubusercontent.com/joshmovies/jemi-music-videos/main/theory
i=1
for n in L01_What_is_a_note L02_Naming_the_notes L03_What_the_black_keys_are_really_for L04_Octaves_and_middle_C L05_Your_voice_type L06_The_stave_and_ledger_lines L07_The_treble_clef_and_the_bass_clef L08_Finding_your_part_on_the_music_sheet L09_The_major_scale L10_The_beat L11_Doh_is_home L12_How_long_to_hold_a_note L13_Changing_the_key L14_Time_signatures_made_simple L15_What_the_band_s_finger_signs_mean L16_Rests_dots_and_cut_offs L17_Intervals_steps_and_3rds L18_Upbeats_and_syncopation L19_4ths_5ths_and_octaves L20_Feeling_in_threes_6_8_and_triplets L21_6ths_7ths_and_songs_you_know L22_Major_and_minor_chords L23_The_1_4_and_5_chords; do
 o=/home/claude/app/video/$(printf L%02d $i); i=$((i+1))
 curl -s -o t.mp4 $B/$n.mp4; curl -s -o t.png $B/${n}_cover.png
 ffmpeg -v error -y -i t.mp4 -vf scale=720:-2,fps=30 -c:v libx264 -preset veryfast -crf 28 -maxrate 900k -bufsize 1800k -pix_fmt yuv420p -c:a aac -b:a 80k -movflags +faststart $o.mp4
 ffmpeg -v error -y -i t.png -vf scale=540:-2 -quality 80 $o.webp
 echo $o $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 $o.mp4)
done; rm t.*; echo DONE
# App copies only: videos 8 and 23 promised a lesson that is not the next one, so that line is cut out. TikTok and YouTube keep the full videos.
# 8 said "why a sharp still counts 3 notes later" (the next one is the major scale). 23 says "find your harmony": when video 24 is added after it, use the full 23 again and put L24 in next.json
cut() { ffmpeg -v error -y -i $B/$1.mp4 -filter_complex "[0:v]scale=720:-2,fps=30,format=yuv420p,split[p][q];[p]trim=0:$3,setpts=PTS-STARTPTS[v1];[q]trim=start=$4,setpts=PTS-STARTPTS[v2];[v1][v2]xfade=transition=fade:duration=0.2:offset=$5[v];[0:a]asplit[r][s];[r]atrim=0:$3,asetpts=PTS-STARTPTS[a1];[s]atrim=start=$4,asetpts=PTS-STARTPTS[a2];[a1][a2]acrossfade=d=0.2[a]" -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 28 -maxrate 900k -bufsize 1800k -c:a aac -b:a 80k -movflags +faststart /home/claude/app/video/$2.mp4; }
cut L08_Finding_your_part_on_the_music_sheet L08 103.3 108.75 103.1
cut L23_The_1_4_and_5_chords L23 89.65 95.35 89.45
