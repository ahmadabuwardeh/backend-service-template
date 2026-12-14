# BC Brief — <bc-name>

<!--
  The async intake form for a NEW bounded context — fill this in BEFORE running
  /bc-bootstrap, ideally together with the product owner. The skill reads it and
  interviews you only about what is missing, ambiguous, or contradictory, instead
  of asking everything from scratch.

  Rules:
  - Leave anything you don't know as "?" or delete the line — an unanswered item is
    ASKED, never guessed. Wrong-but-confident answers are worse than blanks.
  - Mark genuinely unresolved questions [OPEN · <owner>] so they carry into the
    skill folder with an owner instead of getting lost.
  - This file is INPUT, not the spec. After bootstrap it stays in the BC's skill
    folder as provenance of what was asked for; the living specification is
    SKILL.md and its companions. Never update this file to reflect later changes —
    that is what bc-refine-spec and the skill files are for.
-->

## 1. Purpose (one paragraph)

<What business need this serves, what triggers it, what outcomes it produces —
as a business user would describe it.>

## 2. Ownership boundary

**Owns:**

- <thing this BC decides/stores>

**Does NOT own** (name the owning BC or external system per item):

- <adjacent concern> → owned by <BC/system>

## 3. Aggregates & lifecycle

| Aggregate | States | Allowed transitions | Terminal state(s) |
| --- | --- | --- | --- |
| <Name> | <A, B, C> | <A→B on <action>, B→C on <action>> | <C> |

Concurrency notes: <can duplicates exist? unique constraints? races to worry about?>

## 4. Actors & permissions

| Action | Who may do it |
| --- | --- |
| <create / approve / cancel …> | <role / system / external client> |

## 5. Business rules (numbered, falsifiable — rough is fine)

1. <rule>
2. <rule>

## 6. External integrations

| System | Direction | Contract exists? | Notes |
| --- | --- | --- | --- |
| <name> | inbound / outbound | yes / TBD | <auth, cadence, failure tolerance> |

## 7. Domain events emitted (if any)

| Event | When | Payload (roughly) |
| --- | --- | --- |
| <NAME> | <trigger> | <fields> |

## 8. Frontend-facing?

<yes/no. If yes: which screens/surfaces consume it — decides whether a
docs/frontend/<bc>-api.integration.ts contract is produced.>

## 9. Data notes

<Retention, soft-delete expectations, idempotency requirements, anything
compliance-ish (PII?). "Nothing special" is a valid answer.>

## 10. Volumes & non-functional (optional)

<Expected row counts / request rates / latency needs, if known.>

## 11. Open questions

1. [OPEN · <owner>] <question>

---

**Author:** <name> · **Date:** <YYYY-MM-DD> · **Product contact:** <name>
