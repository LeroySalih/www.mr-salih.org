#!/usr/bin/env bash
# Starts the real container, checks status codes, gzip and which country the site is for, then
# stops it. Run by scripts/release-test.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
base=http://127.0.0.1:8080
trap 'docker compose down' EXIT
# start <INSTALLATION_COUNTRY>: polls instead of "up --wait", whose first health check comes after 30 seconds.
start() {
  local i=0
  INSTALLATION_COUNTRY="$1" docker compose up -d
  until curl -fs -o /dev/null $base/; do i=$((i+1)); [ $i -lt 60 ] || { echo "server did not start"; docker compose logs --tail 20; exit 1; }; sleep 0.5; done
}

start ""
got=""
for p in / /about /subjects /projects /docs /docs/study-guides /downloads/study-guides/5-day-study-plan-metals.pdf /images/flags/uk.svg /contact /projects/materials-wiki /projects/db-sim /nope; do got="$got $(curl -s -o /dev/null -w '%{http_code}' $base$p)"; done
[ "$got" = " 200 200 200 200 200 200 200 200 200 404 404 404" ] || { echo "status codes: $got"; exit 1; }
gz="$(curl -s -H 'Accept-Encoding: gzip' -D - -o /dev/null $base/css/site.css)"
grep -qi 'content-encoding: gzip' <<<"$gz" || { echo "no gzip"; exit 1; }

# Asks for a page as <host>, with <cookie> as the country picked in the drop-down (may be empty).
# Expects the country the site is for, and whether the page has the drop-down.
check() {
  local host="$1" cookie="$2" want="$3" page head country switch
  for path in / /projects /docs /docs/study-guides /nope; do
    page="$(curl -s -H "Host: $host" -H "Cookie: preview_country=$cookie" $base$path)"
    head="$(curl -s -o /dev/null -D - -H "Host: $host" -H "Cookie: preview_country=$cookie" $base$path)"
    country="$(tr -d '\r' <<<"$head" | sed -n 's/^X-Site-Country: //p')"
    switch="no drop-down"
    if grep -q 'country-switch' <<<"$page"; then
      switch="drop-down"
      grep -q "data-country=\"$country\"" <<<"$page" || { echo "$host$path: the drop-down does not show $country"; exit 1; }
    fi
    grep -q '</html>' <<<"$page" && ! grep -q '<!--#' <<<"$page" || { echo "$host$path: page cut short or has a raw include"; exit 1; }
    [ "$country, $switch" = "$want" ] || { echo "$host$path cookie=$cookie INSTALLATION_COUNTRY=${installed:-}: expected $want, got $country, $switch"; exit 1; }
    # Home and Projects link to the two apps at this country's address, and never at the other's.
    if [ $path = / ] || [ $path = /projects ]; then
      local tld=org links; [ "$country" != uk ] || tld=uk
      links="$(grep -o 'https://[a-z]*-ranger[^"]*' <<<"$page" | tr '\n' ' ')"
      [ "$links" = "https://maths-ranger.mr-salih.$tld/ https://reading-ranger.mr-salih.$tld/ " ] || { echo "$host$path for $country links to: $links"; exit 1; }
    fi
  done
}

# GDPR Docs: only where the site is for the UK. Anywhere else the page, its link and its files are "not found".
code() { curl -s --path-as-is -o /dev/null -w '%{http_code}' -H "Host: $1" -H "Cookie: preview_country=$3" "$base$2"; }
expect() { local c; c="$(code "$1" "$2" "$3")"; [ "$c" = "$4" ] || { echo "$1$2 cookie=$3 INSTALLATION_COUNTRY=${installed:-}: $c, expected $4"; exit 1; }; }
files="$(cd site/_uk/docs/gdpr/files && ls)"
[ "$(wc -l <<<"$files")" -eq 14 ] || { echo "expected 14 GDPR files"; exit 1; }
gdpr_shown() {
  local f; expect "$1" /docs/gdpr "$2" 200
  grep -q 'href="/docs/gdpr"' <<<"$(curl -s -H "Host: $1" -H "Cookie: preview_country=$2" $base/docs)" || { echo "$1/docs has no GDPR link"; exit 1; }
  for f in $files; do curl -s -H "Host: $1" -H "Cookie: preview_country=$2" "$base/docs/gdpr/files/$f" | cmp - "site/_uk/docs/gdpr/files/$f" || exit 1; done
}
gdpr_hidden() {
  local f p; expect "$1" /docs "$2" 200
  if grep -qi gdpr <<<"$(curl -s -H "Host: $1" -H "Cookie: preview_country=$2" $base/docs)"; then echo "$1/docs mentions GDPR"; exit 1; fi
  for p in /docs/gdpr /docs/gdpr.html /docs/gdpr/ /docs/gdpr/files/; do expect "$1" $p "$2" 404; done
  for f in $files; do expect "$1" "/docs/gdpr/files/$f" "$2" 404; done
}

preview=www-preview.mr-salih.org
check $preview "" "uk, drop-down"
check $preview uk "uk, drop-down"
check $preview sa "sa, drop-down"
check $preview nonsense "uk, drop-down"
# The live sites and unknown host names never have the drop-down and ignore its cookie.
for host in mr-salih.org www.mr-salih.org other.example; do check $host uk "sa, no drop-down"; done
for host in mr-salih.uk www.mr-salih.uk; do check $host sa "uk, no drop-down"; done

for cookie in "" uk; do gdpr_shown $preview "$cookie"; done
for host in mr-salih.uk www.mr-salih.uk; do gdpr_shown $host sa; done
gdpr_hidden $preview sa
for host in mr-salih.org www.mr-salih.org other.example; do for cookie in "" uk sa; do gdpr_hidden $host "$cookie"; done; done
for host in www.mr-salih.uk www.mr-salih.org; do
  for p in /_uk/docs /_uk/docs.html /_uk/docs/gdpr.html //_uk/docs/gdpr.html /css/../_uk/docs/gdpr.html /%5Fuk/docs/gdpr.html /_uk/docs/gdpr/files/school-data-agreement.pdf; do expect $host $p uk 404; done
done

# INSTALLATION_COUNTRY wins over everything, and takes the drop-down away even on the preview.
for pair in uk:uk GB:uk sa:sa KSA:sa; do
  installed="${pair%:*}"
  start "$installed"
  for cookie in uk sa; do for host in $preview www.mr-salih.org www.mr-salih.uk; do check $host $cookie "${pair#*:}, no drop-down"; done; done
  if [ "${pair#*:}" = uk ]; then gdpr_shown $preview sa; else gdpr_hidden $preview uk; fi
done
installed=nonsense
start nonsense
check $preview uk "sa, no drop-down"
gdpr_hidden www.mr-salih.org uk
check www.mr-salih.uk "" "uk, no drop-down"
echo "nginx checks passed"
