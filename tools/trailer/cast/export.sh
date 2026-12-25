#!/bin/bash
# tools/trailer/cast/export.sh out.mp4 [preset] [crf]
set -e; cd "$(dirname "$0")/../../.."; T=shots/tr-cast; O=59.8
V="[0:v]scale=in_range=pc:out_range=tv,format=yuv420p,fade=t=in:st=0:d=0.8,drawbox=c=black:t=fill:enable='gte(t,$O)'[a];[a][1:v]overlay=0:0,format=yuv420p[v]"
A="[2:a]volume=${MUSIC:-1}[m];[3:a]volume=${SFX:-1}[s];[m][s]amix=inputs=2:normalize=0,volume=${GAIN:-0}dB,alimiter=limit=0.84:attack=3:release=80:level=false[o]"
ffmpeg -y -loglevel error -framerate 60 -i $T/film/%05d.jpg -framerate 60 -i $T/titles/%05d.png -i $T/music.wav -i $T/sfx.wav -filter_complex "$V;$A" -map "[v]" -map "[o]" -c:v libx264 -preset ${2:-medium} -crf ${3:-20} -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest "$1"
