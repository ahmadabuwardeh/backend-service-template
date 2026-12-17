---
name: bc-change-code
description: >
  Implement a change, enhancement, or PR-feedback fix to an already-built Bounded
  Context — with ghost-behavior detection. Also handles production bugs via its
  Bugfix Mode. Trigger phrases: "change how X works", "update the behaviour of",
  "the requirement changed", "PR feedback", "fix the logic in", "enhance this
  feature", "the flow changed", "rework", "hotfix", "production bug", "fix the bug".
argument-hint: "<the change or bug, in one or two sentences>"
---

# BC Change Code — Implementing Changes to a Built BC

**Arguments** — the change to make, or the production bug for Bugfix Mode: $ARGUMENTS

---

## Overview

This skill is used when a behavioural change must be applied to a BC that is already
implemented in code. Its primary guard is **ghost behavior detection** — the systematic
discovery and elimination of old code paths that contradict the updated design.

**The incident this skill prevents:**

> A feature was built, the design changed, the AI added the new behaviour correctly,
> but old behaviour survived undetected because the AI only reviewed the changed lines
> — not the entire BC. Both old and new behaviour ran simultaneously.

**Input:** A description of what needs to change and which BC is affected.  
**Output:** Source code that fully reflects the new behaviour, with old behaviour fully removed.

**Golden rule: zero ghost behavior tolerance.** Before closing the task, every code path
that implemented the old behaviour must be provably gone — deleted, replaced, or
explicitly blocked by the new logic.

**Two stops at most, often one.** The session waits for the developer at most twice:

1. **The briefing** (Phase 2a) — routing, open review findings, the ghost behaviour
   report and the consequence questions, in ONE message.
2. **The sign-off** (Phase 4) — the scenario diff, the test plan and the
   implementation plan, approved together. When the scenarios changed, the developer
   approves by running `npm run sign:scenarios -- <bc-name>`.

When you can recommend an answer to every question in the briefing, the two stops
become one (**the one-stop path**, Phase 2a): the briefing also carries the sign-off
written for those answers, and one sign-off approves the answers and the plan
together. An answer the developer changes brings the second stop back.

Everything else runs without waiting. Two things interrupt the run instead: a routing
failure in Phase 0-pre (no owning BC, or two), which ends this task; and execution
finding something the signed-off plan does not cover, which goes back to the
developer as a revised sign-off (Phase 4) — never absorbed silently.

---

## Phase 0 — Full State Read (Non-Negotiable)

Before writing a single line of code:

### 0-pre. Confirm the target BC (routing gate)

The change description may not name a BC, or may name the wrong one. Resolve it
before reading anything in depth:

1. Read the BC skill table in `CLAUDE.md` and the **TL;DR block** of each
   plausible BC's `SKILL.md`.
2. State the resolution — it opens the briefing (Phase 2a): *"This change belongs
   to the `<bc>` BC, because `<ownership reason>`."* The developer corrects it there
   if it is wrong; do not stop just to confirm it.
3. **If the change maps to no existing BC**, stop — this is `bc-bootstrap`
   territory (or `bc-decompose` if it arrived as part of a larger document), not
   an enhancement to force into the nearest folder.
4. **If the change genuinely spans two BCs**, split it: one enhancement task per
   BC, each owning only its side of the seam, with the interaction crossing a
   port/event named explicitly. Never implement BC A's rules inside BC B because
   the session happened to start there.

### 0a. Read the skill truth

Read **every file** in `.claude/skills/<bc-name>/`:
- `SKILL.md` — the canonical description of what this BC should do
- `domain-model.md` — aggregates, entities, enums, DB tables
- `bdd-scenarios.md` — acceptance scenarios that define correct behaviour
- All `*-acl.md` files
- The latest report in `reviews/`, if the folder exists — list every finding still
  marked `Open` that intersects the change; the briefing asks whether any should be
  fixed inline with this task. A finding fixed here gets its status line updated to
  `Fixed in <ref>` in the same task.

