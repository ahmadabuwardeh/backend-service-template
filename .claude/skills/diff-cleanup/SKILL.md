---
name: diff-cleanup
description: >
  Clean up the noise in YOUR OWN current changes before review — scoped strictly to
  the diff, never the whole codebase: debug leftovers, commented-out code,
  narrative/changelog comments, redundant comments, dead imports, accidental
  formatting churn. Behaviour-neutral by rule. Trigger phrases: "clean up your
  changes", "clean the diff", "remove unnecessary comments", "pre-review cleanup",
  "tidy the PR", "diff cleanup".
argument-hint: "[<base-ref>, default: base-ref in .claude/methodology.conf]"
---

# Diff Cleanup — Pre-Review Pass Over Your Own Changes

**Arguments** — a base ref, if one is given: $ARGUMENTS

---

## Overview

Agent-written code accumulates a recognisable residue: comments that narrate the
edit instead of explaining the code, debug statements that outlived their purpose,
commented-out alternatives kept "just in case", and formatting churn on lines the
task never meant to touch. Reviewers pay for every line of it.

**Input:** the current branch's diff against a base ref (default: `base-ref` in
`.claude/methodology.conf`, the same base the guardrail scripts use), plus
uncommitted changes.
**Output:** the same behaviour with a smaller, quieter diff — and a report of what
was removed and what was deliberately kept.

**Golden rule: scope is the diff, nothing else.** This skill never opens a file the
diff does not touch, and inside touched files it only edits lines the diff added or
changed. Cleaning up pre-existing mess in passing widens the diff — the exact
problem this skill exists to shrink. Pre-existing mess worth fixing becomes its own
chore task.

---

## Phase 0 — Scope Lock

1. Compute the file list and changed-line ranges:
   `git diff --unified=0 $(git merge-base <base> HEAD)..HEAD` plus
   `git diff --unified=0 HEAD` (uncommitted) and untracked files.
2. State the scope: files in the diff, nothing more. **If the diff already contains
   out-of-scope churn** — files reformatted with no semantic change — list them and
   propose reverting them (`git checkout <base> -- <file>`) as the first cleanup.

## Phase 1 — The Sweep (remove)

Walk every added/changed line and remove, within scope:

| Category | Examples | Action |
| --- | --- | --- |
| **Debug leftovers** | `console.log`, temporary timers, verbose log lines added while diagnosing | DELETE (keep only logs the design calls for — failure-policy logs stay) |
| **Commented-out code** | an old implementation kept "just in case" | DELETE — git history is the just-in-case |
| **Narrative / changelog comments** | `// added this to fix the bug`, `// changed from X`, `// new method`, `// as requested` | DELETE — they describe the *edit*, which the PR already shows; survivors rot into lies |
| **Redundant comments** | `// increment the counter` above `counter++` — restating what the code says | DELETE |
| **Ownerless TODOs** | `// TODO: handle this later` | Convert to `[OPEN · <owner>]` in the BC's skill file if it is a real question; otherwise DELETE — an unowned TODO in code is invisible to `npm run list:open` |
| **Dead artifacts of iteration** | unused imports/variables the change orphaned, `it.skip`/`describe.only` left behind, stray snapshot files | DELETE (`.only` especially — it silently disables the rest of the suite) |
| **Accidental formatting churn** | whitespace/reflow on lines with no semantic change | REVERT those hunks |

## Phase 2 — What to KEEP (do not over-clean)

- **Why-comments** — anything explaining a non-obvious decision, invariant, or
  failure policy. These are the most valuable lines in the codebase; when in doubt
  between "narrates the edit" and "explains the why", keep it and say so in the
  report.
- **Layer-boundary comments** and the conventions this template seeds
  (scenario IDs at the start of test titles, `[OPEN · owner]` tags, TL;DR blocks).
- **Deliberate logs** — the ones a failure policy or observability design calls
  for, as documented in the BC's skill files.

The litmus test is `bc-enhancement`'s Phase 3 rule applied to code: could someone
who never saw the editing session understand this comment? If it only makes sense
as commentary *on the change*, it goes; if it explains *the code*, it stays.

## Phase 3 — Verify & Report

1. `npm run build && npm test` (and `npm run test:e2e` if presentation code is in
   the diff) — cleanup must be behaviour-neutral. **If removing something would
   change behaviour, it was not noise** — stop, flag it, and leave it for a real
   task.
2. Confirm the diff got smaller or equal — never larger.
3. Report:

```
## Diff Cleanup — <branch>

Removed: <n> debug statements · <n> commented-out blocks · <n> narrative comments
         · <n> redundant comments · <n> dead imports/artifacts
Converted: <n> TODOs → [OPEN · owner] in <files>
Reverted out-of-scope churn: <files, or none>
Kept deliberately: <why-comments/logs kept where the call was close>
Verification: build ✓ · tests ✓ · diff size <before> → <after> lines
```

---

## Standing Rules

- **Behaviour-neutral, always.** This skill deletes noise, not logic. Anything
  whose removal alters behaviour gets flagged, never silently removed.
- **Never widen the diff.** No drive-by fixes, no formatting of untouched lines,
  no opening unrelated files.
- **Run before review, after the work is done** — `bc-bootstrap` and
  `bc-enhancement` both call for this pass before their close reports. It also
  runs standalone on any branch: `/diff-cleanup`.
- **Git actions still need approval** — this skill edits the working tree; it
  never commits (see `CLAUDE.md` § Change Hygiene & Git Safety).
