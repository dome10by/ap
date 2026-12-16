#!/usr/bin/env bash
# Lässt diese Tests gegen einen anderen Stand laufen (z. B. einen offenen PR), ohne dort etwas zu ändern.
#   bash e2e/gegen-branch.sh origin/claude/mein-branch [weitere Playwright-Optionen]
set -euo pipefail
STAND="${1:?Welcher Stand? z. B. origin/main}"; shift || true
HIER="$(cd "$(dirname "$0")/.." && pwd)"
ZIEL="$(mktemp -d)/ap"
git -C "$HIER" worktree add -q --detach "$ZIEL" "$STAND"
trap 'git -C "$HIER" worktree remove --force "$ZIEL" >/dev/null 2>&1 || true' EXIT
rm -rf "$ZIEL/e2e"; cp -r "$HIER/e2e" "$HIER/playwright.config.js" "$ZIEL/"
[ -f "$ZIEL/package.json" ] || cp "$HIER/package.json" "$ZIEL/"
ln -sfn "$HIER/node_modules" "$ZIEL/node_modules"
cd "$ZIEL" && PORT="${PORT:-$((4300 + RANDOM % 500))}" npx playwright test "$@"
