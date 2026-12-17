# Backend Service — Development Guidelines

The operating contract for AI agents and engineers in this codebase: the rules every
session needs, with the detail in the files it links — keep it that way. **New here?**
Start with `docs/developer-guide.md`: which process skill fits a new feature, a
behaviour change or a hotfix, and what each gate expects.

> **Template note.** Extracted from a production service as a reusable contract. Rules
> marked **⚙ Team convention** encode one team's way of working: a new project may
> change them, deliberately, and update this file when it does. Everything else is the
> methodology itself.

---

## Project Context

**<service-name>** is <one paragraph: what this service does, for whom, and what it
owns. Write this before anything else — every scope judgement downstream leans on it.>

---

## Development Methodology

- **DDD (Domain-Driven Design):** think in domain terms — entities, aggregates, bounded
  contexts. A new module starts from the domain concept, not the CRUD operation.
- **BDD (Behavior-Driven Development):** acceptance criteria are Given/When/Then
  scenarios, written and human-reviewed **before** implementation — specification bugs
  are the most expensive kind, and the cheapest to catch in plain English.
- **TDD (Test-Driven Development):** tests are derived from the approved scenarios,
  then code is written to make them pass. Services have unit tests; critical flows
  have integration tests.

Why this order, and what it buys: `docs/methodology.md`.

---

## Session Start Protocol

Code and skill docs must never drift, and they usually drift through a change made
outside an agent session — a hand edit, a teammate's merge, another session's work.
Such changes are legitimate (not every fix needs a full BDD cycle), but the change
nobody mentions is the one that drifts. So every session first finds them, from git
rather than memory, and brings the specs up to date.

**The drift report.** Hooks (`.claude/hooks/drift-report.mjs`) snapshot the working
tree after every agent turn. At session start, and at the next prompt whenever
something changed, they add a report to your context: the files changed since the last
turn (committed or not), the commits since, and the one `git diff <before> <after>`
that shows all of it.

- **"Nothing changed outside agent turns"** → proceed.
- **A list of changes** → before any new work:
  1. **Read the diff** the report names, not only the developer's account of it.
     Commits marked `[on remote]` already passed their author's pre-push checks: skim
     them.
  2. **Classify each change.** An *implementation detail* (null guard, rename,
     refactor, comment) → note it. A *behavioural change* (new condition, rule, edge
     case, API contract) → update the BC's skill files first; a changed scenario needs
     the developer's sign-off as usual.
  3. **Confirm the sync:** show the developer the classification as a short list.

  Uncommitted changes are classified the same way, and nothing stops for them; before
  you edit a file that has some, ask the developer to commit them, so your own diff
  stays reviewable.
- **No report, or "no earlier agent turn is recorded"** (a fresh clone, or the hooks
  not loaded) → ask: *"Has any code been changed outside an agent session since your
  last one?"* If yes, find the first commit involved (`git log --oneline -10`) and
  classify `git diff <hash>^`, which includes uncommitted changes, the same way.

> **⚙ Team convention (mechanics, not intent).** The intent — code and skill docs never
> drift — is methodology; the hooks over git are not. Another agent or VCS may replace
> them if it can (a) list the changes made outside agent sessions since the last one,
> and (b) require them classified before new work starts.

### Frontend contracts are part of the plan

When a task changes an FE-facing BC's API surface — request/response shape, auth,
status codes, permissions, fields on a documented endpoint — its plan includes the
matching update to `docs/frontend/<bc>-api.integration.ts`, and the task is not done
until the contract matches. A new FE-facing BC or surface gets a contract in the
existing pattern (`docs/frontend-contracts.md`), linked from the BC's `SKILL.md` and
from the BC skill table. A task that leaves the API surface alone leaves
`docs/frontend/` alone; `check:skill-sync` fails a push that changes an FE-facing
`presentation/` without its contract.

### Decision log

Concluded discussions — methodology decisions, workflow rules, architectural choices —
are logged as **Asked → Findings → Decision/Action**; deliberation still in progress is
not.

- **Each decision is logged once**, in the narrowest log that covers all of it: the
  BC's `.claude/skills/<bc-name>/decisions.md` (created if missing) when it decides
  only that BC — domain rules, ACL contracts, orchestration, answered open
  questions — and the root `docs/decisions.md` when it decides more:
  **cross-cutting and methodology** decisions. Any other log that needs it links to
  the entry in one line, never copies it: copies drift apart.