For a **large** skill folder, `SKILL.md` and `bdd-scenarios.md` are always read in
full — they carry the rules and the behaviour contract. Companion files (`*-acl.md`,
per-flow docs) may be triaged via the SKILL.md TL;DR block and the Phase 0b grep:
read in full the ones the change touches; skim the rest. When in doubt, read it —
a skipped file is exactly where ghosts hide.

### 0b. Identify affected BC source files

From the change description, extract the key domain terms, method names, and type names
that are directly involved in or adjacent to the change. Grep for those identifiers
across `src/<bc-name>/` to find every file that comes under the influence of this change:

```bash
grep -rn "TermA\|methodName\|TypeName" src/<bc-name>/
```

Read only the files surfaced by the results. Repeat with additional terms if the initial
results reveal new names worth tracing.

### 0c. Record what you read

The briefing closes with a one-line footer — evidence of the read, not a reading list:

```
Read: <n> skill files · <n> source files · grep terms: <TermA, methodName, …>
```

Keep the file list to hand and give it if the developer asks. **Do not proceed to
Phase 1 until the read is complete.**

---

## Phase 1 — Ghost Behavior Audit

Compare what the code **currently does** against what the SKILL.md says it **should do**.

Produce a **Ghost Behavior Report** for the briefing. It shows only what needs a
decision — matching behaviour is counted, not listed:

```
## Ghost Behavior Report

Confirmed: <n> behaviours match the skill (list on request)

### Ghost behaviors (code that contradicts the skill)
- [file:line] What this code currently does
  Contradicts: [skill rule or lifecycle step it violates]
  Must: DELETE | REPLACE | BLOCK

### Dead code (no longer called by any flow)
- [file:line] Method/block that exists but is no longer reachable after the change
  Action: DELETE

### Missing behaviors (skill says it should happen, code doesn't do it)
- [description] What the skill requires that has no implementation
  Action: ADD in [file]
```

**Do not modify any files yet** — the report goes into the briefing (Phase 2a).

---

## Phase 2 — Change Analysis

Describe the enhancement in structured terms:

```
## Change Summary

### What triggered this change
[One sentence — requirement change, PR feedback, design decision, etc.]

### New behaviour (being introduced)
[Numbered list of what the code should do after the change]
```

### Phase 2a — The Briefing (the first stop, or the only one)

Send ONE message, in this order, then wait:

1. **Routing** — the owning BC and why (Phase 0-pre).
2. **Open review findings** that intersect the change — for each: fix it inline, yes
   or no?
3. **The Ghost Behavior Report** (Phase 1), including any drift that predates this
   change — for each drift item: fix it inline, or log it as a separate task?
4. **The Change Summary** (above).
5. **The consequence questions** (below) — numbered; offer the likely options where
   the answer space is bounded.
6. **The read footer** (Phase 0c).

**The one-stop path.** When every question in the briefing has an answer you can
recommend (each consequence question, open review finding and drift item), hold the
briefing back. Take the recommended answers, run Phase 2b and Phase 3 on them, and
send the briefing with each question's recommended answer, followed in the same
message by the Phase 4 sign-off written for those answers. Signing off approves the
answers and the plan together. If the developer changes an answer instead, revise the
skill files for it and send the sign-off again (Phase 4): that is the second stop. A
question whose answer only the developer can know means two stops: send the briefing
on its own.

#### The consequence questions (mandatory)

Before identifying ripple effects yourself, **ask the user explicit consequence questions**
based on the new behaviour. The AI cannot always know which old behaviours should survive
and which should be replaced — only the user knows the full business intent.

For every significant new behaviour introduced, ask the corresponding "does the old way
still apply?" question. Ask all questions at once as a numbered list — do not ask one at
a time.

**Question template:**

