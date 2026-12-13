#!/usr/bin/env bash
#
# check-skill-sync.sh — the sync rule, made mechanical.
#
# Fails when a bounded context's source changed but its specification did not, and
# when an FE-facing BC's presentation layer changed but its frontend contract did
# not. This is the mechanical teeth behind the rule in CLAUDE.md: "code and skill
# docs move in the same task". It runs from the pre-push hook (.husky/pre-push) and
# via `npm run check:skill-sync`; wire it into whichever CI the team adopts later.
#
# Usage:
#   scripts/check-skill-sync.sh [<base-ref>]
#
# The branch is compared from its merge-base with the base ref: an explicit argument,
# else $BASE_REF, else `base-ref` in .claude/methodology.conf (default origin/main).
#
# What counts as "the specification changed": any file in .claude/skills/<area>/
# EXCEPT reviews/, agent-decisions.md and bc-brief.md. A saved review report, a
# decision-log entry or the frozen intake brief does not describe current behaviour,
# so it cannot stand in for a spec update.
#
# Overrides — put the tag in the message of the commit it applies to:
#   [skill-sync: none]  — this commit's src changes are implementation details only
#                         (null guards, renames, refactors); no behaviour changed.
#   [fe-sync: none]     — this commit's presentation changes leave the FE contract as is.
#
# A tag exempts only the files ITS commit touched. A file also changed by an untagged
# commit on the branch still needs its docs, so one honest "rename only" commit can
# never wave through a behaviour change made elsewhere on the branch. The overrides
# are deliberate escape hatches, not silencers: they put the claim "no behaviour
# changed" into the commit history where a reviewer can challenge it.
#
# Two ways of knowing which feature area owns a file:
#
#   1. Convention (default) — code in src/<area>/** belongs to the area whose skill
#      folder is .claude/skills/<area>/. This is how the template is laid out.
#   2. Map file (existing codebases) — a project whose code is NOT organised by
#      feature area declares ownership in .claude/skill-map.conf instead:
#
#        # <area> = <path prefix>        (one per line; many lines per area is fine)
#        orders = src/controllers/orders/
#        orders = src/services/order.service
#        orders.fe = src/controllers/orders/     (changes here require the FE contract)
#        orders.tests = test/integration/orders/ (its tests, when they live apart from
#                                                  the code — read by check:bdd only)
#
#      When the map file exists, mapped prefixes are enforced against
#      .claude/skills/<area>/, the convention still applies to any src/<area>/ that
#      has a skill folder (so bootstrapped areas need no map entry), and unmapped
#      src/ children are left alone (legacy technical folders are adopted area by
#      area, not all at once). See docs/adopting-in-existing-project.md.

set -euo pipefail

# shellcheck source=lib/base-ref.sh
. "$(dirname "$0")/lib/base-ref.sh"

status=0
resolve_base_ref "${1:-}" || status=$?
if [ "$status" -eq 2 ]; then
  echo "check-skill-sync: $BASE_REF_RESOLVED does not exist yet (first push of a new repository) — nothing to compare against, skipping"
  exit 0
elif [ "$status" -ne 0 ]; then
  echo "check-skill-sync: base ref '$BASE_REF_RESOLVED' (from $BASE_REF_SOURCE) not found."
  echo "          Run 'git fetch', or fix base-ref in .claude/methodology.conf."
  exit 1
fi

MERGE_BASE="$(git merge-base "$BASE_REF_RESOLVED" HEAD)"
RANGE="$MERGE_BASE..HEAD"

# Net change of the branch — what the PR will actually contain.
CHANGED="$(git diff --name-only "$RANGE")"

# Per-commit view, for the escape hatches: collect every file touched by at least
# one commit WITHOUT the tag. --cc also attributes merge conflict resolutions.
untagged_skill=""
untagged_fe=""
exempt_commits=""
for sha in $(git rev-list "$RANGE"); do
  msg="$(git log -1 --format=%B "$sha")"
  files="$(git diff-tree --no-commit-id --name-only -r --cc "$sha")"
  case "$msg" in
    *"[skill-sync: none]"*) exempt_commits="$exempt_commits  $(git log -1 --format='%h %s' "$sha")"$'\n' ;;
    *) untagged_skill="$untagged_skill$files"$'\n' ;;
  esac
  case "$msg" in
    *"[fe-sync: none]"*) ;;
    *) untagged_fe="$untagged_fe$files"$'\n' ;;
  esac
done

# Files in the net change that at least one untagged commit touched.
in_changed() { grep -Fx -f <(printf '%s\n' "$1" | sed '/^$/d') <<<"$CHANGED" || true; }
CODE_SKILL="$(in_changed "$untagged_skill")"
CODE_FE="$(in_changed "$untagged_fe")"

