#!/bin/bash
set -eo pipefail
clang++ -O3 -std=c++17 film/pq.cpp -o work/pq
work/pq | ffmpeg -y -v error -f rawvideo -video_size 3840x2160 -framerate 30 -pixel_format rgb48le -i - -i dist/Air.wav -vf 'scale=out_color_matrix=bt2020:out_range=tv,format=p010le' -c:v hevc_videotoolbox -allow_sw 1 -profile:v main10 -b:v 64M -color_primaries bt2020 -color_trc smpte2084 -colorspace bt2020nc -tag:v hvc1 -c:a aac -b:a 256k -movflags +faststart+write_colr dist/Qinglan-HDR.mp4
