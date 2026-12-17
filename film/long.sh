#!/bin/bash
# Encode as each group of frames completes. Keep grouped masters restartable.
set -euo pipefail
mkdir -p work/return dist
clang++ -O3 -std=c++17 film/grade.cpp -o work/return/grade
clang++ -O3 -std=c++17 film/pq.cpp -o work/return/pq
raw=(-v error -y -f rawvideo -video_size 3840x2160 -framerate 30 -pixel_format rgb48le -i -)
tags=(-color_primaries bt709 -color_trc bt709 -colorspace bt709)
check(){
 local count
 count=$(ffprobe -v error -select_streams v -show_entries stream=nb_frames -of csv=p=0 "$1")
 test "$count" = "$2"
}
for kind in master standard hdr;do : > work/return/$kind.txt;done
for ((i=0;i<990;i+=60));do
 end=$((i+60));if ((end>990));then end=990;fi
 for kind in master standard hdr;do echo "file '$kind$i.mov'" >>work/return/$kind.txt;done
 if [[ -f work/return/ok$i ]];then continue;fi
 last=$(printf 'work/movie/%04d.half' $((end-1)))
 while ! test -s "$last"; do sleep 3; done
 echo "Grading frames $i..$((end-1))"
 work/return/grade "$i" "$end" | ffmpeg "${raw[@]}" -filter_complex_threads 2 -filter_complex '[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv422p10le,split[m][s];[s]format=yuv420p[v]' -map '[m]' -c:v prores_ks -threads 4 -profile:v 3 -vendor apl0 "${tags[@]}" work/return/master$i.mov -map '[v]' -c:v libx264 -threads 4 -preset fast -crf 15 "${tags[@]}" work/return/standard$i.mov
 work/return/pq "$i" "$end" | ffmpeg "${raw[@]}" -vf 'scale=out_color_matrix=bt2020:out_range=tv,format=p010le' -c:v hevc_videotoolbox -allow_sw 1 -profile:v main10 -b:v 64M -color_primaries bt2020 -color_trc smpte2084 -colorspace bt2020nc -tag:v hvc1 work/return/hdr$i.mov
 for kind in master standard hdr;do check "work/return/$kind$i.mov" "$((end-i))";done
 touch "work/return/ok$i"
 if [[ "${CLEAN:-0}" == 1 ]];then
   for ((j=i;j<end;j++));do rm "$(printf 'work/movie/%04d.half' "$j")";done
 fi
 echo "Verified $end frames"
done
python3 film/sound.py
join(){
 local kind=$1 target=$2;shift 2
 ffmpeg -y -v error -f concat -safe 0 -i "work/return/$kind.txt" -i dist/Air.wav -map 0:v -map 1:a -c:v copy "$@" -movflags +faststart "$target"
 check "$target" 990
}
join master dist/Qinglan-Master.mov -c:a pcm_s24le
join standard dist/Qinglan.mp4 -c:a aac -b:a 256k
join hdr dist/Qinglan-HDR.mp4 -c:a aac -b:a 256k -tag:v hvc1
bash film/tag.sh
python3 film/verify.py dist/SDR.mp4 dist/HDR.mp4 dist/Master.mov
