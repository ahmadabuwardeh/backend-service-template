// Layer boundary: infrastructure/acl/ is the anti-corruption layer — adapters that
// implement domain ports against real external systems. External wire shapes stay in
// this folder; only domain shapes cross the port.

import { Injectable, Logger } from '@nestjs/common';

import { requireEnv } from 'src/shared/config/env.util';

import {
  AnnouncementPublishedNotice,
  NotificationGatewayPort,
} from '../../domain/ports/notification-gateway.port';

/**
 * Real adapter for the notification gateway, bound when
 * `EXAMPLE_NOTIFICATIONS_ENABLED` is `true`.
 *
 * **Failure policy:** transport failures — network errors and non-2xx responses —
 * are logged at error level and swallowed. The port's contract says notifying is
 * best-effort: an announcement's publication must never fail or roll back because
 * the notification system is down. The error log is the signal; alert on it.
 *
 * **Configuration policy:** both env vars are read in the constructor via
 * `requireEnv`, so a misconfigured environment fails at module init — on deploy,
 * where it is obvious — rather than at the first publish.
 */
@Injectable()
export class HttpNotificationGatewayAdapter implements NotificationGatewayPort {
  private readonly logger = new Logger(HttpNotificationGatewayAdapter.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor() {
    this.baseUrl = requireEnv('NOTIFICATION_GATEWAY_BASE_URL').replace(/\/+$/, '');
    this.apiKey = requireEnv('NOTIFICATION_GATEWAY_API_KEY');
  }

  async notifyPublished(notice: AnnouncementPublishedNotice): Promise<void> {
    try {
      const response = await fetch(`${this.baseUrl}/v1/notifications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
        },
        // The wire shape is the gateway's, built here and nowhere else — the domain
        // notice is translated at this boundary, not passed through.
        body: JSON.stringify({
          type: 'ANNOUNCEMENT_PUBLISHED',
          reference_id: notice.announcementId,
          title: notice.title,
          occurred_at: notice.publishedAt.toISOString(),
        }),
      });

      if (!response.ok) {
        this.logger.error(
          `Notification gateway rejected announcement ${notice.announcementId}: HTTP ${response.status}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to notify the gateway about announcement ${notice.announcementId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
