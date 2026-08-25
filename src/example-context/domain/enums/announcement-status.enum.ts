/**
 * Valid transitions:
 *
 *   DRAFT ──publish──▶ PUBLISHED ──archive──▶ ARCHIVED
 *     └──────────────────archive──────────────────┘
 *
 * ARCHIVED is terminal — nothing leaves it. There is no hard delete: per the
 * soft-delete standing rule, an announcement is removed from every read surface by
 * entering ARCHIVED, never by deleting the row.
 */
export enum AnnouncementStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}