- BC logs are **append-only**: a changed decision gets a new dated entry that
  supersedes the old one.
- **Promotion:** once a decision is a standing rule, move its conclusion into the BC's
  `SKILL.md` (or this file, if cross-cutting) and add the line
  `> Promoted to <file> on <YYYY-MM-DD>` to the entry — the only edit an old entry
  ever gets. Promoted entries can be skipped: the log stays the archaeology, the
  skills the fast path.

### Open decisions

Questions still awaiting an answer are `[OPEN · <owner>]` markers **where their context
lives** — the skill file, ACL doc, brief or review report that raised them — never in a
central list, which would drift from the tags within a week.

- **`npm run list:open`** prints the whole queue by file and owner
  (`-- --owner Product`, `-- <bc-name>`) and flags ownerless items: a question nobody
  owns is a question nobody answers. Run it when picking up a BC and before a release
  — an `[OPEN]` inside a shipping BC is a decision being made by default.
- Prose that mentions the convention puts it in backticks (`` `[OPEN]` ``), so the
  sweep skips it.
- **Closing an item** takes both, in the same task: remove the tag, and log the
  conclusion in the BC's `decisions.md`. Without the log entry the answer is
  lost; without removing the tag, a zombie question stays open.

---

## Change Hygiene & Git Safety

Three standing rules for every session that touches code, each against a real agent
failure mode.

### 1. Touch only what the task requires

The diff is the deliverable, and every file in it costs review attention. Format only
your own changes, with **`npm run format:changed`** — never repo-wide formatting or
`eslint --fix` in a feature task: it reflows unrelated files, buries the change and
trips `check:skill-sync` on BCs the task never touched. Repo-wide `npm run format` is
for a standalone chore commit with nothing else in it. No drive-by refactors or "while
I'm here" fixes either: anything worth fixing outside the task becomes its own task.

### 2. Git actions require the developer's explicit approval

The agent **never runs** `git commit`, `push`, `pull`, `rebase`, `merge`, branch
creation/deletion, or anything that discards work (`reset`, `restore`, `clean`,
`stash drop`) on its own initiative — each needs the developer's approval **in that
session, for that action**. Finish the work, show `git status` and the diff summary,
propose a Conventional Commit message, and **stop**: "commit it" from the developer is
the trigger, and a task description that merely implies committing is not.
`.claude/settings.json` holds these commands as `ask` rules, so Claude Code stops for
approval even where other commands are pre-approved. Read-only git (`status`, `diff`,
`log`, `merge-base`) needs no approval; the drift report and the checks rely on it.

### 3. Clean your own diff before review

Before any close report or PR, run **`/diff-cleanup`** over your own changes: debug
leftovers, commented-out code, narrative and redundant comments, dead imports,
`.only`/`.skip` strays and formatting churn come out; why-comments and deliberate
failure-policy logs stay. It touches only the diff and never changes behaviour, so a
reviewer's attention goes to the change, not the scaffolding.

---

## Architecture: Bounded Contexts & Layering

Every bounded context is a folder under `src/<bc-name>/` with four layers:

```
domain/          ports (interfaces), value objects, enums, pure utils
application/     services — business logic and orchestration
infrastructure/  acl adapters, repositories, ORM models
presentation/    request/response DTOs, mappers, controllers (HTTP only)
```

**The dependency rule** (also stated at each layer boundary in `src/example-context/`):

- `domain/` imports **nothing** from the other three layers.
- `application/` depends on **domain ports**, never on concrete adapters.
- `infrastructure/` implements domain ports; ORM and wire shapes never leave it.
- `presentation/` handles HTTP only; it may import application and domain types, never
  infrastructure.
- **Wiring happens in the module file** — the only place a port token meets its adapter.

Cross-BC dependencies are module imports plus an exported port token — never a deep
import into another BC's folders. Every outbound dependency goes through a port, and a
port to an external system has a real adapter **and a stub adapter**, so the BC runs
(and its consumers develop) with nothing external provisioned. A repository port needs
no stub: the database is the service's own, and tests mock the port.
`src/example-context/` is the worked reference for all of this: copy its shape, never
its domain.