```
Before I plan the implementation, I need to confirm how the new behaviour affects
existing flows. Please answer each question:

1. Now that [new behaviour X] exists, should [old behaviour Y] still happen, or is [X]
   its replacement?

2. Now that [new endpoint / flow Z] handles [outcome], should any existing code path
   that previously produced the same outcome be removed?

3. [Any other "does this survive?" question for each old flow touched by the change]
```

**Example (the class of incident that prompted this skill):**

> New behaviour: a `close` endpoint is added to an approval workflow that creates
> `AccessGrant` records for all approved items at close time.
>
> Consequence question the AI must ask:
> *"Now that the close endpoint creates AccessGrants, should individual item
> approval still create an AccessGrant immediately, or is that behaviour fully
> replaced by the close endpoint?"*
>
> Without asking this, the AI would add the close endpoint correctly but leave the
> per-item creation in place — producing ghost behavior where both paths run.

**Do not proceed to Phase 2b until every question in the briefing is answered**: on
the one-stop path, by the recommendations the sign-off will confirm.

### Phase 2b — Ripple Effect Analysis

Using the answers from Phase 2a (on the one-stop path, the recommended ones), produce:

```
### Old behaviour confirmed REMOVED (user confirmed)
- [behaviour] in [file] — will be deleted; guarded by an old-behaviour-gone test (Phase 5a)

### Old behaviour confirmed SURVIVING (user confirmed)
- [behaviour] in [file] — will NOT be touched

### Additional ripple effects
- [Every other file/method that must change as a consequence]
```

If the ripple scope is larger than the user expected, the warning opens the sign-off
(Phase 4) — no separate stop:

```
⚠️ This change has wider scope than the initial request.
In addition to [requested change], implementing this correctly also requires:
  - [ripple effect 1]
  - [ripple effect 2]

Proceed with full scope? [yes / no — or describe narrower scope]
```

---

## Phase 3 — Skill File Sync

Update the skill files to reflect the new behaviour **before writing any source code**.
The updated skill becomes the specification the implementation must match — once the
developer signs it off in Phase 4. Until then it is a draft. On the one-stop path,
this phase runs before the briefing is sent, on the recommended answers.

Files that commonly need updates:

| Changed | Update |
|---|---|
| A new endpoint added or removed | `SKILL.md` → API Endpoints table; `bdd-scenarios.md` → add scenario(s) for the new endpoint |
| A lifecycle step changed | `SKILL.md` → lifecycle section; `bdd-scenarios.md` → affected scenario |
| A business rule changed | `SKILL.md` → Core Business Rules (renumber if needed); `bdd-scenarios.md` → affected scenario |
| A new DB column or table | `domain-model.md` → ORM model section; the schema doc (`docs/schema/*.dbml`, if the project keeps one) → affected table block |
| An aggregate field added/removed | `domain-model.md` → aggregate block; `bdd-scenarios.md` → any scenario that creates or reads this aggregate must assert the new field |
| A request/response field added/removed | `bdd-scenarios.md` → update `When` steps that supply the field and `Then` steps that assert what is stored or returned |
| An external API call moved or added | relevant `*-acl.md` |
| A port method added/removed | `domain-model.md` → port interface block |

### Skill files are specs, not changelogs

Every skill file (`SKILL.md`, `domain-model.md`, `bdd-scenarios.md`, `*-acl.md`) describes the
BC's **current** behaviour. A future reader — human or AI — has no memory of what the design
used to be, and Phase 0 of this very skill treats these files as ground truth for "what the code
does now." Writing them as a diff against the old design corrupts that ground truth and teaches
the same bad habit forward into the next enhancement.

**Do not:**
- Narrate the transition: "previously X", "used to be Y", "no longer Z", "the old
  `items[]` shape", "before this change". If a reader needs that history, it's in
  `git log` and the PR description — do not duplicate it into a file that's supposed to be
  timeless.
