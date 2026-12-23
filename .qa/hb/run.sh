#!/bin/bash
f=$1; shift; cd /tmp/qa/hb; npx --no-install esbuild $f.ts --bundle --platform=node --format=esm --target=es2022 --outfile=$f.mjs --alias:@=/tmp/repo/src --log-level=error "--define:import.meta.env={}" && node --max-old-space-size=1500 $f.mjs "$@"
