#!/bin/bash
# tools/trailer/tale/export.sh out.mp4 [preset] [crf]
set -e; cd "$(dirname "$0")/../../.."; T=shots/tr-tale
A="[1:a]volume=${MUSIC:-1}[m];[2:a]volume=${SFX:-1}[s];[m][s]amix=inputs=2:normalize=0,volume=${GAIN:-0}dB,alimiter=limit=0.84:attack=3:release=80:level=false[o]"
ffmpeg -y -loglevel error -framerate 60 -i $T/film/%05d.jpg -i $T/music.wav -i $T/sfx.wav -filter_complex "[0:v]scale=in_range=pc:out_range=tv,format=yuv420p[v];$A" -map "[v]" -map "[o]" -c:v libx264 -preset ${2:-medium} -crf ${3:-20} -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest "$1"
