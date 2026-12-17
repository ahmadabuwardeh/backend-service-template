import { parse } from 'node:querystring';

import { Logger } from '@nestjs/common';

import { AppLoggerService } from './app-logger.service';
import { LogTransport } from '../domain/ports/log-transport.port';
import { LogLevel } from '../domain/value-objects/log-level.enum';
import { runWithRequestId } from '../../request-context/request-context.util';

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

  it('log should stamp the request ID only on entries written while a request is handled', () => {
    // Act
    service.log('booting');
    runWithRequestId('req-1', () => service.log('handling'));

    // Assert
    const entries = transport.send.mock.calls.map(([entry]) => entry);
    expect(entries.map(({ message, requestId }) => ({ message, requestId }))).toEqual([
      { message: 'booting', requestId: undefined },
      { message: 'handling', requestId: 'req-1' },
    ]);
  });

  describe("through Nest's Logger", () => {
    // main.ts installs the service with app.useLogger(), so every Nest Logger, the
    // framework's own included, hands it its calls in Nest's argument order.
    const nestDefaultLogger = Logger['staticInstanceRef'];

    beforeEach(() => {
      Logger.overrideLogger(service);
    });

    afterEach(() => {
      Logger.overrideLogger(nestDefaultLogger);
    });

    it("error should carry the Error's stack and the context when Nest logs an unhandled exception", () => {
      // Arrange
      const exception = new Error('boom');

      // Act — Nest's ExceptionsHandler logs whatever was thrown, as it was thrown
      new Logger('ExceptionsHandler').error(exception);

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          level: LogLevel.ERROR,
          message: 'boom',
          stack: exception.stack,
          context: 'ExceptionsHandler',
        }),
      );
    });

    it('error should carry the stack and the context when a Logger is given a message and a stack', () => {
      // Arrange
      const stack = 'Error: connection refused\n    at notify (gateway.adapter.ts:40:7)';

      // Act — how an adapter reports a failure it swallows: logger.error(message, error.stack)
      new Logger('Gateway').error('Failed to notify the gateway', stack);

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          level: LogLevel.ERROR,
          message: 'Failed to notify the gateway',
          stack,
          context: 'Gateway',
        }),
      );
    });

    it('error should describe the thrown value when Nest logs one that is not an Error', () => {
      // Act
      new Logger('ExceptionsHandler').error({ code: 'E_GATEWAY' });

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({ message: "{ code: 'E_GATEWAY' }", context: 'ExceptionsHandler' }),
      );
    });

    it("fatal should carry the Error's stack and the context when a Logger logs a fatal Error", () => {
      // Arrange
      const failure = new Error('database unreachable');

      // Act
      new Logger('Bootstrap').fatal(failure);

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          level: LogLevel.FATAL,
          message: 'database unreachable',
          stack: failure.stack,
          context: 'Bootstrap',
        }),
      );
    });

    it('log should carry the context when a Logger with a context logs a message', () => {
      // Act
      new Logger('RoutesResolver').log('routes mapped');

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          level: LogLevel.LOG,
          message: 'routes mapped',
          context: 'RoutesResolver',
        }),
      );
    });

    it('log should put a plain object in meta and keep the context when a Logger passes one', () => {
      // Act — a Logger puts its context last, after the extra arguments
      new Logger('Orders').log('Order placed', { orderId: 'o-1' });

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Order placed',
          context: 'Orders',
          meta: { orderId: 'o-1' },
        }),
      );
    });

    it('log should put a null-prototype object in meta when a Logger passes one', () => {
      // Arrange — the kind of object Express's default query parser builds for req.query
      const query = parse('q=tea');

      // Act
      new Logger('Search').log('Searching', query);

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Searching', context: 'Search', meta: { q: 'tea' } }),
      );
    });

    it('warn should append other extra arguments to the message when a Logger passes them', () => {
      // Act
      new Logger('Orders').warn('Retrying order', 'o-1', 3);

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          level: LogLevel.WARN,
          message: 'Retrying order o-1 3',
          context: 'Orders',
        }),
      );
    });

    it('warn should read a string with stack frames as the stack when a Logger passes one', () => {
      // Arrange
      const stack = 'Error: card declined\n    at charge (payments.service.ts:12:9)';

      // Act
      new Logger('Payments').warn('Retrying payment', stack);

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Retrying payment', stack, context: 'Payments' }),
      );
    });

    it('error should read the stack, meta and context by type when a Logger passes extra arguments', () => {
      // Arrange
      const stack = 'Error: card declined\n    at charge (payments.service.ts:12:9)';

      // Act
      new Logger('Payments').error('Charge failed', stack, { orderId: 'o-1' });

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Charge failed',
          stack,
          context: 'Payments',
          meta: { orderId: 'o-1' },
        }),
      );
    });

    it('error should read a string without stack frames as the context when Logger.error is given no context', () => {
      // Act — the static Logger.error(message, stackOrContext) form
      Logger.error('Payment failed', 'Payments');

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Payment failed',
          context: 'Payments',
          stack: undefined,
        }),
      );
    });

    it('error should read a string with stack frames as the stack when Logger.error is given no context', () => {
      // Arrange
      const stack = 'Error: card declined\n    at charge (payments.service.ts:12:9)';

      // Act
      Logger.error('Payment failed', stack);

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Payment failed', stack, context: undefined }),
      );
    });

    it('log should write a message that is not a string as text when a Logger logs one', () => {
      // Act
      new Logger('Orders').log({ orderId: 'o-1' });

      // Assert
      expect(transport.send).toHaveBeenCalledWith(
        expect.objectContaining({ message: "{ orderId: 'o-1' }", context: 'Orders' }),
      );
    });
  });
});
