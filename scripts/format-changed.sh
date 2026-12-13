#!/usr/bin/env bash
#
# format-changed.sh — format ONLY the files this piece of work touches.
#
# Repo-wide `npm run format` reflows every file whose formatting has drifted,
# which pollutes a feature PR with unrelated diffs and trips check-skill-sync on
# BCs the task never meant to touch. This script scopes prettier/eslint --fix to:
# files changed since the base ref, plus staged, unstaged and untracked files.
#
# Usage:
#   npm run format:changed              # base: base-ref in .claude/methodology.conf
#   npm run format:changed -- <base>    # explicit base ref
#
# Repo-wide formatting remains available as `npm run format` — run it ONLY as its
# own standalone chore commit, never inside a feature branch.

set -euo pipefail

# shellcheck source=lib/base-ref.sh
. "$(dirname "$0")/lib/base-ref.sh"

COMMITTED=""
if resolve_base_ref "${1:-}"; then
  MERGE_BASE="$(git merge-base "$BASE_REF_RESOLVED" HEAD)"
  COMMITTED="$(git diff --name-only "$MERGE_BASE"..HEAD)"
else
  echo "format-changed: base ref '$BASE_REF_RESOLVED' not available — formatting uncommitted files only"
fi

WORKING="$(git diff --name-only HEAD 2>/dev/null || true)"
STAGED="$(git diff --name-only --cached 2>/dev/null || true)"
UNTRACKED="$(git ls-files --others --exclude-standard 2>/dev/null || true)"

FILES="$(printf '%s\n%s\n%s\n%s\n' "$COMMITTED" "$WORKING" "$STAGED" "$UNTRACKED" \
  | sort -u \
  | grep -E '\.(ts|mjs|json|md)$' \
  | while IFS= read -r file; do [ -f "$file" ] && printf '%s\n' "$file"; done || true)"

if [ -z "$FILES" ]; then
  echo "format-changed: nothing to format"
  exit 0
fi

echo "format-changed: formatting $(printf '%s\n' "$FILES" | wc -l | tr -d ' ') file(s) in scope"
printf '%s\n' "$FILES" | xargs npx prettier --write --ignore-unknown
printf '%s\n' "$FILES" | grep -E '\.ts$' | xargs -r npx eslint --fix || true
echo "format-changed: done — out-of-scope files untouched"
