# Frontend Contracts — the Two-Sided Pattern

Every FE-facing bounded context publishes exactly one integration file, and the
frontend builds a small layered stack on top of it. The pattern spans two
repositories, which is why it is documented here as one thing — half of it is easy to
miss from either side.

The worked example: `docs/frontend/example-context-api.integration.ts`.

---

## Backend side: `docs/frontend/<bc>-api.integration.ts`

One TypeScript file per FE-facing BC, kept in this repo, compiled as part of it (so
it can never drift into invalid types), and **copied** — not imported — into the
frontend repo. The established shape, in order:

1. **Header block** — base URL, auth mechanism, and the explicit instruction: *"Copy
   this file into the frontend repo and wire `request` to your HTTP client."*
2. **Who can access what** — each endpoint mapped to the permission it needs, plus
   what the UI should hide for roles that lack it, and the instruction to treat an
   API 403 as a fallback guard rather than the primary control.
3. **Behavioural notes** — the semantics an FE developer cannot infer from types:
   which writes merge versus replace, which operations are all-or-nothing and
   idempotent, what a missing key means versus `null`, which fields are rejected,
   which errors are expected states rather than bugs.
4. **Enums, request/response DTOs, and thin `request`-based client helpers** — a
   client class over an injected `request` function, a sample fetch adapter, and an
   endpoint reference table with example payloads.

**The value is in sections 2 and 3.** A file that is only types is a worse version of
a schema dump; what makes these files earn their place is that they carry the rules.
When you find yourself writing a Slack message to the FE team explaining an endpoint's
semantics, that sentence belongs in section 3 instead.

## Frontend side: the layered stack

The file is copied into the FE repo's `docs/`, and the FE builds a layered stack from
it — components never import the contract directly:

```
docs/<bc>-api.integration.ts     the contract, as received
  → src/types/<bc>-api.ts        wire DTOs, mirroring the contract exactly
  → src/types/<bc>.ts            domain types the UI actually speaks
  → src/lib/**/map-<bc>.ts       mappers, DTO → domain — the anti-corruption layer
  → src/services/<bc>Service.ts  fetch + map; deliberately does NOT catch
  → src/hooks/use<Bc>*.ts        query hooks, caching, error surfaces
  → components                   never see a DTO, never fetch
```

This is the same instinct as the backend's ACL, applied in the other direction: **the
wire shape is not the domain shape, and one mapper owns the translation.** When the
API changes, the diff is confined to the contract copy, the wire types, and the
mapper — components and hooks keep speaking the UI's own domain types. That
containment is why the ceremony is worth it; without it every contract change is a
grep across the component tree.

The service layer deliberately does not catch: errors travel raw to the hooks, which
own retry/caching/error-surface policy in one place.

Every response, errors included, carries an `x-request-id` header: the service's ID
for that request, which is the caller's own when it sent a usable one (1–128 letters,
digits or `. _ : + / = -`). The service puts the same ID on every log line it writes
for the request, so an error surface that shows it, or attaches it to a bug report,
lets support find those lines. It holds for every endpoint, so the contracts do not
repeat it.

## The sync rule — what keeps all of this honest

`CLAUDE.md` § Frontend contracts are part of the plan binds the contract update to
the task that changes the API: its plan lists the update, and **an API change is not
complete until its contract file matches.** `check:skill-sync` fails a push that
changes an FE-facing BC's `presentation/` without its contract, and the PR template
repeats the rule as a checklist item. The compiler keeps the contract's types honest,
but not its prose, so the process skills re-read its behavioural notes against the
BC's rules: `/bc-bootstrap` when the contract is born, `/bc-change-code` after every
change, `/bc-review` in its contradictions lens.

Without that rule this pattern degrades into a folder of stale files that are worse
than nothing — an FE developer trusting a stale contract ships a bug with total
confidence. If you adopt nothing else from this document, adopt the rule.

## When a new BC becomes FE-facing

Create `docs/frontend/<bc>-api.integration.ts` following the four-section shape,
link it from the BC's `SKILL.md` (Related Context Files) and the skill table in
`CLAUDE.md`, and hand the FE team the file plus the stack recipe above. The stub
adapters on your ports mean they can integrate before your real integrations exist.
