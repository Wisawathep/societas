#!/usr/bin/env bash
# Records a build of the game at a git ref as a test oracle (legacy/index.<name>.html) with
# window.__LEGACY_EVAL, so parity tests can call its legacy functions after code moves to
# src/engine. Usage: scripts/record-oracle.sh <git-ref> <name>   e.g. main v11
# Refs before the LEGACY_EVAL plugin option need the hook patched in by hand (see v10 in
# docs/DEVELOPMENT.md).
set -euo pipefail
ref=$1 name=$2 root=$(git rev-parse --show-toplevel) tmp=$(mktemp -d)
git worktree add -q "$tmp" "$ref"
ln -s "$root/node_modules" "$tmp/node_modules"
(cd "$tmp" && LEGACY_EVAL=1 npx vite build >/dev/null)
cp "$tmp/dist/index.html" "$root/legacy/index.$name.html"
git worktree remove --force "$tmp"
echo "legacy/index.$name.html"
