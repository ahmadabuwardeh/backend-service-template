/**
 * E2E smoke for the reference BC — the layer unit specs cannot see.
 *
 * Unit tests call controller methods directly, so the global ValidationPipe, the
 * URI versioning, `forbidNonWhitelisted`, `@Type(() => …)` transforms and
 * `ParseUUIDPipe` are asserted nowhere else. This spec boots a real Nest HTTP app
 * (ports mocked, no database, no network) and hits each endpoint through the same
 * pipeline production requests traverse.
 *
 * Copy this shape for every new BC: one boot, one smoke case per endpoint, plus
 * the pipeline rejections a client can actually trigger.
 */
import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';

import { AnnouncementService } from 'src/example-context/application/services/announcement.service';
import { AnnouncementStatus } from 'src/example-context/domain/enums/announcement-status.enum';
import {
  ANNOUNCEMENT_REPOSITORY_PORT,
  AnnouncementRecord,
  AnnouncementRepositoryPort,
} from 'src/example-context/domain/ports/announcement-repository.port';
import {
  NOTIFICATION_GATEWAY_PORT,
  NotificationGatewayPort,
} from 'src/example-context/domain/ports/notification-gateway.port';
import { AnnouncementController } from 'src/example-context/presentation/tenant/announcement.controller';

const ANN_ID = '0d9f7c1e-0000-4000-8000-000000000001';

const record = (overrides: Partial<AnnouncementRecord> = {}): AnnouncementRecord => ({
  id: ANN_ID,
  title: 'Scheduled Maintenance',
  slug: 'scheduled-maintenance',
  body: 'The service will be briefly unavailable.',
  status: AnnouncementStatus.DRAFT,
  startsAt: new Date('2026-03-01T00:00:00.000Z'),
  endsAt: null,
  publishedAt: null,
  createdByUserId: 'user-1',
  createdAt: new Date('2026-02-20T00:00:00.000Z'),
  updatedAt: new Date('2026-02-20T00:00:00.000Z'),
  ...overrides,
});