- Write a scenario or rule whose entire content is an absence: "the response has no `locale`
  field", "there is no root-level `X`". An absence proves nothing about what to do — it's a
  leftover from diffing old-spec against new-spec in your head instead of describing the new
  spec on its own terms. If X is gone, delete every scenario about X and write scenarios only
  for what replaces it.
- Add a rule to a "Core Business Rules" list that only exists to announce a removal (e.g. "field
  Y was removed"). If the removal leaves behind a genuine current fact (e.g. "discount lives in
  `lines[].fees`"), write *that* fact as the rule — the removal is implied by its absence from
  the rest of the document and doesn't need its own line.

**Do:**
- State where the data/behaviour lives now, in positive terms, and stop there.
- Keep a negative statement only when the absence is itself a permanent, load-bearing invariant
  a reader would otherwise get wrong — e.g. "an aggregate's `metadata` is an immutable
  snapshot, so rows created under an older shape permanently lack the newer fields" is a
  standing architectural fact, not a diff note, because it stays true indefinitely and explains
  defensive code a reader might otherwise assume is dead.
- Apply this to source-code comments too, not just skill files — the same rot applies to a
  comment that says "X is no longer a flattened array" in the implementation.

**Litmus test:** could someone who has never seen the old design understand and act on this
sentence on its own? If it only makes sense by contrast to something that no longer exists,
rewrite it in terms of current behaviour only.

**Exception — this does not apply to test files.** A unit test asserting
`expect(x).not.toHaveProperty('y')` is a regression guard, not documentation; asserting an
absence there is normal test design.

If the skill files are already correct (the enhancement was driven by a skill update done
separately), state that explicitly:

```
Skill files: already up to date — this change implements the design already documented.
```

**Do not proceed to Phase 4 until skill files match the new design.**

---

## Phase 4 — The Sign-off: Scenarios + Plan (the second stop, or part of the only one)

Send ONE message, in this order, then wait. On the one-stop path, this follows the
briefing in the same message.

1. **The scope warning** from Phase 2b, if there is one.
2. **The scenario diff** — the output of `npm run diff:scenarios -- <bc-name>`, plus
   any changed rule in `SKILL.md`. It shows the changes since the last sign-off
   exactly as the sign-off will; `git diff` compares with the last commit instead,
   and shows nothing for a file never committed. This is what the developer is
   approving; the rest of the message serves it. If this task did not change the scenarios (a pure drift fix, or the
   skill was updated separately), say so and run `npm run check:bdd -- <bc-name>`:
   when it reports the sign-off current, it still holds; when it reports it out of
   date, the scenarios were edited after their last approval — treat them as changed
   and ask for the sign-off here.
3. **The ripple analysis** from Phase 2b — REMOVED / SURVIVING / additional.
4. **The test plan** — the failing tests Phase 5a writes first: one per new or
   changed scenario, and one old-behaviour-gone test per REMOVED item.
5. **The implementation plan**, file by file — every file that will change
   (controllers, services, repositories, ports, DTOs):

   ```
   [filename]
     DELETE: [method/block — reason]
     MODIFY: [method/block — what changes]
     ADD:    [method/block — what it does]
   ```

End the message with how to answer:

```
To approve, run the sign-off below: it shows the scenario changes since your last
sign-off and asks you to confirm. Then tell me it's signed. To change anything, tell
me what — I'll revise and show the diff again.
```

followed by the command, alone in its own `bash` block:

```bash
npm run sign:scenarios -- <bc-name>
```

The Claude desktop app shows a Run button on a one-line `bash` block and runs the
command in its terminal, where the developer reads the diff and answers `y`;
elsewhere they run it in a terminal of their own. Where the client offers reply
buttons, make "Signed" one. When the scenarios did not change and their sign-off is
current, a plain "approved" is enough.

**Never run `sign:scenarios` yourself** — a PreToolUse hook refuses it, and the
script will not run without an interactive terminal. Running it is the developer's
approval: the line it writes is the only evidence the gate happened, and its
fingerprint makes `check:bdd --strict` reject any later edit to the scenarios until
the developer approves again. If the developer approves in words instead, point them
to the command.
When they say it's signed, confirm with `npm run check:bdd -- <bc-name>` before
Phase 5. If it still reports the old sign-off, the script may still be waiting for
their answer in the terminal: say so and wait, rather than asking them to sign again.
Never change a version after showing it for sign-off — revise, show the diff again,
and wait again.

---

## Phase 5 — Execution: Failing Tests First

Apply changes according to the approved plan — tests before code.

### 5a. Red — the failing tests, before any implementation

From the signed-off scenarios:

1. **New or changed scenarios** — write or update the test asserting each one, its
   title starting with the scenario's ID. A new scenario takes the BC's next unused
   ID; an ID is never reused or renumbered.
2. **Old behaviour confirmed REMOVED** — one test per item asserting it no longer
   happens, e.g. *"approve should not create an AccessGrant when an item is
   approved"*. Absence assertions are normal test design (see the test-file exception
   in Phase 3); these tests are the permanent guard that keeps a ghost from coming
   back.
