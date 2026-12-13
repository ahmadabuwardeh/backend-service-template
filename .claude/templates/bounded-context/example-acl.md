# <BC Name> — <Integration Name> ACL

<!--
  One file per external system, named <integration>-acl.md. The ACL (anti-corruption
  layer) is where the external system's shapes and quirks stop — nothing beyond the
  adapter ever sees them. If the external contract is not yet known, keep this file
  as a placeholder with a stub adapter and mark every question [OPEN].

  See .claude/skills/example-context/notification-gateway-acl.md for a worked example.
-->

## Purpose

<What system this ACL translates from/to, and which direction (inbound/outbound).>

## Port Interface

```typescript
// The TypeScript interface the domain calls — copied from domain/ports/, kept in sync.
```

## Endpoint Mapping

| Our operation | External endpoint | Method |
| --- | --- | --- |
| <port method> | <path> | <verb> |

## Request/Response Translation

<Show the external DTO → domain model mapping (or vice versa). The wire shape lives
here and in the adapter — nowhere else.>

## Cron / Schedule (if applicable)

<Exact cron expression + the env var that holds it.>

## Idempotency

<How duplicate calls are handled — correlation id, checksum, unique constraint.>

## Error Handling

<Retry strategy, fallback, circuit-breaker notes. State the failure policy
explicitly: what propagates to the caller, and what is logged and swallowed.>

## Env Vars

| Variable | Purpose |
| --- | --- |
| <VAR> | <purpose — and whether it is required at module init> |

## Open Questions

1. [OPEN] <unresolved contract question, with an owner if known>
