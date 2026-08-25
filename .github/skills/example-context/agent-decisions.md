# Example Context — Agent Decisions

BC-scoped conclusions for Example Context. Format per entry: **Asked → Findings → Decision/Action**.

Do not duplicate entries into the global `docs/agent-decisions.md` scratchpad unless the
decision is truly cross-cutting (methodology, workflow, architecture across BCs).

This file is **append-only**. Never edit or delete older entries. Add a new dated entry
that states what is superseded. Current behaviour is defined by the **latest** entry on a topic.

---

## Visibility computed at read time, no expiry job (2026-08-19)

> Worked example entry — shows the shape a real decision takes. Replace this file's
> entries with your BC's own decisions.

**Asked:** Should a scheduled job move PUBLISHED announcements to an EXPIRED status
when their window ends?

**Findings:**

- `PublicationWindow.isActiveAt(now)` already answers "is this visible?" at read time
  with no extra state.
- A status-flipping job adds a failure mode (the job not running → stale statuses)
  and a second source of truth for the same fact.
- No consumer needs to query "expired" as a distinct stored state.

**Decision/Action:** No job, no EXPIRED status. Visibility is derived at read time
from the window; the status enum stays DRAFT / PUBLISHED / ARCHIVED. Revisit only if
a consumer needs expired-ness as a queryable stored state.