# True when any line of stdin starts with the fixed string $1 (no regex surprises
# from dots in map-file prefixes).
starts_with() { awk -v p="$1" 'index($0, p) == 1 { found = 1; exit } END { exit !found }'; }

failures=0
MAP_FILE=".claude/skill-map.conf"

# ---------------------------------------------------------------------------
# Which areas had code changes that need docs?  Two sources, merged and
# de-duplicated:
#   - map file entries (existing codebases whose layout is not by feature area)
#   - convention: src/<area>/ where .claude/skills/<area>/ exists
# changed_areas / fe_areas hold one area name per line.
# ---------------------------------------------------------------------------
changed_areas=""
fe_areas=""

if [ -f "$MAP_FILE" ]; then
  while IFS='=' read -r key prefix; do
    key="$(echo "$key" | xargs)"              # trim
    prefix="$(echo "$prefix" | awk '{print $1}')" # first token: a trailing note is not part of the path
    [ -z "$key" ] || [ -z "$prefix" ] && continue
    case "$key" in \#* | *.tests) continue ;; esac

    if [[ "$key" == *.fe ]]; then
      if starts_with "$prefix" <<<"$CODE_FE"; then
        fe_areas="$fe_areas${key%.fe}"$'\n'
      fi
    elif starts_with "$prefix" <<<"$CODE_SKILL"; then
      changed_areas="$changed_areas$key"$'\n'
    fi
  done <"$MAP_FILE"
fi

# Convention pass. src/shared and root files are cross-cutting, no skill folder.
# Without a map file, an unmapped src/ child is a hard warning (new BC without a
# skill folder) — judged on the net change, so a tag cannot hide a new area.
# With a map file present, unmapped children are legacy technical folders
# (src/controllers/, src/services/, …) still awaiting adoption — skipped.
conv="$(grep -oE '^src/[^/]+/' <<<"$CHANGED" | sort -u | sed 's|^src/||; s|/$||' || true)"
for bc in $conv; do
  [ "$bc" = "shared" ] && continue
  if [ -d ".claude/skills/$bc" ]; then
    if starts_with "src/$bc/" <<<"$CODE_SKILL"; then
      changed_areas="$changed_areas$bc"$'\n'
    fi
    if starts_with "src/$bc/presentation/" <<<"$CODE_FE"; then
      fe_areas="$fe_areas$bc"$'\n'
    fi
  elif [ ! -f "$MAP_FILE" ]; then
    echo "WARNING: src/$bc changed but .claude/skills/$bc does not exist — new BC without a skill folder? (bc-bootstrap creates it first)"
    failures=$((failures + 1))
  fi
done

changed_areas="$(sort -u <<<"$changed_areas" | sed '/^$/d')"
fe_areas="$(sort -u <<<"$fe_areas" | sed '/^$/d')"

for bc in $changed_areas; do
  [ -d ".claude/skills/$bc" ] || {
    echo "ERROR: $MAP_FILE maps changed code to area '$bc' but .claude/skills/$bc does not exist."
    failures=$((failures + 1))
    continue
  }

  spec_changes="$(grep -E "^\.claude/skills/$bc/" <<<"$CHANGED" |
    grep -vE "^\.claude/skills/$bc/(reviews/|agent-decisions\.md$|bc-brief\.md$)" || true)"
  if [ -z "$spec_changes" ]; then
    echo "ERROR: code owned by '$bc' changed but its specification in .claude/skills/$bc/ did not."
    echo "          (reviews/, agent-decisions.md and bc-brief.md do not count — they do not"
    echo "          describe current behaviour.) Update SKILL.md / bdd-scenarios.md /"
    echo "          domain-model.md / *-acl.md in the same PR, or — if a commit's changes are"
    echo "          implementation details only — add [skill-sync: none] to THAT commit's message."
    failures=$((failures + 1))
  fi
done

# FE contract check: FE-facing code changed + a contract file exists for the area.
for bc in $fe_areas; do
  contract="docs/frontend/$bc-api.integration.ts"
  if [ -f "$contract" ] && ! grep -qxF "$contract" <<<"$CHANGED"; then
    echo "ERROR: FE-facing code of '$bc' changed but $contract did not."
    echo "          Update the FE contract in the same PR, or add [fe-sync: none] to the"
    echo "          message of the commit whose API surface is unchanged."
    failures=$((failures + 1))
  fi
done

if [ -n "$exempt_commits" ]; then
  echo "check-skill-sync: exempted by [skill-sync: none] (reviewers: is each claim true?)"
  printf '%s' "$exempt_commits"
fi

if [ "$failures" -gt 0 ]; then
  echo ""
  echo "check-skill-sync: $failures failure(s) against $BASE_REF_RESOLVED. Code and skill docs move in the same task."
  exit 1
fi

echo "check-skill-sync: OK (against $BASE_REF_RESOLVED)"
