---
name: <bc-name>
description: >
  <One-paragraph description of what this BC owns, plus the trigger phrases that
  should load this skill — the module name, its aggregates, its endpoints, its
  domain vocabulary. Example: 'Use this skill when working on announcements, the
  announcement lifecycle, publishing, or any code in the ExampleContextModule.'>
---
<!--
  This folder is the TEMPLATE for a new BC's skill folder. To start a new BC:

    1. Copy .claude/templates/bounded-context/ to .claude/skills/<bc-name>/ — pick
       <bc-name> by the bounded-context naming rule in CLAUDE.md
    2. Rename example-acl.md to <integration>-acl.md (one file per external system)
    3. Fill in every <placeholder>, deleting the guidance comments as you go
    4. Register the BC in the skill table in CLAUDE.md
    5. Follow docs/new-bounded-context.md for the full workflow

  The structure below matches what bc-refinement Phase 5a produces. See
  .claude/skills/example-context/ for a fully worked example of every section.

  MAINTENANCE: update this file whenever you add or change functionality in
  src/<bc-name>/** — the sync rule in CLAUDE.md binds code and skill docs to the
  same task.
-->

# <BC Name> — Bounded Context

## TL;DR

<~10 lines, always first — this is how a session triages before reading in full:>
- **Owns:** <one line>
- **Aggregates:** <names + one word of lifecycle each>
- **Rules:** <#1 label · #2 label · #3 label … — numbers match Core Business Rules>
- **Integrations:** <system names + direction>
- **Danger zones:** <the 2-3 non-obvious rules a change is most likely to violate>

## Companion Files

- `domain-model.md` — aggregates, VOs, enums, table definitions, design decisions
- `bdd-scenarios.md` — Gherkin acceptance scenarios
- `<integration>-acl.md` — one per external system this BC integrates with
- `agent-decisions.md` — BC-scoped concluded decisions (Asked → Findings → Decision)
- `bc-brief.md` — the original intake form this BC was bootstrapped from; provenance
  only, never updated after bootstrap (the living spec is this file)
- `reviews/` — persisted `bc-review` reports with per-finding status (created by the
  first review; do not create it empty)

## Purpose

<2–3 sentences on what this BC owns and why it exists.>

## Classification

<Core Domain / Supporting Subdomain / Generic Subdomain> <+ ACL note if the BC wraps
an external system.>

## NestJS Module

```
src/
  <bc-name>/
    <bc-name>.module.ts
    domain/
      ports/            ← interfaces only — the BC's outbound contracts
      value-objects/    ← shapes with behaviour and invariants
      enums/
      utils/            ← pure functions
    application/
      services/         ← business logic, orchestration
    infrastructure/
      acl/              ← adapters implementing domain ports + stub adapters
      repositories/     ← data access, one per aggregate
      models/           ← ORM model definitions
    presentation/
      dto/
        request/        ← class-validator on every request payload
        response/
      mappers/          ← domain record → response DTO
      <surface>/        ← controllers, HTTP only
```

<Name every file with a one-liner comment, as in the example-context skill.>

## Key Aggregates

- **<AggregateName>** — <fields + lifecycle summary in one or two lines.>

## External Integrations

| ACL file | System | Direction | Contract |
| --- | --- | --- | --- |
| `<integration>-acl.md` | <system> | <inbound/outbound> | <exists / TBD / [OPEN]> |

## Sync / Job Strategy (if applicable)

<Cron schedule + strategy: idempotency, soft-delete, reconciliation. Delete this
section if the BC has no scheduled component — and say so explicitly if the absence
is deliberate.>

## <Domain-Specific Lifecycle Section>

<Numbered walkthrough of the aggregate's full lifecycle, e.g. "Publication
Lifecycle": what triggers each transition, who may trigger it, what each state
means.>

## Concurrency & Re-request Rules (if applicable)

<Invariants enforced at DB level (unique constraints, locks) and application level.>

## Domain Events Emitted

| Event | Payload | Consumed By |
| --- | --- | --- |
| <EVENT_NAME> | <payload summary> | <consuming BCs by name only> |

## Core Business Rules

1. <Each rule is a single falsifiable statement.>
2. <…>

## VO Discipline

A Value Object earns a dedicated class only when it carries validation invariants,
non-trivial equality semantics, or behaviour. Plain wrappers are `type` aliases.

| Concept | Treatment | Reason |
| --- | --- | --- |
| `<SomeId>` | `type` alias | Plain UUID wrapper — no behaviour |
| `<SomeVo>` | **VO class** | <the invariant or behaviour that earns the class> |

## Ubiquitous Language

| Term | Meaning | NOT |
| --- | --- | --- |
| <Term> | <meaning> | <anti-terms — what this term must not be confused with> |

## Related Context Files

- `domain-model.md` — <one-liner>
- `bdd-scenarios.md` — <one-liner>
- `<integration>-acl.md` — <one-liner>
- `docs/frontend/<bc-name>-api.integration.ts` — the FE contract (if this BC is FE-facing)
