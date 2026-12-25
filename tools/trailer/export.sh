#!/bin/bash
# tools/trailer/export.sh out.mp4 [preset] [crf]
set -e; cd "$(dirname "$0")/../.."; T=shots/tr; L=67.24
V="[0:v]eq=gamma=1.18:contrast=1.03:saturation=1.08:enable='between(t,29.80,35.02)',eq=brightness=-0.13:saturation=0.8:enable='gte(t,$L)',fade=t=in:st=0:d=1.1[a];[a]drawbox=c=black:t=fill:enable='between(t,$L,$L+0.28)'[b];[b][1:v]overlay=0:0:format=auto,fade=t=out:st=72.6:d=0.8,format=yuv420p[v]"
A="[2:a]volume=${MUSIC:-1}[m];[3:a]volume=${SFX:-1}[s];[m][s]amix=inputs=2:normalize=0,volume=${GAIN:-0}dB,alimiter=limit=0.84:attack=3:release=80:level=false[o]"
ffmpeg -y -loglevel error -framerate 60 -i $T/film/%05d.jpg -framerate 60 -i $T/titles/%05d.png -i $T/music.wav -i $T/sfx.wav -filter_complex "$V;$A" -map "[v]" -map "[o]" -c:v libx264 -preset ${2:-slow} -crf ${3:-17} -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest "$1"
