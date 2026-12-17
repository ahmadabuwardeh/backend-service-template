# Example Context — Decisions

BC-scoped conclusions for Example Context. Format per entry: **Asked → Findings → Decision/Action**.

Each decision is logged once, in the narrowest log that covers all of it: here when it
decides only Example Context, in the root `docs/decisions.md` when it decides more
(methodology, workflow, architecture across BCs). When one of those matters here, link
to its entry in one line instead of copying it.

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

## Window boundaries are exact instants; an explicit null end stays open-ended (2026-12-17)

**Asked:** The create request turned any value `new Date()` accepts into a window
boundary. Which forms should `startsAt` and `endsAt` take, and should an explicit
`endsAt: null` keep meaning open-ended?

**Findings:**

- `2026-03-01T09:00:00`, sent with no offset, was stored as 09:00Z by a UTC server
  and as 06:00Z by a UTC+3 server: one request, two instants. `12/17/2026 09:00`,
  `March 1, 2026`, the number `1772355600000` and `true` were accepted too, and
  `2026-02-30` became 2 March.
- The OpenAPI schema already declared both fields `format: date-time`, which is an
  RFC 3339 date-time: the offset is mandatory.
- Swagger marks `endsAt` nullable, and rule 2 reads null as open-ended; the frontend
  contract tells clients to leave the field out.

**Decision/Action:** Both boundaries take only an RFC 3339 date-time with an offset,
seconds included, through the shared `@IsInstant()`; a bare date is refused too. The
rule is cross-cutting, so its entry is in the root `docs/decisions.md`. An explicit
`endsAt: null` and an omitted `endsAt` both mean open-ended. Scenarios ANN-19 to
ANN-21.

> Promoted to SKILL.md on 2026-12-17
