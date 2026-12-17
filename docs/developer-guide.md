# Developer Guide — Start Here

This repo comes with a built-in way of working: the code is split into feature
areas, each feature area has its own docs, and Claude (the AI assistant) does the
heavy lifting — guided by a set of commands. This page tells you **which command to
use, when, in plain words**. The full rulebook is `CLAUDE.md`; you don't need it to
get started.

---

## The big idea, in 30 seconds

- The code is split into **feature areas** (the docs call them *bounded contexts*,
  or **BC**s). Each one owns one part of the business and lives in its own folder
  under `src/`.
- Each feature area has a **docs folder** at `.claude/skills/<name>/` describing
  what it does and why. **Claude reads these before working — they are its
  memory.** If they're wrong, Claude is confidently wrong. Claude Code asks before
  it edits anything under `.claude/`, so expect an approval prompt when these docs
  change.
- The order of work is always: **describe → agree → build.** Behaviour is written
  down as plain-English scenarios first, a human approves them, and tests and code
  are generated from what was approved.
- **Docs and code always change together.** Git checks will block a push that
  changes one without the other.

## Day one (about 20 minutes, once)

1. `npm install`, then `npm run build && npm test && npm run test:e2e` —
   everything should pass before you touch anything.
2. Read this page. Skim `CLAUDE.md` when you want the precise rules.
3. Open the worked example: the docs at `.claude/skills/example-context/` next to
   the code at `src/example-context/`. It's a small fake feature ("announcements")
   that shows how everything fits together. Every real feature area will look like
   this pair.

## Talking to Claude

Start Claude Code at the repo root. Before any work, Claude checks what changed
since its last turn ended — hand edits, merges, another session's work — and shows
you each change classified: a detail, or a behaviour change whose docs it will
update first. Correct it where it's wrong; this is what keeps the docs true. You
don't have to remember anything: a hook in `.claude/settings.json` keeps the
record. (On a fresh clone there is no record yet, so the first session asks you
instead. If it says nothing at all, tell it to follow the Session Start Protocol in
`CLAUDE.md`.)

Then pick a command from the table below and type it with a short description.
Claude runs the whole process and **stops at the points where your approval is
needed** — read what it shows you at those stops; that's where your judgement
matters most.

**One task per session.** When a task is done (committed, or handed on), start a new
session for the next one. Each step Claude takes re-reads the whole conversation, so
a long session gets slower and costlier with every step, and once it has to summarise
itself it starts losing details. A new session loses nothing that matters: the feature
area's docs hold what was decided, and the opening change check picks up everything
done since. This is the biggest saving in time and tokens you control.

---

## Which command do I use?

```mermaid
flowchart TD
    BRD([I have a requirements document\nand don't know how to split it]) --> DECOMP[/bc-decompose/]
    DECOMP --> START
    START([I need to build or change something]) --> EXISTS{Does this feature\narea exist yet?}
    EXISTS -- no --> BOOT[/bc-bootstrap/]
    EXISTS -- yes --> BUG{Is it a bug\nin production?}
    BUG -- yes --> HOTFIX[/bc-change-code — Bugfix Mode/]
    BUG -- no --> BEHAV{Will anything\nbehave differently?}
    BEHAV -- no --> TINY[No command — just do it,\ncommit with 'skill-sync: none']
    BEHAV -- yes --> ENH[/bc-change-code/]

    SIDE1([The docs don't match reality]) --> REF[/bc-refine-spec/]
    SIDE2([I want a quality check]) --> REV[/bc-review/]
    SIDE3([My changes are done — tidy them for review]) --> CLEAN[/diff-cleanup/]
```

