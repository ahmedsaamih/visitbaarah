#!/bin/bash
# Rebuilds the site and serves it on the home network, port 3111, with the throwaway database.
. /tmp/pt/env.sh; cd ~/projects/visitbaarah && fuser -k 3111/tcp 2>/dev/null; nice npx next build 2>&1 | grep -iE "error|compiled|fail"
(setsid nohup nice npx next start -H 0.0.0.0 -p 3111 > /tmp/pt/next.log 2>&1 &); sleep 6; curl -s -o /dev/null -w "site: %{http_code}\n" http://localhost:3111/
