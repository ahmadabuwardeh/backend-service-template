# <BC Name> — Decisions

BC-scoped conclusions for <BC Name>. Format per entry: **Asked → Findings → Decision/Action**.

Each decision is logged once, in the narrowest log that covers all of it: here when it
decides only <BC Name>, in the root `docs/decisions.md` when it decides more
(methodology, workflow, architecture across BCs). When one of those matters here, link
to its entry in one line instead of copying it.

This file is **append-only**. Never edit or delete older entries. Add a new dated entry
that states what is superseded. Current behaviour is defined by the **latest** entry on a topic.

**Promotion rule:** when a decision stabilises into a standing rule, migrate its
conclusion into `SKILL.md` and append `> Promoted to SKILL.md on <YYYY-MM-DD>` to the
entry — the only edit ever made to an existing entry.

---

## <Topic of the decision> (<YYYY-MM-DD>)

**Asked:** <The question that was actually on the table.>

**Findings:**

- <Fact discovered during the discussion — code behaviour, external constraint, product input.>
- <…>

**Decision/Action:** <The conclusion, stated so a future session can apply it without
re-deriving it. Log only concluded discussions — never in-progress deliberation.>
