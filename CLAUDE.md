# Backend Service — Development Guidelines

This guide captures everything an AI agent (and a new engineer) needs to work
effectively in this codebase without requiring repeated context from the developer.

> **New here?** Read `docs/developer-guide.md` first — the scenario playbook that
> says which process skill to use for a new feature, a behaviour change, or a
> hotfix, and what to expect at each gate. This file is the full contract behind it.

> **Template note.** This file was extracted from a production service as a reusable
> operating contract. Rules marked **⚙ Team convention** encode one team's way of
> working — a new project may change them, but should change them deliberately and
> update this file when it does. Everything else is the methodology itself.

---

## Project Context

**<service-name>** is <one paragraph: what this service does, for whom, and what it
owns. Write this before anything else — every scope judgement downstream leans on it.>

---

## Development Methodology

- **DDD (Domain-Driven Design):** Think in domain terms — entities, aggregates, bounded
  contexts. When suggesting new modules, start from the domain concept, not the CRUD
  operation.
- **BDD (Behavior-Driven Development):** Frame acceptance criteria in Given/When/Then
  terms. Scenarios are written and human-reviewed **before** implementation — the most
  expensive bugs are specification bugs, and they are cheapest to catch in plain English.
- **TDD (Test-Driven Development):** Tests are derived from the approved scenarios,
  then code is written to make them pass. Services must have unit tests. Critical flows
  must have integration tests.

**Why this order:** DDD first so every piece of code has one owner and nothing lives
"somewhere"; BDD before TDD so tests describe *intended* behaviour rather than observed
behaviour. The goal is to reduce QA dependency and reach code maturity faster by
building quality and domain correctness in from the start. The full rationale and
workflow: `docs/methodology.md`.

**The skill files are the agent's memory.** Each bounded context has a folder under
`.claude/skills/<bc-name>/` holding its living specification. A new session reads the
relevant skill before touching a single line of code — the files exist so that context
is restored from a verified state instead of re-derived from the code.

---

## Session Start Protocol

Code and skill docs must never drift, and the usual way they do is a change made
outside an agent session: a hand edit, a teammate's merge, another session's work.
So every session starts by finding those changes and bringing the specs up to date
before any new work.

**The drift report.** Nobody has to remember what changed. Hooks in
`.claude/settings.json` (`.claude/hooks/drift-report.mjs`) snapshot the working tree
at the end of every agent turn. At session start, and at the next prompt whenever
something changed, they add a report to your context: the files changed since the
last turn ended (committed or not), the commits made since, and the one
`git diff <before> <after>` that shows all of it.

- **"Nothing changed outside agent turns"** → proceed.
- **A list of changes** → before any new work:
  1. **Read the diff** the report names — not only the developer's account of it.
     Commits marked `[on remote]` were pushed, so their author's pre-push checks
     already ran: skim them.
  2. **Classify each change:**
     - **Implementation detail** (null guard, rename, refactor, comment) → note it, no
       doc update needed.
     - **Behavioural change** (new condition, new rule, new edge case, new API
       contract) → update the relevant BC skill file (`SKILL.md`, `bdd-scenarios.md`,
       `domain-model.md`, etc.) before any new work; a changed scenario needs the
       developer's sign-off as usual.
  3. **Confirm the sync** with the developer: show the classification in a short list
     before moving on.

  Uncommitted changes are classified the same way; nothing stops for them. Before you
  edit a file that has some, ask the developer to commit them, so your own diff stays
  reviewable.
- **No report, or "no earlier agent turn is recorded"** (a fresh clone, or the hooks
  not loaded) → ask the question the report normally answers: *"Has any code been
  changed outside an agent session since your last one?"* If yes, get the first
  commit involved (`git log --oneline -10` helps) and classify `git diff <hash>^`,
  which includes uncommitted changes, the same way.

> **⚙ Team convention (mechanics, not intent).** The intent of this protocol —
> *code and skill docs must never drift* — is methodology. The mechanics (Claude Code
> hooks over git) are not: another agent or VCS keeps the intent and replaces them, as
> long as it has (a) a way to list the changes made outside agent sessions since the
> last one, and (b) a rule that they are classified before new work starts.

