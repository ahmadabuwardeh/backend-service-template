// Layer boundary: presentation/ handles HTTP ONLY — parse the request, call the
// application service, map the result. No business logic, no repository or adapter
// imports, no ORM. It may import from application/ and domain/ (types), never from
// infrastructure/.

import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { AnnouncementService } from '../../application/services/announcement.service';
import { CreateAnnouncementRequestDto } from '../dto/request/create-announcement.request.dto';
import { ListAnnouncementsRequestDto } from '../dto/request/list-announcements.request.dto';
import { AnnouncementListResponseDto } from '../dto/response/announcement-list.response.dto';
import { AnnouncementResponseDto } from '../dto/response/announcement.response.dto';
import { toAnnouncementListResponse, toAnnouncementResponse } from '../mappers/announcement.mapper';

/**
 * TEMPLATE NOTE — identity is a placeholder. The acting user is read from an
 * `x-user-id` header because this template ships no auth BC. In a real service,
 * replace this with your auth mechanism's decorator (e.g. `@CurrentUser()`) the
 * moment an auth BC exists, and delete the header handling.
 */
@ApiTags('Announcements')
@Controller({ path: 'announcements', version: '1' })
export class AnnouncementController {
  constructor(private readonly announcementService: AnnouncementService) {}

  @Get()
  @ApiOperation({ summary: 'List announcements, newest first, paginated' })
  @ApiResponse({ status: 200, type: AnnouncementListResponseDto })
  async list(@Query() query: ListAnnouncementsRequestDto): Promise<AnnouncementListResponseDto> {
    const result = await this.announcementService.list({
      status: query.status,
      limit: query.limit,
      offset: query.offset,
    });

    return toAnnouncementListResponse(result);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one announcement by id' })
  @ApiResponse({ status: 200, type: AnnouncementResponseDto })
  @ApiResponse({ status: 404, description: 'Unknown or archived announcement' })
  async getById(@Param('id', ParseUUIDPipe) id: string): Promise<AnnouncementResponseDto> {
    return toAnnouncementResponse(await this.announcementService.getById(id));
  }

  @Post()
  @ApiOperation({ summary: 'Create a draft announcement' })
  @ApiHeader({ name: 'x-user-id', description: 'Acting user id (placeholder for real auth)' })
  @ApiResponse({ status: 201, type: AnnouncementResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failure, or endsAt not after startsAt' })
  async create(
    @Body() body: CreateAnnouncementRequestDto,
    @Headers('x-user-id') userId: string | undefined,
  ): Promise<AnnouncementResponseDto> {
    const created = await this.announcementService.create({
      title: body.title,
      body: body.body,
      startsAt: body.startsAt,
      endsAt: body.endsAt ?? null,
      createdByUserId: this.requireUserId(userId),
    });

    return toAnnouncementResponse(created);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Publish a draft announcement',
    description:
      'Idempotent: publishing an already-published announcement returns it unchanged with 200.',
  })
  @ApiResponse({ status: 200, type: AnnouncementResponseDto })
  @ApiResponse({ status: 400, description: 'The visibility window has already ended' })
  @ApiResponse({ status: 404, description: 'Unknown announcement' })
  @ApiResponse({ status: 409, description: 'The announcement is archived' })
  async publish(@Param('id', ParseUUIDPipe) id: string): Promise<AnnouncementResponseDto> {
    return toAnnouncementResponse(await this.announcementService.publish(id));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Archive an announcement',
    description: 'Soft delete: the row survives with status ARCHIVED and leaves every list.',
  })
  @ApiResponse({ status: 204, description: 'Archived (also when it already was)' })
  @ApiResponse({ status: 404, description: 'Unknown announcement' })
  async archive(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.announcementService.archive(id);
  }

  private requireUserId(userId: string | undefined): string {
    if (!userId) {
      throw new BadRequestException('x-user-id header is required (placeholder for real auth)');
    }

    return userId;
  }
}
