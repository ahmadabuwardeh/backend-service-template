import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

import { AnnouncementService, CreateAnnouncementCommand } from './announcement.service';
import { AnnouncementStatus } from '../../domain/enums/announcement-status.enum';
import {
  AnnouncementRecord,
  AnnouncementRepositoryPort,
} from '../../domain/ports/announcement-repository.port';
import { NotificationGatewayPort } from '../../domain/ports/notification-gateway.port';

const record = (overrides: Partial<AnnouncementRecord> = {}): AnnouncementRecord => ({
  id: 'ann-1',
  title: 'Scheduled Maintenance',
  slug: 'scheduled-maintenance',
  body: 'The service will be briefly unavailable.',
  status: AnnouncementStatus.DRAFT,
  startsAt: new Date('2026-03-01T00:00:00.000Z'),
  endsAt: new Date('2026-03-08T00:00:00.000Z'),
  publishedAt: null,
  createdByUserId: 'user-1',
  createdAt: new Date('2026-02-20T00:00:00.000Z'),
  updatedAt: new Date('2026-02-20T00:00:00.000Z'),
  ...overrides,
});

const command = (
  overrides: Partial<CreateAnnouncementCommand> = {},
): CreateAnnouncementCommand => ({
  title: 'Scheduled Maintenance',
  body: 'The service will be briefly unavailable.',
  startsAt: new Date('2026-03-01T00:00:00.000Z'),
  endsAt: new Date('2026-03-08T00:00:00.000Z'),
  createdByUserId: 'user-1',
  ...overrides,
});

