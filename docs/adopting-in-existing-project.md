# Adopting This in an Existing Project

The template repo is for new services. This page is for the other case: a service
that already exists, was probably never built around DDD, and cannot be rewritten.
Good news first — **most of this methodology doesn't care what your folder structure
looks like.** What the AI needs is memory (the skill files), a process (the
commands), and gates (the checks). All three can be laid *over* an existing codebase
without moving a single file.

The one thing you must not do is treat adoption as a rewrite. Nothing below asks you
to restructure old code.

---

## The short version

1. **Find your feature areas** — even a non-DDD codebase has them; they're just not
   folders yet (Phase 0).
2. **Write the memory** for the one or two areas you touch most (Phase 1).
3. **Turn on the gates**, telling the sync check where each area's code lives
   (Phase 2).
4. **Work the new way from now on** — old code keeps its shape, new code gets the
   clean structure (Phase 3).

Phases 0–2 are days of work, not weeks — and you don't have to finish them for the
whole codebase before Phase 3 starts paying off.

---

## Phase 0 — Find your feature areas (the code was never DDD, and that's fine)

A "bounded context" in this methodology is, at minimum, **a documentation boundary**:
one folder of docs under `.claude/skills/<area>/` that owns one part of the business
(named by the bounded-context rule in `CLAUDE.md`, since the folder is also a slash
command). The code behind it can live anywhere. So the first job is not
restructuring — it's answering *"what are the four-to-eight business areas this
service actually serves?"*

Every codebase answers that question already, just implicitly. Routes cluster
("everything under `/orders/...`"), tables cluster (`orders`, `order_items`,
`shipments`), background jobs cluster. An MVC codebase organised as `controllers/`,
`services/`, `models/` still has an orders area — it's smeared across three technical
folders instead of sitting in one.

Run one mapping session with Claude to make the implicit map explicit:

> Inventory this codebase: list every HTTP route, every database table, every queue
> consumer and scheduled job. Cluster them into candidate feature areas — groups
> that change together and serve one business capability. For each candidate, tell
> me: a name, one sentence on what it owns, which files/folders implement it, and
> anything you couldn't place. Propose the map; don't create any files yet.

Then correct it — you know things the code can't show (what's deprecated, what's
really two areas glued together, what team owns what). Aim for **4–8 areas** on a
typical service; twenty means you're mapping modules, not business capabilities. It
is completely fine for one file to serve two areas (note it in both) and for a
"misc" remainder to stay unmapped for now.

The approved map becomes two small artifacts:

- one row per area in the **Bounded Context Skills table in `CLAUDE.md`** (with an
  honest Project Context paragraph while you're there), and
- one `.claude/skill-map.conf` entry per area saying where its code lives —
  see Phase 2.

That's it. No folders moved, no code touched.

## Phase 1 — Write the memory, one area at a time

For each area — **starting with the one or two you change most often**, not all of
them — run `/bc-refinement <area>`. It interviews you about actual business
behaviour, reads the code, and writes the skill folder: `SKILL.md` with the TL;DR
block, `bdd-scenarios.md` describing what the code does **today**, `domain-model.md`,
and an `agent-decisions.md` seeded with anything you decided during the mapping.

Three rules keep this honest:

- **Docs describe the present, in positive terms.** Not the history, not the plan,
  not "this used to...". If nobody knows why something behaves the way it does, write
  the behaviour down and tag the why as `[OPEN · <owner>]` — adoption always surfaces
  a handful of these, and that's the system working.
- **Scenarios record observed behaviour, including the ugly parts.** If the code
  double-sends an email on retry, the scenario says so. A wrong-but-accurate spec can
  be fixed deliberately later (`/bc-enhancement`); a flattering spec poisons the
  AI's memory from day one.
- **Don't document everything up front.** An area nobody touches can wait until the
  first time someone needs to touch it — writing its docs is then simply the first
  step of that task.

## Phase 2 — Turn on the gates

Copy from the template into your repo: `scripts/`, `.husky/`, the six process-skill
folders under `.claude/skills/`, `.claude/templates/`, `.claude/methodology.conf`,
`.claude/hooks/` and `.claude/settings.json` (merged into any Claude Code settings the
repo already has), `CLAUDE.md` (adapted — mark your own conventions with ⚙), and the
relevant `npm run` script entries from `package.json`. Then two adaptations:

**Tell the sync check where each area lives.** By convention the check assumes
`src/<area>/**` ↔ `.claude/skills/<area>/**`. Your orders code lives in
`src/controllers/orders/` and `src/services/order.service.ts`, so declare it in
`.claude/skill-map.conf`:

```
# <area> = <path prefix>       one per line; several lines per area is normal
orders = src/controllers/orders/
orders = src/services/order.service
orders.fe = src/controllers/orders/
orders.tests = test/orders/

billing = src/controllers/billing/
billing = src/services/billing
```

With the map present, mapped code enforces the sync rule (code changed → its spec
files changed in the same push, same escape hatches), `<area>.fe` lines bind FE-facing
code to `docs/frontend/<area>-api.integration.ts`, `<area>.tests` lines tell
`check:bdd` where an area's tests live when they are not beside its code (the sync
check ignores them), unmapped legacy folders are **left
alone** until you adopt them, and any new `src/<area>/` with a skill folder is
enforced by convention automatically — so areas built later with `/bc-bootstrap`
need no map entry.

