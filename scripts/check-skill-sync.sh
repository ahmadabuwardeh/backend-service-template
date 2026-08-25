#!/usr/bin/env bash
#
# check-skill-sync.sh — the sync rule, made mechanical.
#
# Fails when a bounded context's source changed but its skill folder did not, and
# when an FE-facing BC's presentation layer changed but its frontend contract did
# not. This is the mechanical teeth behind the rule in CLAUDE.md: "code and skill
# docs move in the same task". It runs from the pre-push hook (.husky/pre-push) and
# via `npm run check:skill-sync`; wire it into whichever CI the team adopts later.
#
# Usage:
#   scripts/check-skill-sync.sh [<base-ref>]     # default base-ref: origin/main
#
# Overrides (put the tag in any commit message in the range):
#   [skill-sync: none]  — the src changes are implementation details only
#                         (null guards, renames, refactors); no behaviour changed.
#   [fe-sync: none]     — the presentation changes do not alter the FE contract.
#
# The overrides are deliberate escape hatches, not silencers: they put the claim
# "no behaviour changed" into the commit history where a reviewer can challenge it.
#
# Two ways of knowing which feature area owns a file:
#
#   1. Convention (default) — code in src/<area>/** belongs to the area whose skill
#      folder is .github/skills/<area>/. This is how the template is laid out.
#   2. Map file (existing codebases) — a project whose code is NOT organised by
#      feature area declares ownership in .github/skill-map.conf instead:
#
#        # <area> = <path prefix>        (one per line; many lines per area is fine)
#        orders = src/controllers/orders/
#        orders = src/services/order.service
#        orders.fe = src/controllers/orders/     (changes here require the FE contract)
#
#      When the map file exists, mapped prefixes are enforced against
#      .github/skills/<area>/, the convention still applies to any src/<area>/ that
#      has a skill folder (so bootstrapped areas need no map entry), and unmapped
#      src/ children are left alone (legacy technical folders are adopted area by
#      area, not all at once). See docs/adopting-in-existing-project.md.

set -euo pipefail

BASE_REF="${1:-origin/main}"

if ! git rev-parse --verify --quiet "$BASE_REF" >/dev/null; then
  echo "check-skill-sync: base ref '$BASE_REF' not found — skipping (first push?)"
  exit 0
fi

MERGE_BASE="$(git merge-base "$BASE_REF" HEAD)"
RANGE="$MERGE_BASE..HEAD"
CHANGED="$(git diff --name-only "$RANGE")"
COMMITS="$(git log --format=%B "$RANGE")"

skip_skill=false
skip_fe=false
grep -q '\[skill-sync: none\]' <<<"$COMMITS" && skip_skill=true
grep -q '\[fe-sync: none\]' <<<"$COMMITS" && skip_fe=true

failures=0
MAP_FILE=".github/skill-map.conf"

# ---------------------------------------------------------------------------
# Which areas had code changes?  Two sources, merged and de-duplicated:
#   - map file entries (existing codebases whose layout is not by feature area)
#   - convention: src/<area>/ where .github/skills/<area>/ exists
# changed_areas / fe_areas hold one area name per line.
# ---------------------------------------------------------------------------
changed_areas=""
fe_areas=""

if [ -f "$MAP_FILE" ]; then
  while IFS='=' read -r key prefix; do
    key="$(echo "$key" | xargs)"       # trim
    prefix="$(echo "$prefix" | xargs)"
    [ -z "$key" ] || [ -z "$prefix" ] && continue
    case "$key" in \#*) continue ;; esac

    if [[ "$key" == *.fe ]]; then
      area="${key%.fe}"
      if grep -q "^$prefix" <<<"$CHANGED"; then
        fe_areas="$fe_areas$area"$'\n'
      fi
    else
      if grep -q "^$prefix" <<<"$CHANGED"; then
        changed_areas="$changed_areas$key"$'\n'
      fi
    fi
  done <"$MAP_FILE"
fi

# Convention pass. src/shared and root files are cross-cutting, no skill folder.
# Without a map file, an unmapped src/ child is a hard warning (new BC without a
# skill folder). With a map file present, unmapped children are legacy technical
# folders (src/controllers/, src/services/, …) still awaiting adoption — skipped.
conv="$(grep -oE '^src/[^/]+/' <<<"$CHANGED" | sort -u | sed 's|^src/||; s|/$||' || true)"
for bc in $conv; do
  [ "$bc" = "shared" ] && continue
  if [ -d ".github/skills/$bc" ]; then
    changed_areas="$changed_areas$bc"$'\n'
    if grep -qE "^src/$bc/presentation/" <<<"$CHANGED"; then
      fe_areas="$fe_areas$bc"$'\n'
    fi
  elif [ ! -f "$MAP_FILE" ]; then
    echo "WARNING: src/$bc changed but .github/skills/$bc does not exist — new BC without a skill folder? (bc-bootstrap creates it first)"
    failures=$((failures + 1))
  fi
done

changed_areas="$(sort -u <<<"$changed_areas" | sed '/^$/d')"
fe_areas="$(sort -u <<<"$fe_areas" | sed '/^$/d')"

for bc in $changed_areas; do
  [ -d ".github/skills/$bc" ] || {
    echo "ERROR: $MAP_FILE maps changed code to area '$bc' but .github/skills/$bc does not exist."
    failures=$((failures + 1))
    continue
  }

  if ! $skip_skill && ! grep -q "^\.github/skills/$bc/" <<<"$CHANGED"; then
    echo "ERROR: code owned by '$bc' changed but .github/skills/$bc/ did not."
    echo "          Update the area's skill files in the same PR, or — if these are"
    echo "          implementation details only — add [skill-sync: none] to a commit message."
    failures=$((failures + 1))
  fi
done

# FE contract check: FE-facing code changed + a contract file exists for the area.
for bc in $fe_areas; do
  contract="docs/frontend/$bc-api.integration.ts"
  if [ -f "$contract" ] && ! $skip_fe && ! grep -q "^$contract$" <<<"$CHANGED"; then
    echo "ERROR: FE-facing code of '$bc' changed but $contract did not."
    echo "          Update the FE contract in the same PR, or add [fe-sync: none]"
    echo "          to a commit message if the API surface is unchanged."
    failures=$((failures + 1))
  fi
done

if [ "$failures" -gt 0 ]; then
  echo ""
  echo "check-skill-sync: $failures failure(s). Code and skill docs move in the same task."
  exit 1
fi

echo "check-skill-sync: OK"
