#!/usr/bin/env bash
# Deploy the latest code on a live server, following main: dino.ksa (/opt/www.mr-salih.org) or
# prod-uk (/opt/www-mr-salih). Run by that server's dashboard agent (app www-mr-salih) once Leroy
# has approved the deploy on the dashboard:
#   1. git pull (fast-forward only), on the branch the dashboard deploys (DEPLOY_BRANCH, main; the
#      folder switches to it first if it is still on the old prod branch)
#   2. start nginx if needed and restart it (it serves the committed site/ folder, so a restart
#      picks up nginx config changes), then wait until it answers; if it doesn't, go back to the
#      commit that was live before and still exit non-zero, so the dashboard reports the deploy
#      as failed
#
# Usage: bash scripts/deploy.sh   (from anywhere; it works in the repo it lives in)
set -euo pipefail

main() {
  cd "$(dirname "$0")/.."
  local before after

  if command -v flock >/dev/null 2>&1; then
    exec 9>"$PWD/.deploy.lock"
    flock -n 9 || die "Another deploy is running."
  fi

  step "Pulling the latest code"
  before="$(git rev-parse --short HEAD)"
  follow_branch "${DEPLOY_BRANCH:-}"
  git pull --ff-only
  after="$(git rev-parse --short HEAD)"
  if [ "$before" = "$after" ]; then
    echo "Already up to date at $after; restarting anyway."
  else
    echo "Updated $before -> $after:"
    # git's own -20, not a pipe into head: with pipefail, head closing the pipe early kills git
    # (SIGPIPE, exit 141) and fails the deploy whenever more than 20 commits come in.
    git log --oneline -20 "$before..$after"
  fi

  step "Starting and restarting nginx"
  docker network inspect dino-app >/dev/null 2>&1 || docker network create dino-app >/dev/null
  if ! { docker compose up -d && docker compose restart web; } || ! healthy; then
    rollback "$before"
  fi

  step "Deployed $after"
}

# Live follows the branch the dashboard deploys. Only main (now) or prod (the old flow) can be live.
follow_branch() {
  local want="$1" have
  [ -n "$want" ] || return 0
  case "$want" in main|prod) ;; *) die "Live can't follow the branch '$want' (only main)." ;; esac
  have="$(git rev-parse --abbrev-ref HEAD)"
  [ "$have" = "$want" ] && return 0
  [ -z "$(git status --porcelain --untracked-files=no)" ] || die "This folder has changed files; sort them out first (nothing was changed)."
  echo "This folder was on '$have'; switching it to follow '$want'."
  git fetch -q origin "+refs/heads/$want:refs/remotes/origin/$want"
  git checkout -q -B "$want" --track "origin/$want"
}

step() { printf '\n==> %s\n' "$*"; }
die() { printf '\nDEPLOY FAILED: %s\n' "$*" >&2; exit 1; }

# The site answers from inside the container.
healthy() {
  local _
  for _ in $(seq 1 15); do
    if docker compose exec -T web wget -q --spider http://127.0.0.1/ >/dev/null 2>&1; then
      echo "OK: the site answers"
      return 0
    fi
    sleep 2
  done
  echo "FAILED: the site did not answer after 30 seconds."
  docker compose ps || true
  return 1
}

# Back to the files that were live before. The branch is left behind origin, so the next deploy
# pulls the new commits again once they are fixed.
rollback() {
  local was="$1"
  step "ROLLING BACK to $was"
  docker compose logs --tail 40 web || true
  git reset -q --hard "$was"
  { docker compose up -d && docker compose restart web; } || die "Rollback: nginx did not start on $was."
  healthy || die "Rollback: $was does not answer either."
  die "The new version failed its checks, so $was is live again."
}

# bash has read the whole file before `git pull` can change it.
main "$@"
