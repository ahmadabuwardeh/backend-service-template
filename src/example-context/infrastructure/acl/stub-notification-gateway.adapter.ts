import { Injectable, Logger } from '@nestjs/common';

import {
  AnnouncementPublishedNotice,
  NotificationGatewayPort,
} from '../../domain/ports/notification-gateway.port';

/**
 * Bound in place of `HttpNotificationGatewayAdapter` when
 * `EXAMPLE_NOTIFICATIONS_ENABLED` is not `true`. Accepts every notice and discards
 * it, so the whole publish flow runs with no gateway reachable — local development,
 * tests, and any environment where the gateway has not been provisioned yet.
 *
 * This is a WRITE-side stub, which is why silently discarding is acceptable:
 * dropping an outbound notice while the feature is off is correct behaviour. A
 * READ-side port must not follow this pattern in a deployed environment — serving
 * invented data to a real caller at HTTP 200 is a lie; refuse instead (see the
 * kill-switch note in the module file).
 */
@Injectable()
export class StubNotificationGatewayAdapter implements NotificationGatewayPort {
  private readonly logger = new Logger(StubNotificationGatewayAdapter.name);

  notifyPublished(notice: AnnouncementPublishedNotice): Promise<void> {
    this.logger.debug(
      `Notifications disabled — discarding notice for announcement ${notice.announcementId}`,
    );
    return Promise.resolve();
  }
}
