// Layer boundary: infrastructure/ implements domain ports. It may import from
// domain/ (the contracts it fulfils) but NEVER from application/ or presentation/.
// ORM instances never leave this file — every public method returns plain records.

import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';

import { AnnouncementStatus } from '../../domain/enums/announcement-status.enum';
import {
  AnnouncementId,
  AnnouncementListResult,
  AnnouncementRecord,
  AnnouncementRepositoryPort,
  CreateAnnouncementRecord,
  ListAnnouncementsFilter,
} from '../../domain/ports/announcement-repository.port';
import { Announcement } from '../models/announcement.model';

@Injectable()
export class SequelizeAnnouncementRepository implements AnnouncementRepositoryPort {
  constructor(@InjectModel(Announcement) private readonly announcementModel: typeof Announcement) {}

  async findById(id: AnnouncementId): Promise<AnnouncementRecord | null> {
    const announcement = await this.announcementModel.findByPk(id);
    return announcement ? this.toRecord(announcement) : null;
  }

  async list(filter: ListAnnouncementsFilter): Promise<AnnouncementListResult> {
    const { rows, count } = await this.announcementModel.findAndCountAll({
      where: {
        // Omitted status → everything except ARCHIVED: the soft delete hides rows
        // from lists by default, and returns them only when asked for explicitly.
        status: filter.status ?? { [Op.ne]: AnnouncementStatus.ARCHIVED },
      },
      // The id tiebreak is required, not decorative: two rows created in the same
      // millisecond would otherwise order arbitrarily and the list could reshuffle
      // between page loads.
      order: [
        ['createdAt', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: filter.limit,
      offset: filter.offset,
    });

    return {
      rows: rows.map((row) => this.toRecord(row)),
      count,
      limit: filter.limit,
      offset: filter.offset,
    };
  }

  async create(record: CreateAnnouncementRecord): Promise<AnnouncementRecord> {
    const announcement = await this.announcementModel.create({
      title: record.title,
      slug: record.slug,
      body: record.body,
      startsAt: record.startsAt,
      endsAt: record.endsAt,
      createdByUserId: record.createdByUserId,
    });

    return this.toRecord(announcement);
  }

  async markPublished(id: AnnouncementId, publishedAt: Date): Promise<void> {
    await this.announcementModel.update(
      { status: AnnouncementStatus.PUBLISHED, publishedAt },
      { where: { id } },
    );
  }

  async archive(id: AnnouncementId): Promise<void> {
    // The soft delete is a status transition, not a row deletion — the paranoid
    // deletedAt column stays reserved for genuine removal, which this BC never does.
    await this.announcementModel.update({ status: AnnouncementStatus.ARCHIVED }, { where: { id } });
  }

  /** The one place an ORM instance becomes a domain record. */
  private toRecord(announcement: Announcement): AnnouncementRecord {
    return {
      id: announcement.id,
      title: announcement.title,
      slug: announcement.slug,
      body: announcement.body,
      status: announcement.status,
      startsAt: announcement.startsAt,
      endsAt: announcement.endsAt,
      publishedAt: announcement.publishedAt,
      createdByUserId: announcement.createdByUserId,
      createdAt: announcement.createdAt,
      updatedAt: announcement.updatedAt,
    };
  }
}
