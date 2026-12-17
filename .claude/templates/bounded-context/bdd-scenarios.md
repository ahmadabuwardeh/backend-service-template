# <BC Name> — BDD Scenarios

<!--
  Gherkin acceptance scenarios — the human-reviewed quality gate between design and
  implementation. Tests are generated FROM these scenarios; a behaviour with no
  scenario here has not been specified, and a scenario whose ID no test carries has
  not been implemented.

  Rules (bc-refine-spec Phase 5c):
  - One `Feature:` block per significant capability.
  - Per feature, cover: happy path, idempotency, boundary conditions, failure
    paths, and the integration path (how an external system's response is handled).
  - Use ubiquitous language terms — never raw column names or API field names.
  - Comments (#) carry the WHY when a scenario asserts something non-obvious.
  - Each scenario's title starts with its ID, `[<PREFIX>-<NN>]`: the prefix a short
    upper-case code from this BC's domain that no other BC uses (ANN for
    announcements), the number the next unused one. Never reuse or renumber an ID,
    even after its scenario is removed. Every test that asserts the scenario starts
    its title with the same ID, in whichever layer it lives; check:bdd matches them
    exactly.

  Sign-off: the developer approves these scenarios by running
  `npm run sign:scenarios -- <bc-name>` (the Run button on the command at the end of
  the agent's request, or a terminal of their own); it shows the scenarios
  (or the changes since the last sign-off), asks them to confirm, and writes the
  sign-off line under the title. Editing a scenario afterwards fails check:bdd until
  they sign again; comments can change freely, and IDs are not part of what is
  signed.

  See .claude/skills/example-context/bdd-scenarios.md for a worked example.
-->

---

## Feature: <Capability Name>

  # <Why this feature exists / the rule it enforces, when non-obvious.>

  Scenario: [<PREFIX>-01] <Happy path — the normal successful flow>
    Given <precondition in domain language>
    When <the action>
    Then <the observable outcome>
    And <every side effect worth asserting>

  Scenario: [<PREFIX>-02] <Idempotency — running the same operation twice>
    Given <the operation has already succeeded once>
    When <it is performed again>
    Then <the outcome is the same, not an error and not a duplicate>

  Scenario: [<PREFIX>-03] <Boundary condition — a limit enforced by a business rule>
    Given <a value at or beyond the limit>
    When <the action>
    Then <the enforcement>

  Scenario: [<PREFIX>-04] <Failure path — a rule is violated>
    Given <the violating state>
    When <the action>
    Then <the rejection, named precisely: what error, what does NOT happen>

  Scenario: [<PREFIX>-05] <Integration path — the external system misbehaves>
    Given <the external system times out / rejects / returns malformed data>
    When <the action>
    Then <the defined behaviour — retry, swallow-and-log, propagate — per the ACL>
