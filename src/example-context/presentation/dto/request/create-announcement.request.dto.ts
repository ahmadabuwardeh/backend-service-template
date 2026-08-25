// Layer boundary: presentation/dto/request/ — every request payload is a
// class-validator DTO. Validation failures become 400s in the global ValidationPipe
// before any service code runs.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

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
    description: 'Inclusive start of the visibility window (ISO 8601)',
  })
  @Type(() => Date)
  @IsDate()
  startsAt: Date;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Exclusive end of the visibility window (ISO 8601). Omit for an open-ended announcement. Must be after startsAt.',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date;
}
