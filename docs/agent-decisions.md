# Agent Decisions — Cross-Cutting

Concluded discussions that span many BCs: methodology decisions, workflow rules,
architectural choices. Format per entry: **Asked → Findings → Decision/Action**. Log
only final conclusions — never in-progress deliberation.

**BC-scoped decisions do not belong here.** They go in
`.github/skills/<bc-name>/agent-decisions.md`, which is append-only: never edit or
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
