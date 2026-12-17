# Decisions — Cross-Cutting

Concluded discussions that span many BCs: methodology decisions, workflow rules,
architectural choices. Format per entry: **Asked → Findings → Decision/Action**. Log
only final conclusions — never in-progress deliberation.

**Each decision is logged once, in the narrowest log that covers all of it**, so
BC-scoped decisions do not belong here. They go in
`.claude/skills/<bc-name>/decisions.md`, which is append-only: never edit or
delete older entries; when a decision changes, add a new dated entry that states what
it supersedes. A BC log that needs an entry from here links to it in one line instead
of copying it.

**Promotion rule.** When a decision has stabilised into a standing rule, migrate its
conclusion into the relevant `SKILL.md` (or `CLAUDE.md` if cross-cutting) and add one
line to the entry: `> Promoted to <file> on <YYYY-MM-DD>` — the only edit ever made
to an existing entry. This keeps the log readable as it grows: promoted entries are
skippable, and the current rules live where every session already reads.

Entry template:

```markdown
## <Topic> (<YYYY-MM-DD>)

**Asked:** <the question that was on the table>

**Findings:**

- <fact discovered — code behaviour, external constraint, product input>

**Decision/Action:** <the conclusion, stated so a future session can apply it without
re-deriving it>
```

---

<!-- Entries below, newest last. -->

## Skills live in `.claude/`, one copy each (2026-12-13)

**Asked:** The process skills had a canonical copy in `.github/skills/` and a thin
launcher in `.claude/skills/`, so that other agent tools could read the same files.
The team now works only in Claude Code — should the split stay, and where should the
BC spec folders live?

**Findings:**

- Claude Code reads project skills from `.claude/skills/`, not `.github/skills/`; the
  canonical copies were reached only through the launchers.
- The copies had drifted: all six launchers' `description`s differed from their
  canonical files', and only the launchers' were in effect.
- Five canonical files set `context: fork`, which Claude Code never applied because it
  loaded the launchers. A forked skill runs as a sub-agent that hands back one result
  at the end, so it could not stop for the briefing and sign-off gates.
- BC spec folders outside `.claude/skills/` cannot load as skills; reading them first
  depended on the `CLAUDE.md` rule alone.
- Claude Code protects `.claude/`: every edit there asks for approval, even with edits
  auto-accepted; allow rules cannot pre-approve it, and auto mode asks its classifier.

**Decision/Action:**

- One copy of each process skill, at `.claude/skills/<name>/SKILL.md`: the old
  canonical body under the launcher's front matter, without `context: fork`.
- BC spec folders live at `.claude/skills/<bc>/`, so each loads when a task matches its
  `description`, and on `/<bc>`. Chosen knowing that every spec edit now meets the
  `.claude/` approval prompt. The blank BC folder moved to
  `.claude/templates/bounded-context/`, outside the skills folder, so it never loads
  as a skill.
- `methodology.conf` (and the optional `skill-map.conf`) live in `.claude/`;
  `.github/` holds only what GitHub reads — the PR template, now
  `.github/pull_request_template.md`.
- BC names follow the bounded-context rule in `CLAUDE.md` § Naming Conventions,
  because a BC's folder name is now also a slash command.

> Promoted to CLAUDE.md on 2026-12-13

## The session protocol runs on a drift report, and the agent's rules on settings (2026-12-14)

**Asked:** The second whole-approach review found the rules that guard the process
enforced by nothing but the agent reading `CLAUDE.md`: the two session-start
questions, "no git action without approval", "never run the sign-off". It also found
that `bc-bootstrap` let a layer's tests be written after its code. CI belongs to
DevOps for now, so whatever enforcement is possible has to live in the repo. How much
of it can be made mechanical?

**Findings:**

- Question 1 relied on the developer remembering every change made outside an agent
  session and naming the first commit that held it, and uncommitted changes stopped
  the session outright. The change nobody remembers is the one that drifts.
- Claude Code hooks can do the remembering: a Stop hook can snapshot the working tree
  at the end of every turn as a git tree (written through a throwaway index, so the
  real index and refs stay untouched), and SessionStart and UserPromptSubmit hooks can
  report what changed since — committed or not — with one `git diff` that shows all of
  it.
