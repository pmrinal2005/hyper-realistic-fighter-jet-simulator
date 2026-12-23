#!/bin/bash
f=$1; shift; cd /tmp/qa/h; /tmp/qa/node_modules/.bin/esbuild $f.ts --bundle --platform=node --format=esm --target=es2022 --outfile=$f.mjs --alias:@=/home/user/sandbox/src --log-level=error "--define:import.meta.env={}" && node --max-old-space-size=1500 $f.mjs "$@"
