import { toAnnouncementListResponse, toAnnouncementResponse } from './announcement.mapper';
import { AnnouncementStatus } from '../../domain/enums/announcement-status.enum';
import { AnnouncementRecord } from '../../domain/ports/announcement-repository.port';

const record = (overrides: Partial<AnnouncementRecord> = {}): AnnouncementRecord => ({
  id: 'ann-1',
  title: 'Scheduled Maintenance',
  slug: 'scheduled-maintenance',
  body: 'The service will be briefly unavailable.',
  status: AnnouncementStatus.PUBLISHED,
  startsAt: new Date('2026-03-01T00:00:00.000Z'),
  endsAt: new Date('2026-03-08T00:00:00.000Z'),
  publishedAt: new Date('2026-03-02T12:00:00.000Z'),
  createdByUserId: 'user-1',
  createdAt: new Date('2026-02-20T00:00:00.000Z'),
  updatedAt: new Date('2026-02-21T00:00:00.000Z'),
  ...overrides,
});

describe('announcement.mapper', () => {
  it('toAnnouncementResponse should serialise every date to an ISO string when all are set', () => {
    // Act
    const response = toAnnouncementResponse(record());

    // Assert
    expect(response.startsAt).toBe('2026-03-01T00:00:00.000Z');
    expect(response.endsAt).toBe('2026-03-08T00:00:00.000Z');
    expect(response.publishedAt).toBe('2026-03-02T12:00:00.000Z');
    expect(response.createdAt).toBe('2026-02-20T00:00:00.000Z');
  });

  it('toAnnouncementResponse should keep null endsAt and publishedAt when they are null', () => {
    // Act
    const response = toAnnouncementResponse(record({ endsAt: null, publishedAt: null }));

    // Assert — null means open-ended / unpublished, never an epoch date
    expect(response.endsAt).toBeNull();
    expect(response.publishedAt).toBeNull();
  });

  it('toAnnouncementListResponse should map every row and carry the pagination fields', () => {
    // Act
    const response = toAnnouncementListResponse({
      rows: [record(), record({ id: 'ann-2' })],
      count: 9,
      limit: 2,
      offset: 4,
    });

    // Assert
    expect(response.rows).toHaveLength(2);
    expect(response.rows[1].id).toBe('ann-2');
    expect(response).toEqual(expect.objectContaining({ count: 9, limit: 2, offset: 4 }));
  });
});
