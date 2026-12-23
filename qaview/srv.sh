#!/bin/bash
# srv.sh start <name> <cmd...> | stop <name>
case $1 in
 start) n=$2; [ -f /tmp/qa/$n.pid ] && kill $(cat /tmp/qa/$n.pid) 2>/dev/null; sleep 0.2; shift 2; setsid nohup "$@" > /tmp/qa/$n.log 2>&1 < /dev/null & echo $! > /tmp/qa/$n.pid; sleep 0.7; tail -2 /tmp/qa/$n.log;;
 stop) kill $(cat /tmp/qa/$2.pid) 2>/dev/null; rm -f /tmp/qa/$2.pid;;
esac
