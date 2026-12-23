cd ~/sandbox; export PATH=/tmp/bin:$PATH; node native/build.mjs 2>&1 | grep -A3 "error:\|bytes" | cut -c1-240; cd /tmp/qa/h; ./run.sh look "$@"
