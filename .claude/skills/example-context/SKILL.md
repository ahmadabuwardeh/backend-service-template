---
name: example-context
description: >
  Use this skill when working on announcements, the announcement lifecycle
  (draft/publish/archive), the notification gateway integration, or any code in the
  ExampleContextModule. Trigger phrases: "announcement", "announcements", "publish
  announcement", "archive announcement", "publication window", "notification gateway",
  "example context".
---
<!--
  MAINTENANCE: Update this file whenever you add or change functionality in
  src/example-context/** — the sync rule in CLAUDE.md binds code and skill docs to
  the same task. Any change to the /v1/announcements surface must also update
  docs/frontend/example-context-api.integration.ts in the SAME task.

  TEMPLATE NOTE: this BC is the template's worked reference. It exists to be read
  and copied — replace it with your first real BC and delete it once it has served
  its purpose. Its structure is what bc-refine-spec Phase 5a produces.
-->

# Example Context (Announcements) — Bounded Context

## TL;DR

- **Owns:** operator-authored announcements with a visibility window, plus the
  notification-gateway ACL.
- **Aggregates:** Announcement (DRAFT → PUBLISHED → ARCHIVED; ARCHIVED terminal).
- **Rules:** 1 window ordering · 2 null = open-ended · 3 slug derived once ·
  4 publish idempotent · 5 no publish after window · 6 archive = soft delete ·
  7 lists paginated + tiebroken · 8 notify best-effort · 9 kill switch binds stub ·
  10 boundaries are exact instants.
- **Integrations:** notification gateway (outbound, best-effort).
- **Danger zones:** the window is half-open (`endsAt` exclusive); visibility is
  computed at read time — there is no expiry job to "fix"; gateway failures must
  never fail publication.

## Companion Files

- `bc-brief.md` — the (worked-example) intake this BC was bootstrapped from;
  provenance only, never updated
- `domain-model.md` — aggregate, VO, enums, table definition, design decisions
- `bdd-scenarios.md` — Gherkin acceptance scenarios for the full lifecycle
- `notification-gateway-acl.md` — the outbound notification gateway contract
- `decisions.md` — BC-scoped concluded decisions
- `docs/frontend/example-context-api.integration.ts` — **the FE contract**. Endpoint
  shapes, permissions, behavioural notes, and thin client helpers

## Purpose

The Example Context BC owns tenant-facing announcements: short operational messages
(maintenance windows, new features) that an operator drafts, publishes for a visibility
window, and eventually archives. It also tells the external notification gateway when
an announcement goes live, so subscribed channels can fan it out.

## Classification

**Supporting Subdomain + ACL.** Announcements support the product rather than
differentiate it, and the one external dependency (the notification gateway) is wrapped
behind a port so its wire shape never enters the domain.

## NestJS Module

```
src/
  example-context/
    example-context.module.ts              ← ALL wiring: port → adapter bindings live here
    domain/
      ports/
        announcement-repository.port.ts    ← outbound: persistence contract + record shapes
        notification-gateway.port.ts       ← outbound: best-effort publish notice
      value-objects/
        publication-window.vo.ts           ← true VO — validates startsAt < endsAt, isActiveAt
      enums/
        announcement-status.enum.ts        ← DRAFT | PUBLISHED | ARCHIVED, transitions in comments
      utils/
        slug.util.ts                       ← pure: title → slug | null
    application/
      services/
        announcement.service.ts            ← create / list / get / publish / archive
    infrastructure/
      acl/
        http-notification-gateway.adapter.ts   ← real adapter; requires env at construction
        stub-notification-gateway.adapter.ts   ← bound when the kill switch is off
      repositories/
        sequelize-announcement.repository.ts   ← implements the repository port
      models/
        announcement.model.ts              ← ORM definition; never leaves infrastructure
    presentation/
      dto/
        request/
          create-announcement.request.dto.ts
          list-announcements.request.dto.ts    ← limit/offset/status — pagination is mandatory
        response/
          announcement.response.dto.ts
          announcement-list.response.dto.ts
      mappers/
        announcement.mapper.ts             ← the one place a record becomes a response DTO
      tenant/
        announcement.controller.ts         ← GET/POST /v1/announcements, HTTP only
```

## Key Aggregates

- **Announcement** — id, title, derived slug (nullable), body, status, visibility
  window (`startsAt`, nullable `endsAt`), `publishedAt`, creating user, timestamps.
  Lifecycle: DRAFT → PUBLISHED → ARCHIVED, with DRAFT → ARCHIVED allowed and ARCHIVED
  terminal.

## External Integrations

| ACL file | System | Direction | Contract |
| --- | --- | --- | --- |
| `notification-gateway-acl.md` | Notification gateway | outbound (notify on publish) | Illustrative — replace with your real gateway's contract |

## Sync / Job Strategy

**No scheduled component.** Deliberate, not an omission: visibility is evaluated at
read time from the window (`PublicationWindow.isActiveAt`), so nothing needs a cron to
flip statuses when a window ends. An announcement whose window has passed simply stops
being active; its status stays PUBLISHED.

## Publication Lifecycle

Every step is an operator action. Until an auth BC exists, the operator is identified
by the placeholder `x-user-id` header (see the controller's doc comment).
[OPEN · Auth] Which real roles map to the "manage" capability once the auth BC exists?

1. An operator creates an announcement → status **DRAFT**, slug derived from the title
   (`null` when the title yields none), window validated (each boundary an exact
   instant, `endsAt` after `startsAt`).
2. The operator publishes it → status **PUBLISHED**, `publishedAt` stamped once. The
   notification gateway is told, best-effort. Publishing is **idempotent**: publishing
   an already-published announcement returns it unchanged.
3. Publishing is refused while the window has already ended (400) and refused forever
   once archived (409).
4. The operator archives it → status **ARCHIVED**, the terminal state and the soft
   delete: the row survives, every read surface hides it, and archiving an archived
   announcement is a no-op.

## Core Business Rules

1. `endsAt`, when present, is strictly after `startsAt`. The window is half-open —
   `[startsAt, endsAt)` — so adjacent windows never overlap at the boundary.
2. A null `endsAt` means open-ended. Null is a meaning, not a missing value.
3. The slug is derived from the title at create time, once. A title with nothing
   slug-worthy yields `null`, never an empty string.
4. Publish is idempotent; a client retry after a lost response must not error.
5. An announcement whose window has entirely passed cannot be published — there is no
   instant left to publish for.
6. ARCHIVED is terminal and doubles as the soft delete. Rows are never hard-deleted.
7. Lists exclude ARCHIVED unless the caller asks for it explicitly, are always
   paginated, and are ordered newest-first with an id tiebreak so equal timestamps
   never reshuffle between reads.
8. Notifying the gateway is best-effort: a transport failure is logged and swallowed
   in the adapter and never fails or rolls back the publication.
9. When `EXAMPLE_NOTIFICATIONS_ENABLED` is not `true`, the stub adapter binds and
   notices are discarded. Safe because this port is write-side — a read-side port must
   instead refuse in a deployed environment rather than serve fixtures (see the module
   file's kill-switch note).
10. Each window boundary names one exact instant. The API takes `startsAt` and
    `endsAt` only as RFC 3339 date-times with an offset (`Z` or `±hh:mm`), seconds
    included, and rejects anything else with 400: a time without an offset names a
    different instant on every server, so it is refused, never guessed. The shared
    `@IsInstant()` (`src/shared/validation/`) enforces it.

## VO Discipline

A Value Object earns a dedicated class only when it carries validation invariants,
non-trivial equality semantics, or behaviour. Plain wrappers are `type` aliases.

| Concept | Treatment | Reason |
| --- | --- | --- |
| `AnnouncementId` | `type` alias | Plain UUID wrapper — no behaviour |
| `UserId` | `type` alias | Plain UUID wrapper |
| `PublicationWindow` | **VO class** | Validates the ordering invariant, owns `isActiveAt` / `hasEndedBy`. Real behaviour. |

## Ubiquitous Language

| Term | Meaning | NOT |
| --- | --- | --- |
| **Announcement** | One operator-authored message with a lifecycle and a visibility window | Notification (that is what the gateway sends out), Event |
| **Visibility window** | The half-open interval `[startsAt, endsAt)` a published announcement is shown in | Publication time (`publishedAt` — when the operator acted) |
| **Publish** | The DRAFT → PUBLISHED transition, performed by an operator | Becoming visible (that additionally requires the window to cover now) |
| **Archive** | The transition into the terminal ARCHIVED state — the soft delete | Deleting the row (never happens) |
| **Notice** | The minimal payload sent to the notification gateway on publish | The announcement aggregate |

## Related Context Files

- `domain-model.md` — aggregate, VO, enums, table definition, design decisions
- `bdd-scenarios.md` — Gherkin acceptance scenarios
- `notification-gateway-acl.md` — gateway contract, failure policy, env vars
- `docs/frontend/example-context-api.integration.ts` — the FE contract
