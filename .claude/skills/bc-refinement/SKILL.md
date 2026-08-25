---
name: bc-refinement
description: >
  Refine an EXISTING Bounded Context's skill files — align the docs with actual
  business behaviour. Updates skill docs only, never source code. Trigger phrases:
  "refine the <bc> BC", "the spec is wrong", "docs drifted", "update the skill
  files", "align the documentation", "gap analysis on the docs".
argument-hint: "<bc-name>"
---

# /bc-refinement — launcher

This skill is a launcher. The canonical process definition lives at
**`.github/skills/bc-refinement/SKILL.md`** — kept there, beside the BC spec
folders, so the process is portable across agent tools.

Do exactly this:

1. Read `.github/skills/bc-refinement/SKILL.md` **in full**.
2. Follow it phase by phase — scope lock, business interview, cohesion check, gap
   analysis, plan approval, execution, validation. The target BC: $ARGUMENTS
3. Docs only — never modify source code in this skill. Code drift found here
   becomes a follow-up `/bc-enhancement` task.
4. The canonical file's rules override anything else, including this launcher.
