import { ApiProperty } from '@nestjs/swagger';

import { AnnouncementResponseDto } from './announcement.response.dto';

/** The standard list shape: one page of rows plus everything needed to page further. */
export class AnnouncementListResponseDto {
  @ApiProperty({ type: [AnnouncementResponseDto] }) rows: AnnouncementResponseDto[];
  @ApiProperty({ description: 'Total matching rows, not the page size' }) count: number;
  @ApiProperty() limit: number;
  @ApiProperty() offset: number;
}
