import { AppLoggerService } from './app-logger.service';
import { LogTransport } from '../domain/ports/log-transport.port';
import { LogLevel } from '../domain/value-objects/log-level.enum';

describe('AppLoggerService', () => {
  let transport: jest.Mocked<LogTransport>;
  let secondTransport: jest.Mocked<LogTransport>;
  let service: AppLoggerService;

  beforeEach(() => {
    transport = { send: jest.fn() };
    secondTransport = { send: jest.fn() };
    service = new AppLoggerService([transport, secondTransport]);
  });

  it('log should send a LOG entry to every transport when called', () => {
    // Act
    service.log('hello', 'Bootstrap', { key: 'value' });

    // Assert
    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({
        level: LogLevel.LOG,
        message: 'hello',
        context: 'Bootstrap',
        meta: { key: 'value' },
      }),
    );
    expect(secondTransport.send).toHaveBeenCalledTimes(1);
  });

  it('error should send an ERROR entry when called', () => {
    // Act
    service.error('boom');

    // Assert
    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({ level: LogLevel.ERROR, message: 'boom' }),
    );
  });

  it('warn should send a WARN entry when called', () => {
    // Act
    service.warn('careful');

    // Assert
    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({ level: LogLevel.WARN, message: 'careful' }),
    );
  });

  it('debug should send a DEBUG entry when called', () => {
    // Act
    service.debug('details');

    // Assert
    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({ level: LogLevel.DEBUG, message: 'details' }),
    );
  });

  it('verbose should send a VERBOSE entry when called', () => {
    // Act
    service.verbose('everything');

    // Assert
    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({ level: LogLevel.VERBOSE, message: 'everything' }),
    );
  });

  it('log should stamp a timestamp on the entry when called', () => {
    // Arrange
    const before = Date.now();

    // Act
    service.log('now');

    // Assert
    const entry = transport.send.mock.calls[0][0];
    expect(entry.timestamp.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('log should still reach the second transport when the first one throws', () => {
    // Arrange
    transport.send.mockImplementation(() => {
      throw new Error('transport down');
    });

    // Act & Assert — a broken transport must never crash the app
    expect(() => service.log('resilient')).not.toThrow();
    expect(secondTransport.send).toHaveBeenCalledTimes(1);
  });
});
