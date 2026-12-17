#!/bin/bash
set -eo pipefail
ffmpeg -v error -y -i dist/Qinglan-HDR.mp4 -map 0 -c copy -bsf:v 'hevc_metadata=colour_primaries=9:transfer_characteristics=16:matrix_coefficients=9:video_full_range_flag=0' -color_primaries:v bt2020 -color_trc:v smpte2084 -colorspace:v bt2020nc -tag:v hvc1 -movflags +write_colr+faststart dist/HDR.mp4
ffmpeg -v error -y -i dist/Qinglan.mp4 -map 0 -c copy -bsf:v 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0' -color_primaries:v bt709 -color_trc:v bt709 -colorspace:v bt709 -movflags +write_colr+faststart dist/SDR.mp4
ffmpeg -v error -y -i dist/Qinglan-Master.mov -map 0 -c copy -bsf:v 'prores_metadata=color_primaries=bt709:color_trc=bt709:colorspace=bt709' -color_primaries:v bt709 -color_trc:v bt709 -colorspace:v bt709 -movflags +write_colr+faststart dist/Master.mov
for f in dist/{HDR.mp4,SDR.mp4,Master.mov};do ffprobe -v error -select_streams v -show_entries stream=codec_name,profile,width,height,nb_frames,duration,pix_fmt,avg_frame_rate,color_transfer,color_primaries,color_space -of compact "$f";done
