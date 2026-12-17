#!/bin/bash
set -eo pipefail
clang++ -O3 -std=c++17 film/grade.cpp -o work/grade
python3 film/sound.py
work/grade | ffmpeg -y -v error -f rawvideo -video_size 3840x2160 -framerate 30 -pixel_format rgb48le -i - -i dist/Air.wav -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv422p10le' -c:v prores_ks -threads 5 -profile:v 3 -vendor apl0 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a pcm_s24le -movflags +faststart dist/Qinglan-Master.mov
ffmpeg -v error -y -i dist/Qinglan-Master.mov -c:v libx264 -threads 6 -preset fast -crf 15 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart dist/Qinglan.mp4