### Frontend contracts are part of the plan

When a task changes an FE-facing BC's API surface — request/response shape, auth,
status codes, permissions, fields on an endpoint already documented — its plan lists
the matching update under `docs/frontend/`, and the task is not complete until the
contract matches. A new FE-facing BC or surface gets a new
`docs/frontend/<bc>-api.integration.ts` following the existing pattern (header
comments, permissions, behavioural notes, enums, DTOs, thin `request`-based client
helpers — see `docs/frontend-contracts.md`), linked from the BC `SKILL.md` Related
Context Files and from the BC skill table below. A task that leaves the API surface
alone leaves `docs/frontend/` alone. `check:skill-sync` backs the rule: a push that
changes an FE-facing BC's `presentation/` without its contract fails.

### Why this protocol exists

Minor manual changes are a legitimate part of the workflow — not every fix needs a full
BDD cycle. But the agent's context (skill files, BDD scenarios) must always reflect the
actual code, and the change nobody mentions is the one that drifts — so the protocol
reads changes from git, not from memory.

### Agent decisions log

Concluded discussions — methodology decisions, workflow rules, architectural choices —
use **Asked → Findings → Decision/Action**. Do not log in-progress deliberation — only
final conclusions.

- **BC-scoped decisions** (domain rules, ACL contracts, orchestration, open questions
  for one bounded context) go in **`.claude/skills/<bc-name>/agent-decisions.md`**.
  Create that file if the BC does not have one yet. Do **not** append BC conclusions
  into the root `docs/agent-decisions.md`.
- **Cross-cutting / methodology only** (session protocol, FE-docs sync, conventions that
  span many BCs) may go in `docs/agent-decisions.md`.
- BC-level `agent-decisions.md` files are **append-only**: never edit or rewrite older
  entries; when a decision changes, add a new dated entry that supersedes the older one.
- **Promotion rule** — append-only logs grow until they are too expensive to read
  every session. When a decision has stabilised into a standing rule, migrate its
  conclusion into the BC's `SKILL.md` (or `CLAUDE.md` if cross-cutting) and add one
  line to the log entry: `> Promoted to <file> on <YYYY-MM-DD>` — the only edit ever
  made to an existing entry. Promoted entries are skippable on future reads; the log
  stays the archaeology, the skills stay the fast path.

### Open decisions (the questions not yet concluded)

The decision log holds **concluded** discussions only. Questions still awaiting an
answer live as `[OPEN · <owner>]` markers **where their context lives** — the BC
skill file, ACL doc, brief, or review report that raised them. There is deliberately
no central open-items file: it would drift from the tags within a week. The
consolidated view is generated instead:

- **`npm run list:open`** sweeps every skill folder, draft brief and review report
  and prints the full queue grouped by file, with owners — plus filters
  (`-- --owner Product`, `-- <bc-name>`). Ownerless items are flagged: a question
  nobody owns is a question nobody answers. A bootstrapped BC's `bc-brief.md` is
  skipped — it is frozen provenance, so `bc-bootstrap` carries its open questions
  into the living files.
- **Marker grammar:** `[OPEN · <owner>]` for real items; mentions of the convention
  in prose go in backticks (`` `[OPEN]` ``) so the sweep ignores them.
- **Closing an item:** remove the tag AND log the conclusion in the BC's
  `agent-decisions.md` (Asked → Findings → Decision) **in the same task** — the
  decision log is where closed questions go to be remembered; the sweep is where
  open ones go to be seen. Deleting a tag without a log entry loses the answer;
  answering in the log without deleting the tag leaves a zombie question.
- Run the sweep at session start when picking up a BC, and before a release —
  an `[OPEN]` inside a shipping BC is a decision being made by default.

---

## Change Hygiene & Git Safety

Three standing rules for every session that touches code. They exist because each
guards against a real agent failure mode.

