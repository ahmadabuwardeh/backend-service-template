# BC Brief — example-context (Announcements)

<!--
  WORKED EXAMPLE — this is what a filled brief looks like. It is written as the
  intake that WOULD have produced the reference BC, so you can compare it against
  the SKILL.md and code it led to. Note what a brief is and is not: rough numbered
  rules and honest `[OPEN]` questions, not a polished spec — the spec is what
  bc-bootstrap's interview, cohesion check and scenario sign-off turn this into.

  Provenance only: never updated after bootstrap. The living spec is SKILL.md.
-->

## 1. Purpose (one paragraph)

Operators need to show short operational messages to users — maintenance windows,
new features, policy notices. An operator drafts a message, publishes it for a
period of time, and eventually retires it. When a message goes live, our
notification system should be told so subscribed channels can fan it out.

## 2. Ownership boundary

**Owns:**

- The announcement text, its lifecycle, and when it is visible
- Telling the notification gateway that a publication happened

**Does NOT own:**

- Delivery/fan-out of notifications, channels, retries → notification gateway
- Who is allowed to manage announcements → auth (not built yet — see Open Questions §11)

## 3. Aggregates & lifecycle

| Aggregate | States | Allowed transitions | Terminal state(s) |
| --- | --- | --- | --- |
| Announcement | DRAFT, PUBLISHED, ARCHIVED | DRAFT→PUBLISHED on publish; DRAFT→ARCHIVED, PUBLISHED→ARCHIVED on archive | ARCHIVED |

Concurrency notes: ? (nothing known — no simultaneous-edit requirement stated)

## 4. Actors & permissions

| Action | Who may do it |
| --- | --- |
| create / publish / archive | operators ("manage" capability) |
| read | any authenticated user |

## 5. Business rules (numbered, falsifiable — rough is fine)

1. A message has a start time; an end time is optional ("runs until further notice").
2. An end time before the start time makes no sense and must be rejected.
3. Retiring a message removes it from users but we must never lose the record.
4. Publishing the same message twice (double-click, retry) must not error or
   double-notify.
5. A message whose period is already over cannot be published.

## 6. External integrations

| System | Direction | Contract exists? | Notes |
| --- | --- | --- | --- |
| Notification gateway | outbound | TBD | Best-effort — a gateway outage must never block publishing |

## 7. Domain events emitted (if any)

None identified — the gateway call is a direct notification, not a domain event
other BCs consume.

## 8. Frontend-facing?

Yes — an admin surface for managing, and a user surface for display. Needs a
frontend contract.

## 9. Data notes

Announcements are content, not PII. No hard deletes (rule 3). Nothing else special.

## 10. Volumes & non-functional (optional)

Low — tens of announcements per tenant per year. No performance concerns.

## 11. Open questions

1. [OPEN · Product] Do we need a distinct EXPIRED state when the window passes, or
   is "published but past its window" simply not shown?
   <!-- Closed during bootstrap — see agent-decisions.md: computed at read time,
        no EXPIRED state, no job. Left here unedited: briefs are provenance. -->
2. [OPEN · Auth] Which real roles map to the "manage" capability once the auth BC
   exists? (Placeholder header auth until then.)

---

**Author:** <developer> · **Date:** 2026-08-19 · **Product contact:** <PO>
