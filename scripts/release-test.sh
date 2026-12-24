#!/usr/bin/env bash
# Everything a change must pass (the "Tests" check, .github/workflows/tests.yml, runs it on every
# pull request into main and on every push to main). For www.mr-salih.org: unit tests, site/
# matches the sources, every internal link resolves, every image has alt text, and the real
# nginx container serves it.
set -euo pipefail
npm test
npm run build
if [ -n "$(git status --porcelain -- site)" ]; then
  git status --short -- site | sed -n 1,20p   # sed reads all input: no SIGPIPE under pipefail
  echo "::error::site/ does not match the sources: run npm run build and commit site/"
  exit 1
fi
node tools/check-links.mjs site
node tools/check-alt.mjs site
docker network create dino-app >/dev/null 2>&1 || true
docker compose up -d --wait
curl -fsS -o /dev/null http://127.0.0.1:8080/ && echo "OK: the site answers in its container"
docker compose down
sh tests/nginx.test.sh
