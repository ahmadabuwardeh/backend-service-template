# <BC Name> — Domain Model

Implementation contract for the <BC Name> BC. See `SKILL.md` for purpose, rules and
lifecycle.

<!--
  This file is what the implementation must match. bc-refine-spec Phase 5b defines
  the required sections; .claude/skills/example-context/domain-model.md is a fully
  worked example. Delete the guidance comments as you fill it in.
-->

---

## <AggregateRoot> (Aggregate Root)

```typescript
export interface <AggregateRoot> {
  // every field with its type, plus a comment for any constraint a reader could
  // get wrong: max lengths, immutability, nullability semantics ("null means X,
  // never Y"), derivation rules.
}
```

---

## Type Aliases (colocated with the aggregate — NOT VO classes)

Per the VO Discipline rule. Plain wrappers with no behaviour.

```typescript
export type <SomeId> = string; // UUID — no behaviour
```

---

## Value Objects (true VOs — carry validation, behaviour or equality semantics)

### <SomeVo>

```typescript
export class <SomeVo> {
  // Invariants, listed as comments:
  //  - <invariant 1>
  //  - <invariant 2>
}
```

**Behaviour that justifies the class:** <one sentence naming the validation or
behaviour — if you cannot write this sentence, it should be a type alias.>

---

## Enums

```typescript
// Valid transitions documented as comments:
//   <STATE_A> ──<action>──▶ <STATE_B>
export enum <SomeStatus> {
  ...
}
```

---

## ORM Models (Table Definitions)

### `<table_name>`

| Column | Type | Constraints |
| --- | --- | --- |
| id | UUID | PK, default v4 |
| ... | ... | ... |

Indexes: <list explicitly, including unique/partial indexes and why they exist.>

---

## Design Decisions

- **<Decision>** — <what was decided AND why. The why is the part the next session
  cannot reconstruct from the code.>
