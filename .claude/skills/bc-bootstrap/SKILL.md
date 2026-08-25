---
name: bc-bootstrap
description: >
  Create a NEW Bounded Context from scratch — one with no skill folder and no source
  folder yet. Trigger phrases: "new bounded context", "new BC", "create a module
  for", "add a new domain", "we need a new context", "bootstrap", "greenfield",
  "start building X" where X has no skill folder. Runs the full greenfield process:
  interview, cohesion check, skill folder, scenario sign-off, layer-by-layer build.
argument-hint: "<bc-name> — <one sentence on what it owns> [brief: <path to filled bc-brief.md>]"
---

# /bc-bootstrap — launcher

This skill is a launcher. The canonical process definition lives at
**`.github/skills/bc-bootstrap/SKILL.md`** — kept there, beside the BC spec folders,
so the process is portable across agent tools and survives any one tool's skill
format.

Do exactly this:

1. Read `.github/skills/bc-bootstrap/SKILL.md` **in full**.
2. Follow it phase by phase — Phase 0 (read the system) through Phase 6 (birth
   certificate). Treat the arguments as the BC name and purpose, plus optionally a
   path to a filled requirements brief (`bc-brief.md`) which Phase 1 consumes so
   the interview covers only the gaps: $ARGUMENTS
3. Do not skip phases or gates. The scenario sign-off gate (Phase 2a) is hard:
   no source code before the developer approves `bdd-scenarios.md`.
4. The canonical file's rules override anything else, including this launcher.
