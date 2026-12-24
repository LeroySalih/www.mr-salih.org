#!/usr/bin/env bash
# Starts the real container, checks status codes, gzip and which country the site is for, then
# stops it. Run by scripts/release-test.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
base=http://127.0.0.1:8080
trap 'docker compose down' EXIT

INSTALLATION_COUNTRY="" docker compose up -d --wait
got=""
for p in / /about /subjects /projects /projects/materials-wiki /docs /docs/study-guides /downloads/study-guides/5-day-study-plan-metals.pdf /images/flags/uk.svg /contact /nope; do got="$got $(curl -s -o /dev/null -w '%{http_code}' $base$p)"; done
[ "$got" = " 200 200 200 200 200 200 200 200 200 200 404" ] || { echo "status codes: $got"; exit 1; }
gz="$(curl -s -H 'Accept-Encoding: gzip' -D - -o /dev/null $base/css/site.css)"
grep -qi 'content-encoding: gzip' <<<"$gz" || { echo "no gzip"; exit 1; }

# Asks for a page as <host>, with <cookie> as the country picked in the drop-down (may be empty).
# Expects the country the site is for, and whether the page has the drop-down.
check() {
  local host="$1" cookie="$2" want="$3" page head country switch
  for path in / /docs /docs/study-guides /nope; do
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
  done
}

preview=www-preview.mr-salih.org
check $preview "" "sa, drop-down"
check $preview uk "uk, drop-down"
check $preview sa "sa, drop-down"
check $preview nonsense "sa, drop-down"
# The live sites and unknown host names never have the drop-down and ignore its cookie.
for host in mr-salih.org www.mr-salih.org other.example; do check $host uk "sa, no drop-down"; done
for host in mr-salih.uk www.mr-salih.uk; do check $host sa "uk, no drop-down"; done

# INSTALLATION_COUNTRY wins over everything, and takes the drop-down away even on the preview.
for pair in uk:uk GB:uk sa:sa KSA:sa; do
  installed="${pair%:*}"
  INSTALLATION_COUNTRY="$installed" docker compose up -d --wait
  for cookie in uk sa; do for host in $preview www.mr-salih.org www.mr-salih.uk; do check $host $cookie "${pair#*:}, no drop-down"; done; done
done
installed=nonsense
INSTALLATION_COUNTRY=nonsense docker compose up -d --wait
check $preview uk "sa, no drop-down"
check www.mr-salih.uk "" "uk, no drop-down"
echo "nginx checks passed"
