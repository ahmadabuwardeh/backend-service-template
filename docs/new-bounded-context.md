# Creating a New Bounded Context

Step-by-step for adding a BC to this service, from empty folder to merged PR. The
reference throughout is `src/example-context/` and `.claude/skills/example-context/` —
copy their *shape*, never their domain.

**The `bc-bootstrap` process skill (`.claude/skills/bc-bootstrap/SKILL.md`) runs this
walkthrough with an agent** — interview, cohesion check, scenario sign-off gate, then
the layer-by-layer build. This document is the same process in human-readable form;
the skill is the enforced version. (`bc-refine-spec` and `bc-change-code` both assume
the BC already exists — neither is a greenfield generator.)

---

## 0. Decide it IS a bounded context — and collect the requirements

Before anything else, answer in one paragraph: what does this BC own, what triggers
it, what outcomes does it produce — and which adjacent BCs own the things it does
*not*? Run the cohesion signals from `bc-refine-spec` Phase 1.5: if the description
needs "and" to hold together, it is probably two BCs. Get this paragraph reviewed;
it becomes the skill's Purpose section.

Requirements can be collected **asynchronously** instead of in a live interview:
copy `.claude/templates/bounded-context/bc-brief.md`, fill it in with the product owner
(unknowns stay as `?` — the agent asks, never guesses), and hand the file to
`bc-bootstrap`. The brief ends up in the BC's skill folder as provenance of what
was originally asked for; the living spec is always `SKILL.md`.

## 1. Specify first — the skill folder

1. Copy `.claude/templates/bounded-context/` → `.claude/skills/<bc-name>/`. Choose
   `<bc-name>` by the bounded-context naming rule in `CLAUDE.md` (Naming Conventions):
   a kebab-case domain noun such as `billing`, reused unchanged for `src/<bc-name>/`,
   the e2e spec and the FE contract. The folder also makes it a slash command, so no
   `bc-` prefix and no clash with a command that already exists.
2. Fill in `SKILL.md`: purpose, classification (core / supporting / generic), the
   planned module tree, aggregates, external integrations, lifecycle, **Core Business
   Rules** (numbered, falsifiable), VO Discipline table, Ubiquitous Language table.
3. Fill in `domain-model.md`: the aggregate record, type aliases vs true VOs, enums
   with transitions, table definitions with indexes, and Design Decisions (with the
   *why*).
4. Rename `example-acl.md` → `<integration>-acl.md`, one per external system. If a
   contract is unknown, keep it as a placeholder with every question marked `[OPEN]` —
   the stub adapter will let you build anyway.
5. Write `bdd-scenarios.md`: per capability — happy path, idempotency, boundaries,
   failure paths, integration path. Ubiquitous language only; no column names. Start
   each scenario's title with its ID — `[<PREFIX>-01]`, `[<PREFIX>-02]`, … with a
   prefix from the domain that no other BC uses.
6. **Human sign-off on the scenarios.** This is the quality gate — cheaper to fix a
   wrong rule here than in code. Do not start implementation before it. You approve
   by running `npm run sign:scenarios -- <bc-name>` (in the Claude desktop app, the
   Run button on the command at the end of Claude's request) — it shows the
   scenarios and asks you to confirm; the fingerprint it records makes
   `check:bdd` fail if the scenarios change later without a new sign-off.
7. Register the BC in the skill table in `CLAUDE.md`.

## 2. Build the vertical slice

Work in dependency order, test-first at each layer: write the layer's specs from the
approved scenarios (a test that asserts one starts its title with the scenario's ID),
watch them fail, then implement until they pass (the per-layer table in
`docs/testing.md` is the checklist):

1. **`domain/`** — enums (transitions as comments), type aliases, true VOs (invariants
   throw plain `Error`s), pure utils, then the ports: the repository port (record
   shapes + methods) and one port per external dependency. Interfaces only.
2. **`infrastructure/`** — the ORM model (never leaves this layer), the repository
   implementing the port (deterministic ordering with an explicit tiebreak; soft
   delete as a status), and per external port a **real adapter** (config via
   `requireEnv` in the constructor; explicit failure policy in a doc comment) plus a
   **stub adapter** that satisfies the same port.
3. **`application/`** — services holding the business logic: every rule from the
   skill, every failure branch from the scenarios. Domain errors are translated to
   NestJS HTTP exceptions here.
4. **`presentation/`** — request DTOs with class-validator (pagination on every
   list), response DTOs, mappers (the one place records become DTOs), controllers
   (HTTP only).
5. **`<bc-name>.module.ts`** — all wiring: port token → adapter, kill-switch
   `useFactory` for external adapters (write-side: stub when off; read-side: stub only
   where fixtures are safe, refuse in deployed environments). Import the module in
   `src/app.module.ts`.
6. **Migration** — this template does not ship a migration runner (**deliberately** —
   pick your own; the source project used programmatic Umzug). Whatever you choose:
   every migration must be backward compatible with the previous code version and have
   a working `down()`. Until you have one, no test touches the database: list each rule
   that only the database enforces (a unique index, a conditional update) as untested
   in your close report (`docs/testing.md`).
7. **E2E smoke** — add `test/<bc-name>.e2e-spec.ts` (copy the shape of
   `test/example-context.e2e-spec.ts`): each endpoint once through the real
   `ValidationPipe`/versioning/param pipes, ports mocked, no database.

## 3. The frontend contract (if FE-facing)

Create `docs/frontend/<bc-name>-api.integration.ts` per `docs/frontend-contracts.md`:
header block, who-can-access, behavioural notes, enums, DTOs, thin client. Link it
from the BC's `SKILL.md`. From then on, every task that changes its API surface
updates it (`CLAUDE.md` § Frontend contracts are part of the plan).

## 4. Close the loop

- Run the whole suite: `npm run build`, `npm run test:cov`, `npm run test:e2e`, lint.
  `test:cov` fails if the new BC covers less than 80% of its statements or lines.
- Run `node scripts/check-bdd-coverage.mjs <bc-name> --strict` — every scenario's ID
  must start the title of at least one test, no test may carry an ID that no scenario
  has, and the sign-off must still match the scenarios. The pre-push hook runs this
  too, so a gap blocks the push rather than shipping.
- Re-read the skill files against the code you actually wrote — anything that drifted
  during implementation gets fixed **in the docs or in the code, now**, not later.
  (`check-skill-sync` — also on the pre-push hook — enforces that code and skills
  moved together, but it cannot judge whether the docs are *right* — that part is
  still yours.)
- Log non-obvious decisions in `.claude/skills/<bc-name>/decisions.md`
  (Asked → Findings → Decision).
- Run the `diff-cleanup` pass over the new code — a reference-quality BC ships
  without scaffolding noise — then propose the commit; committing itself waits for
  explicit approval (`CLAUDE.md` § Change Hygiene & Git Safety).
- PR per the template — the Skill Docs checklist is the drift gate.

## Common mistakes this walkthrough exists to prevent

- **Code first, docs later.** "Later" reliably means never; the next agent session
  then treats stale docs as truth (Phase 0 of `bc-change-code` does exactly that).
- **Skipping an external port's stub adapter.** The first consumers of that port are
  your own test suite and the frontend team — both need the BC to run with nothing
  external provisioned.
- **A port for a BC that doesn't exist yet.** YAGNI contamination — see the standing
  rule in `bc-refine-spec`.
- **String-wrapper VO classes.** If it has no invariant and no behaviour, it is a
  `type` alias.
- **Unpaginated lists / nondeterministic ordering.** Both are standing rules; both
  are the kind of defect that surfaces months later as a "flaky frontend".
