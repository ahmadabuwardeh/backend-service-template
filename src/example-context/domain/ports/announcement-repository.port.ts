// Layer boundary: domain/ports/ holds INTERFACES ONLY — the BC's outbound contracts.
// Nothing here may import from application/, infrastructure/ or presentation/.
// The adapter that implements this port lives in infrastructure/; application
// services depend on this interface and are handed the adapter by the module file.

import { AnnouncementStatus } from '../enums/announcement-status.enum';

// Plain wrappers with no behaviour stay `type` aliases — see SKILL.md § VO Discipline.
export type AnnouncementId = string;
export type UserId = string;

/**
 * The aggregate as the domain speaks it. A plain record: no ORM instance ever
 * crosses this port in either direction.
 */
export interface AnnouncementRecord {
  id: AnnouncementId;
  title: string;
  /** Derived from the title at create time. Null when the title yields no slug. */
  slug: string | null;
  body: string;
  status: AnnouncementStatus;
  /** Inclusive start of the visibility window. */
  startsAt: Date;
  /** Exclusive end of the visibility window. Null for an open-ended announcement. */
  endsAt: Date | null;
  /** Set once, at the moment of publication. Null while DRAFT. */
  publishedAt: Date | null;
  createdByUserId: UserId;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAnnouncementRecord {
  title: string;
  slug: string | null;
  body: string;
  startsAt: Date;
  endsAt: Date | null;
  createdByUserId: UserId;
}

export interface ListAnnouncementsFilter {
  /** Omitted → DRAFT and PUBLISHED. ARCHIVED rows are only returned when asked for. */
  status?: AnnouncementStatus;
  limit: number;
  offset: number;
}

export interface AnnouncementListResult {
  rows: AnnouncementRecord[];
  /** Total matching rows, not the page size — what the frontend pages against. */
  count: number;
  limit: number;
  offset: number;
}

export const ANNOUNCEMENT_REPOSITORY_PORT = Symbol('ANNOUNCEMENT_REPOSITORY_PORT');

export interface AnnouncementRepositoryPort {
  /** Null when the id does not exist. ARCHIVED rows ARE returned — the service decides what archived means per operation. */
  findById(id: AnnouncementId): Promise<AnnouncementRecord | null>;

  /** Ordered newest first, tiebroken on id so equal timestamps never reshuffle between reads. */
  list(filter: ListAnnouncementsFilter): Promise<AnnouncementListResult>;

  create(record: CreateAnnouncementRecord): Promise<AnnouncementRecord>;

  /** Sets PUBLISHED and stamps `publishedAt`. */
  markPublished(id: AnnouncementId, publishedAt: Date): Promise<void>;

  /** Sets ARCHIVED — the soft delete. The row is never removed. */
  archive(id: AnnouncementId): Promise<void>;
}
