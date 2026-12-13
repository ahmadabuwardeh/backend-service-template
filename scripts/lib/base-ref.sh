# shellcheck shell=bash
#
# base-ref.sh — one answer to "what is this branch compared against?", shared by
# check-skill-sync.sh and format-changed.sh (the diff-cleanup skill names the same
# setting). Source it, then call:
#
#   resolve_base_ref [<explicit-ref>]
#
# Resolution order: explicit argument → $BASE_REF → `base-ref = …` in
# .github/methodology.conf → origin/main. Sets BASE_REF_RESOLVED and BASE_REF_SOURCE.
#
# Returns 0 when the ref exists, 2 when its remote has no branches at all yet (the
# first push of a brand-new repository: nothing to compare against), and 1 otherwise.
# A missing ref is an error, never a silent skip: a check that quietly compares
# against nothing passes everything.

resolve_base_ref() {
  local explicit="${1:-}"
  local conf=".github/methodology.conf"
  local ref="" source=""

  if [ -n "$explicit" ]; then
    ref="$explicit"
    source="argument"
  elif [ -n "${BASE_REF:-}" ]; then
    ref="$BASE_REF"
    source="\$BASE_REF"
  elif [ -f "$conf" ]; then
    ref="$(sed -n 's/^[[:space:]]*base-ref[[:space:]]*=[[:space:]]*//p' "$conf" | head -n 1 | sed 's/[[:space:]]*$//')"
    source="$conf"
  fi
  if [ -z "$ref" ]; then
    ref="origin/main"
    source="default"
  fi

  BASE_REF_RESOLVED="$ref"
  BASE_REF_SOURCE="$source"

  if git rev-parse --verify --quiet "${ref}^{commit}" >/dev/null; then
    return 0
  fi

  local remote="${ref%%/*}"
  if [ "$remote" != "$ref" ] && git remote get-url "$remote" >/dev/null 2>&1 &&
    [ -z "$(git for-each-ref --count=1 "refs/remotes/$remote" 2>/dev/null)" ]; then
    return 2
  fi
  return 1
}
