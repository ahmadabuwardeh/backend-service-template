# Agent Decisions — Cross-Cutting

Concluded discussions that span many BCs: methodology decisions, workflow rules,
architectural choices. Format per entry: **Asked → Findings → Decision/Action**. Log
only final conclusions — never in-progress deliberation.

**BC-scoped decisions do not belong here.** They go in
`.claude/skills/<bc-name>/agent-decisions.md`, which is append-only: never edit or
delete older entries; when a decision changes, add a new dated entry that states what
it supersedes.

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
