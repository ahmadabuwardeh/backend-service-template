# Release Process

> **⚙ Team convention.** This encodes a three-tier trunk model (Bitbucket + a
> Jira-keyed ticket scheme in the source project). Adapt branch names, host and ticket
> prefix to your team — but keep a written policy: the guardrail checks and
> `/diff-cleanup` compare branches against a well-defined base ref
> (`.claude/methodology.conf`). `<TICKET-123>` below stands for your tracker's ticket
> id.

## Branch Structure

```
main        ← production
staging     ← stable, always a replica of prod
development ← integration branch, all features merge here
```

## Core Rules

**Rule 1 — The Origin Policy**
All work (features and bugfixes) must originate from `staging` (or the current
`release/vX.X.X` cut from it). Branching from `development` is strictly prohibited.

**Rule 2 — Dev is the root of all evil**
Never make a branch from `development`. Never take a merge from `development`.

**Rule 3 — Sync with base after release**
If a feature takes longer than one release cycle, sync with `staging` after each release.

**Rule 4 — Dev is disposable**
If `development` becomes inconsistent, the Release Coordinator may reset it by deleting
and recreating it from `staging`, then re-merging only active/passed feature branches.

**Rule 5 — Migration Safeguard**
Before merging any PR containing a database migration, verify it is backward
compatible. Write migrations so that reverting code does not require rolling back the
migration. Every migration must have a working `down()` function.

---

## Branch Naming Convention

| Type | Pattern | Example |
|---|---|---|
| Feature | `feat/TICKET-123-description` | `feat/TICKET-45-user-invites` |
| Bug Fix | `fix/TICKET-123-description` | `fix/TICKET-99-window-check` |
| Hotfix | `hotfix/TICKET-123-description` | `hotfix/TICKET-101-api-crash` |
| Refactor | `refac/TICKET-123-description` | `refac/TICKET-22-cleanup-service` |
| Release | `release/vX.X.X` | `release/v1.2.0` |
| Chore | `chore/TICKET-123-description` | `chore/TICKET-111-rename-column` |
| Docs | `docs/TICKET-123-description` | `docs/TICKET-123-update-roles` |

> Always use uppercase for the ticket id to avoid automation failures.

---

## Feature Development Flow

```
1. Branch from staging:       git checkout staging && git checkout -b feat/TICKET-123-description
2. Develop and commit
3. Open PR to development     ← for QA and integration testing
4. When releasing, cut:       git checkout staging && git checkout -b release/vX.X.X
5. Merge feature branch into release/vX.X.X (not squashed, not cherry-picked)
6. QA on release branch. Bug fixes branch from release/vX.X.X, merge back into it
7. Merge release/vX.X.X into main (prod)
8. Back-merge: prod → staging → development
```

---

## Hotfix Flow

```
1. Branch from staging:       git checkout staging && git checkout -b hotfix/TICKET-123-description
2. Fix the bug
3. Merge hotfix into a hotfixes branch
4. Merge hotfixes into main (prod)
5. Back-merge: prod → staging → development
```

---

## Feature Dependencies

If Feature B depends on Feature A (still in development):

1. Branch Feature B from `staging` — not from `development`
2. Merge Feature A into Feature B manually
3. This keeps history clean — Feature B explicitly carries its dependency

---

## Reverting a Merged Feature from a Release

If a feature must be removed from a release after merging:

```bash
git revert -m 1 <merge_commit_hash>
```

This creates a single inverse commit undoing the entire feature. **Do not undo
individual commits.**

To re-introduce the feature in a later release, you must revert the revert commit:

```bash
git checkout feat/TICKET-123-description
git merge staging                        # pull in the revert commit
git revert <revert_commit_hash>          # undo the undo
# Now merge into the new release branch
```

---

## PR Rules

- Always merge — never squash, never cherry-pick
- Each PR must contain only your commits (unless it explicitly depends on another feature)
- Do not delete feature branches until the feature is deployed to production
- Create a PR to `development` and a PR to the upcoming `release/vX.X.X` branch at the
  same time to avoid missing unreleased features
- Get code reviewed by the service owner if touching a service you don't own