- Question 2 (does this session's work affect the frontend?) was asked before any plan
  existed, and a "no" forbade `docs/frontend/` edits for the whole session even when
  the work later changed an API. Whether a task changes an FE-facing surface is known
  when its plan is written, and `check:skill-sync` already fails a push that changes
  an FE-facing `presentation/` without its contract.
- `ask` permission rules make Claude Code stop for approval before a matching command,
  even where other commands are pre-approved.
- A PreToolUse hook can refuse a command by its text, but cannot tell a run of the sign
  command from a mention of it (a commit message, a heredoc), so it refuses both; the
  Edit tool is the route for text that only mentions it.
- The sign script wrote the sign-off line without showing what was being approved, and
  ran from a pipe as readily as from a keyboard.

**Decision/Action:**

- The Session Start Protocol runs on a drift report (`.claude/hooks/drift-report.mjs`,
  wired in `.claude/settings.json`). The agent reads the diff it names, classifies each
  change and confirms the classification with the developer; without a report (a
  fresh clone, hooks not loaded) it asks the question the report answers. Uncommitted
  changes no longer stop the session: the developer is asked to commit them before
  the agent edits those files.
- The frontend question moved into the plan: a task that changes an FE-facing API
  surface lists the `docs/frontend/` update and is not complete until the contract
  matches (`CLAUDE.md` § Frontend contracts are part of the plan).
- `.claude/settings.json` holds `ask` rules for commit, push, pull, merge, rebase,
  cherry-pick, revert, reset, restore, clean, stash drop and clear, branch deletion,
  every checkout and switch (they create branches and overwrite files), and
  `gh pr merge`.
- `.claude/hooks/guard-sign-off.mjs` refuses any command that runs the scenario
  sign-off.
- The sign script shows the scenario changes since the last sign-off (from a copy it
  keeps under the git dir, else the committed version whose fingerprint matches) or
  lists every title, asks y/N, and refuses to run without an interactive terminal.
  Approval happens in the developer's own terminal; the `!` route at the Claude Code
  prompt is gone from the docs.
- `bc-bootstrap` Phase 4 is test-first: each layer's specs are written from the
  signed-off scenarios and seen failing on behaviour before the layer is implemented,
  and Phase 6 checks it.

> Promoted to CLAUDE.md and .claude/skills/bc-bootstrap/SKILL.md on 2026-12-14

## Scenarios and tests are linked by ID (2026-12-14)

**Asked:** Parked from the second whole-approach review: `check:bdd` decided which
test covers a scenario by the words their titles share. Should scenarios and tests
carry an explicit link instead — where does it go, and does the word match stay as a
fallback?

**Findings:**

- Word overlap can credit a scenario to a test that only shares its vocabulary, and
  misses a test that says the same thing in other words: example-context needed four
  `# covered-by:` annotations, one of them for a service test whose title says "the
  visibility window has already ended" where the scenario says "whose window has
  passed".
- Nothing checked the other direction: a test left behind by a removed scenario
  passed unnoticed — the ghost `bc-enhancement` exists to catch.
- The sign-off fingerprint covers scenario titles, so numbering the scenarios would
  have made every BC sign again for a change of no behaviour.

**Decision/Action:**

- A scenario's title starts with its ID, `[<PREFIX>-<NN>]`, one prefix per BC, and
  every test that asserts it starts its title with the same ID, in whichever layer it
  lives: `Scenario: [ANN-03] …` and `it('[ANN-03] create should …')`. A test that
  asserts several scenarios carries each ID.
- `check:bdd` matches by exact ID only — the developer's choice, with no fallback to
  word matching. It fails on a scenario without an ID, an ID used twice, an area that
  mixes prefixes or shares one with another area, a scenario no test carries, a test
  carrying an ID no scenario has, and a leftover `# covered-by:` annotation (retired).
- An ID is never reused or renumbered, so an old test can never pass for a new
  scenario.
- The fingerprint ignores IDs: example-context took ANN-01 to ANN-18 under its
  2026-12-13 sign-off.
- An e2e spec belongs to the longest area name its file name fits:
  `billing-reports.e2e-spec.ts` is billing-reports', not billing's.

> Promoted to CLAUDE.md and .claude/templates/bounded-context/bdd-scenarios.md on 2026-12-14

## The coverage bar is checked per BC on every push (2026-12-14)

**Asked:** Parked from the second whole-approach review: `CLAUDE.md` set a ≥80%
coverage bar for every BC, which the source project enforced with a SonarCloud quality
gate, but nothing in this template checked it, and CI belongs to DevOps for now. How
is the bar enforced locally?

**Findings:**

- `jest.config.ts` collected coverage but set no threshold, and the pre-push hook ran
  `npm test`, without coverage.
- Jest and `sonar-project.properties` counted different files: Jest included ports,
  ORM models and enums, which `CLAUDE.md` says need no tests.
- A Jest `coverageThreshold` keyed by a directory adds up that directory's files, so
  one key per BC measures each BC on its own; a glob key would hold every file to the
  bar instead.
- Under Node's own TypeScript support, Jest loads `jest.config.ts` as an ES module,
  where `__dirname` does not exist.
- At the time, example-context covered 97.1% of its statements and 96.9% of its
  lines; `src/shared`, which is not a BC, covered 75.8% and 74.1%, with
  `cors.config.ts` untested.

**Decision/Action:**

- `jest.config.ts` gives every `src/<bc>/` with a skill folder its own threshold of
  80% of statements and lines (`COVERAGE_MIN`), and the pre-push hook runs
  `npm run test:cov`, which fails below it.
- Jest no longer counts ports, models and enums, matching
  `sonar.coverage.exclusions`; each file points at the other to keep them in step.
- `COVERAGE_EXEMPT` holds the BCs not yet held to the bar: areas documented while
  adopting the methodology, whose tests are catching up. A BC built with
  `/bc-bootstrap` never appears there.
- Shared code is not a BC and has no threshold.

> Promoted to CLAUDE.md on 2026-12-14

## CLAUDE.md holds the rules; the detail lives with its owner (2026-12-14)

**Asked:** Parked from the whole-approach reviews: trim `CLAUDE.md`, which every
session loads in full. The developer chose to keep every rule and move the reference
material out.

**Findings:**

- `CLAUDE.md` had grown to 565 lines, about 7,600 tokens (characters ÷ 4). Much of it
  was detail kept elsewhere too — each check's mechanics in its script's header, the
  contract pattern in `docs/frontend-contracts.md`, the variables in `.env.example` —
  or detail few tasks need: the per-layer test checklist matters only when building a
  BC.
- Other files point into its sections by heading (`§ Session Start Protocol`,
  `§ Change Hygiene & Git Safety`, `§ Frontend contracts are part of the plan`, …),
  and the drift-report hook quotes one in its messages.

**Decision/Action:**

- `CLAUDE.md` keeps every rule, in fewer words: 405 lines, about 5,300 tokens. It
  links the detail instead of repeating it: the per-layer test checklist moved to
  `docs/testing.md`, the variable table to `.env.example` (which gained the two
  descriptions it lacked), check mechanics stay in the script headers, and the
  rationale for the DDD → BDD → TDD order in `docs/methodology.md`.
- Headings other files point to are unchanged; pointers to the moved checklist now
  name `docs/testing.md`.
- New detail goes to the file that owns it, with a link from `CLAUDE.md`, rather than
  into `CLAUDE.md` itself.
- One rule that was implied is now stated: an agent never writes the `> Signed off:`
  line of a `bdd-scenarios.md`.

> Promoted to CLAUDE.md on 2026-12-14

## Names say what a file holds and what a skill touches (2026-12-14)

**Asked:** Parked from the naming review of 2026-12-13: rename the decision logs and
the two process skills that are easy to mix up, and settle on one project name.

**Findings:**

- `agent-decisions.md` suggested that the agent makes the decisions; in this process
  people decide and the agent logs. 17 files named it.
- `bc-refinement` and `bc-enhancement` named how big a change is, not what it touches
  — one edits a BC's spec only, the other its code — so the developer guide needed a
  decision tree to tell them apart. About 20 files named them.
- The project had three names: `AI-Powered-Backend-Template` on GitHub, and
  `backend-service-template` in `package.json` and the local folder. No file in the
  repo names the GitHub repo.

**Decision/Action:**

- The logs are `decisions.md`: this file, each BC's `.claude/skills/<bc>/decisions.md`
  and the template's. `check:skill-sync` knows only the new name, so a project built
  from an older copy renames its logs when it takes this change.
- `bc-refinement` is now `bc-refine-spec`, and `bc-enhancement` is `bc-change-code`;
  the slash commands follow.
- Older log entries and example-context's frozen `bc-brief.md` keep the old names:
  they record what was true when they were written.
- The project is `backend-service-template` everywhere: the developer renames the
  GitHub repo to match, and the git remote follows.

> Promoted to CLAUDE.md on 2026-12-14

## The end-to-end flow test's gaps are closed (2026-12-16)

**Asked:** The whole process ran end to end on a throwaway `reminder` BC — a sample
BRD through `/bc-decompose`, `/bc-bootstrap`, `/bc-change-code`, `/bc-review` and
`/diff-cleanup` — and the BC was removed afterwards. Which of the gaps it exposed
should change the template, and how?

**Findings:**

- `check:bdd` skipped an area with scenarios but no code, so `/bc-bootstrap` could
  not confirm the sign-off that its Phase 2a requires before any code is written.
- `/bc-change-code` showed the scenario diff with `git diff`, which compares with the
  last commit rather than the approved version, and shows nothing for a file never
  committed.
- A wrong sentence in the BC's frontend contract, about clock skew between client and
  server, passed every gate: the compiler checks the contract's types, not its prose.
- `/bc-review` Phase 1 cannot be code-blind in the session that built the BC, and
  "after the final report is approved" named no approval step.
- `CLAUDE.md` and `/bc-bootstrap`'s checklist asked for a stub adapter on every port,
  but example-context's repository port has none, and bc-bootstrap Phase 4 asks for
  stubs on external ports only.
- The template has no migration runner and no database tests: the BC's unique index
  was created and tested nowhere, while `CLAUDE.md` promised integration tests for
  critical flows and bc-bootstrap's checklist asked for a migration.

**Decision/Action:**

- `check:bdd` checks an area's scenario IDs and sign-off as soon as it has scenarios,
  and its coverage once it has code. Strict mode enforces both, so unsigned scenarios
  now fail a push before any code exists; an adopting codebase can still mark an area
  lenient.
- `npm run diff:scenarios -- <bc>` prints what the sign-off will show, without
  signing. The diff code moved unchanged from `sign-scenarios.mjs` to
  `scripts/lib/approved-scenarios.mjs`, which both scripts use. `/bc-bootstrap`,
  `/bc-refine-spec` and `/bc-change-code` show scenario changes with it.
- No script checks contract prose. Instead `/bc-bootstrap` (Phase 5),
  `/bc-change-code` (Phase 6d) and `/bc-review` (Lens 4) re-read the contract's
  behavioural notes against `SKILL.md`, sentence by sentence.
- `/bc-review` runs Phase 1 in a fresh session, or in a subagent given only the
  documentation, when the session has seen the code. It persists its report once the
  developer approves it: as it stands, corrected, or with risks accepted.
- Only a port to an external system needs a stub adapter; a repository port needs
  none, since the database is the service's own and tests mock the port.
- The template says plainly that it ships no database tests (`CLAUDE.md`,
  `docs/testing.md`, `/bc-bootstrap`): until a project adopts a migration runner, a
  BC's close report lists each rule only the database enforces as untested; then each
  gets a test against a real database.
- Two plain fixes rode along: example-context's skill-table row links its frontend
  contract, and the reference e2e spec types its HTTP server, which clears the 12
  lint warnings that every BC copying its shape inherited.

> Promoted to CLAUDE.md, docs/testing.md and the process skills on 2026-12-16

## Request IDs: `x-request-id` in, out and on every log line (2026-12-17)

**Asked:** The end-to-end flow test's review found that no log line could be tied to
the request that wrote it: nothing in `src/` read, made or passed on a request ID, so
`/bc-review` Lens 8 would report traceability as missing for every BC. How should the
template give each request an ID?

**Findings:**

- Proxies and calling services often send an `x-request-id` of their own (nginx's
  `$request_id`, Heroku's router, Envoy). Keeping it ties this service's log lines to
  theirs.
- The ID is written into log lines and echoed in a response header, so a value taken
  from a request could forge a log line or inject a header unless it is restricted.
- `AsyncLocalStorage` keeps a value across every await of one request without
  threading it through each call. The end-to-end test shows it survives Nest's body
  parsing, its exception handling and overlapping requests.
- Registered with `app.use()` first in `main.ts`, the middleware runs before CORS,
  body parsing and routing, so every response carries the header: errors, 404s and
  CORS preflights included. Browser code on another origin can read the header only
  when CORS exposes it.

**Decision/Action:**

- `requestIdMiddleware` (`src/shared/request-context/`) keeps an incoming
  `x-request-id` when it is 1 to 128 letters, digits or `. _ : + / = -`, and otherwise
  generates a UUID. A value outside that set is replaced, never cleaned up. A caller
  can choose its own ID, so the ID serves correlation only, never authorisation or
  deduplication.
- `main.ts` registers the middleware first. It returns the ID in the response's
  `x-request-id` header, and the CORS config exposes that header to browser code.
- `AppLoggerService` stamps the current ID on every entry as `LogEntry.requestId`,
  and the console transport prints it. An entry written outside a request, at
  bootstrap or in a scheduled job, has none.
- Outbound calls do not forward the ID yet: an adapter whose downstream should see it
  reads `currentRequestId()`.

## Instants on the wire carry an offset (2026-12-17)

**Asked:** example-context's create request read its window boundaries with
`@Type(() => Date)` + `@IsDate()`, and every BC copied from the reference inherits
that pattern. How should a request field that names a moment be read?

**Findings:**

- `@Type(() => Date)` is `new Date(value)`. It read `2026-03-01T09:00:00` in the
  server's own time zone (09:00Z on a UTC server, 06:00Z on a UTC+3 one), accepted
  `12/17/2026 09:00`, `March 1, 2026`, numbers and `true`, and rolled `2026-02-30`
  over to 2 March. `@IsDate()` checks only that the result is a valid Date.
- The DTO already told Swagger `format: date-time`, which OpenAPI defines as an
  RFC 3339 date-time: seconds and an offset are mandatory. A client that sends what
  the schema says loses nothing when the server enforces it, and `Date#toISOString()`
  writes exactly that form.

**Decision/Action:**

- `@IsInstant()` (`src/shared/validation/`) validates and converts every request field
  that names a moment. An RFC 3339 date-time with `Z` or `±hh:mm` becomes the Date it
  names; anything else is a 400 whose message shows the expected form, a day its month
  lacks and a leap second (which a Date cannot hold) included.
- Combined with `@IsOptional()`, a null or missing value passes through untouched.
- example-context uses it for `startsAt` and `endsAt` (its rule 10, scenarios ANN-19
  to ANN-21). Responses keep `toISOString()`, which always writes UTC with `Z`.

> Promoted to CLAUDE.md on 2026-12-17

## Less for the developer to do: one-click sign-off, one stop, one log, one task per session (2026-12-17)

**Asked:** A review of the whole flow, after the `reminder` flow test and the date
fix, asked whether the methodology is easy to use, what it costs in tokens and
whether it is over-engineered. The developer found signing off in a terminal
complicated. What can be lighter without losing a gate?

**Findings:**

- Three sign-offs took nine messages and terminal runs: the developer switched to a
  terminal, typed the command with the BC's name, answered `y` and came back to say
  so. The agent cannot take that over. The guard hook and the script's TTY check are
  what make the sign-off line evidence that a person approved, and an agent does not
  weaken its own safety checks, even when asked.
- The Claude desktop app shows a Run button on a one-line `bash` block in a reply and
  runs the command in its own terminal, where the developer reads the diff and
  answers `y`. The developer still runs it, so the hook and the TTY check stay as
  they are.
- In the date fix, the "Signed it" reply came a few seconds before the script wrote
  the line, so the first check still found the old sign-off.
- In the date fix, each of the briefing's three questions carried a recommended
  answer, and the developer took all three. The second stop then approved the
  scenarios and the plan written from those answers.
- The date rule was logged twice, in this log and in example-context's, which
  repeats the findings although it points here. The BC log's header allowed it: it
  forbade copies into this log only for decisions that are not cross-cutting. The
  date fix also had to update the README's test count by hand; nothing checks such a
  count, so a change that forgets it leaves it wrong.
- The session that ran the flow test and its fixes made 901 tool calls through 15
  compactions and hit the usage limit twice. Late in it, each step re-read about
  280k tokens; a new session starts under 90k. The skill files and the drift report
  already let a new session pick up where an old one stopped.

**Decision/Action:**

- The agent ends a sign-off request with `npm run sign:scenarios -- <bc>` alone in a
  one-line `bash` block. In the desktop app the developer clicks Run, answers `y` and
  tells the agent it is signed (a "Signed" reply button where the client offers one);
  elsewhere they run it in a terminal of their own. When the check still finds the
  old sign-off, the agent says the script may still be waiting and waits, rather than
  asking for a second run. The hook and the script are unchanged, so the agent still
  cannot sign. This refines the 2026-12-14 entry on the drift report, where approval
  happens in the developer's own terminal: the app's terminal is one, since the
  developer runs the command there.
- `/bc-change-code` stops once when it can recommend an answer to every briefing
  question: the briefing carries the sign-off written for those answers, and one
  sign-off approves both. An answer the developer changes brings the second stop
  back.
- Each decision is logged once, in the narrowest log that covers all of it; any other
  log that needs it links to the entry in one line. Docs state no counts that
  ordinary work changes, and the README's test count is gone. Entries already logged
  twice stay as they are, since the logs are append-only.
- The developer guide advises one task per session, the biggest saving in time and
  tokens that the developer controls.

> Promoted to CLAUDE.md, docs/developer-guide.md and the process skills on 2026-12-17