describe('Announcements API (e2e smoke)', () => {
  let app: INestApplication<App>;
  let repository: jest.Mocked<AnnouncementRepositoryPort>;
  let gateway: jest.Mocked<NotificationGatewayPort>;

  beforeAll(async () => {
    repository = {
      findById: jest.fn(),
      list: jest.fn(),
      create: jest.fn(),
      markPublished: jest.fn(),
      archive: jest.fn(),
    };
    gateway = { notifyPublished: jest.fn().mockResolvedValue(undefined) };

    const moduleRef = await Test.createTestingModule({
      controllers: [AnnouncementController],
      providers: [
        AnnouncementService,
        { provide: ANNOUNCEMENT_REPOSITORY_PORT, useValue: repository },
        { provide: NOTIFICATION_GATEWAY_PORT, useValue: gateway },
      ],
    }).compile();

    app = moduleRef.createNestApplication();

    // Mirror src/main.ts exactly — the point of this spec is the real pipeline.
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /v1/announcements', () => {
    it('[ANN-11] should return one page with pagination fields and apply the default limit', async () => {
      // Arrange
      repository.list.mockResolvedValue({ rows: [record()], count: 1, limit: 20, offset: 0 });

      // Act
      const response = await request(app.getHttpServer()).get('/v1/announcements').expect(200);

      // Assert — @Type(() => Number) defaults applied by the real pipe
      expect(repository.list).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 20, offset: 0 }),
      );
      expect(response.body).toEqual(expect.objectContaining({ count: 1, limit: 20, offset: 0 }));
      expect(response.body.rows[0].startsAt).toBe('2026-03-01T00:00:00.000Z');
    });

    it('should reject a limit above the maximum with 400', async () => {
      // Act & Assert
      await request(app.getHttpServer()).get('/v1/announcements?limit=999').expect(400);
      expect(repository.list).not.toHaveBeenCalled();
    });

    it('should reject an unknown query parameter with 400', async () => {
      // Act & Assert — forbidNonWhitelisted is on, so typos fail loudly
      await request(app.getHttpServer()).get('/v1/announcements?bogus=1').expect(400);
    });
  });

  describe('GET /v1/announcements/:id', () => {
    it('should reject a non-UUID id with 400', async () => {
      // Act & Assert — ParseUUIDPipe runs before any service code
      await request(app.getHttpServer()).get('/v1/announcements/not-a-uuid').expect(400);
      expect(repository.findById).not.toHaveBeenCalled();
    });

    it('should return 404 for an unknown id', async () => {
      // Arrange
      repository.findById.mockResolvedValue(null);

      // Act & Assert
      await request(app.getHttpServer()).get(`/v1/announcements/${ANN_ID}`).expect(404);
    });
  });

  describe('POST /v1/announcements', () => {
    const validBody = {
      title: 'Scheduled Maintenance',
      body: 'The service will be briefly unavailable.',
      startsAt: '2026-03-01T00:00:00.000Z',
    };

    const postWindow = (window: Record<string, unknown>): request.Test =>
      request(app.getHttpServer())
        .post('/v1/announcements')
        .set('x-user-id', 'user-1')
        .send({ ...validBody, ...window });

    it('[ANN-01] should create a draft and return 201 when the payload is valid', async () => {
      // Arrange
      repository.create.mockResolvedValue(record());

      // Act
      const response = await request(app.getHttpServer())
        .post('/v1/announcements')
        .set('x-user-id', 'user-1')
        .send(validBody)
        .expect(201);

      // Assert — the ISO string became a real Date before reaching the service
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          startsAt: new Date('2026-03-01T00:00:00.000Z'),
          createdByUserId: 'user-1',
        }),
      );
      expect(response.body.slug).toBe('scheduled-maintenance');
    });

    it('should reject an unknown body key with 400', async () => {
      // Act & Assert
      await request(app.getHttpServer())
        .post('/v1/announcements')
        .set('x-user-id', 'user-1')
        .send({ ...validBody, surprise: true })
        .expect(400);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('should reject a missing user header with 400', async () => {
      // Act & Assert
      await request(app.getHttpServer()).post('/v1/announcements').send(validBody).expect(400);
    });

    it('[ANN-03] should reject a window that ends before it starts with 400', async () => {
      // Act & Assert
      await request(app.getHttpServer())
        .post('/v1/announcements')
        .set('x-user-id', 'user-1')
        .send({ ...validBody, endsAt: '2026-02-01T00:00:00.000Z' })
        .expect(400);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('[ANN-19] should store a start given with an offset as the instant it names', async () => {
      // Arrange
      repository.create.mockResolvedValue(record());

      // Act
      await postWindow({ startsAt: '2026-03-01T12:00:00+03:00' }).expect(201);

      // Assert
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ startsAt: new Date('2026-03-01T09:00:00.000Z') }),
      );
    });

    it('[ANN-20] should reject a start without a time-zone offset with 400', async () => {
      // Act
      const response = await postWindow({ startsAt: '2026-03-01T09:00:00' }).expect(400);

      // Assert — the message shows the caller the form that is accepted
      expect(response.body.message).toEqual([
        'startsAt must be an RFC 3339 date-time with an offset, such as 2026-03-01T09:00:00Z',
      ]);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('[ANN-20] should reject a start that is a date with no time with 400', async () => {
      // Act & Assert
      await postWindow({ startsAt: '2026-03-01' }).expect(400);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('[ANN-20] should reject a start written as 12/17/2026 09:00 with 400', async () => {
      // Act & Assert
      await postWindow({ startsAt: '12/17/2026 09:00' }).expect(400);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('[ANN-20] should reject a start sent as a number with 400', async () => {
      // Act & Assert
      await postWindow({ startsAt: 1772355600000 }).expect(400);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('[ANN-20] should reject an end without a time-zone offset with 400', async () => {
      // Act & Assert
      await postWindow({ endsAt: '2026-03-08T09:00:00' }).expect(400);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('[ANN-21] should reject a start on 30 February with 400', async () => {
      // Act & Assert
      await postWindow({ startsAt: '2026-02-30T09:00:00Z' }).expect(400);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('[ANN-04] should create an open-ended draft when endsAt is null', async () => {
      // Arrange
      repository.create.mockResolvedValue(record());

      // Act
      await postWindow({ endsAt: null }).expect(201);

      // Assert
      expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ endsAt: null }));
    });
  });

  describe('POST /v1/announcements/:id/publish', () => {
    it('[ANN-07] should return 409 when the announcement is archived', async () => {
      // Arrange
      repository.findById.mockResolvedValue(record({ status: AnnouncementStatus.ARCHIVED }));

      // Act & Assert
      await request(app.getHttpServer()).post(`/v1/announcements/${ANN_ID}/publish`).expect(409);
      expect(gateway.notifyPublished).not.toHaveBeenCalled();
    });

    it('[ANN-05] should publish an open-window draft and return 200', async () => {
      // Arrange
      repository.findById.mockResolvedValue(record());

      // Act
      const response = await request(app.getHttpServer())
        .post(`/v1/announcements/${ANN_ID}/publish`)
        .expect(200);

      // Assert
      expect(response.body.status).toBe(AnnouncementStatus.PUBLISHED);
      expect(gateway.notifyPublished).toHaveBeenCalledTimes(1);
    });
  });

  describe('DELETE /v1/announcements/:id', () => {
    it('[ANN-16] should archive and return 204 with an empty body', async () => {
      // Arrange
      repository.findById.mockResolvedValue(record());

      // Act
      const response = await request(app.getHttpServer())
        .delete(`/v1/announcements/${ANN_ID}`)
        .expect(204);

      // Assert
      expect(response.body).toEqual({});
      expect(repository.archive).toHaveBeenCalledWith(ANN_ID);
    });
  });
});
