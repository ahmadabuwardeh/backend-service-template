# Example Context (Announcements) — BDD Scenarios

> Signed off: Ahmad Abuwardeh, 2026-12-17, sha:7fa7b6533b71

These scenarios are the human-reviewed quality gate: the spec files assert exactly
these behaviours, including every failure path, and every test that asserts one starts
its title with that scenario's ID. A branch in `announcement.service.ts` with no
scenario here is unspecified; a scenario here whose ID no test carries is
unimplemented.

---

## Feature: Create Announcement

  Scenario: [ANN-01] An operator creates a draft announcement
    Given an operator with a title, a body and a visibility window
    When they create the announcement
    Then it is stored with status DRAFT
    And its slug is derived from the title
    And publishedAt is not set

  Scenario: [ANN-02] A title with nothing slug-worthy yields no slug
    Given a title consisting only of punctuation
    When the announcement is created
    Then the stored slug is null

  # Null means "no slug", never an empty string — an empty string would silently
  # produce broken URLs downstream.

  Scenario: [ANN-03] A window that ends before it starts is rejected
    Given a visibility window whose end precedes its start
    When the operator tries to create the announcement
    Then the request is rejected as invalid
    And nothing is stored

  Scenario: [ANN-04] An open-ended announcement needs no end date
    Given a visibility window with a start and no end
    When the announcement is created
    Then it is stored with no end date
    And it will remain visible indefinitely once published

  Scenario: [ANN-19] A window boundary given with a time-zone offset is stored as the instant it names
    Given a visibility window that starts at 12:00 on 1 March 2026 at UTC+03:00
    When the operator creates the announcement
    Then the stored window starts at 09:00 on 1 March 2026 UTC

  Scenario Outline: [ANN-20] A window boundary that names no exact instant is rejected
    Given a visibility window whose <boundary> is <value>
    When the operator tries to create the announcement
    Then the request is rejected as invalid
    And nothing is stored

    Examples:
      | boundary | value                                    |
      | start    | a date and time with no time-zone offset |
      | start    | a date with no time                      |
      | start    | a date written as 12/17/2026 09:00       |
      | start    | a number                                 |
      | end      | a date and time with no time-zone offset |

  # A time without an offset names a different instant on every server, so it is
  # refused rather than guessed. The frontend contract shows the accepted form.

  Scenario: [ANN-21] A window boundary on a day its month does not have is rejected
    Given a visibility window that starts on 30 February 2026
    When the operator tries to create the announcement
    Then the request is rejected as invalid
    And nothing is stored

## Feature: Publish Announcement

  Scenario: [ANN-05] A draft inside its window is published
    Given a DRAFT announcement whose window covers the current time
    When the operator publishes it
    Then its status becomes PUBLISHED
    And publishedAt is stamped with the publication time
    And the notification gateway is told about the publication

  Scenario: [ANN-06] Publishing an already-published announcement changes nothing
    Given a PUBLISHED announcement
    When the operator publishes it again
    Then the announcement is returned unchanged
    And it is not re-marked
    And the notification gateway is not told a second time

  # Idempotency: a client retry after a lost response must not error and must not
  # double-notify.

  Scenario: [ANN-07] An archived announcement cannot be published
    Given an ARCHIVED announcement
    When the operator tries to publish it
    Then the request is rejected as a conflict
    And the announcement stays ARCHIVED

  Scenario: [ANN-08] An announcement whose window has passed cannot be published
    Given a DRAFT announcement whose window ended yesterday
    When the operator tries to publish it
    Then the request is rejected as invalid
    And the notification gateway is not told anything

  Scenario: [ANN-09] A draft with an open-ended window publishes long after its start
    Given a DRAFT announcement whose window started last year and has no end
    When the operator publishes it
    Then its status becomes PUBLISHED

  Scenario: [ANN-10] A gateway outage does not fail the publication
    Given the notification gateway is unreachable
    When the operator publishes a draft inside its window
    Then the announcement is still PUBLISHED
    And the failure is logged
    And no error reaches the operator

  # The failure policy of the ACL: notifying is best-effort. Publication has
  # already succeeded by the time the gateway is told; the log is the signal. The
  # adapter swallows the failure, so the service never sees one (the port contract).

## Feature: Read Announcements

  Scenario: [ANN-11] The list is paginated and newest first
    Given more announcements than one page holds
    When the list is requested
    Then one page of rows is returned, newest first
    And the total count, limit and offset are returned alongside the rows

  Scenario: [ANN-12] Equal creation times do not reshuffle the list
    Given two announcements created in the same instant
    When the list is requested twice
    Then the two announcements appear in the same order both times

  # Deterministic ordering: the id tiebreak is required, not decorative.

  Scenario: [ANN-13] Archived announcements are hidden from the default list
    Given an ARCHIVED announcement
    When the list is requested without a status filter
    Then the archived announcement is not among the rows

  Scenario: [ANN-14] Archived announcements are returned when asked for explicitly
    Given an ARCHIVED announcement
    When the list is requested filtered to ARCHIVED
    Then the archived announcement is among the rows

  Scenario: [ANN-15] Reading an archived announcement by id reads as gone
    Given an ARCHIVED announcement
    When it is requested by id
    Then the response is not found

  # The soft delete behaves like a delete on the read surface, without losing the row.

## Feature: Archive Announcement

  Scenario: [ANN-16] A published announcement is archived
    Given a PUBLISHED announcement
    When the operator archives it
    Then its status becomes ARCHIVED
    And it leaves every list and read surface
    And the row still exists

  Scenario: [ANN-17] Archiving an archived announcement is a no-op
    Given an ARCHIVED announcement
    When the operator archives it again
    Then nothing changes
    And no error is returned

  Scenario: [ANN-18] Archiving an unknown announcement is not found
    Given no announcement with the requested id
    When the operator archives it
    Then the response is not found
