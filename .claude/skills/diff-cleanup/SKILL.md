---
name: diff-cleanup
description: >
  Clean up the noise in YOUR OWN current changes before review — scoped strictly to
  the diff, never the whole codebase: debug leftovers, commented-out code,
  narrative/changelog comments, redundant comments, dead imports, accidental
  formatting churn. Behaviour-neutral by rule. Trigger phrases: "clean up your
  changes", "clean the diff", "remove unnecessary comments", "pre-review cleanup",
  "tidy the PR", "diff cleanup".
argument-hint: "[<base-ref>, default: base-ref in .github/methodology.conf]"
---

# /diff-cleanup — launcher

This skill is a launcher. The canonical process definition lives at
**`.github/skills/diff-cleanup/SKILL.md`** — kept there, beside the BC spec
folders, so the process is portable across agent tools.

Do exactly this:

1. Read `.github/skills/diff-cleanup/SKILL.md` **in full**.
2. Follow it phase by phase — scope lock to the diff, the sweep (remove noise),
   the keep-list (never delete why-comments), verify behaviour-neutrality, report.
   Base ref if given: $ARGUMENTS
3. Never touch a file outside the diff, never change behaviour, never commit —
   git actions require the developer's explicit approval.
4. The canonical file's rules override anything else, including this launcher.
