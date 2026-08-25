# Domain-Driven AI-Powered Development

The methodology this template encodes: **DDD → BDD → TDD**, with agent skill files as
persistent memory and a decision log as institutional memory. This document is the
*why*; `CLAUDE.md` is the operating contract and the process skills under
`.github/skills/` are the enforcement.

---

## The problem

Software methodologies share a hidden assumption: **the engineer remembers.** Large
language models don't. "I'll describe what I want, the AI writes it, I review it"
works for a single session and breaks down at scale, for five predictable reasons:

1. **No memory between sessions** — the AI contradicts decisions made last week.
2. **Business rules live in someone's head** — the bug surfaces in production, not in
   review.
3. **Requirements change, old code stays** — old and new behaviour run simultaneously.
4. **Parallel work, no boundaries** — developers step on each other's domains.
5. **No test spec to generate from** — the AI writes tautological tests; they pass,
   behaviour is still wrong.

## The core philosophy

- **Humans specify.**
- **AI implements.**
- **Humans review.**
- **AI should not invent business rules.**

In an AI-assisted codebase, the human's most valuable contribution isn't writing code —
it's writing precise specifications. This methodology puts that at the start of every
feature, not the end. It is human-guided, AI-assisted, traceable engineering: humans
own intent and decisions, AI accelerates implementation, and every step remains
auditable.

## DDD → BDD → TDD, and why the order matters

| Stage | What happens |
| --- | --- |
| **1. Domain-Driven Design** | Identify bounded contexts. Define the ubiquitous language. Decide what each context owns — and what it does not. |
| **2. Behaviour-Driven Design** | Write Given/When/Then scenarios in plain English: happy paths, edge cases, failure cases. A human signs off — **this is the quality gate.** |
| **3. Test-Driven Development** | The AI generates tests from the approved scenarios, then code to make those tests pass. Nothing is invented in either direction. |

- **DDD first** — every piece of code has a clear owner. Nothing lives "somewhere."
- **BDD before TDD** — tests describe *intended* behaviour, not observed behaviour.
- **Human review at BDD** — the most expensive bugs are specification bugs; catch them
  in plain English, not in code.

Without this discipline the failure compounds: vague requirement → vague (or no) BDD
scenario → AI writes tautological tests → 100% coverage, zero confidence → wrong
behaviour ships.

## The nine-step loop

Every feature follows the same traceable sequence:

1. **Business problem** — define the customer need or business objective.
2. **DDD (ownership)** — identify the domain, its boundary, and its owner.
3. **BDD (behaviour)** — describe expected behaviour as scenarios.
4. **Human review** — validate assumptions *before* implementation.
5. **AI generates tests** — executable tests from the approved scenarios.
6. **AI generates code** — implementation that satisfies the tests.
7. **Ghost behaviour audit** — verify the implementation against expected behaviour;
   hunt down old code paths the change should have removed (see `bc-enhancement`).
8. **Session sync** — capture learnings and synchronize the skill files with the code
   (see the Session Start Protocol in `CLAUDE.md`).
9. **Decision log** — persist architectural and implementation decisions
   (`agent-decisions.md`, Asked → Findings → Decision).

Steps 7–9 are the ones teams skip, and they are the ones that make the loop survive
contact with the second developer, the third month, and the next requirement change.
The **ghost behaviour sweep** in particular is the single highest-leverage habit: the
AI reviews the changed lines by default, not the whole BC, so removed behaviour
survives unless it is hunted explicitly.

## Bounded contexts, in practice

A bounded context (BC) is a cohesive slice of the domain that has **one reason to
change**, owns a clear set of rules and data, and has an explicit interface with the
outside world. Any service decomposes the same way:

- **Core domain** — the rules that make your product yours; worth the deepest
  investment.
- **Supporting subdomain** — necessary but not differentiating; often wraps an external
  system behind an ACL.
- **Generic subdomain** — solved problems (auth, notifications); rarely worth custom
  depth.

Structural consequences, visible in `src/example-context/`:

- Ports and ACL adapters at every boundary — external shapes never enter the domain.
- Every outbound port ships a **stub adapter**, so two squads can build against each
  other's contracts and never block, and the service runs with nothing provisioned.
- Each context owns its own tables, ports and tests — one team's instability cannot
  cascade into another's service.

## The skill file system

**The AI has no long-term memory. The skill files are its memory.** A new session
reads them before touching a single line of code.

```
.github/skills/<bc-name>/
    SKILL.md            purpose, module tree, business rules
    domain-model.md     types, aggregates, enums, schema
    bdd-scenarios.md    Gherkin acceptance scenarios
    <integration>-acl.md  one file per external system
    agent-decisions.md  concluded decisions, append-only
```

- **Living specification** — the source of truth for what a context does; not tribal
  knowledge.
- **Read every session** — the AI starts from a verified state instead of re-deriving
  context.
- **Human-readable** — new team members onboard from these files, not from git
  archaeology.
- **Portable** — the same file shape works for any bounded context, on any service.

Two rules keep the system honest:

1. **Session start protocol** — every session begins by checking code/spec drift;
   manual changes update specifications before new implementation. (Full mechanics in
   `CLAUDE.md`.)
2. **Skill files are specs, not changelogs** — they describe current behaviour in
   positive terms. History lives in git; a spec that narrates its own past corrupts
   the ground truth the next session depends on. (Full litmus test in
   `bc-enhancement`, Phase 3.)

## The decision log

Architectural decisions are captured **once**, in Asked → Findings → Decision/Action
form, and reused instead of rediscovered. A debate closed in June does not reopen in
September — on this team or any other. BC-scoped decisions live with the BC
(`.github/skills/<bc-name>/agent-decisions.md`, append-only); only genuinely
cross-cutting conclusions go in `docs/agent-decisions.md`.

## What this enables across teams

None of this is specific to one project — the pattern is the product:

- **Isolation** — contexts own their tables, ports, and tests; instability doesn't
  cascade.
- **True parallelization** — explicit port interfaces + stub adapters mean squads
  build against each other without blocking.
- **Faster onboarding** — a new hire reads one skill folder per context (starting
  from its TL;DR block), not the whole codebase.
- **Institutional memory** — `agent-decisions.md` closes debates permanently.
- **Consistent architecture** — every BC follows the same shape; engineers move
  between projects without relearning structure.
- **Lighter QA load** — BDD scenarios are the QA spec; QA validates edge cases, not
  first-pass correctness.

The goal is not to slow the team down. It's to make speed survive contact with the
second developer, the third month, and the next requirement change.
