---
name: bc-bootstrap
description: >
  Create a NEW Bounded Context from scratch — one with no skill folder and no source
  folder yet. Trigger phrases: "new bounded context", "new BC", "create a module
  for", "add a new domain", "we need a new context", "bootstrap", "greenfield",
  "start building X" where X has no skill folder. Runs the full greenfield process:
  interview, cohesion check, skill folder, scenario sign-off, layer-by-layer build.
argument-hint: "<bc-name> — <one sentence on what it owns> [brief: <path to filled bc-brief.md>]"
---

# BC Bootstrap — Creating a Bounded Context From Scratch

**Arguments** — the BC name and what it owns, plus optionally `brief: <path>` to a
filled `bc-brief.md`, which Phase 1 consumes so the interview covers only the gaps:
$ARGUMENTS

---

## Overview

This skill governs the one moment the other process skills do not: the greenfield.
It runs the same discipline they enforce — spec first, human sign-off on behaviour,
tests derived from scenarios, code derived from tests — at the point where there is
nothing to refine, enhance, or review yet.

**Input:** A business need with no skill folder and no `src/<bc-name>/` folder.
**Output:** A complete skill folder, a full vertical slice under `src/<bc-name>/`
with passing specs at every layer, module wiring, and (if FE-facing) a frontend
contract — all consistent with each other on the day they are born.

**Golden rule: nothing is implemented before its scenario is signed off.** The most
expensive bugs are specification bugs; the entire point of bootstrapping through this
skill instead of "just scaffolding" is that the specification exists, is reviewed,
and is the source the tests are generated from.

---

## Phase 0 — Read the System First

Before designing anything:

1. Read `CLAUDE.md` — conventions, the dependency rule — and the per-layer test
   checklist in `docs/testing.md`.
2. Read every existing BC's `SKILL.md` (at minimum the Purpose and Ubiquitous
   Language sections) to learn what adjacent BCs already own.
3. Read `src/example-context/` (or the most conformant existing BC) — the shape to
   copy.
4. Read `docs/new-bounded-context.md` — the checklist this skill automates.

Output a one-paragraph summary of what adjacent BCs own that borders the new BC.
**Do not proceed until this is stated** — boundary mistakes made at birth are the
most expensive kind.

---

## Phase 1 — Requirements: brief first, interview for the gaps

**Check for a BC Brief before asking anything.** Requirements are often collected
asynchronously — from the product owner, a refinement meeting, a ticket — using the
intake form at `.claude/templates/bounded-context/bc-brief.md`. Look for it at
`.claude/skills/<bc-name>/bc-brief.md`, or at a path the developer names.

**If a brief exists:**

1. Read it in full and echo back a compressed summary of what it answers.
2. Treat answered items as answered — do NOT re-ask them from scratch.
3. Interview **only** about: items left as `?` or missing, ambiguities (a line that
   permits two materially different implementations), and contradictions (between
   brief lines, or between the brief and what adjacent BCs own). Quote the brief
   line when asking.
4. Carry the brief's `[OPEN · owner]` questions verbatim into the living file where
   their context lives (`SKILL.md`, an `*-acl.md`, `domain-model.md`); a question the
   interview answers is closed instead, its answer logged in `decisions.md`.
   `npm run list:open` skips `bc-brief.md` inside skill folders — the brief is
   frozen (step 5), so a tag left only there would be a question nobody can close.
