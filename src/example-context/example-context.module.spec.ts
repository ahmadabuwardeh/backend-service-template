import { NOTIFICATION_GATEWAY_PORT } from './domain/ports/notification-gateway.port';
import { ExampleContextModule } from './example-context.module';
import { HttpNotificationGatewayAdapter } from './infrastructure/acl/http-notification-gateway.adapter';
import { StubNotificationGatewayAdapter } from './infrastructure/acl/stub-notification-gateway.adapter';

/**
 * The kill switch decides which adapter a caller reaches, so the selection is
 * behaviour, not configuration plumbing. The factory is read off the module metadata
 * rather than by booting a Nest container: the real adapter throws at construction
 * on missing credentials by design, so resolving the container would test the
 * credential guard instead of the selection rule.
 */
type Factory = { provide: unknown; useFactory: (...args: unknown[]) => unknown };

function notificationFactory(): Factory {
  const providers = Reflect.getMetadata('providers', ExampleContextModule) as Factory[];
  const provider = providers.find((candidate) => candidate.provide === NOTIFICATION_GATEWAY_PORT);

  if (!provider) {
    throw new Error('No provider registered for NOTIFICATION_GATEWAY_PORT');
  }

  return provider;
}

describe('ExampleContextModule adapter selection', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should bind the stub when the notifications switch is off', () => {
    // Arrange
    delete process.env.EXAMPLE_NOTIFICATIONS_ENABLED;

    // Act & Assert — the whole publish flow must run with no gateway reachable
    expect(notificationFactory().useFactory()).toBeInstanceOf(StubNotificationGatewayAdapter);
  });

  it('should bind the stub when the switch is any value other than exactly "true"', () => {
    // Arrange
    process.env.EXAMPLE_NOTIFICATIONS_ENABLED = '1';

    // Act & Assert
    expect(notificationFactory().useFactory()).toBeInstanceOf(StubNotificationGatewayAdapter);
  });

  it('should bind the real adapter when the switch is on and configuration exists', () => {
    // Arrange
    process.env.EXAMPLE_NOTIFICATIONS_ENABLED = 'true';
    process.env.NOTIFICATION_GATEWAY_BASE_URL = 'https://gateway.example.test';
    process.env.NOTIFICATION_GATEWAY_API_KEY = 'test-key';

    // Act & Assert
    expect(notificationFactory().useFactory()).toBeInstanceOf(HttpNotificationGatewayAdapter);
  });

  it('should fail at construction when the switch is on but configuration is missing', () => {
    // Arrange — misconfiguration surfaces at module init, on deploy, not at first use
    process.env.EXAMPLE_NOTIFICATIONS_ENABLED = 'true';
    delete process.env.NOTIFICATION_GATEWAY_BASE_URL;
    process.env.NOTIFICATION_GATEWAY_API_KEY = 'test-key';

    // Act & Assert
    expect(() => notificationFactory().useFactory()).toThrow(/NOTIFICATION_GATEWAY_BASE_URL/);
  });
});