3. **Tests that assert the old behaviour** — delete or rewrite them now. A removed
   scenario's ID must leave every test title: `check:bdd` fails on a test that still
   carries an ID no scenario has.
4. **Run them, and watch each new test fail for the reason the change addresses** —
   not a compile error or a broken fixture. When a test needs a method or field that
   does not exist yet, add the signature first (port method, DTO field, a body that
   throws `not implemented`) so the test compiles and fails on behaviour.

Record each test and the failure it showed — the close report quotes them. A new test
that passes before the change proves nothing about the change: fix the test.

### 5b. Green — implement until the tests pass

#### The editing rule

For every file you open to make a change:
1. Read the method(s) you plan to change and their immediate callers
2. After editing, grep for any identifiers you renamed or deleted to surface stale references:
   ```bash
   grep -rn "oldMethodName\|RenamedType" src/<bc-name>/
   ```
3. Fix any stale references in the same edit session — do not defer

#### Execution order

Make changes in this order to avoid broken intermediate states:

1. **Domain ports** — add/remove port methods first so services compile against the correct interface
2. **Domain aggregates/entities** — update fields, enums, status transitions
3. **Application services** — update business logic; remove calls to deleted port methods; add calls to new ones
4. **Infrastructure repositories** — add/remove repository methods to match updated ports
5. **Infrastructure ACL adapters** — update if external API interaction changed
6. **Presentation controllers** — update to call updated service methods; remove calls to deleted methods
7. **DTOs** — add/remove/rename fields to match updated contracts

Run the BC's specs after each layer. Finish with `npm run test:cov` (the full suite,
held to the coverage bar) and `npm run check:bdd -- <bc-name> --strict`.

#### No orphan code rule

When you delete a method from a service, immediately check:
- Does any controller still call it? → delete or update the controller call
- Does it still appear in any test mock? → remove from mock

When you add a method to a service, immediately check:
- Does the port interface declare it? → add if missing
- Does at least one controller call it? → add call if missing
- Does the test file mock it? → add to mock

---

## Phase 6 — Ghost Behavior Sweep

After all changes are applied, perform an explicit sweep before reporting completion.

### 6a. Keyword grep for old patterns

For each old behaviour that was removed, grep for characteristic identifiers:

```bash
# Example: if the old flow called approveItem to create AccessGrants
grep -rn "createAccessGrant\|AccessGrantRepository.*save\|access_grants.*INSERT" src/<bc-name>/

# Example: if an old method name was removed
grep -rn "oldMethodName" src/<bc-name>/
```

Document each grep command run and its result.

### 6b. Import audit

Check that no file still imports a class, method, or module that was deleted:

```bash
grep -rn "DeletedClassName\|removed-module" src/<bc-name>/
```

