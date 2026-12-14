import { Op } from 'sequelize';

import { SequelizeAnnouncementRepository } from './sequelize-announcement.repository';
import { AnnouncementStatus } from '../../domain/enums/announcement-status.enum';

/** A plain object shaped like a hydrated model instance — the mapper only reads fields. */
const modelInstance = (overrides: Record<string, unknown> = {}) => ({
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

describe('SequelizeAnnouncementRepository', () => {
  let model: {
    findByPk: jest.Mock;
    findAndCountAll: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  let repository: SequelizeAnnouncementRepository;

  beforeEach(() => {
    model = {
      findByPk: jest.fn(),
      findAndCountAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };
    repository = new SequelizeAnnouncementRepository(model as never);
  });

  describe('findById', () => {
    it('findById should map the model instance to a record when the row exists', async () => {
      // Arrange
      model.findByPk.mockResolvedValue(modelInstance());

      // Act
      const record = await repository.findById('ann-1');

      // Assert
      expect(model.findByPk).toHaveBeenCalledWith('ann-1');
      expect(record).toEqual(
        expect.objectContaining({ id: 'ann-1', status: AnnouncementStatus.DRAFT }),
      );
    });

    it('findById should return null when the row does not exist', async () => {
      // Arrange
      model.findByPk.mockResolvedValue(null);

      // Act & Assert
      await expect(repository.findById('missing')).resolves.toBeNull();
    });
  });

  describe('list', () => {
    it('[ANN-13] list should exclude archived rows when no status filter is given', async () => {
      // Arrange
      model.findAndCountAll.mockResolvedValue({ rows: [modelInstance()], count: 1 });

      // Act
      await repository.list({ limit: 20, offset: 0 });

      // Assert
      expect(model.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: { [Op.ne]: AnnouncementStatus.ARCHIVED } },
        }),
      );
    });

    it('[ANN-14] list should filter by the requested status when one is given', async () => {
      // Arrange
      model.findAndCountAll.mockResolvedValue({ rows: [], count: 0 });

      // Act
      await repository.list({ status: AnnouncementStatus.PUBLISHED, limit: 20, offset: 0 });

      // Assert
      expect(model.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: AnnouncementStatus.PUBLISHED } }),
      );
    });

    it('[ANN-11][ANN-12] list should order newest first with an id tiebreak', async () => {
      // Arrange — without the tiebreak, equal timestamps reshuffle between reads
      model.findAndCountAll.mockResolvedValue({ rows: [], count: 0 });

      // Act
      await repository.list({ limit: 20, offset: 0 });

      // Assert
      expect(model.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          order: [
            ['createdAt', 'DESC'],
            ['id', 'DESC'],
          ],
        }),
      );
    });

    it('[ANN-11] list should pass limit and offset through and echo them on the result', async () => {
      // Arrange
      model.findAndCountAll.mockResolvedValue({ rows: [modelInstance()], count: 7 });

      // Act
      const result = await repository.list({ limit: 5, offset: 10 });

      // Assert
      expect(model.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 5, offset: 10 }),
      );
      expect(result).toEqual(expect.objectContaining({ count: 7, limit: 5, offset: 10 }));
      expect(result.rows).toHaveLength(1);
    });
  });

  describe('create', () => {
    it('create should insert the record and return the mapped row', async () => {
      // Arrange
      model.create.mockResolvedValue(modelInstance());

      // Act
      const record = await repository.create({
        title: 'Scheduled Maintenance',
        slug: 'scheduled-maintenance',
        body: 'The service will be briefly unavailable.',
        startsAt: new Date('2026-03-01T00:00:00.000Z'),
        endsAt: new Date('2026-03-08T00:00:00.000Z'),
        createdByUserId: 'user-1',
      });

      // Assert
      expect(model.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Scheduled Maintenance', createdByUserId: 'user-1' }),
      );
      expect(record.id).toBe('ann-1');
    });
  });

  describe('markPublished', () => {
    it('[ANN-05] markPublished should set PUBLISHED and stamp publishedAt on the targeted row', async () => {
      // Arrange
      const publishedAt = new Date('2026-03-02T12:00:00.000Z');

      // Act
      await repository.markPublished('ann-1', publishedAt);

      // Assert
      expect(model.update).toHaveBeenCalledWith(
        { status: AnnouncementStatus.PUBLISHED, publishedAt },
        { where: { id: 'ann-1' } },
      );
    });
  });

  describe('archive', () => {
    it('[ANN-16] archive should set ARCHIVED without deleting the row', async () => {
      // Act
      await repository.archive('ann-1');

      // Assert — a status transition, never a destroy
      expect(model.update).toHaveBeenCalledWith(
        { status: AnnouncementStatus.ARCHIVED },
        { where: { id: 'ann-1' } },
      );
    });
  });
});
