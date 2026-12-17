#!/bin/bash
set -eo pipefail
export WIDTH=${WIDTH:-1280} SPP=${SPP:-6} OUT=${OUT:-work/pathframes}
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" -b dist/Qinglan.blend --python-exit-code 1 --python film/sequence.py
ffmpeg -v error -y -framerate 30 -start_number 1 -i "$OUT/frame-%04d.png" -i dist/Air.wav -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -threads 4 -c:v libx264 -preset fast -crf 15 -bsf:v 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0' -color_primaries:v bt709 -color_trc:v bt709 -colorspace:v bt709 -movflags +write_colr+faststart -c:a aac -b:a 256k dist/Cycles.mp4
python3 film/verify.py dist/Cycles.mp4
