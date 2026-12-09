#!/bin/sh
# Starts the stack, checks status codes and gzip, then stops it.
set -e
cd "$(dirname "$0")/.."
docker compose up -d
trap 'docker compose down' EXIT
i=0; until curl -fs -o /dev/null http://127.0.0.1:8080/; do i=$((i+1)); [ $i -gt 20 ] && echo "server did not start" && exit 1; sleep 1; done
got=""
for p in / /about /subjects /projects /projects/materials-wiki /docs /docs/study-guides /downloads/study-guides/5-day-study-plan-metals.pdf /contact /nope; do got="$got $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8080$p)"; done
[ "$got" = " 200 200 200 200 200 200 200 200 200 404" ] || { echo "status codes: $got"; exit 1; }
curl -s -H 'Accept-Encoding: gzip' -D - -o /dev/null http://127.0.0.1:8080/css/site.css | grep -qi 'content-encoding: gzip' || { echo "no gzip"; exit 1; }
echo "nginx checks passed"
