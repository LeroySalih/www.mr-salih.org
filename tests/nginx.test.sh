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

# GDPR Docs: only on the UK site (and the preview). Every other host gets "not found".
code() { curl -s -o /dev/null -w '%{http_code}' -H "Host: $1" "http://127.0.0.1:8080$2"; }
expect() { c=$(code "$1" "$2"); [ "$c" = "$3" ] || { echo "$1$2: $c, expected $3"; exit 1; }; }
files=$(cd site/_uk/docs/gdpr/files && ls)
[ "$(echo "$files" | wc -l)" -eq 14 ] || { echo "expected 14 GDPR files"; exit 1; }
for h in www.mr-salih.uk mr-salih.uk www-preview.mr-salih.org; do
  expect $h /docs/gdpr 200
  curl -s -H "Host: $h" http://127.0.0.1:8080/docs | grep -q 'href="/docs/gdpr"' || { echo "$h/docs has no GDPR link"; exit 1; }
  for f in $files; do
    curl -s -H "Host: $h" "http://127.0.0.1:8080/docs/gdpr/files/$f" | cmp - "site/_uk/docs/gdpr/files/$f" || exit 1
  done
done
for h in www.mr-salih.org mr-salih.org 127.0.0.1; do
  expect $h /docs 200
  if curl -s -H "Host: $h" http://127.0.0.1:8080/docs | grep -qi gdpr; then echo "$h/docs mentions GDPR"; exit 1; fi
  for p in /docs/gdpr /docs/gdpr.html /docs/gdpr/ /docs/gdpr/files/; do expect $h $p 404; done
  for f in $files; do expect $h "/docs/gdpr/files/$f" 404; done
done
for h in www.mr-salih.uk www.mr-salih.org; do
  for p in /_uk/docs /_uk/docs.html /_uk/docs/gdpr.html //_uk/docs/gdpr.html /css/../_uk/docs/gdpr.html /%5Fuk/docs/gdpr.html /_uk/docs/gdpr/files/school-data-agreement.pdf; do
    c=$(curl -s --path-as-is -o /dev/null -w '%{http_code}' -H "Host: $h" "http://127.0.0.1:8080$p")
    [ "$c" = 404 ] || { echo "$h$p: $c, expected 404"; exit 1; }
  done
done
echo "nginx checks passed"
