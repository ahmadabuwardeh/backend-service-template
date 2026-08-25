// Layer boundary: application/ depends on domain ports and domain objects ONLY.
// It never imports a concrete adapter, an ORM model, or anything from
// presentation/ — wiring a port to its adapter is the module file's job.

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AnnouncementStatus } from '../../domain/enums/announcement-status.enum';
import {
  ANNOUNCEMENT_REPOSITORY_PORT,
  AnnouncementId,
  AnnouncementListResult,
  AnnouncementRecord,
  AnnouncementRepositoryPort,
  ListAnnouncementsFilter,
  UserId,
} from '../../domain/ports/announcement-repository.port';
import {
  NOTIFICATION_GATEWAY_PORT,
  NotificationGatewayPort,
} from '../../domain/ports/notification-gateway.port';
import { toSlug } from '../../domain/utils/slug.util';
import { PublicationWindow } from '../../domain/value-objects/publication-window.vo';

export interface CreateAnnouncementCommand {
  title: string;
  body: string;
  startsAt: Date;
  endsAt: Date | null;
  createdByUserId: UserId;
}

/**
 * Business logic and orchestration for the Announcement aggregate. Controllers call
 * this; this calls ports. Domain invariants live in the VO and are translated to
 * HTTP exceptions here — the domain itself throws plain Errors.
 */
@Injectable()
export class AnnouncementService {
  constructor(
    @Inject(ANNOUNCEMENT_REPOSITORY_PORT)
    private readonly repository: AnnouncementRepositoryPort,
    @Inject(NOTIFICATION_GATEWAY_PORT)
    private readonly notificationGateway: NotificationGatewayPort,
  ) {}

  async create(command: CreateAnnouncementCommand): Promise<AnnouncementRecord> {
    // The VO throws a plain Error on an inverted window; at this layer that is a bad
    // request, so it is translated rather than allowed to surface as a 500.
    try {
      PublicationWindow.of(command.startsAt, command.endsAt);
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }

    return this.repository.create({
      title: command.title,
      slug: toSlug(command.title),
      body: command.body,
      startsAt: command.startsAt,
      endsAt: command.endsAt,
      createdByUserId: command.createdByUserId,
    });
  }

  async list(filter: ListAnnouncementsFilter): Promise<AnnouncementListResult> {
    return this.repository.list(filter);
  }

  async getById(id: AnnouncementId): Promise<AnnouncementRecord> {
    const announcement = await this.repository.findById(id);

    if (!announcement || announcement.status === AnnouncementStatus.ARCHIVED) {
      // ARCHIVED reads as gone on the read surface — the soft delete behaves like a
      // delete to callers, without losing the row.
      throw new NotFoundException(`Announcement ${id} not found`);
    }

    return announcement;
  }

  /**
   * DRAFT → PUBLISHED. Idempotent: publishing an already-published announcement
   * returns it unchanged rather than failing, so a client retry after a lost
   * response cannot error.
   */
  async publish(id: AnnouncementId): Promise<AnnouncementRecord> {
    const announcement = await this.repository.findById(id);

    if (!announcement) {
      throw new NotFoundException(`Announcement ${id} not found`);
    }

    if (announcement.status === AnnouncementStatus.PUBLISHED) {
      return announcement;
    }

    if (announcement.status === AnnouncementStatus.ARCHIVED) {
      // ARCHIVED is terminal. 409, not 400: the request is well-formed — it is the
      // aggregate's state that forbids it.
      throw new ConflictException(`Announcement ${id} is archived and cannot be published`);
    }

    const now = this.now();
    const window = PublicationWindow.of(announcement.startsAt, announcement.endsAt);

    if (window.hasEndedBy(now)) {
      throw new BadRequestException(
        `Announcement ${id} cannot be published — its visibility window has already ended`,
      );
    }

    await this.repository.markPublished(id, now);

    // Best-effort by the port's contract: the adapter logs and swallows transport
    // failures, so no try/catch here — publication has already succeeded.
    await this.notificationGateway.notifyPublished({
      announcementId: id,
      title: announcement.title,
      publishedAt: now,
    });

    return { ...announcement, status: AnnouncementStatus.PUBLISHED, publishedAt: now };
  }

  /** Any status → ARCHIVED. The soft delete: the row survives, every read surface hides it. */
  async archive(id: AnnouncementId): Promise<void> {
    const announcement = await this.repository.findById(id);

    if (!announcement) {
      throw new NotFoundException(`Announcement ${id} not found`);
    }

    if (announcement.status === AnnouncementStatus.ARCHIVED) {
      // Already archived — idempotent, same as publish.
      return;
    }

    await this.repository.archive(id);
  }

  /**
   * The BC's single clock read, so tests override one method rather than the global
   * Date.
   */
  private now(): Date {
    return new Date();
  }
}
