#!/usr/bin/env bash
# Rebuild and deploy the docs site when the docs repo or the pinned OpenCity commit changed.
# Layout under $BASE (default ~/opencity-docs): repo/ (a clone of OpenCity-docs), state/ (stamp, log, lock).
# A Node >= 22.12 in $BASE/node/bin is preferred over the system one.
# Env: DOCS_BASE (default $HOME/opencity-docs), DOCS_DEPLOY (default $HOME/opencity-site/deploy.sh),
#      OPENCITY_DOCS_AUTOBUMP=1 follows OpenCity master (at most once a day) without touching the pin in git.
set -u
BASE="${DOCS_BASE:-$HOME/opencity-docs}"
DEPLOY="${DOCS_DEPLOY:-$HOME/opencity-site/deploy.sh}"
REPO_URL="${DOCS_REPO_URL:-https://github.com/kblood/OpenCity-docs.git}"
[ -x "$BASE/node/bin/node" ] && export PATH="$BASE/node/bin:$PATH"   # a private Node when the system one is too old for Vite
STATE="$BASE/state"; REPO="$BASE/repo"; LOG="$STATE/update.log"
mkdir -p "$STATE"
exec 9>"$STATE/lock"
flock -n 9 || { echo "$(date -Is) another update is running" >> "$LOG"; exit 0; }
say() { echo "$(date -Is) $*" >> "$LOG"; }
# keep the log small
[ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 400000 ] && tail -n 400 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"

if [ ! -d "$REPO/.git" ]; then git clone --quiet "$REPO_URL" "$REPO" >> "$LOG" 2>&1 || { say "clone failed"; exit 1; }; fi
cd "$REPO" || exit 1
git fetch --quiet origin master >> "$LOG" 2>&1 && git checkout --quiet --force master && git reset --quiet --hard origin/master || { say "pull failed"; exit 1; }
DOCS_SHA="$(git rev-parse HEAD)"
PIN="$(node -e "console.log(require('./opencity.lock.json').sha)")"
if [ "${OPENCITY_DOCS_AUTOBUMP:-0}" = "1" ]; then
  today="$(date +%F)"
  if [ "$(cat "$STATE/bumped" 2>/dev/null)" != "$today" ]; then
    latest="$(node tools/bump-opencity.mjs --print 2>>"$LOG")" && [ -n "$latest" ] && echo "$latest" > "$STATE/override-sha" && echo "$today" > "$STATE/bumped" && say "autobump: OpenCity master is ${latest:0:7}"
  fi
  [ -s "$STATE/override-sha" ] && PIN="$(cat "$STATE/override-sha")"
fi
WANT="$DOCS_SHA:$PIN"
if [ "$(cat "$STATE/built" 2>/dev/null)" = "$WANT" ]; then exit 0; fi

say "building docs ${DOCS_SHA:0:7} on OpenCity ${PIN:0:7}"
export OPENCITY_SHA="$PIN"
run() { nice -n 19 "$@" >> "$LOG" 2>&1; }
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then run npm ci || { say "npm ci failed"; exit 1; }; fi
run node tools/fetch-opencity.mjs || { say "fetch-opencity failed"; exit 1; }
run npm run build || { say "build failed"; exit 1; }
"$DEPLOY" "$REPO/dist" >> "$LOG" 2>&1 || { say "deploy failed"; exit 1; }
echo "$WANT" > "$STATE/built"
say "deployed docs ${DOCS_SHA:0:7} on OpenCity ${PIN:0:7}"