### 1. Touch only what the task requires

The diff IS the deliverable — every file in it costs review attention. Never run
repo-wide formatting or `eslint --fix` over the whole tree inside a feature task:
it reflows unrelated files, buries the real change, and trips `check-skill-sync`
on BCs the task never touched. Scope formatting to your own changes with
**`npm run format:changed`**. Repo-wide `npm run format` is reserved for an
explicit, standalone chore commit that contains nothing else. The same discipline
applies beyond formatting: no drive-by refactors, no "while I'm here" fixes —
anything worth fixing outside the task's scope becomes its own task.

### 2. Git actions require the developer's explicit approval

The agent **never runs** `git commit`, `push`, `pull`, `rebase`, `merge`, branch
creation/deletion, or anything that discards work (`reset`, `restore`, `clean`,
`stash drop`) on its own initiative — each such action happens only after the
developer approves it **in that session, for that action**. The working pattern:
finish the work, show `git status` and the diff summary, propose a Conventional
Commit message, and **stop**. "Commit it" from the developer is the trigger; a task
description that merely implies committing is not. `.claude/settings.json` holds
these commands as `ask` rules, so Claude Code stops for approval before running them
even where other commands are pre-approved. (Read-only git — `status`, `diff`,
`log`, `merge-base` — needs no approval; the drift report and the check scripts
depend on it.)

### 3. Clean your own diff before review

Before any close report or PR, run the **`diff-cleanup`** pass
(`.claude/skills/diff-cleanup/SKILL.md`, `/diff-cleanup` in Claude Code) over your
own changes: debug leftovers, commented-out code, narrative "// added this"
comments, redundant comments, dead imports, `.only`/`.skip` strays, and accidental
formatting churn all come out; why-comments and deliberate failure-policy logs
stay. Scoped strictly to the diff, behaviour-neutral by rule. A reviewer's
attention is the scarcest resource in the loop — spend it on the change, not the
scaffolding.

---

## Architecture: Bounded Contexts & Layering

Every bounded context is a folder under `src/<bc-name>/` with four layers:

```
domain/          ports (interfaces), value objects, enums, pure utils
application/     services — business logic and orchestration
infrastructure/  acl adapters, repositories, ORM models
presentation/    request/response DTOs, mappers, controllers (HTTP only)
```

**The dependency rule** (also stated as comments at each layer boundary in
`src/example-context/`):

- `domain/` imports **nothing** from the other three layers.
- `application/` depends on **domain ports**, never on concrete adapters.
- `infrastructure/` implements domain ports; ORM and wire shapes never leave it.
- `presentation/` handles HTTP only; it may import application and domain types, never
  infrastructure.
- **Wiring happens in the module file** — the only place a port token meets its adapter.

Cross-BC dependencies are module imports plus an exported port token — never a deep
import into another BC's folders. Every outbound dependency goes through a port with a
real adapter **and a stub adapter**, so the BC runs (and its consumers develop) with
nothing external provisioned.

`src/example-context/` is the worked reference for all of this. Copy its shape; never
its domain.

---

## Bounded Context Skills

Each bounded context or cross-cutting concern has a skill file with its full design,
flows, and invariants. **Always read the relevant skill before touching code in that
area.**

| Area | Skill file |
| --- | --- |
| Example Context (reference BC — announcements lifecycle, notification gateway ACL) | `.claude/skills/example-context/SKILL.md` |
| <Your first BC> | `.claude/skills/<bc-name>/SKILL.md` |

Each BC's skill folder may hold companion files (`domain-model.md`, `bdd-scenarios.md`,
`*-acl.md`, `agent-decisions.md`) — see the "Companion Files" section at the top of that
BC's own `SKILL.md`. Frontend client contracts live in
`docs/frontend/<bc>-api.integration.ts` for every FE-facing BC.