### 6c. Skill-doc changelog-language sweep

This is a **semantic** check ("does this sentence require knowledge of the old design to parse?"),
not a syntactic one — a keyword grep can only ever catch phrasings someone has already thought to
list. English has unbounded ways to write "this used to be different" ("was X before Y",
"formerly", "originally X, now Y", "superseded", "migrated from", "changed from X to Y", and any
future variant no one has hit yet). Treat the grep below as a fast pre-filter for the laziest,
most common phrasings — **finding 0 matches is not evidence the sweep is clean.**

```bash
grep -rniE "previously|no longer|used to|the old |was removed|there is no|has no |not present|no root-level|no top-level|was .+ before|formerly|superseded|migrated from" .claude/skills/<bc-name>/ src/<bc-name>/
```

The check that actually matters: **re-read every line you added or changed** in the skill files
(and any code comments you wrote) against the litmus test from Phase 3 — could someone who never
saw the old design understand this sentence on its own? Do this as an explicit pass over the diff
(`git diff` the skill files, and read in full any not committed yet), not from memory of
what you think you wrote. Every hit — from the
grep or from the re-read — must be either fixed (rewritten as a positive, current-state statement)
or justified as a permanent architectural invariant (not a transitional migration note). Do not
report the sweep CLEAR on the strength of the grep alone. This check does not apply to
`*.spec.ts` files.

### 6d. Frontend contract re-read (FE-facing BCs only)

Re-read the header and behavioural notes of `docs/frontend/<bc-name>-api.integration.ts`
against `SKILL.md`'s rules, sentence by sentence. The compiler checks the contract's
types, never its prose: a sentence that contradicts a rule passes every gate and
reaches the frontend team as fact. Fix a sentence this change made wrong now; one that
was already wrong is drift — report it, and the developer decides whether it is fixed
inline or logged as a separate task.

### 6e. Test file audit

Read every `*.spec.ts` file in the BC. Confirm:
- No test still mocks a method that no longer exists on the service
- No test asserts old behaviour (e.g., "should create AccessGrant on approve")
- Every new behaviour has at least one test covering it
- Every item on Phase 2b's REMOVED list has its old-behaviour-gone test, and it passes
- Every test written in Phase 5a has its recorded failing run

### 6f. Sweep report

Output a sweep report:

```
## Ghost Behavior Sweep

Grep commands run:
  grep -rn "..." → 0 results ✓
  grep -rn "..." → 0 results ✓

Import audit: ✓ / ✗ [list any remaining imports to fix]

FE contract re-read: ✓ / not FE-facing [sentences fixed; drift reported]

Test audit:
  Files reviewed: [list]
  Removed stale mocks: [list]
  Removed stale assertions: [list]
  New tests covering new behaviour: [list]
  Old-behaviour-gone tests: [test → the REMOVED item it guards]

Ghost behavior status: CLEAR ✓ / FOUND ✗
```

If the sweep finds ghost behavior, fix it before reporting the task complete. Do not
report CLEAR until a re-run of the grep confirms zero results.

---

## Phase 7 — Close Report

Before writing the report, run the **diff-cleanup pass**
(`.claude/skills/diff-cleanup/SKILL.md`) over the session's changes — debug
leftovers, narrative comments and churn out; why-comments stay; behaviour-neutral.
Then propose a commit message but do **not** commit, rebase, or push — git actions
require the developer's explicit approval (`CLAUDE.md` § Change Hygiene & Git
Safety).

End every `bc-change-code` session with:

```
## Change Complete — [bc-name] BC

### Change implemented
[One sentence describing what changed]

### Files modified
- [file] — [what changed]

### Ghost behaviors eliminated
- [old behaviour] in [file:line] — DELETED · guarded by [old-behaviour-gone test]

### Tests written first (Phase 5a)
- [test name] in [file] — failed before the change with: [the failure, one line]

### Scenario sign-off
[the sign-off line from bdd-scenarios.md] / Unchanged — existing sign-off current

### Skill files updated
- [file] — [what changed] / Already up to date

### Open items
- [anything deferred or blocked — none if clean]
```

