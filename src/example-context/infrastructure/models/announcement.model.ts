// Layer boundary: infrastructure/models/ holds ORM definitions only. Model classes
// never cross into domain/ or application/ — the repository maps them to
// AnnouncementRecord before anything else sees them. No business logic here.

import {
  Column,
  CreatedAt,
  DataType,
  Default,
  DeletedAt,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';

import { AnnouncementStatus } from '../../domain/enums/announcement-status.enum';

@Table({ tableName: 'announcements', paranoid: true, underscored: true })
export class Announcement extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column({ type: DataType.STRING(150), allowNull: false })
  title: string;

  @Column({ type: DataType.STRING(160), allowNull: true })
  slug: string | null;

  @Column({ type: DataType.TEXT, allowNull: false })
  body: string;

  @Column({
    type: DataType.ENUM(...Object.values(AnnouncementStatus)),
    allowNull: false,
    defaultValue: AnnouncementStatus.DRAFT,
  })
  status: AnnouncementStatus;

  @Column({ type: DataType.DATE, allowNull: false })
  startsAt: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  endsAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  publishedAt: Date | null;

  @Column({ type: DataType.UUID, allowNull: false })
  createdByUserId: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @DeletedAt
  deletedAt: Date | null;
}
