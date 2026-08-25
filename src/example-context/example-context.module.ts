import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

import { isFeatureEnabled } from 'src/shared/config/env.util';

import { AnnouncementService } from './application/services/announcement.service';
import { ANNOUNCEMENT_REPOSITORY_PORT } from './domain/ports/announcement-repository.port';
import {
  NOTIFICATION_GATEWAY_PORT,
  NotificationGatewayPort,
} from './domain/ports/notification-gateway.port';
import { HttpNotificationGatewayAdapter } from './infrastructure/acl/http-notification-gateway.adapter';
import { StubNotificationGatewayAdapter } from './infrastructure/acl/stub-notification-gateway.adapter';
import { Announcement } from './infrastructure/models/announcement.model';
import { SequelizeAnnouncementRepository } from './infrastructure/repositories/sequelize-announcement.repository';
import { AnnouncementController } from './presentation/tenant/announcement.controller';

/**
 * Example Context — the reference BC. Copy this module's SHAPE for every new BC.
 *
 * THE WIRING RULE, in one place: application services depend on port interfaces
 * (`@Inject(SOME_PORT)`); which concrete adapter satisfies each port is decided here
 * and nowhere else. No service or controller ever names an adapter class.
 *
 * The notification gateway is bound by a kill switch (`useFactory`, not a `useClass`
 * ternary): the real adapter's constructor throws on missing configuration by
 * design, so a disabled adapter must never be constructed at all.
 *
 * Kill-switch note for READ-side ports: this gateway is write-side, so "switch off →
 * stub that discards" is safe. A read-side port (a warehouse, a feed) needs a third
 * outcome — switch off in a DEPLOYED environment must bind an adapter that refuses,
 * because serving stub fixtures to a real caller at HTTP 200 presents invented data
 * as real. Fail towards refusing, never towards fabricating.
 */
@Module({
  imports: [SequelizeModule.forFeature([Announcement])],
  controllers: [AnnouncementController],
  providers: [
    AnnouncementService,
    { provide: ANNOUNCEMENT_REPOSITORY_PORT, useClass: SequelizeAnnouncementRepository },
    {
      provide: NOTIFICATION_GATEWAY_PORT,
      useFactory: (): NotificationGatewayPort =>
        isFeatureEnabled('EXAMPLE_NOTIFICATIONS_ENABLED')
          ? new HttpNotificationGatewayAdapter()
          : new StubNotificationGatewayAdapter(),
    },
  ],
  exports: [
    // Export a service or port token here ONLY when a sibling BC consumes it — and
    // remember: a port that exists solely for a BC that has not been built yet is a
    // YAGNI violation, not forward planning.
  ],
})
export class ExampleContextModule {}