| Your situation | Type this | What happens |
| --- | --- | --- |
| **I have a requirements document (BRD/PRD) and don't know how to split it** | `/bc-decompose <path to the document>` | Claude lists every requirement, proposes which feature area each belongs to (existing or new), you approve the split, and it drafts one intake form per new area |
| **I'm building a brand-new feature area** | `/bc-bootstrap <name> — <what it does>` | Claude interviews you (or reads your intake form), writes the docs, **you approve the scenarios**, then it builds the code and tests layer by layer |
| **I'm adding to or changing an existing feature area** | `/bc-change-code <the change>` | Claude works out which area owns the change (and confirms with you), hunts for leftover old behaviour, updates the docs first, then the code |
| **I'm fixing a bug in production** | `/bc-change-code Bugfix Mode — <the bug>` | The scenario is corrected and a failing test is written **before** the fix — even in a hurry |
| **Small technical change, nothing behaves differently** | no command | Just do it; commit with `[skill-sync: none]` in the message |
| **The docs don't match how things really work** | `/bc-refine-spec <name>` | Claude interviews you and fixes the docs — never the code |
| **I want a quality check on a feature area** | `/bc-review <name> full` | Claude audits the docs, then verifies every concern in the code; findings are saved with the area so they're never lost |
| **My changes are done — tidy them before review** | `/diff-cleanup` | Claude removes its own leftovers from the changes: debug lines, commented-out code, pointless comments. Nothing else is touched |

A few notes on the two you'll use most:

**`/bc-bootstrap`** — never create a feature-area folder by hand. The command makes
sure the boundaries are right, the behaviour is written down and approved before
any code exists, and nothing gets skipped. If requirements were already collected,
point it at the intake form: `/bc-bootstrap <name> — brief: docs/briefs/<name>.md`.
(Blank form to copy: `.claude/templates/bounded-context/bc-brief.md` — fill it with your
product owner; leave unknowns as `?`, Claude will ask rather than guess. A filled
example: `.claude/skills/example-context/bc-brief.md`.)

**`/bc-change-code`** — Claude stops for you at most twice. **The briefing** comes
first: what it found in the code, and questions like *"now that X exists, should the
old way still happen?"* Answer carefully. Saying "keep both" without thinking is how
the same job ends up running twice in two places. **The sign-off** comes second: the
scenario changes, the tests it will write first and the file-by-file plan, in one
message. When Claude can recommend an answer to every briefing question, both come in
one message: the questions with its recommended answers, then the sign-off written
for them. Signing approves both; answer differently and you get a revised sign-off.

To approve, run the command at the end of Claude's message; in the Claude desktop
app, click its Run button. It shows the scenario changes since your last sign-off and
asks you to confirm: type `y`, then tell Claude it's signed. The line it writes is the
record that a person approved the
behaviour, so Claude never runs it — a hook stops it if it tries. Claude then
writes the tests, watches them fail, and
implements until they pass — including tests proving the old behaviour is gone.
If the change turns out to be a redesign (something a product owner would care
about), Claude will run `/bc-refine-spec` first to agree the new design, then
implement it.

---

## The rules Claude follows (hold it to them)

- **It never touches git without your approval.** No commit, push, pull, rebase,
  merge, or anything that throws work away on its own — it shows you the changes
  and a suggested commit message, and waits for you to say go. Claude Code also
  asks you before running any of these (rules in `.claude/settings.json`).
- **It only touches files related to the task.** Formatting runs on changed files
  only (`npm run format:changed`) — a PR full of reformatted unrelated files is a
  bug in the process, not a favour.
- **It cleans up after itself** (`/diff-cleanup` runs before every hand-off), so
  what you review is the change, not the scaffolding.

If it breaks any of these, point it at `CLAUDE.md` § Change Hygiene & Git Safety.

## Before you push

Git hooks run the checks for you:

- **On commit** (seconds): a quick type check.
- **On push** (the full proof): lint, all tests, *"they cover at least 80% of each
  area's code"* (`test:cov`), *"every scenario has a test with its ID, and the
  scenarios are still the ones you signed off"* (`check:bdd`), and *"docs changed
  together with the code"* (`check:skill-sync`).

