# Example Context (Announcements) — BDD Scenarios

> Signed off: Ahmad Abuwardeh, 2026-12-13, sha:53fd00f85d2c

These scenarios are the human-reviewed quality gate: the service's spec files assert
exactly these behaviours, including every failure path. A branch in
`announcement.service.ts` with no scenario here is unspecified; a scenario here with
no matching test is unimplemented.

---

## Feature: Create Announcement

  Scenario: An operator creates a draft announcement
    Given an operator with a title, a body and a visibility window
    When they create the announcement
    Then it is stored with status DRAFT
    And its slug is derived from the title
    And publishedAt is not set

  Scenario: A title with nothing slug-worthy yields no slug
    Given a title consisting only of punctuation
    When the announcement is created
    Then the stored slug is null

  # Null means "no slug", never an empty string — an empty string would silently
  # produce broken URLs downstream.

  Scenario: A window that ends before it starts is rejected
    Given a visibility window whose end precedes its start
    When the operator tries to create the announcement
    Then the request is rejected as invalid
    And nothing is stored

  Scenario: An open-ended announcement needs no end date
    Given a visibility window with a start and no end
    When the announcement is created
    Then it is stored with no end date
    And it will remain visible indefinitely once published

  # covered-by: publication-window.vo.spec ("of should build an open-ended window when endsAt is null") + announcement.service.spec open-ended publish case

## Feature: Publish Announcement

  Scenario: A draft inside its window is published
    Given a DRAFT announcement whose window covers the current time
    When the operator publishes it
    Then its status becomes PUBLISHED
    And publishedAt is stamped with the publication time
    And the notification gateway is told about the publication

  Scenario: Publishing an already-published announcement changes nothing
    Given a PUBLISHED announcement
    When the operator publishes it again
    Then the announcement is returned unchanged
    And it is not re-marked
    And the notification gateway is not told a second time

  # Idempotency: a client retry after a lost response must not error and must not
  # double-notify.

  Scenario: An archived announcement cannot be published
    Given an ARCHIVED announcement
    When the operator tries to publish it
    Then the request is rejected as a conflict
    And the announcement stays ARCHIVED

  Scenario: An announcement whose window has passed cannot be published
    Given a DRAFT announcement whose window ended yesterday
    When the operator tries to publish it
    Then the request is rejected as invalid
    And the notification gateway is not told anything

  # covered-by: announcement.service.spec ("publish should throw BadRequest when the visibility window has already ended")

  Scenario: A draft with an open-ended window publishes long after its start
    Given a DRAFT announcement whose window started last year and has no end
    When the operator publishes it
    Then its status becomes PUBLISHED

  Scenario: A gateway outage does not fail the publication
    Given the notification gateway is unreachable
    When the operator publishes a draft inside its window
    Then the announcement is still PUBLISHED
    And the failure is logged
    And no error reaches the operator

  # The failure policy of the ACL: notifying is best-effort. Publication has
  # already succeeded by the time the gateway is told; the log is the signal.
  # covered-by: http-notification-gateway.adapter.spec (swallows non-2xx and network failures) — the service never sees a gateway error, per the port contract

## Feature: Read Announcements

  Scenario: The list is paginated and newest first
    Given more announcements than one page holds
    When the list is requested
    Then one page of rows is returned, newest first
    And the total count, limit and offset are returned alongside the rows

  Scenario: Equal creation times do not reshuffle the list
    Given two announcements created in the same instant
    When the list is requested twice
    Then the two announcements appear in the same order both times

  # Deterministic ordering: the id tiebreak is required, not decorative.
  # covered-by: sequelize-announcement.repository.spec ("list should order newest first with an id tiebreak")

  Scenario: Archived announcements are hidden from the default list
    Given an ARCHIVED announcement
    When the list is requested without a status filter
    Then the archived announcement is not among the rows

  Scenario: Archived announcements are returned when asked for explicitly
    Given an ARCHIVED announcement
    When the list is requested filtered to ARCHIVED
    Then the archived announcement is among the rows

  Scenario: Reading an archived announcement by id reads as gone
    Given an ARCHIVED announcement
    When it is requested by id
    Then the response is not found

  # The soft delete behaves like a delete on the read surface, without losing the row.

## Feature: Archive Announcement

  Scenario: A published announcement is archived
    Given a PUBLISHED announcement
    When the operator archives it
    Then its status becomes ARCHIVED
    And it leaves every list and read surface
    And the row still exists

  Scenario: Archiving an archived announcement is a no-op
    Given an ARCHIVED announcement
    When the operator archives it again
    Then nothing changes
    And no error is returned

  Scenario: Archiving an unknown announcement is not found
    Given no announcement with the requested id
    When the operator archives it
    Then the response is not found
