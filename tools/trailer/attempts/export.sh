#!/bin/bash
# tools/trailer/attempts/export.sh out.mp4 [preset] [crf]
set -e; cd "$(dirname "$0")/../../.."; T=shots/tr-attempts; L=57.9
V="[0:v]scale=in_range=pc:out_range=tv,format=yuv420p,eq=brightness=-0.1:saturation=0.8:enable='gte(t,$L)',drawbox=c=black:t=fill:enable='between(t,33.9,34.392)+between(t,$L,$L+0.26)'[a];[a][1:v]overlay=0:0,fade=t=out:st=63.1:d=0.8,format=yuv420p[v]"
A="[2:a]volume=${MUSIC:-1}[m];[3:a]volume=${SFX:-1}[s];[m][s]amix=inputs=2:normalize=0,volume=${GAIN:-0}dB,alimiter=limit=0.84:attack=3:release=80:level=false[o]"
ffmpeg -y -loglevel error -framerate 60 -i $T/film/%05d.jpg -framerate 60 -i $T/titles/%05d.png -i $T/music.wav -i $T/sfx.wav -filter_complex "$V;$A" -map "[v]" -map "[o]" -c:v libx264 -preset ${2:-medium} -crf ${3:-20} -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest "$1"