When a check fails, the fix is almost always to just do the thing — add the missing
test, update the doc. A sign-off failure means the scenarios changed after you
approved them: run `npm run sign:scenarios -- <area>`, which shows you the change
and asks whether you approve it. The escape tag `[skill-sync: none]` (for a
no-behaviour-change commit — it covers only that commit) is legitimate but visible
to reviewers — use it only when it's true.

## Good habits

- **`npm run list:open`** — shows every unanswered question in the project (the
  `[OPEN · name]` tags), grouped by file, with who owns each. Run it when you pick
  up a feature area, and before a release — an open question in shipping code is a
  decision being made by accident.
- When a question gets answered: delete its `[OPEN]` tag **and** write the answer
  in that area's `decisions.md` (what was asked → what we found → what we
  decided), in the same piece of work.
- Write each decision down once: in the area's `decisions.md` when it affects only
  that area, in `docs/decisions.md` when it affects more. Anywhere else that needs it
  gets a one-line link, not a copy.
- Never edit old entries in `decisions.md` — add a new one that replaces
  them. The log is only useful if history can be trusted.

## Common mistakes

- **Code first, "docs later".** Later never comes, and next session Claude trusts
  the wrong docs.
- **Creating a feature area by hand-copying folders.** You'll skip the boundary
  check and the scenario approval — the two cheapest moments to catch a mistake.
- **Rubber-stamping the scenario approval.** It's the quality gate for everything
  generated afterwards. Read it like you'd review a contract.
- **Waving through the opening change check** because "nothing important
  changed". That's occasionally wrong, cheap to catch, and expensive to miss.

## Where things live

| Need | Location |
| --- | --- |
| The full rulebook | `CLAUDE.md` |
| Why we work this way | `docs/methodology.md` |
| Creating a feature area, step by step | `docs/new-bounded-context.md` |
| What a feature area's tests must cover | `docs/testing.md` |
| Bringing this into an existing project (even a non-DDD one) | `docs/adopting-in-existing-project.md` |
| How frontend/backend share API contracts | `docs/frontend-contracts.md` |
| Branch & release rules | `docs/release-process.md` |
| Optional patterns (money, multi-tenancy) | `docs/patterns/` |
| A feature area's docs | `.claude/skills/<name>/` |
| The worked example | `.claude/skills/example-context/` + `src/example-context/` |
| Blank docs-folder template + intake form | `.claude/templates/bounded-context/` |
| Helper scripts | `scripts/` (`check:bdd` · `check:skill-sync` · `sign:scenarios` · `diff:scenarios` · `list:open` · `format:changed`) |
| Claude Code's rules for this repo (git approvals, the change check) | `.claude/settings.json` + `.claude/hooks/` |
| Draft intake forms awaiting build | `docs/briefs/` (created by `/bc-decompose`) |

## Words you'll meet

| Word | Plain meaning |
| --- | --- |
| **Bounded context / BC** | One self-contained feature area: its own folder, docs and tests, owning one part of the business |
| **Skill files** | A feature area's docs folder — Claude's memory of how it works |
| **BDD scenarios** | Behaviour written as plain-English examples (Given / When / Then); tests are generated from them |
| **Scenario ID** | The tag at the start of a scenario's title, like `[ANN-03]`. Every test that checks that scenario starts its title with the same tag — that's how the push check knows each scenario is tested |
| **Sign-off line** | The line at the top of a scenarios file saying who approved the behaviour, and when. You write it by running `npm run sign:scenarios` (the Run button on the command at the end of Claude's request), which shows what changed and asks you to confirm; any later change to the scenarios needs a new one |
| **Ghost behaviour** | Old behaviour that should have been deleted but is still running alongside the new |
| **BC brief** | A one-page intake form: what a new feature area should do, filled in with the product owner |
| **BRD / PRD** | A requirements document from the product side |
| **`[OPEN · name]`** | An unanswered question, tagged with who should answer it |
| **`decisions.md`** | The logbook of decisions and the reasons behind them |
| **Port / adapter / stub** | The plug socket between our code and an outside system; the stub is a built-in fake so everything runs locally without the real system |
