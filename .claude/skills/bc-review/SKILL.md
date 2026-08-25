---
name: bc-review
description: >
  Review, audit, or assess a Bounded Context in two phases — spec weaknesses first
  (code-blind), then verification of every finding in code and tests. Read-only;
  the report persists to the BC's reviews/ folder. Trigger phrases: "BC review",
  "bounded context review", "audit the <bc> BC", "specification audit", "check
  findings in code", "documentation versus implementation", "gap analysis".
argument-hint: "<bc-name> [full|spec-only|code-verification]"
---

# /bc-review — launcher

This skill is a launcher. The canonical process definition lives at
**`.github/skills/bc-review/SKILL.md`** (with its report templates in
`.github/skills/bc-review/references/`) — kept there, beside the BC spec folders,
so the process is portable across agent tools.

Do exactly this:

1. Read `.github/skills/bc-review/SKILL.md` **in full**, plus
   `references/report-template.md`.
2. Follow it phase by phase — scope lock, code-blind spec review through the eight
   lenses, then code verification with exact citations. Target and mode: $ARGUMENTS
3. Modify no skill or source files; persist the final report to
   `.github/skills/<bc>/reviews/<YYYY-MM-DD>-<mode>.md` with a status per finding.
4. The canonical file's rules override anything else, including this launcher.
