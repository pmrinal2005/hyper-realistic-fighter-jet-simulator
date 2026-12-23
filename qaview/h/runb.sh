#!/bin/bash
# same harness against the untouched repo
f=$1; shift; rm -rf /tmp/qa/hb; cp -r /tmp/qa/h /tmp/qa/hb; cd /tmp/qa/hb; sed -i 's#/home/user/sandbox/src#/tmp/repo/src#g; s#/tmp/qa/h/world#/tmp/qa/hb/world#g' *.ts run.sh; sed -i 's#cd /tmp/qa/h;#cd /tmp/qa/hb;#' run.sh; [ "$KEEP" ] || ./run.sh bake; ./run.sh $f "$@"