5. The brief stays in the skill folder as **provenance of what was asked for** —
   never update it later; the living spec is `SKILL.md` (drift there is
   `bc-refine-spec`'s job).

**If no brief exists**, run the interview from the top:

> *"Please describe what `<bc-name>` should do — what triggers it, what it does,
> what outcomes it produces, and who interacts with it. Don't worry about technical
> details."*

Rules (same as `bc-refine-spec` Phase 1): one focused question at a time; assume
nothing; generate no files yet; record unanswerable questions as `[OPEN]`. Offer to
capture the answers into a `bc-brief.md` as you go, so the intake exists as
provenance either way.

Whichever route, resolve as a minimum:

1. Ownership boundary — what does this BC explicitly NOT own (name the owning BC)?
2. The aggregate(s), their statuses, allowed transitions, and terminal states.
3. Who triggers each transition (end user / admin / system / external system)?
4. External integrations — per system: direction, and does a real contract exist?
5. Domain events this BC must emit, if any (name + payload only).
6. Is it FE-facing? (Decides whether Phase 5 produces a frontend contract.)

## Phase 1.5 — Cohesion Check

Run the decomposition signals from `bc-refine-spec` Phase 1.5 on the described BC
**before anything is created** — this is the cheapest moment there will ever be to
split it. A brief does not exempt this check — a filled form can describe two BCs
just as easily as a conversation can. If two or more signals fire, present the split proposal and stop until the
developer chooses. If none fire, state `Cohesion check passed` and continue.

---

## Phase 2 — Skill Folder (the specification)

1. Check `<bc-name>` against the bounded-context naming rule in `CLAUDE.md` (Naming
   Conventions): the folder name becomes a slash command and is reused unchanged
   under `src/`, `test/` and `docs/frontend/`, so a rename later is expensive. Then
   copy `.claude/templates/bounded-context/` → `.claude/skills/<bc-name>/`. If a
   filled `bc-brief.md` was used, place it here (replacing the blank template copy);
   if not, delete the blank copy or fill it from the interview answers.
2. Fill in, in this order:
   - `SKILL.md` — **TL;DR block first** (owns / aggregates / rules-by-number /
     integrations / danger zones), then purpose, classification, planned module
     tree, aggregates, integrations, lifecycle, **Core Business Rules** (numbered,
     falsifiable), VO Discipline table, Ubiquitous Language. Stay under the size
     budget in `bc-refine-spec` § Context Economy.
   - `domain-model.md` — aggregate record, type aliases vs true VOs, enums with
     transitions, table definitions with indexes, Design Decisions (with the why).
   - One `<integration>-acl.md` per external system — placeholder with `[OPEN]`
     questions and a planned stub adapter where the contract is unknown.
   - `bdd-scenarios.md` — per capability: happy path, idempotency, boundaries,
     failure paths, integration path. Ubiquitous language only. Each scenario's title
     starts with its ID — `[<PREFIX>-01]`, `[<PREFIX>-02]`, … with a prefix from the
     BC's domain that no other BC uses.
3. Register the BC in the skill table in `CLAUDE.md`.

### Phase 2a — Scenario Sign-off (hard gate)

Present `bdd-scenarios.md` to the developer for explicit approval, and end the message
with the command they approve by, alone in its own `bash` block:

```bash
npm run sign:scenarios -- <bc-name>
```

The Claude desktop app shows a Run button on it and runs it in its terminal; elsewhere
the developer runs it in a terminal of their own.
It lists the scenarios (on a re-sign, the changes since the last sign-off), asks them
to confirm, and writes `> Signed off: <name>, <YYYY-MM-DD>, sha:<fingerprint>` at the
top of the file. The fingerprint covers the behaviour (features, scenarios, steps,
examples — not comments or scenario IDs), so
`npm run check:bdd -- --strict` rejects any later edit to the scenarios until the
developer approves again. **Never run the command or write the line yourself** — it
is the only evidence the gate happened. A PreToolUse hook refuses the command, and
the script will not run without an interactive terminal.

**Do not write any source code before the sign-off is current**
(`npm run check:bdd -- <bc-name>` reports it). If scenarios change later in the
session, re-present the diff (`npm run diff:scenarios -- <bc-name>`) and ask the
developer to sign again. If the developer says it's signed and the check still
disagrees, the script may still be waiting for their answer in the terminal: say so
and wait.

---

## Phase 3 — Implementation Plan

Produce the file-by-file plan (every file in the module tree, with a one-line
purpose), plus the test plan: for each layer, which scenarios its specs will assert
— the per-layer table in `docs/testing.md` is the checklist.
Present it and stop until the developer approves.

---

## Phase 4 — Build (test-first, dependency order)

Build the layers in the order below, each as one red-green cycle driven by the
signed-off scenarios:

- **Red** — write the layer's spec file first, its cases taken from the scenarios
  (the per-layer table in `docs/testing.md` says what each layer
  covers); a test that asserts a scenario starts its title with that scenario's ID.
  Add only the skeleton the specs need to compile — signatures, empty
  bodies — and run them: they must fail, and fail on behaviour (a wrong value, a
  missing throw), not on a compile or import error. A spec that passes before its
  code exists asserts nothing.
- **Green** — implement until the layer's specs pass, then rerun the earlier
  layers' specs.

Ports, ORM model definitions and enums have no specs (`docs/testing.md` § What needs
no spec): write them as part of the skeleton. The e2e smoke checks the
assembled pipeline, so it comes last.

1. `domain/` — enums (transitions as comments), type aliases, true VOs (invariants
   throw plain `Error`s), pure utils, then ports (repository + one per external
   dependency). Interfaces only; layer-boundary comment at the top of each folder's
   first file.
2. `infrastructure/` — ORM model (never leaves the layer); repository implementing
   the port (deterministic ordering with explicit tiebreak; soft delete as status);
   per external port a real adapter (`requireEnv` in the constructor, failure policy
   in a doc comment) AND a stub adapter satisfying the same port.
3. `application/` — services: every rule from `SKILL.md`, every failure branch from
   the scenarios; domain errors translated to HTTP exceptions here.
4. `presentation/` — request DTOs with class-validator (pagination on lists),
   response DTOs, mappers, controllers (HTTP only).
5. `<bc-name>.module.ts` — all wiring; kill-switch `useFactory` for external
   adapters (write-side: stub when off; read-side: refuse in deployed environments
   rather than serve fixtures). Import in `src/app.module.ts`.
6. Migration for the new tables, per the project's chosen migration runner. The
   template ships none, so no test touches the database: until the project adopts a
   runner, the close report lists every rule only the database enforces (a unique
   index, a conditional update) as untested (`docs/testing.md`).
7. E2E smoke spec in `test/` — each endpoint hit once through the real
   `ValidationPipe` (copy the shape of `test/example-context.e2e-spec.ts`).

After all layers: `npm run build`, `npm run test:cov` (it fails below the coverage
bar), `npm run test:e2e`, lint, and
`node scripts/check-bdd-coverage.mjs <bc-name> --strict` — every scenario's ID must
start the title of at least one test.

---

## Phase 5 — Frontend Contract (FE-facing BCs only)

Create `docs/frontend/<bc-name>-api.integration.ts` per `docs/frontend-contracts.md`
(header, who-can-access, behavioural notes, enums/DTOs, thin client). Link it from
the BC's `SKILL.md` and the `CLAUDE.md` skill table. Then re-read its behavioural
notes against `SKILL.md`'s rules, sentence by sentence: the compiler checks the
contract's types, never its prose. If the developer answered "not FE-facing" in
Phase 1, state so and skip.

---

## Phase 6 — Birth Certificate (validation + close)

Self-check, and report each item explicitly:

1. Every business rule in `SKILL.md` has at least one scenario; every scenario's ID
   starts the title of at least one test, each layer's specs were
   seen failing before its code was written (Phase 4), and the scenarios' sign-off is
   current — `npm run check:bdd -- <bc-name> --strict` passes.
2. Every port to an external system has a real adapter AND a stub (a repository port
   needs no stub); nothing imports an adapter outside the module file.
3. Every external integration has its `*-acl.md`; every `[OPEN]` question has an
   owner and lives in a living file, not only in `bc-brief.md` —
   `npm run list:open -- <bc-name>` shows them all.
4. No cross-BC contamination (nothing here exists solely to serve another BC) and no
   YAGNI ports (nothing here waits for a BC that doesn't exist).
5. `CLAUDE.md` table updated; module imported; migration present (with no migration
   runner yet, the database-enforced rules listed as untested — Phase 4 step 6); suite
   green, with the BC over the coverage bar (`npm run test:cov`).
5a. The **diff-cleanup pass** has run over the new code
   (`.claude/skills/diff-cleanup/SKILL.md`) — a reference-quality BC ships without
   scaffolding noise. And no git action without the developer's explicit approval:
   propose the commit message, then stop (`CLAUDE.md` § Change Hygiene & Git Safety).
6. Log the bootstrap's non-obvious decisions in
   `.claude/skills/<bc-name>/decisions.md` (Asked → Findings → Decision) —
   the birth decisions are exactly the ones a future session cannot reconstruct.

Close with a session summary: what was created, open questions, deferred items, and
the recommended first `bc-review` date (see below).

---

## Standing Rules

- **First review is scheduled at birth.** A new BC gets a `bc-review` (`full`) after
  its first real consumer ships or two weeks of use, whichever comes first — newborn
  specs are the most likely to have drifted from what was actually built.
- **All `bc-refine-spec` standing rules apply during bootstrap** (BC isolation, VO
  discipline, persistence boundaries, soft delete, idempotency, enum extensibility,
  ports, no raw external DTOs in domain).
- **No placeholder code without a placeholder spec.** A stubbed capability still
  gets its scenario (marked as stub behaviour) and its test — otherwise the stub
  silently becomes the product.

## Relationship to Other Skills

| Skill | When |
|---|---|
| `bc-decompose` | Requirements exist (BRD/spec) but their BC mapping does not — run it BEFORE this skill; it drafts the briefs this skill consumes |
| `bc-bootstrap` | The BC does not exist yet — this skill |
| `bc-refine-spec` | The BC's skill docs exist and need aligning with the business |
| `bc-change-code` | The BC's code exists and must change behaviour |
| `bc-review` | Audit an existing BC's spec, then verify findings in code |
