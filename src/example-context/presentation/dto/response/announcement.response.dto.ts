import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { AnnouncementStatus } from '../../../domain/enums/announcement-status.enum';

export class AnnouncementResponseDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'Scheduled Maintenance Window' }) title: string;
  @ApiPropertyOptional({
    nullable: true,
    description: 'URL-safe slug derived from the title. Null when the title yields none.',
  })
  slug: string | null;
  @ApiProperty() body: string;
  @ApiProperty({ enum: AnnouncementStatus }) status: AnnouncementStatus;
  @ApiProperty({ description: 'Inclusive start of the visibility window (ISO 8601)' })
  startsAt: string;
  @ApiPropertyOptional({
    nullable: true,
    description: 'Exclusive end of the visibility window. Null for open-ended.',
  })
  endsAt: string | null;
  @ApiPropertyOptional({ nullable: true, description: 'Null while DRAFT.' })
  publishedAt: string | null;
  @ApiProperty({ description: 'Id of the creating user' }) createdByUserId: string;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
