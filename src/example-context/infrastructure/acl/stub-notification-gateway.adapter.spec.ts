import { StubNotificationGatewayAdapter } from './stub-notification-gateway.adapter';
import { NotificationGatewayPort } from '../../domain/ports/notification-gateway.port';

describe('StubNotificationGatewayAdapter', () => {
  it('notifyPublished should resolve without reaching any external system', async () => {
    // Arrange — typed as the PORT, proving the stub satisfies the same contract the
    // real adapter does, so the two stay substitutable
    const adapter: NotificationGatewayPort = new StubNotificationGatewayAdapter();

    // Act & Assert
    await expect(
      adapter.notifyPublished({
        announcementId: 'ann-1',
        title: 'Scheduled Maintenance',
        publishedAt: new Date('2026-03-02T12:00:00.000Z'),
      }),
    ).resolves.toBeUndefined();
  });
});
