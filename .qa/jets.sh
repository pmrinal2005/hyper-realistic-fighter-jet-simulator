#!/bin/bash
# jets.sh <json> <out.jpg>
cd /tmp/qa/node && /home/user/sandbox/node_modules/.bin/esbuild jets.ts --bundle --platform=node --format=esm --outfile=/tmp/qa/node/jets.out.mjs --define:import.meta.env='{}' --log-level=error && node jets.out.mjs "$1" && convert -size $(cat /tmp/qa/jets.txt) -depth 8 rgba:/tmp/qa/jets.rgba -alpha off -quality 88 $2 && [ -n "$3" ] && convert -size 1024x1024 -depth 8 rgba:/tmp/qa/atlas.rgba -alpha off -quality 88 $3; exit 0
