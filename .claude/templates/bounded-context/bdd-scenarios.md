# <BC Name> — BDD Scenarios

<!--
  Gherkin acceptance scenarios — the human-reviewed quality gate between design and
  implementation. Tests are generated FROM these scenarios; a behaviour with no
  scenario here has not been specified, and a scenario with no matching test has
  not been implemented.

  Rules (bc-refinement Phase 5c):
  - One `Feature:` block per significant capability.
  - Per feature, cover: happy path, idempotency, boundary conditions, failure
    paths, and the integration path (how an external system's response is handled).
  - Use ubiquitous language terms — never raw column names or API field names.
  - Comments (#) carry the WHY when a scenario asserts something non-obvious.
  - A scenario asserted in another layer gets `# covered-by: <file>.spec ("<exact
    test title>")` on a line after it; check:bdd verifies that the test exists.

  Sign-off: the developer approves these scenarios by running
  `npm run sign:scenarios -- <bc-name>` in their own terminal; it shows the scenarios
  (or the changes since the last sign-off), asks them to confirm, and writes the
  sign-off line under the title. Editing a scenario afterwards fails check:bdd until
  they sign again; comments and annotations can change freely.

  See .claude/skills/example-context/bdd-scenarios.md for a worked example.
-->

---

## Feature: <Capability Name>

  # <Why this feature exists / the rule it enforces, when non-obvious.>

  Scenario: <Happy path — the normal successful flow>
    Given <precondition in domain language>
    When <the action>
    Then <the observable outcome>
    And <every side effect worth asserting>

  Scenario: <Idempotency — running the same operation twice>
    Given <the operation has already succeeded once>
    When <it is performed again>
    Then <the outcome is the same, not an error and not a duplicate>

  Scenario: <Boundary condition — a limit enforced by a business rule>
    Given <a value at or beyond the limit>
    When <the action>
    Then <the enforcement>

  Scenario: <Failure path — a rule is violated>
    Given <the violating state>
    When <the action>
    Then <the rejection, named precisely: what error, what does NOT happen>

  Scenario: <Integration path — the external system misbehaves>
    Given <the external system times out / rejects / returns malformed data>
    When <the action>
    Then <the defined behaviour — retry, swallow-and-log, propagate — per the ACL>
