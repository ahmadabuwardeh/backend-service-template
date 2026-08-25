// Layer boundary: interfaces only. The HTTP adapter and the stub that implement this
// port live in infrastructure/acl/; which one binds is decided in the module file.

import { AnnouncementId } from './announcement-repository.port';

export const NOTIFICATION_GATEWAY_PORT = Symbol('NOTIFICATION_GATEWAY_PORT');

/** What the gateway needs to fan a publication out — never the whole aggregate. */
export interface AnnouncementPublishedNotice {
  announcementId: AnnouncementId;
  title: string;
  publishedAt: Date;
}

/**
 * Outbound: tells the external notification gateway an announcement went live.
 *
 * Best-effort by contract: implementations resolve once the gateway accepts the
 * notice, and transport failures are logged and swallowed INSIDE the adapter —
 * publishing an announcement must never fail because the notification system is
 * down. Callers therefore await this without a try/catch of their own.
 */
export interface NotificationGatewayPort {
  notifyPublished(notice: AnnouncementPublishedNotice): Promise<void>;
}
