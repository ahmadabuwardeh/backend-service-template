---
name: bc-decompose
description: >
  Decompose a requirements document (BRD, PRD, feature spec, meeting notes) into
  bounded contexts when the BC mapping is unknown — produces an approved context
  map plus one draft bc-brief.md per BC. Trigger phrases: "I have a BRD",
  "decompose these requirements", "which BCs does this need", "break this document
  down", "context map", "pre-process the requirements", "split this spec".
argument-hint: "<path to the BRD/spec document>"
---

# /bc-decompose — launcher

This skill is a launcher. The canonical process definition lives at
**`.github/skills/bc-decompose/SKILL.md`** — kept there, beside the BC spec
folders, so the process is portable across agent tools.

Do exactly this:

1. Read `.github/skills/bc-decompose/SKILL.md` **in full**.
2. Follow it phase by phase — inventory every requirement with traceability,
   cluster by ownership, present the context map for approval, and only then
   generate one draft `bc-brief.md` per new BC under `docs/briefs/`. The source
   document: $ARGUMENTS
3. Write no code and create no skill folders — briefs are reviewed with the
   product owner and then consumed by `/bc-bootstrap`; existing-BC changes route
   to `/bc-enhancement`.
4. The canonical file's rules override anything else, including this launcher.
