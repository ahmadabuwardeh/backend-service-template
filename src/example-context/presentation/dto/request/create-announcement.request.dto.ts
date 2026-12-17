// Layer boundary: presentation/dto/request/ — every request payload is a
// class-validator DTO. Validation failures become 400s in the global ValidationPipe
// before any service code runs.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

import { IsInstant } from '../../../../shared/validation/is-instant.decorator';

export class CreateAnnouncementRequestDto {
  @ApiProperty({ maxLength: 150, example: 'Scheduled Maintenance Window' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title: string;

  @ApiProperty({ example: 'The service will be briefly unavailable on Saturday.' })
  @IsString()
  @IsNotEmpty()
  body: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-03-01T09:00:00Z',
    description:
      'Inclusive start of the visibility window: an RFC 3339 date-time with an offset (Z or ±hh:mm)',
  })
  @IsInstant()
  startsAt: Date;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-03-08T09:00:00Z',
    description:
      'Exclusive end of the visibility window, in the same form. Omit for an open-ended announcement. Must be after startsAt.',
  })
  @IsOptional()
  @IsInstant()
  endsAt?: Date;
}
