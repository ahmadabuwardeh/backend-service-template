# Example Context (Announcements) — Domain Model

Implementation contract for the Example Context BC. See `SKILL.md` for purpose, rules
and lifecycle.

---

## Announcement (Aggregate Root)

```typescript
export interface AnnouncementRecord {
  id: AnnouncementId;
  title: string;                 // ≤150 chars, enforced at the DTO and the column
  slug: string | null;           // derived from title at create time, once; null when
                                 // the title yields nothing slug-worthy — never ''
  body: string;                  // free text
  status: AnnouncementStatus;    // see enum below for transitions
  startsAt: Date;                // inclusive start of the visibility window
  endsAt: Date | null;           // EXCLUSIVE end; null = open-ended (a meaning, not a gap)
  publishedAt: Date | null;      // stamped once at publish; null while DRAFT
  createdByUserId: UserId;
  createdAt: Date;
  updatedAt: Date;
}
```

A plain record: no ORM instance crosses the repository port in either direction.

---

## Type Aliases (colocated with the port — NOT VO classes)

Per the VO Discipline rule. Plain wrappers with no behaviour.

```typescript
export type AnnouncementId = string; // UUID — no behaviour
export type UserId = string;         // UUID — no behaviour
```

---

## Value Objects (true VOs — carry validation, behaviour or equality semantics)

### PublicationWindow

```typescript
export class PublicationWindow {
  private constructor(
    readonly startsAt: Date,        // inclusive
    readonly endsAt: Date | null,   // exclusive; null = never expires
  ) {}

  // Invariants:
  //  - both dates must be valid
  //  - endsAt, when present, is strictly after startsAt (a zero-length window can
  //    never be active)
  //  - `now` is always caller-supplied — never Date.now() internally — so the VO
  //    stays deterministic and testable
  static of(startsAt: Date, endsAt: Date | null): PublicationWindow;

  // Half-open [startsAt, endsAt): active at the start instant, expired at the end
  // instant, so adjacent windows never overlap at the boundary.
  isActiveAt(now: Date): boolean;

  // Entirely in the past — there is no instant left to publish for.
  hasEndedBy(now: Date): boolean;
}
```

**Behaviour that justifies the class:** the ordering invariant plus the two time
predicates. The VO throws plain `Error`s — translating them to HTTP exceptions is the
application layer's job.

---

## Enums

```typescript
// Valid transitions:
//   DRAFT ──publish──▶ PUBLISHED ──archive──▶ ARCHIVED
//     └──────────────────archive──────────────────┘
// ARCHIVED is terminal and doubles as the soft delete.
export enum AnnouncementStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}
```

---

## ORM Models (Table Definitions)

### `announcements`

| Column | Type | Constraints |
| --- | --- | --- |
| id | UUID | PK, default v4 |
| title | VARCHAR(150) | NOT NULL |
| slug | VARCHAR(160) | NULL |
| body | TEXT | NOT NULL |
| status | ENUM(DRAFT, PUBLISHED, ARCHIVED) | NOT NULL, default DRAFT |
| starts_at | TIMESTAMPTZ | NOT NULL |
| ends_at | TIMESTAMPTZ | NULL |
| published_at | TIMESTAMPTZ | NULL |
| created_by_user_id | UUID | NOT NULL |
| created_at / updated_at | TIMESTAMPTZ | NOT NULL |
| deleted_at | TIMESTAMPTZ | NULL — reserved by the paranoid model; ARCHIVED status is the actual soft delete |

Indexes: PK only in this reference. A real BC lists every index here, including
unique/partial indexes and why each exists (e.g. list ordering: `(created_at DESC, id DESC)`).

---

## Design Decisions

- **Visibility is computed at read time, not flipped by a job.** A cron that moves
  PUBLISHED → EXPIRED would duplicate what `isActiveAt` already answers, and adds a
  failure mode (the job not running) for zero information gain.
- **Archive is a status, not a row deletion.** The paranoid `deleted_at` column stays
  unused so that "archived" (a domain state, queryable) and "deleted" (an operational
  act this BC never performs) remain distinguishable.
- **The slug is derived once, at create.** Re-deriving on every title edit would break
  shared URLs; if slug editing becomes a requirement it is a new explicit operation,
  not a side effect.
- **The gateway notice carries three fields, not the aggregate.** The gateway needs an
  id, a title and a time; handing it the whole record would couple its contract to
  every future aggregate field.
- **`x-user-id` header as identity is a placeholder** for a real auth mechanism, kept
  visible in the controller rather than hidden, so replacing it is a deliberate act.
