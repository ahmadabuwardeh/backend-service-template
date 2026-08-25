import { BadRequestException } from '@nestjs/common';

import { AnnouncementController } from './announcement.controller';
import { AnnouncementService } from '../../application/services/announcement.service';
import { AnnouncementStatus } from '../../domain/enums/announcement-status.enum';
import { AnnouncementRecord } from '../../domain/ports/announcement-repository.port';
import {
  ANNOUNCEMENTS_DEFAULT_LIMIT,
  ListAnnouncementsRequestDto,
} from '../dto/request/list-announcements.request.dto';

const record = (overrides: Partial<AnnouncementRecord> = {}): AnnouncementRecord => ({
  id: 'a4c135d0-0000-4000-8000-000000000001',
  title: 'Scheduled Maintenance',
  slug: 'scheduled-maintenance',
  body: 'The service will be briefly unavailable.',
  status: AnnouncementStatus.DRAFT,
  startsAt: new Date('2026-03-01T00:00:00.000Z'),
  endsAt: null,
  publishedAt: null,
  createdByUserId: 'user-1',
  createdAt: new Date('2026-02-20T00:00:00.000Z'),
  updatedAt: new Date('2026-02-21T00:00:00.000Z'),
  ...overrides,
});

describe('AnnouncementController', () => {
  let service: jest.Mocked<
    Pick<AnnouncementService, 'create' | 'list' | 'getById' | 'publish' | 'archive'>
  >;
  let controller: AnnouncementController;

  beforeEach(() => {
    service = {
      create: jest.fn(),
      list: jest.fn(),
      getById: jest.fn(),
      publish: jest.fn(),
      archive: jest.fn(),
    };
    controller = new AnnouncementController(service as unknown as AnnouncementService);
  });

  describe('list', () => {
    it('list should return mapped rows with pagination fields when called', async () => {
      // Arrange
      service.list.mockResolvedValue({ rows: [record()], count: 42, limit: 20, offset: 0 });
      const query = new ListAnnouncementsRequestDto();

      // Act
      const response = await controller.list(query);

      // Assert — pagination fields survive the mapping, dates become ISO strings
      expect(response.count).toBe(42);
      expect(response.limit).toBe(ANNOUNCEMENTS_DEFAULT_LIMIT);
      expect(response.offset).toBe(0);
      expect(response.rows[0]).toEqual(
        expect.objectContaining({
          id: record().id,
          startsAt: '2026-03-01T00:00:00.000Z',
          endsAt: null,
        }),
      );
    });

    it('list should forward the status filter to the service when one is given', async () => {
      // Arrange
      service.list.mockResolvedValue({ rows: [], count: 0, limit: 20, offset: 0 });
      const query = new ListAnnouncementsRequestDto();
      query.status = AnnouncementStatus.PUBLISHED;

      // Act
      await controller.list(query);

      // Assert
      expect(service.list).toHaveBeenCalledWith(
        expect.objectContaining({ status: AnnouncementStatus.PUBLISHED }),
      );
    });
  });

  describe('getById', () => {
    it('getById should return the mapped announcement when it exists', async () => {
      // Arrange
      service.getById.mockResolvedValue(record());

      // Act
      const response = await controller.getById(record().id);

      // Assert
      expect(service.getById).toHaveBeenCalledWith(record().id);
      expect(response.title).toBe('Scheduled Maintenance');
    });
  });

  describe('create', () => {
    it('create should pass the acting user and null endsAt to the service when the header is set', async () => {
      // Arrange
      service.create.mockResolvedValue(record());

      // Act
      await controller.create(
        {
          title: 'Scheduled Maintenance',
          body: 'The service will be briefly unavailable.',
          startsAt: new Date('2026-03-01T00:00:00.000Z'),
        },
        'user-1',
      );

      // Assert
      expect(service.create).toHaveBeenCalledWith(
        expect.objectContaining({ createdByUserId: 'user-1', endsAt: null }),
      );
    });

    it('create should throw BadRequest when the user header is missing', async () => {
      // Act & Assert
      await expect(
        controller.create(
          {
            title: 'Scheduled Maintenance',
            body: 'body',
            startsAt: new Date('2026-03-01T00:00:00.000Z'),
          },
          undefined,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(service.create).not.toHaveBeenCalled();
    });
  });

  describe('publish', () => {
    it('publish should return the mapped published announcement when called', async () => {
      // Arrange
      const publishedAt = new Date('2026-03-02T12:00:00.000Z');
      service.publish.mockResolvedValue(
        record({ status: AnnouncementStatus.PUBLISHED, publishedAt }),
      );

      // Act
      const response = await controller.publish(record().id);

      // Assert
      expect(response.status).toBe(AnnouncementStatus.PUBLISHED);
      expect(response.publishedAt).toBe('2026-03-02T12:00:00.000Z');
    });
  });

  describe('archive', () => {
    it('archive should delegate to the service and return nothing when called', async () => {
      // Act
      const response = await controller.archive(record().id);

      // Assert
      expect(service.archive).toHaveBeenCalledWith(record().id);
      expect(response).toBeUndefined();
    });
  });
});