describe('AnnouncementService', () => {
  let repository: jest.Mocked<AnnouncementRepositoryPort>;
  let notificationGateway: jest.Mocked<NotificationGatewayPort>;
  let service: AnnouncementService;

  /** Inside the fixture window, so publish is allowed. */
  const NOW = new Date('2026-03-02T12:00:00.000Z');

  beforeEach(() => {
    repository = {
      findById: jest.fn(),
      list: jest.fn(),
      create: jest.fn(),
      markPublished: jest.fn(),
      archive: jest.fn(),
    };
    notificationGateway = { notifyPublished: jest.fn() };
    service = new AnnouncementService(repository, notificationGateway);
    jest.spyOn(service as any, 'now').mockReturnValue(NOW);
  });

  describe('create', () => {
    it('[ANN-01] create should persist the announcement with a derived slug when the command is valid', async () => {
      // Arrange
      repository.create.mockResolvedValue(record());

      // Act
      const created = await service.create(command());

      // Assert
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Scheduled Maintenance', slug: 'scheduled-maintenance' }),
      );
      expect(created).toEqual(record());
    });

    it('[ANN-02] create should persist a null slug when the title yields none', async () => {
      // Arrange
      repository.create.mockResolvedValue(record({ title: '!!!', slug: null }));

      // Act
      await service.create(command({ title: '!!!' }));

      // Assert
      expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ slug: null }));
    });

    it('[ANN-03] create should throw BadRequest when the window ends before it starts', async () => {
      // Arrange
      const inverted = command({
        startsAt: new Date('2026-03-08T00:00:00.000Z'),
        endsAt: new Date('2026-03-01T00:00:00.000Z'),
      });

      // Act & Assert — the VO's plain Error is translated at this layer
      await expect(service.create(inverted)).rejects.toThrow(BadRequestException);
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('list should return the repository page unchanged when called', async () => {
      // Arrange
      const page = { rows: [record()], count: 1, limit: 20, offset: 0 };
      repository.list.mockResolvedValue(page);

      // Act
      const result = await service.list({ limit: 20, offset: 0 });

      // Assert
      expect(result).toEqual(page);
      expect(repository.list).toHaveBeenCalledWith({ limit: 20, offset: 0 });
    });
  });

  describe('getById', () => {
    it('getById should return the announcement when it exists', async () => {
      // Arrange
      repository.findById.mockResolvedValue(record());

      // Act & Assert
      await expect(service.getById('ann-1')).resolves.toEqual(record());
    });

    it('getById should throw NotFound when the id does not exist', async () => {
      // Arrange
      repository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getById('missing')).rejects.toThrow(NotFoundException);
    });

    it('[ANN-15] getById should throw NotFound when the announcement is archived', async () => {
      // Arrange — the soft delete behaves like a delete on the read surface
      repository.findById.mockResolvedValue(record({ status: AnnouncementStatus.ARCHIVED }));

      // Act & Assert
      await expect(service.getById('ann-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('publish', () => {
    it('[ANN-05] publish should mark the draft published and notify the gateway when the window is open', async () => {
      // Arrange
      repository.findById.mockResolvedValue(record());

      // Act
      const published = await service.publish('ann-1');

      // Assert
      expect(repository.markPublished).toHaveBeenCalledWith('ann-1', NOW);
      expect(notificationGateway.notifyPublished).toHaveBeenCalledWith({
        announcementId: 'ann-1',
        title: 'Scheduled Maintenance',
        publishedAt: NOW,
      });
      expect(published.status).toBe(AnnouncementStatus.PUBLISHED);
      expect(published.publishedAt).toEqual(NOW);
    });

    it('[ANN-06] publish should return the announcement unchanged when it is already published', async () => {
      // Arrange — idempotency: a client retry after a lost response must not error
      const alreadyPublished = record({
        status: AnnouncementStatus.PUBLISHED,
        publishedAt: new Date('2026-03-01T09:00:00.000Z'),
      });
      repository.findById.mockResolvedValue(alreadyPublished);

      // Act
      const result = await service.publish('ann-1');

      // Assert
      expect(result).toEqual(alreadyPublished);
      expect(repository.markPublished).not.toHaveBeenCalled();
      expect(notificationGateway.notifyPublished).not.toHaveBeenCalled();
    });

    it('publish should throw NotFound when the id does not exist', async () => {
      // Arrange
      repository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(service.publish('missing')).rejects.toThrow(NotFoundException);
    });

    it('[ANN-07] publish should throw Conflict when the announcement is archived', async () => {
      // Arrange — ARCHIVED is terminal
      repository.findById.mockResolvedValue(record({ status: AnnouncementStatus.ARCHIVED }));

      // Act & Assert
      await expect(service.publish('ann-1')).rejects.toThrow(ConflictException);
      expect(repository.markPublished).not.toHaveBeenCalled();
    });

    it('[ANN-08] publish should throw BadRequest when the visibility window has already ended', async () => {
      // Arrange — nothing left to publish for
      repository.findById.mockResolvedValue(
        record({
          startsAt: new Date('2026-01-01T00:00:00.000Z'),
          endsAt: new Date('2026-01-08T00:00:00.000Z'),
        }),
      );

      // Act & Assert
      await expect(service.publish('ann-1')).rejects.toThrow(BadRequestException);
      expect(repository.markPublished).not.toHaveBeenCalled();
      expect(notificationGateway.notifyPublished).not.toHaveBeenCalled();
    });

    it('[ANN-09] publish should publish an open-ended draft whose start is in the past', async () => {
      // Arrange
      repository.findById.mockResolvedValue(
        record({ startsAt: new Date('2026-01-01T00:00:00.000Z'), endsAt: null }),
      );

      // Act
      const published = await service.publish('ann-1');

      // Assert
      expect(published.status).toBe(AnnouncementStatus.PUBLISHED);
    });
  });

  describe('archive', () => {
    it('[ANN-16] archive should archive the announcement when it exists', async () => {
      // Arrange
      repository.findById.mockResolvedValue(record());

      // Act
      await service.archive('ann-1');

      // Assert
      expect(repository.archive).toHaveBeenCalledWith('ann-1');
    });

    it('[ANN-17] archive should do nothing when the announcement is already archived', async () => {
      // Arrange — idempotent, same as publish
      repository.findById.mockResolvedValue(record({ status: AnnouncementStatus.ARCHIVED }));

      // Act
      await service.archive('ann-1');

      // Assert
      expect(repository.archive).not.toHaveBeenCalled();
    });

    it('[ANN-18] archive should throw NotFound when the id does not exist', async () => {
      // Arrange
      repository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(service.archive('missing')).rejects.toThrow(NotFoundException);
    });
  });
});