---

## Bounded Context Skills

Each bounded context has a skill folder with its full design, flows and invariants —
the agent's memory, so context is restored from a verified state rather than re-derived
from code. **Always read the relevant skill before touching code in that area.**

| Area | Skill file |
| --- | --- |
| Example Context (reference BC — announcements lifecycle, notification gateway ACL; FE contract `docs/frontend/example-context-api.integration.ts`) | `.claude/skills/example-context/SKILL.md` |
| <Your first BC> | `.claude/skills/<bc-name>/SKILL.md` |

- **Companion files** (`domain-model.md`, `bdd-scenarios.md`, `*-acl.md`,
  `decisions.md`) are listed at the top of each `SKILL.md`; an FE-facing BC's
  client contract is `docs/frontend/<bc>-api.integration.ts`.
- **Loading:** Claude Code loads a BC's `SKILL.md` by itself when a task matches its
  front-matter `description`, which must therefore carry the BC's domain vocabulary;
  `/<bc-name>` loads it on demand. Every edit under `.claude/` needs approval, even
  with edits auto-accepted, and no allow rule can pre-approve it (auto mode asks its
  classifier): expect that prompt when a session updates a spec.
- **Context economy:** each `SKILL.md` opens with a ~10-line **TL;DR block** for
  triage and stays under ~600 lines; detail moves to companion files, never the
  rationale (`bc-refine-spec` § Context Economy).
- **A new BC:** copy `.claude/templates/bounded-context/` to `.claude/skills/<bc-name>/`
  (named per § Naming Conventions), follow `docs/new-bounded-context.md`, and register
  the BC in the table above in the same task.

> **Sync rule:** when any code under `src/<bc-name>/**` changes, update the relevant
> skill files in the same task, before marking the work complete. Docs state no counts
> that ordinary work changes (how many tests, scenarios or files): no check catches
> them going stale.

### Guardrails — the sync rule is enforced, not just stated

Git hooks split the checks by cost, so nobody is tempted into `--no-verify`:
**pre-commit** runs `npx tsc --noEmit`; **pre-push** is the full proof — lint, unit
tests held to the coverage bar, e2e smoke, and the two checks below. They are plain
node/bash, ready to wire into whichever CI the team adopts; each script's header
documents its mechanics.

- **`npm run check:skill-sync`** fails when a branch changes `src/<bc>/**` without the
  BC's specification — its skill folder, where `reviews/`, `decisions.md` and
  `bc-brief.md` don't count — or an FE-facing BC's `presentation/` without its
  contract. Escape hatches go in a commit message, where a reviewer can challenge
  them: `[skill-sync: none]` (implementation details only), `[fe-sync: none]` (API
  surface unchanged). Codebases not laid out as `src/<bc>/` map areas in
  `.claude/skill-map.conf` (`docs/adopting-in-existing-project.md`).
- **`npm run check:bdd -- --strict`** links scenarios to tests by ID: a scenario's
  title starts with its ID (`Scenario: [ANN-03] …`), and so does every test that
  asserts it, in any layer (`it('[ANN-03] create should …')`). It fails on a scenario
  with no ID or no test, a test whose ID no scenario has, and scenarios changed since
  their sign-off. Each BC has its own ID prefix, and IDs are never reused — a new
  scenario takes the next unused number, so an old test never passes for it. Areas
  marked `<!-- bdd-coverage: lenient -->` are reported, not enforced (the adoption
  ratchet).
- **Only the developer signs scenarios off**, by running
  `npm run sign:scenarios -- <bc>`: the agent ends its request with the command alone
  in a `bash` block, which the Claude desktop app runs in its terminal with one click
  (elsewhere, a terminal of their own). It shows what changed since the last sign-off,
  asks them to confirm, and writes the `> Signed off:` line. An
  agent never runs it or writes that line, and a hook
  (`.claude/hooks/guard-sign-off.mjs`) refuses any command or edit that would; the
  agent shows the same changes with `npm run diff:scenarios -- <bc>`, which never signs.
  The fingerprint covers behaviour, not comments or IDs: editing a scenario fails the
  check until the developer signs again.

---

## Process Skills

