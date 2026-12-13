---
name: bc-enhancement
description: >
  Implement a change, enhancement, or PR-feedback fix to an already-built Bounded
  Context — with ghost-behavior detection. Also handles production bugs via its
  Bugfix Mode. Trigger phrases: "change how X works", "update the behaviour of",
  "the requirement changed", "PR feedback", "fix the logic in", "enhance this
  feature", "the flow changed", "rework", "hotfix", "production bug", "fix the bug".
argument-hint: "<the change or bug, in one or two sentences>"
---

# /bc-enhancement — launcher

This skill is a launcher. The canonical process definition lives at
**`.github/skills/bc-enhancement/SKILL.md`** — kept there, beside the BC spec
folders, so the process is portable across agent tools.

Do exactly this:

1. Read `.github/skills/bc-enhancement/SKILL.md` **in full**.
2. Follow it phase by phase — full state read (including open review findings),
   ghost behavior audit, the briefing (stop 1), skill-file sync BEFORE code, the
   sign-off of scenarios + plan (stop 2), failing tests first, implementation, ghost
   sweep. The developer approves changed scenarios by running
   `npm run sign:scenarios` themselves — never run it for them. The change: $ARGUMENTS
3. If the task is a production bug, run its **Bugfix Mode**: scenario corrected
   first, failing test before the fix, one stop — never skipped, even under pressure.
4. The canonical file's rules override anything else, including this launcher.