Because each BC folder sits in `.claude/skills/`, Claude Code also loads its `SKILL.md`
on its own when a task matches the `description` in its front matter, and
`/<bc-name>` loads it on demand — so that description must carry the BC's domain
vocabulary. Every edit under `.claude/` needs approval, even with edits
auto-accepted, and allow rules cannot pre-approve it (auto mode asks its classifier
instead): expect that prompt when a session updates a spec.

**Context economy:** every `SKILL.md` starts with a ~10-line **TL;DR block** (owns /
aggregates / rules-by-number / integrations / danger zones) so a session can triage
before reading in full, and stays under ~600 lines — detail moves to companion files,
never the rationale (`bc-refinement` § Context Economy).

To start a new BC, copy `.claude/templates/bounded-context/` to
`.claude/skills/<bc-name>/` — the name chosen by the bounded-context rule under
Naming Conventions — and follow `docs/new-bounded-context.md`. Register the BC in the
table above in the same task.

> **Sync rule:** When any code under `src/<bc-name>/**` changes, update the relevant
> skill files in the same task before marking work complete.

### Guardrails — the sync rule is enforced, not just stated

The hooks are split by cost so nobody is tempted into `--no-verify`:
**pre-commit** is fast (`npx tsc --noEmit`, seconds); **pre-push** is the full proof
— lint, unit tests held to the coverage bar (§ Unit Testing Standards), e2e smoke, and
the two checks below. All are plain node/bash, host-agnostic; wire the same steps into
whichever CI the team adopts later:

- **`npm run check:skill-sync`** (`scripts/check-skill-sync.sh [<base-ref>]`) —
  compares the branch against `base-ref` in `.claude/methodology.conf` (a base ref
  that does not exist is an error, never a silent pass). Fails when `src/<bc>/**`
  changed but the BC's specification did not — any file in `.claude/skills/<bc>/`
  except `reviews/`, `agent-decisions.md` and `bc-brief.md`, which record work but
  do not specify behaviour — and when an FE-facing BC's `presentation/` changed
  without its `docs/frontend/<bc>-api.integration.ts`. Escape hatches, placed in a
  commit message where a reviewer can challenge them: `[skill-sync: none]`
  (implementation details only) and `[fe-sync: none]` (API surface unchanged). A tag
  exempts only the files its own commit touched, and the check lists every exempted
  commit for review. A codebase whose layout is *not* `src/<bc>/` (adopting this
  methodology in an existing project) declares area → path-prefix ownership in
  `.claude/skill-map.conf` instead — see `docs/adopting-in-existing-project.md`.
- **`npm run check:bdd -- --strict`** (`scripts/check-bdd-coverage.mjs`) — matches
  scenarios to tests by ID. Each scenario's title starts with its ID
  (`Scenario: [ANN-03] …`), and so does the title of every test that asserts it, in
  whichever layer it lives (`it('[ANN-03] create should …')`). The check fails when a
  scenario has no ID or no test carries it, when a test carries an ID no scenario has
  — the leftover of a removed scenario — and when the scenarios changed after their
  sign-off. Each BC has its own ID prefix, and an ID is never reused: a new scenario
  takes the next unused number, so an old test can never pass for a new scenario.
  The sign-off line
  (`> Signed off: <name>, <date>, sha:<fingerprint>`) is written by the developer
  running `npm run sign:scenarios -- <bc>` in their own terminal: it shows the
  scenario changes since the last sign-off, asks them to confirm, and will not run
  without an interactive terminal. An agent never runs it, and a PreToolUse hook
  (`.claude/hooks/guard-sign-off.mjs`) refuses the command if one tries. Its
  fingerprint covers the behaviour, not comments or IDs, so editing a scenario fails the
  check until the developer approves again. An area whose scenarios carry
  `<!-- bdd-coverage: lenient -->` is reported but not enforced — the adoption
  ratchet in `docs/adopting-in-existing-project.md`.

---

## Process Skills

Six skills define *how* work is done, rather than describing a bounded context. They
are not interchangeable:

| Skill | Operates on | Use when |
| --- | --- | --- |
| `.claude/skills/bc-decompose/SKILL.md` | **A requirements document** — writes no code, no skill folders | A BRD/PRD/spec whose BC mapping is unknown: requirement inventory → approved context map → one draft `bc-brief.md` per BC under `docs/briefs/` |
| `.claude/skills/bc-bootstrap/SKILL.md` | **Nothing yet** — creates skill folder + code | Creating a NEW BC from scratch: brief/interview → cohesion check → signed-off scenarios → vertical slice |
| `.claude/skills/bc-refinement/SKILL.md` | **Skill docs only** — never source | Bringing an existing BC's skill files into line with actual business behaviour |
| `.claude/skills/bc-enhancement/SKILL.md` | **Live source code** — with ghost-behavior detection | Implementing a behavioural change to an already-built BC (has a compressed **Bugfix Mode** for production incidents) |
| `.claude/skills/bc-review/SKILL.md` | **Read-only** — spec then code | Auditing one BC: spec weaknesses first, then verifying each finding in code and tests. Reports persist to `.claude/skills/<bc>/reviews/` |
| `.claude/skills/diff-cleanup/SKILL.md` | **The current diff only** — behaviour-neutral | Pre-review pass over your own changes: debug leftovers, commented-out code, narrative comments, churn. Runs before every close report |

Refinement, enhancement and review all assume the BC exists; `bc-bootstrap` is the
greenfield path and `docs/new-bounded-context.md` is its human-readable walkthrough.
Review findings have a lifecycle: they persist with the BC, `bc-enhancement` Phase 0
reads the ones still `Open`, and statuses are updated in the same task as a fix.

**Each is a slash command:** `/bc-decompose`, `/bc-bootstrap`, `/bc-refinement`,
`/bc-enhancement`, `/bc-review`, `/diff-cleanup`. The file in the table is the whole
skill — one copy, so changing the process means editing that file and nothing else.

> **Frontend integration docs:** every process skill's plan follows § Frontend
> contracts are part of the plan — it lists the contract update whenever the task
> changes an FE-facing API surface, and leaves `docs/frontend/` alone otherwise.

---

## Naming Conventions

| Thing               | Convention       | Example                    |
| ------------------- | ---------------- | -------------------------- |
| File names          | kebab-case       | `announcement.service.ts`  |
| Classes, Interfaces | PascalCase       | `AnnouncementService`      |
| Functions, methods  | camelCase        | `markPublished()`          |
| Constants           | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT`          |
| Enum names          | PascalCase       | `AnnouncementStatus`       |
| Enum values         | UPPER_SNAKE_CASE | `AnnouncementStatus.DRAFT` |
| Bounded contexts    | kebab-case noun  | `billing`                  |

File suffixes follow the layer: `.service.ts`, `.controller.ts`, `.repository.ts`,
`.adapter.ts`, `.port.ts`, `.vo.ts`, `.enum.ts`, `.util.ts`, `.model.ts`,
`.request.dto.ts`, `.response.dto.ts`, `.spec.ts`.

**Bounded-context names** carry the most weight: one string names the BC in
`src/<bc>/`, `.claude/skills/<bc>/` (and its `name:`), `test/<bc>.e2e-spec.ts` and
`docs/frontend/<bc>-api.integration.ts`. Use a domain noun in kebab-case — lowercase
letters, digits and single hyphens — with no `-context` suffix (`example-context` is
named for its role as the example). The skill folder also makes the name a slash
command, so it never starts with `bc-` or `_`, and never reuses the name of a process
skill or a built-in Claude Code command.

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
- **Pagination** on all list endpoints
- **Deterministic ordering** on every list — an explicit tiebreak column, so equal sort
  values never reshuffle between reads

Product-specific data conventions (money representation, locale handling, identifier
formats, …) are deliberately not part of this list — adopt them per product and
document them here when you do. Reusable write-ups live in `docs/patterns/`.

---

## Unit Testing Standards

- **Pattern:** Arrange-Act-Assert
- **Naming:** `'<Method> should <expected behaviour> when <state>'`, prefixed with the
  ID of every scenario the test asserts: `'[ANN-07] publish should throw Conflict when
  the announcement is archived'`. Tests of implementation detail carry no ID.