**Start `check:bdd` lenient, tighten per area.** On day one, scenarios exist only
for the areas you documented in Phase 1, and their tests are whatever the project
already had. Keep `npm run check:bdd -- --strict` in the pre-push hook, and put
`<!-- bdd-coverage: lenient -->` in each newly documented area's
`bdd-scenarios.md`: a lenient area is reported (coverage and sign-off) but does not
block the push. Delete the marker area by area once its tests match — give each
scenario an ID, and start the title of each existing test that asserts it, in
whichever suite, with that ID — and from then on that area is enforced. Areas built
later with `/bc-bootstrap` never carry the marker. The gate arrives as a ratchet,
not a wall.

**The coverage bar, area by area.** `npm run test:cov` holds every `src/<area>/` that
has a skill folder to 80% of its statements and lines (copy the `coverageThreshold`
block of this template's `jest.config.ts` into your Jest config). Legacy code rarely
starts there, so list each documented legacy area in `COVERAGE_EXEMPT` and delete the
name once its tests reach the bar. Areas mapped outside `src/<area>/` are not gated
until you add a `coverageThreshold` entry for their directory — add it when their
tests are ready.

The rest of the gates need no adaptation: the pre-commit type check, the git-safety
rules, `/diff-cleanup`, `[OPEN]` markers and `npm run list:open` (point it at your
docs), and the session start protocol all work identically in any repo.

## Phase 3 — Work the new way from now on

From here the daily flow is the same as in a template-born project, with one
strangler-style twist:

- **Changing behaviour in a mapped area** → `/bc-enhancement`, exactly as the
  developer guide describes. The ghost-behaviour audit matters *more* in legacy code,
  not less.
- **A production bug** → `/bc-enhancement` Bugfix Mode. The failing-test-first rule
  doesn't care how old the code is.
- **A genuinely new capability** → `/bc-bootstrap`. The new module lands as a proper
  `src/<area>/` slice with the four layers — clean structure arrives with new code,
  never by rewriting old code. When new code needs something from a legacy area, put
  a port in front of it: the new area depends on the port, and the legacy code
  becomes just one adapter behind it.
- **Touching an undocumented area for the first time** → run `/bc-refinement` on it
  as step one of the task, then proceed. Add its `skill-map.conf` lines in the same
  PR. This is how the documented share of the codebase grows — need-driven, never as
  a big-bang documentation project.

Over months the picture shifts on its own: the mapped-and-documented share grows, new
slices are cleanly structured, and the map file shrinks as legacy paths get retired.
Nobody ever scheduled "the great migration".

## What you deliberately do NOT do

- **Don't restructure old code to match the template.** The four-layer slice is for
  new modules. Moving working legacy code into it is risk with no behaviour payoff.
- **Don't document all areas before starting.** Memory is written area by area, paid
  for by the first task that needs it.
- **Don't turn on `--strict` BDD coverage, or the coverage bar for legacy areas, on
  day one.** A gate that fails for
  historical reasons gets `--no-verify`'d into irrelevance within a week.
- **Don't skip Phase 0 and let areas emerge implicitly.** Ten minutes deciding that
  a change belongs to "orders" is the difference between skill files that
  accumulate and skill files that overlap.

## Which parts apply where — the honest table

| Piece | Existing non-DDD project |
| --- | --- |
| Skill files as AI memory | ✔ as-is — it's a documentation overlay |
| `/bc-refinement`, `/bc-review`, `/bc-decompose` | ✔ as-is |
| `/bc-enhancement` (+ Bugfix Mode) | ✔ as-is, once the area has skill files |
| `/bc-bootstrap` | ✔ for new modules inside the old repo |
| Session protocol, git safety, `/diff-cleanup`, `[OPEN]` / decision logs | ✔ as-is |
| `check:skill-sync` | ✔ with `.claude/skill-map.conf` |
| `check:bdd` | ✔ with the map file; a `lenient` marker per area, deleted as its tests catch up |
| Coverage bar (`npm run test:cov`) | ✔ legacy `src/<area>/` folders start in `COVERAGE_EXEMPT`; mapped areas get a threshold entry once their tests catch up |
| Four-layer slice & dependency rule | new code only — legacy adopts via ports, or never |
| The template repo itself | not used — you copy its process, not its skeleton |
