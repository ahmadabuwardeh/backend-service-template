import { HttpNotificationGatewayAdapter } from './http-notification-gateway.adapter';
import { AnnouncementPublishedNotice } from '../../domain/ports/notification-gateway.port';

const notice = (): AnnouncementPublishedNotice => ({
  announcementId: 'ann-1',
  title: 'Scheduled Maintenance',
  publishedAt: new Date('2026-03-02T12:00:00.000Z'),
});

describe('HttpNotificationGatewayAdapter', () => {
  const originalEnv = process.env;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NOTIFICATION_GATEWAY_BASE_URL: 'https://gateway.example.test/',
      NOTIFICATION_GATEWAY_API_KEY: 'test-key',
    };
    fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 202 });
    global.fetch = fetchMock as never;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('constructor should throw when the base URL is missing', () => {
    // Arrange — misconfiguration must surface at module init, not at the first publish
    delete process.env.NOTIFICATION_GATEWAY_BASE_URL;

    // Act & Assert
    expect(() => new HttpNotificationGatewayAdapter()).toThrow(/NOTIFICATION_GATEWAY_BASE_URL/);
  });

  it('constructor should throw when the API key is missing', () => {
    // Arrange
    delete process.env.NOTIFICATION_GATEWAY_API_KEY;

    // Act & Assert
    expect(() => new HttpNotificationGatewayAdapter()).toThrow(/NOTIFICATION_GATEWAY_API_KEY/);
  });

  it('notifyPublished should POST the translated wire shape when called', async () => {
    // Arrange
    const adapter = new HttpNotificationGatewayAdapter();

    // Act
    await adapter.notifyPublished(notice());

    // Assert — trailing slash trimmed, domain notice translated to the gateway's shape
    expect(fetchMock).toHaveBeenCalledWith(
      'https://gateway.example.test/v1/notifications',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'x-api-key': 'test-key' }),
        body: JSON.stringify({
          type: 'ANNOUNCEMENT_PUBLISHED',
          reference_id: 'ann-1',
          title: 'Scheduled Maintenance',
          occurred_at: '2026-03-02T12:00:00.000Z',
        }),
      }),
    );
  });

  it('[ANN-10] notifyPublished should swallow a non-2xx response', async () => {
    // Arrange
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    const adapter = new HttpNotificationGatewayAdapter();

    // Act & Assert — best-effort: publication already succeeded, the caller must not fail
    await expect(adapter.notifyPublished(notice())).resolves.toBeUndefined();
  });

  it('[ANN-10] notifyPublished should swallow a network failure', async () => {
    // Arrange
    fetchMock.mockRejectedValue(new Error('connection refused'));
    const adapter = new HttpNotificationGatewayAdapter();

    // Act & Assert
    await expect(adapter.notifyPublished(notice())).resolves.toBeUndefined();
  });
});
