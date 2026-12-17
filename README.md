# Backend Service Template

A NestJS backend service template that starts a new project with a working
methodology, not just a folder layout. Cloning this gives you:

- **The DDD → BDD → TDD methodology, written down** — `docs/methodology.md` is the
  why; `CLAUDE.md` is the operating contract that enforces it.
- **The agent process skills** — `.claude/skills/bc-decompose`, `bc-bootstrap`,
  `bc-refine-spec`, `bc-change-code` and `bc-review` define how an AI agent turns a
  BRD into a context map with per-BC briefs, creates a bounded context from
  scratch, refines specs, changes built code (with ghost behaviour detection and a
  bugfix mode), and audits a BC (with persisted findings). These are the point of
  the template.
- **Mechanical guardrails** — git hooks split by cost: pre-commit typechecks in
  seconds; pre-push runs the full proof (lint, unit tests held to an 80% per-BC
  coverage bar, e2e, `check-bdd-coverage.mjs` scenario↔test traceability,
  `check-skill-sync.sh` code-and-docs-move-together).
  All host-agnostic — wire the same steps into whichever CI the team adopts later.
- **Claude Code slash commands** — `/bc-decompose`, `/bc-bootstrap`,
  `/bc-refine-spec`, `/bc-change-code`, `/bc-review`, `/diff-cleanup`, one file each
  in `.claude/skills/`. Each BC's spec folder sits beside them and is a skill too, so
  Claude loads it when a task touches that BC.
- **Change hygiene & git safety** — the agent formats only its own changes
  (`format:changed`), cleans its diff before review (`/diff-cleanup`), and takes no
  git action (commit/push/pull/rebase/merge, branch creation or deletion, anything
  that discards work) without explicit per-action approval. `.claude/settings.json`
  backs the rules: Claude Code asks before running those git commands, a hook
  refuses the scenario sign-off to the agent, and the session protocol's drift
  report lists the changes made outside agent turns.
- **A bounded-context structure with one worked reference BC** —
  `src/example-context/` is a small but complete vertical slice (domain → application
  → infrastructure → presentation, with passing tests at every layer) whose skill
  folder `.claude/skills/example-context/` shows what a living specification looks
  like.
- **Conventions** — naming, code style, testing standards, commit/PR/branch rules,
  env-var management — plus the session protocol that keeps skill docs and code in
  sync.
- **The frontend contract pattern** — `docs/frontend-contracts.md` and the worked
  `docs/frontend/example-context-api.integration.ts`.

## Starting a new project from this template

1. **Clone, rename, re-init.** Copy the tree, set the service name in
   `package.json`, `src/shared/swagger/setup-swagger.ts` and the Project Context
   section of `CLAUDE.md`, then `git init` and make the initial commit.
2. **Install and verify.** `npm install`, then `npm run build`, `npm test` and
   `npm run test:e2e` — the template ships green (193 tests across the reference BC,
   shared pieces and the e2e smoke suite).
   `cp .env.example .env` for local values. Booting the app (`npm run start:dev`)
   additionally needs a reachable PostgreSQL matching the `DB_*` variables; the tests
   do not.
3. **Read, in order:** `docs/developer-guide.md` (the what-to-use-when playbook —
   start here) → `CLAUDE.md` → `docs/methodology.md` →
   `.claude/skills/example-context/SKILL.md` alongside `src/example-context/`. That
   is the whole system in one sitting.
4. **Build your first BC** by following `docs/new-bounded-context.md` (copy
   `.claude/templates/bounded-context/`, spec first, human sign-off on the BDD scenarios, then
   implement layer by layer).
5. **Delete the reference BC when it has served its purpose** — remove
   `src/example-context/`, `.claude/skills/example-context/`,
   `docs/frontend/example-context-api.integration.ts`, its row in `CLAUDE.md` and
   its variables in `.env.example`. Keep `.claude/templates/bounded-context/` forever.