- **No log-based assertions** — test actual outcomes
- **No unnecessary mocks** — only mock what's required
- **Isolated** — tests must not depend on each other
- **Coverage bar:** ≥80% of statements and lines on every BC, each measured on its own.
  `npm run test:cov` fails below it (a per-BC `coverageThreshold` in `jest.config.ts`)
  and the pre-push hook runs it; ports, ORM models, enums, module files and bootstrap
  code do not count. **⚙ Team convention:** the source project used a SonarCloud
  quality gate; `sonar-project.properties` mirrors these exclusions for when CI exists.

### What to test in a new BC

Every new bounded context must have spec files covering all of these layers before the
PR is merged:

| Layer | What to cover |
| --- | --- |
| `application/services` | All public methods — happy path + every exception branch |
| `application/jobs` (if any) | Each `@Cron` method — verifies it calls the repository and completes without error |
| `infrastructure/repositories` | All public methods — mock the ORM model, assert correct calls and return values |
| `infrastructure/acl` (adapters) | All public methods — mock the downstream (HTTP, SDK, port), assert translation and the failure policy |
| `presentation/<surface>` controllers | All handler methods — mock the service, assert DTO mapping and pagination fields |
| `presentation/mappers` | Field mapping including null semantics |
| `domain/utils` | Pure functions — cover all branches (all known formats + unknown → null) |
| `domain/value-objects` | Every invariant (the throw) and every behaviour method |
| module file (adapter selection) | Which adapter binds under which switch value — read the factory off module metadata |
| `test/<bc>.e2e-spec.ts` (smoke) | Each endpoint once through the REAL pipeline (ValidationPipe, versioning, param pipes) with ports mocked — the layer unit specs cannot see. Run with `npm run test:e2e` |

**What you do NOT need to test:**

- TypeScript interfaces (`domain/ports/**`) — no executable code
- ORM model class definitions (`infrastructure/models/**`) — no business logic
- Enum files — no executable code

```typescript
it('[ANN-07] publish should throw Conflict when the announcement is archived', async () => {
  // Arrange
  repository.findById.mockResolvedValue(record({ status: AnnouncementStatus.ARCHIVED }));

  // Act & Assert
  await expect(service.publish('ann-1')).rejects.toThrow(ConflictException);
});
```

---

## Branch & Release Strategy

> **⚙ Team convention.** This whole section (and `docs/release-process.md`) encodes a
> three-tier trunk model with Bitbucket and a Jira-keyed ticket scheme. Adapt it to
> your host and tracker; keep *some* written branch policy, because the guardrail
> checks and `/diff-cleanup` compare against a well-defined base ref.

Full process: `docs/release-process.md`

**Branch structure:** `main` (prod) ← `staging` (stable) ← `development` (integration)

**Key rules:**

- Always branch from `staging`, never from `development`
- Set `base-ref` in `.claude/methodology.conf` to `origin/staging` — the guardrail
  checks and `/diff-cleanup` compare a feature branch against it
- PRs from feature branches target `development`
- Merges are always standard merges — never squash, never cherry-pick
- Branch naming: `feat/<TICKET-123>-description`, `fix/<TICKET-123>-description`,
  `hotfix/<TICKET-123>-description`
- When creating a PR to `development`, also open one to the current `release/vX.X.X`
  branch simultaneously

---

## Pull Request Standards

Always use the PR template at `.github/pull_request_template.md` when creating a PR —
GitHub pre-fills new PRs from it (**⚙ Team convention:** on another host, move it to
wherever that host reads PR templates). Fill in every section — do not leave
placeholders.

- **Title format:** `type(scope): description [TICKET-123]` — always include the ticket
  number
- The template's Skill Docs checklist is the sync rule made visible: a PR that changes
  BC behaviour without touching its skill files should fail review.

---

## Commit Standards

Conventional Commits format, enforced by Commitlint:

```
type(scope): description
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `ci`, `build`

Examples:

```
feat(example-context): add announcement archiving
fix(example-context): reject publication after the window ends
test(example-context): cover the gateway failure policy
```

---

## Environment Variables

### Where env vars live

`.env.example` is the canonical reference for variable names and descriptions. Real
values for deployed environments live in your deployment configuration / secret manager
— **never in the repo**.

**Rule:** When you rename or add an env variable, update **all of**: `.env.example`,
the deployed-environment configuration for every environment that needs it, and any
code that reads `process.env.*`. A variable that exists in code but not in
`.env.example` is a documentation bug.

> **⚙ Team convention.** The source project kept per-environment `env/` folders
> (`env/common/`, `env/<environment>/`) with secret-manager references rather than
> literal values. That layout is not carried into this template — pick a layout that
> matches your deployment platform and document it here.

### Conventions that ARE part of the methodology

- **Kill switches** (`<FEATURE>_ENABLED`) are on only when exactly `'true'` — see
  `src/shared/config/env.util.ts`.
- **Real adapters `requireEnv` in their constructors**, so misconfiguration fails at
  module init (on deploy) rather than at first use.
- **Every ACL doc lists the env vars it reads** — the `Env Vars` section of
  `*-acl.md` is part of the contract.

### Key variables

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `local` / `development` / `staging` / `production` |
| `APP_PORT`, `APP_BASE_URL` | Server port and this service's own base URL |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` | PostgreSQL connection |
| `DB_POOL_SIZE`, `DB_ACQUIRE`, `DB_IDLE_TIME`, `DB_IDLE_IN_TRANSACTION` | Connection pool tuning |
| `LOG_LEVEL` | Logger threshold |
| `BASE_DOMAIN` | Base domain for CORS origin validation |
| `BASIC_AUTH_USER_FOR_SWAGGER`, `BASIC_AUTH_PASS_FOR_SWAGGER` | Basic-Auth credentials for Swagger UI (`/api`) |
| `EXAMPLE_NOTIFICATIONS_ENABLED` | Reference BC kill switch — real gateway adapter vs stub |
| `NOTIFICATION_GATEWAY_BASE_URL`, `NOTIFICATION_GATEWAY_API_KEY` | Reference BC gateway config, required at init when the switch is on |

---

## Key File Locations

| What | Where |
| --- | --- |
| App bootstrap (versioning, validation pipe, helmet, CORS, health) | `src/main.ts` |
| Module registry (one import per BC) | `src/app.module.ts` |
| Env helpers (kill switches, requireEnv) | `src/shared/config/env.util.ts` |
| Logger port + transports | `src/shared/observability/` |
| CORS config | `src/shared/cors/cors.config.ts` |
| Swagger setup | `src/shared/swagger/setup-swagger.ts` |
| Reference BC — full vertical slice | `src/example-context/` |
| Reference BC skill folder | `.claude/skills/example-context/` |
| New-BC skill folder template | `.claude/templates/bounded-context/` |
| What-to-use-when scenario playbook | `docs/developer-guide.md` |
| Guardrail & utility scripts (skill-sync, bdd coverage, scenario sign-off, open items, scoped format) | `scripts/` (shared helpers in `scripts/lib/`) |
| Methodology settings (`base-ref` for the checks and `/diff-cleanup`) | `.claude/methodology.conf` |
| Claude Code settings — `ask` rules for git actions, hook wiring | `.claude/settings.json` |
| Hooks — drift report for the Session Start Protocol, sign-off guard | `.claude/hooks/` |
| Draft BC briefs awaiting bootstrap (created by `bc-decompose`) | `docs/briefs/` |
| Methodology rationale | `docs/methodology.md` |
| New BC walkthrough | `docs/new-bounded-context.md` |
| Adopting the methodology in an existing (non-DDD) codebase | `docs/adopting-in-existing-project.md` |
| FE contract pattern (both sides) | `docs/frontend-contracts.md` |
| Optional patterns (multi-tenancy, …) | `docs/patterns/` |