---

## Bugfix Mode (production incidents)

Production bugs are the moment methodology gets skipped "just this once" — and the
moment ghost behaviour is most often born. For a bug fix, this skill runs in a
compressed form with ONE stop, but two steps are never dropped:

1. **Spec first, even under pressure.** Before touching the fix, correct or add the
   BDD scenario that the bug violates. Usually one scenario; if the existing
   scenario already describes the correct behaviour, the bug is a code drift and the
   scenario needs no change — say so explicitly.
2. **Failing test before the fix.** Derive a test from that scenario, its title
   starting with the scenario's ID, watch it fail for the bug's reason, then fix
   until it passes. The failing test is the proof the bug is understood; a fix
   without one is a guess that happened to work.

**The one stop** merges the briefing and the sign-off, sent once the failing test
from step 2 has run: the routing line, the scenario diff (or "scenario already
correct — code drift"), the failing test with the failure it shows, and the fix
plan, in ONE message. When the scenario changed, the message ends with the sign-off
command as in Phase 4 and the developer runs it; when it did not, a plain "approved"
is enough. If the fix would change behaviour beyond the bug
itself, it is not a bugfix: ask the consequence questions in that message, and the
full flow from Phase 2a applies from there.

Then, compressed: Phase 6 ghost sweep scoped to the identifiers the fix touched;
skill-file sync per Phase 3 (often nothing to change beyond the scenario from
step 1). For a genuine emergency where even this is too slow, the minimum
irreducible core is step 2 — and steps 1 and the sync happen **the same day**, as
their own task, not "later".

---

## Standing Rules

### Never partial-implement

If the change requires removing old behaviour and adding new behaviour, both must happen
in the same session. Leaving old behaviour in place "for now" is not acceptable — it
creates the exact ghost behavior problem this skill exists to prevent.

### Tests must reflect the new reality

A test that mocks a deleted method will fail at runtime even if it compiles. A test that
asserts the old behaviour passing is a false green. Both must be fixed. And every
behaviour the change removes keeps a test asserting its absence (Phase 5a) — the guard
that stops it from coming back.

### Scope creep is a two-way risk

Under-scope (missing a ripple effect) causes ghost behavior.
Over-scope (touching unrelated code) risks regressions.
When in doubt about whether something is in scope, ask at the next stop — don't assume.
Doubt that arises after the sign-off is itself a stop: bring the revised plan back as
a new sign-off (Phase 4).

### Change hygiene & git safety

Format only your own changes (`npm run format:changed`, never repo-wide inside a
task), keep out-of-scope files out of the diff, and take no git action — commit,
rebase, merge, push, branch sync — without the developer's explicit approval for
that action. Full rules: `CLAUDE.md` § Change Hygiene & Git Safety.

### If the skill and the code disagree before the change starts

The skill file is the truth. If Phase 0 reveals that the current code was already
drifting from the skill (before this enhancement), flag it in the Ghost Behavior Report;
the briefing (Phase 2a) asks for the decision: fix the drift now (inline with this task)
or log it as a separate task. Do not silently build on top of drifted code.

---

## Relationship to Other Skills

| Skill | When to use |
|---|---|
| `bc-bootstrap` | The BC does not exist yet — creating skill folder and code from scratch |
| `bc-refine-spec` | Designing or updating the SKILL documentation files — no source code changes |
| `bc-change-code` | Implementing a behaviour change in already-written source code |
| `bc-review` | Read-only audit: spec weaknesses, then verification of each finding in code |
| `bc-refine-spec` then `bc-change-code` | When the design itself needs to change AND then be implemented — run `bc-refine-spec` first to lock the new skill, then `bc-change-code` to implement it |