6. **Adapt the ⚙ Team convention sections** in `CLAUDE.md` (branch model, tracker,
   PR template location, deployed-env var layout) to your team — deliberately, and
   update the docs when you do.

## What is deliberately NOT here

- **No auth BC** — the reference controller reads an `x-user-id` header as a visible
  placeholder. Replace it when your auth mechanism exists.
- **No migration runner, so no database tests** — pick a runner per project (the
  source of this template used programmatic Umzug); the rules migrations must obey are
  in `docs/release-process.md` (Rule 5) and `docs/new-bounded-context.md`. Until then,
  a rule only the database enforces is untested (`docs/testing.md`).
- **No CI pipeline** — deliberately host-agnostic for now. The gates run locally via
  git hooks (pre-commit: typecheck; pre-push: lint, unit tests and the coverage bar,
  e2e, BDD coverage, skill sync). When the team picks a CI service, port the same
  steps: install, build, lint, `npm run test:cov`, `npm run test:e2e`,
  `npm run check:bdd -- --strict`, `npm run check:skill-sync`.
  `sonar-project.properties` is ready to wire into your Sonar instance.
- **No multi-tenancy** — it is an architectural choice, not methodology. If you need
  it, `docs/patterns/multi-tenancy.md` documents the schema-per-tenant pattern this
  template's source used, sharp edges included.
- **No product-specific data conventions** — money handling, locale rules and the
  like are per-product choices. `docs/patterns/money.md` preserves the source
  project's integer-minor-units convention for products that need one.

## Layout

```
CLAUDE.md                        the operating contract
docs/
  developer-guide.md             what to use, when — scenario playbook (start here)
  methodology.md                 DDD → BDD → TDD, and why the order matters
  new-bounded-context.md         step-by-step: creating a BC from scratch
  testing.md                     what each layer of a BC must test
  frontend-contracts.md          the two-sided FE contract pattern
  release-process.md             branch/release model (team convention — adapt)
  decisions.md                   cross-cutting decision log
  patterns/                      optional patterns (multi-tenancy, money, …)
  frontend/                      per-BC FE integration contracts
.claude/
  methodology.conf               base-ref for the guardrail checks and /diff-cleanup
  settings.json                  Claude Code settings: ask rules for git actions, hook wiring
  hooks/                         drift report (session protocol) · sign-off guard
  skills/                        each folder is a skill and a slash command
    bc-decompose/                process skill: BRD → context map → per-BC briefs
    bc-bootstrap/                process skill: create a new BC from scratch
    bc-refine-spec/              process skill: align skill docs with the business
    bc-change-code/              process skill: change built code, kill ghosts (+ bugfix mode)
    bc-review/                   process skill: two-phase BC audit, persisted findings
    diff-cleanup/                process skill: pre-review noise removal, diff-scoped
    example-context/             the reference BC's living specification
  templates/
    bounded-context/             the shape a new BC's skill folder must take
.github/
  pull_request_template.md       the PR checklist GitHub pre-fills
.husky/                          git hooks — pre-commit: typecheck · commit-msg: commitlint · pre-push: lint, unit, e2e, bdd, skill-sync
scripts/
  check-skill-sync.sh            teeth for "code and skill docs move together"
  check-bdd-coverage.mjs         scenario ↔ test traceability + sign-off check (npm run check:bdd)
  sign-scenarios.mjs             the developer's scenario approval (npm run sign:scenarios)
  diff-scenarios.mjs             what the next sign-off would approve, unsigned (npm run diff:scenarios)
  list-open-items.mjs            the open-decisions queue (npm run list:open)
  format-changed.sh              diff-scoped formatting (npm run format:changed)
src/
  shared/                        generic cross-cutting pieces (logger, request IDs, validation, env, CORS, swagger)
  example-context/               the reference BC — one full vertical slice
test/
  example-context.e2e-spec.ts    e2e smoke through the real validation pipeline
  request-id.e2e-spec.ts         x-request-id through the real middleware chain
```