Six skills define *how* work is done. Each is a slash command whose
`.claude/skills/<name>/SKILL.md` is the whole process — one copy, so changing a
process means editing that file and nothing else.

| Skill | Operates on | Use when |
| --- | --- | --- |
| `/bc-decompose` | **A requirements document** — writes no code or skill folders | A BRD/PRD/spec with no known BC mapping: requirement inventory → approved context map → a draft `bc-brief.md` per BC in `docs/briefs/` |
| `/bc-bootstrap` | **Nothing yet** — creates skill folder + code | A NEW BC: brief/interview → cohesion check → signed-off scenarios → vertical slice |
| `/bc-refine-spec` | **Skill docs only** — never source | Aligning an existing BC's skill files with actual business behaviour |
| `/bc-change-code` | **Live source code** — with ghost-behavior detection | A behavioural change to a built BC; its **Bugfix Mode** handles production incidents |
| `/bc-review` | **Read-only** — spec, then code | Auditing one BC: spec weaknesses first, then each finding verified in code and tests |
| `/diff-cleanup` | **The current diff only** — behaviour-neutral | The pre-review pass over your own changes, before every close report |

Review reports persist in `.claude/skills/<bc>/reviews/`; `bc-change-code` Phase 0
reads the findings still `Open`, and a fix updates their status in the same task.
Every process skill's plan follows § Frontend contracts are part of the plan.

---

## Naming Conventions

| Thing | Convention | Example |
| --- | --- | --- |
| File names | kebab-case | `announcement.service.ts` |
| Classes, Interfaces | PascalCase | `AnnouncementService` |
| Functions, methods | camelCase | `markPublished()` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT` |
| Enum names | PascalCase | `AnnouncementStatus` |
| Enum values | UPPER_SNAKE_CASE | `AnnouncementStatus.DRAFT` |
| Bounded contexts | kebab-case noun | `billing` |

File suffixes follow the layer: `.service.ts`, `.controller.ts`, `.repository.ts`,
`.adapter.ts`, `.port.ts`, `.vo.ts`, `.enum.ts`, `.util.ts`, `.model.ts`,
`.request.dto.ts`, `.response.dto.ts`, `.spec.ts`.

**A bounded-context name** is one string across `src/<bc>/`, `.claude/skills/<bc>/`
(and its `name:`), `test/<bc>.e2e-spec.ts` and `docs/frontend/<bc>-api.integration.ts`:
a domain noun in kebab-case — lowercase letters, digits and single hyphens — with no
`-context` suffix (`example-context` is named for its role as the example). The skill
folder makes it a slash command too, so it never starts with `bc-` or `_`, and never
reuses the name of a process skill or a built-in Claude Code command.

---

## Code Style

- **No `any` type** — use proper types everywhere
- **Interfaces over type aliases** for object shapes
- **Explicit return types** on all public methods
- **Controller-Service-Repository pattern** — controllers handle HTTP only, services
  hold business logic, repositories handle data access
- **NestJS DI only** — never manually instantiate classes (module `useFactory`
  providers are the one sanctioned exception, for kill-switch adapter selection)
- **NestJS exception classes** — `NotFoundException`, `BadRequestException`, etc. —
  thrown from application/presentation layers only; the domain throws plain `Error`s
- **DTOs with class-validator** on all request payloads
- **Instants carry an offset** — a request field that names a moment uses
  `@IsInstant()` (`src/shared/validation/`), which accepts only an RFC 3339 date-time
  with `Z` or `±hh:mm`: a time without an offset names a different instant on every
  server
- **Pagination** on all list endpoints
- **Deterministic ordering** on every list — an explicit tiebreak column, so equal sort
  values never reshuffle between reads

Product-specific data conventions (money, locale handling, identifier formats, …) are
adopted per product and added here when they are; reusable write-ups live in
`docs/patterns/`.

---

## Unit Testing Standards

- **Pattern:** Arrange-Act-Assert.
- **Naming:** `'<Method> should <expected behaviour> when <state>'`, prefixed with the
  ID of every scenario the test asserts, as in
  `'[ANN-07] publish should throw Conflict when the announcement is archived'`. Tests
  of implementation detail carry no ID.
- **No log-based assertions** (test actual outcomes), **no unnecessary mocks**, and
  **isolated** tests that never depend on each other.
- **Coverage bar:** ≥80% of statements and lines on every BC, each measured on its own.
  `npm run test:cov` fails below it (a per-BC `coverageThreshold` in `jest.config.ts`),
  and the pre-push hook runs it; ports, ORM models, enums, module files and bootstrap
  code don't count. **⚙ Team convention:** the source project used a SonarCloud
  quality gate; `sonar-project.properties` mirrors these exclusions for when CI exists.
- **A new BC** has specs for every layer, plus an e2e smoke test through the real
  pipeline, before its PR merges: `docs/testing.md` is the checklist.
- **No database tests ship with the template**, which has no migration runner: a rule
  only the database enforces (a unique index, a conditional update) stays untested
  until the project adopts one and tests the rule against a real database
  (`docs/testing.md`).

---

## Branch & Release Strategy

> **⚙ Team convention.** A three-tier trunk model with Bitbucket and Jira-keyed tickets
> (full process: `docs/release-process.md`). Adapt it to your host and tracker, but
> keep *some* written branch policy: the guardrail checks and `/diff-cleanup` compare
> against a well-defined base ref.

- `main` (prod) ← `staging` (stable) ← `development` (integration). Branch from
  `staging`, never from `development`, and set `base-ref` in `.claude/methodology.conf`
  to `origin/staging`.
- Branch names: `feat/<TICKET-123>-description`, `fix/…`, `hotfix/…`.
- Feature PRs target `development`, with a second PR to the current `release/vX.X.X`
  branch opened at the same time.
- Merges are always standard merges — never squash, never cherry-pick.

---

## Pull Request Standards

Every PR fills in every section of `.github/pull_request_template.md`, which GitHub
pre-fills (**⚙ Team convention:** on another host, move it to where that host reads PR
templates). Title: `type(scope): description [TICKET-123]`, always with the ticket
number. The template's Skill Docs checklist is the sync rule made visible: a PR that
changes BC behaviour without touching its skill files should fail review.

---

## Commit Standards

Conventional Commits, enforced by Commitlint: `type(scope): description`, where type is
one of `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `ci`,
`build` — for example `feat(example-context): add announcement archiving`.

