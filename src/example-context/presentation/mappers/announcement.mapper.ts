// Layer boundary: presentation/mappers/ — the one place a domain record becomes a
// response DTO. Controllers call these; nothing else formats responses.

import {
  AnnouncementListResult,
  AnnouncementRecord,
} from '../../domain/ports/announcement-repository.port';
import { AnnouncementListResponseDto } from '../dto/response/announcement-list.response.dto';
import { AnnouncementResponseDto } from '../dto/response/announcement.response.dto';

export function toAnnouncementResponse(record: AnnouncementRecord): AnnouncementResponseDto {
  return {
    id: record.id,
    title: record.title,
    slug: record.slug,
    body: record.body,
    status: record.status,
    startsAt: record.startsAt.toISOString(),
    endsAt: record.endsAt ? record.endsAt.toISOString() : null,
    publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
    createdByUserId: record.createdByUserId,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toAnnouncementListResponse(
  result: AnnouncementListResult,
): AnnouncementListResponseDto {
  return {
    rows: result.rows.map(toAnnouncementResponse),
    count: result.count,
    limit: result.limit,
    offset: result.offset,
  };
}
