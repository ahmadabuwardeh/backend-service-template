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

# BC Decompose — From a BRD to Per-BC Briefs

**Arguments** — the requirements document to decompose: $ARGUMENTS

---

## Overview

Business requirements documents are organised by **feature and actor** ("the user
can…", "the system shall…"). This codebase is organised by **ownership** — one
bounded context per reason-to-change. The gap between those two organisations is
where requirements get lost, duplicated, or built in the wrong place. This skill
closes it deliberately:

**Input:** a BRD/PRD/spec/notes document (any format the developer can provide).
**Output:** an approved **context map** (every requirement assigned to exactly one
BC, or explicitly parked), and one **draft `bc-brief.md` per bounded context**
under `docs/briefs/`, ready to feed `bc-bootstrap` (new BCs) or `bc-change-code`
(existing BCs).

**Golden rule: nothing is silently dropped.** Every requirement in the source
document ends up in exactly one of three places — a BC's brief, an existing BC's
enhancement list, or the explicit "unassigned / out of scope" table. A requirement
with no home is a decision the developer hasn't made yet, not a line to lose.

This skill writes **no code and no skill folders** — those are `bc-bootstrap`'s
job, after a human has reviewed the briefs with the product owner.

---

## Phase 0 — Know What Already Exists

Before reading the BRD:

1. Read `CLAUDE.md` — the BC skill table is the inventory of existing contexts.
2. Read the **TL;DR block** of every existing BC's `SKILL.md` — enough to know what
   each already owns without reading folders in full.
3. Note the ubiquitous language already in use — the BRD's words and the codebase's
   words for the same concept often differ, and the mapping must be recorded, not
   assumed.

## Phase 1 — Requirement Inventory

Read the source document in full. Extract every requirement into a numbered
inventory with traceability back to the source:

```
| # | Requirement (one falsifiable statement) | Source (section/page) | Actors |
```

Rules:

- Split compound requirements ("the user can create and approve…") into separate
  rows — compounds are where two BCs hide in one sentence.
- Keep the BRD's own wording in the row; translation to ubiquitous language happens
  in the briefs, with the original term recorded as an anti-term if it differs.
- Non-functional and cross-cutting requirements (auth, audit, performance) get
  rows too — they usually map to shared infrastructure or an existing generic BC,
  and must not vanish.

Present the inventory. **Do not proceed until the developer confirms it is
complete** — a missed requirement here is missed everywhere downstream.

## Phase 2 — Cluster by Ownership

Group the inventory rows by reason-to-change, using these signals (same signals as
`bc-refine-spec` Phase 1.5, applied in reverse — composing instead of splitting):

- Same data / same aggregate touched
- Same lifecycle advanced
- Same actor set with the same intent
- Changes together when the same business rule changes

For each cluster, decide: does it belong to an **existing BC** (name it, from
Phase 0) or does it need a **new BC** (name it by the bounded-context naming rule in
`CLAUDE.md`, plus one line on what it owns)? Then run
the cohesion signals *within* each proposed new BC — a cluster that needs "and" to
describe is two clusters.

## Phase 3 — The Context Map (hard gate)

Present the map for approval:

```
## Context Map — <document name>

| # | Requirement | → BC | New/Existing | Note |

### Proposed NEW bounded contexts
| BC | Owns | Does NOT own (→ owner) | Rough size |

### Enhancements to EXISTING bounded contexts
| BC | Requirements | Nature of change |

### Unassigned / out of scope
| # | Requirement | Why (needs product decision / another service / deferred) |

### Cross-BC flows
<Any requirement whose fulfilment spans BCs: name the flow, the owning BC for
each step, and the events/ports between them.>

### Suggested build order
<Dependencies between the BCs — what must exist first, what can go in parallel
against stub adapters.>
```

For genuinely ambiguous assignments, present the options with trade-offs rather
than picking silently. **Do not generate briefs until the developer approves the
map** — moving a requirement between BCs costs nothing now and a refactor later.

## Phase 4 — Generate the Briefs

For each **new** BC in the approved map, write a draft brief to
`docs/briefs/<bc-name>.md` using the `.claude/templates/bounded-context/bc-brief.md`
structure, with three extra disciplines:

1. **Traceability:** every filled line cites its inventory numbers (`[R3, R7]`), so
   the brief can be audited back to the BRD.
2. **Honest blanks:** anything the BRD does not answer stays `?` or becomes
   `[OPEN · <owner>]` — a decomposition must not invent requirements the document
   never stated. Expect the BRD to leave most of §3 (lifecycles), §5 (falsifiable
   rules) and §9 (data notes) partly blank; that is normal, and it is exactly what
   the `bc-bootstrap` interview and the PO review exist to fill.
3. **DRAFT marker:** the brief's header notes it was machine-drafted from
   `<document>` on `<date>` and needs PO review before `bc-bootstrap` consumes it.

For each **existing** BC, produce its enhancement list (requirement numbers +
one-line change descriptions) in the decomposition report — these route to
`bc-change-code` (or `bc-refine-spec` first if the design changes), not to a brief.

Save the full report (map + briefs index) to
`docs/briefs/<document-name>-decomposition.md`.

## Phase 5 — Handoff

Close with the routing summary:

```
## Decomposition Complete — <document>

Requirements: <n> total → <n> to new BCs · <n> to existing BCs · <n> unassigned
New BC briefs (review with PO, then /bc-bootstrap):
  - docs/briefs/<bc>.md
Existing BC changes (route to /bc-change-code):
  - <bc>: R…, R…
Unassigned (needs a decision before anything is built):
  - R…: <why>
Suggested order: <…>
```

The briefs move from `docs/briefs/` into `.claude/skills/<bc>/bc-brief.md` when
`bc-bootstrap` runs — after that they are provenance, per the brief's own rules.

---

## Standing Rules

- **One document per session.** Decomposing two BRDs at once cross-contaminates
  their maps.
- **The map is the deliverable; the briefs are derivatives.** A reviewed-and-wrong
  map produces confidently wrong briefs — spend the review attention on Phase 3.
- **Existing BCs win ties.** When a requirement could defensibly live in an
  existing BC or justify a new one, propose the existing BC and flag the
  alternative — new BCs are paid for on every future session.
- **Do not design solutions.** Lifecycles, schemas and rules beyond what the BRD
  states belong to `bc-bootstrap`'s interview, with the PO in the room.

## Relationship to Other Skills

| Skill | When |
|---|---|
| `bc-decompose` | Requirements exist but their BC mapping does not — this skill |
| `bc-bootstrap` | A (reviewed) brief exists for a new BC — build it |
| `bc-change-code` | The map routed requirements to an existing BC |
| `bc-refine-spec` | The map revealed an existing BC's docs are wrong |
| `bc-review` | Audit an existing BC |