---

## Environment Variables

`.env.example` is the canonical reference for every variable's name and purpose. Real
values for deployed environments live in the deployment configuration or secret
manager — **never in the repo**.

- **Adding or renaming a variable** updates `.env.example`, every deployed environment
  that needs it, and any code that reads `process.env.*`: a variable in code but not in
  `.env.example` is a documentation bug.
- **Kill switches** (`<FEATURE>_ENABLED`) are on only when exactly `'true'`
  (`src/shared/config/env.util.ts`).
- **Real adapters `requireEnv` in their constructors**, so misconfiguration fails at
  module init (on deploy), not at first use.
- **Every ACL doc lists the env vars it reads** — the `Env Vars` section of `*-acl.md`
  is part of the contract.

> **⚙ Team convention.** Choose where deployed values live to suit your platform, and
> document it here. The source project kept per-environment `env/` folders
> (`env/common/`, `env/<environment>/`) of secret-manager references.

---

## Key File Locations

| What | Where |
| --- | --- |
| App bootstrap (request IDs, versioning, validation pipe, helmet, CORS, health) | `src/main.ts` |
| Module registry (one import per BC) | `src/app.module.ts` |
| Env helpers (kill switches, `requireEnv`) | `src/shared/config/env.util.ts` |
| Logger port + transports | `src/shared/observability/` |
| Request IDs (`x-request-id` middleware, per-request context) | `src/shared/request-context/` |
| Shared request validators (`@IsInstant()` for date-times) | `src/shared/validation/` |
| CORS config | `src/shared/cors/cors.config.ts` |
| Swagger setup | `src/shared/swagger/setup-swagger.ts` |
| Guardrail & utility scripts | `scripts/` (shared helpers in `scripts/lib/`) |
| Methodology settings (`base-ref`) | `.claude/methodology.conf` |
| Claude Code settings (`ask` rules, hook wiring) and hooks | `.claude/settings.json`, `.claude/hooks/` |
| Guides (indexed in `docs/developer-guide.md`) | `docs/` |
