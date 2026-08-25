import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

import { AnnouncementStatus } from '../../../domain/enums/announcement-status.enum';

export const ANNOUNCEMENTS_DEFAULT_LIMIT = 20;
export const ANNOUNCEMENTS_MAX_LIMIT = 100;

/** Pagination on every list endpoint is a standing rule — no unbounded reads. */
export class ListAnnouncementsRequestDto {
  @ApiPropertyOptional({
    default: ANNOUNCEMENTS_DEFAULT_LIMIT,
    maximum: ANNOUNCEMENTS_MAX_LIMIT,
    description: 'Max number of announcements to return per page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ANNOUNCEMENTS_MAX_LIMIT)
  limit: number = ANNOUNCEMENTS_DEFAULT_LIMIT;

  @ApiPropertyOptional({ default: 0, description: 'Number of announcements to skip' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;

  @ApiPropertyOptional({
    enum: AnnouncementStatus,
    description: 'Omit to return DRAFT and PUBLISHED; set to narrow (ARCHIVED only when asked for)',
  })
  @IsOptional()
  @IsEnum(AnnouncementStatus)
  status?: AnnouncementStatus;
}
