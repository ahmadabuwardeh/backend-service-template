import { ConsoleLogger } from '@nestjs/common';

import { ConsoleTransport } from './console.transport';
import { LogEntry } from '../../domain/value-objects/log-entry.interface';
import { LogLevel } from '../../domain/value-objects/log-level.enum';

const entry = (overrides: Partial<LogEntry> = {}): LogEntry => ({
  level: LogLevel.LOG,
  message: 'message',
  timestamp: new Date('2026-01-01T00:00:00.000Z'),
  ...overrides,
});

describe('ConsoleTransport', () => {
  let transport: ConsoleTransport;
  let logSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;
  let debugSpy: jest.SpyInstance;
  let verboseSpy: jest.SpyInstance;
  let fatalSpy: jest.SpyInstance;

  beforeEach(() => {
    transport = new ConsoleTransport();
    logSpy = jest.spyOn(ConsoleLogger.prototype, 'log').mockImplementation(() => undefined);
    errorSpy = jest.spyOn(ConsoleLogger.prototype, 'error').mockImplementation(() => undefined);
    warnSpy = jest.spyOn(ConsoleLogger.prototype, 'warn').mockImplementation(() => undefined);
    debugSpy = jest.spyOn(ConsoleLogger.prototype, 'debug').mockImplementation(() => undefined);
    verboseSpy = jest.spyOn(ConsoleLogger.prototype, 'verbose').mockImplementation(() => undefined);
    fatalSpy = jest.spyOn(ConsoleLogger.prototype, 'fatal').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('send should write through the log channel when the level is LOG', () => {
    // Act
    transport.send(entry());

    // Assert
    expect(logSpy).toHaveBeenCalledWith('message', '');
  });

  it('send should write through the error channel when the level is ERROR', () => {
    // Act
    transport.send(entry({ level: LogLevel.ERROR, stack: 'stack', context: 'Ctx' }));

    // Assert
    expect(errorSpy).toHaveBeenCalledWith('message', 'stack', 'Ctx');
  });

  it('send should write through the warn channel when the level is WARN', () => {
    // Act
    transport.send(entry({ level: LogLevel.WARN }));

    // Assert
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('send should write through the debug channel when the level is DEBUG', () => {
    // Act
    transport.send(entry({ level: LogLevel.DEBUG }));

    // Assert
    expect(debugSpy).toHaveBeenCalledTimes(1);
  });

  it('send should write through the verbose channel when the level is VERBOSE', () => {
    // Act
    transport.send(entry({ level: LogLevel.VERBOSE }));

    // Assert
    expect(verboseSpy).toHaveBeenCalledTimes(1);
  });

  it('send should write through the fatal channel when the level is FATAL', () => {
    // Act
    transport.send(entry({ level: LogLevel.FATAL, context: 'Ctx' }));

    // Assert
    expect(fatalSpy).toHaveBeenCalledWith('message', 'Ctx');
  });

  it('send should print the stack under the message when a FATAL entry has one', () => {
    // Arrange — only ConsoleLogger's error channel prints a stack of its own
    const stack = 'Error: database unreachable\n    at bootstrap (main.ts:16:3)';

    // Act
    transport.send(entry({ level: LogLevel.FATAL, stack }));

    // Assert
    expect(fatalSpy).toHaveBeenCalledWith(`message\n${stack}`, '');
  });

  it('send should append serialised meta to the message when meta is present', () => {
    // Act
    transport.send(entry({ meta: { requestId: 'r-1' } }));

    // Assert
    expect(logSpy).toHaveBeenCalledWith('message {"requestId":"r-1"}', '');
  });

  it('send should put the request ID before the message when the entry has one', () => {
    // Act
    transport.send(entry({ requestId: 'req-1', meta: { key: 'value' } }));

    // Assert
    expect(logSpy).toHaveBeenCalledWith('[req-1] message {"key":"value"}', '');
  });

  it('send should put the request ID before an ERROR message when the entry has one', () => {
    // Act
    transport.send(
      entry({ level: LogLevel.ERROR, requestId: 'req-1', stack: 'stack', context: 'Ctx' }),
    );

    // Assert
    expect(errorSpy).toHaveBeenCalledWith('[req-1] message', 'stack', 'Ctx');
  });

  describe('through a real ConsoleLogger', () => {
    let stdout: jest.SpyInstance;
    let stderr: jest.SpyInstance;

    beforeEach(() => {
      logSpy.mockRestore();
      errorSpy.mockRestore();
      stdout = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
      stderr = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
    });

    it('send should print a single line when a LOG entry has no context', () => {
      // Act
      transport.send(entry());

      // Assert
      expect(stdout).toHaveBeenCalledTimes(1);
    });

    it('send should print a single line when an ERROR entry has neither stack nor context', () => {
      // Act
      transport.send(entry({ level: LogLevel.ERROR }));

      // Assert
      expect(stderr).toHaveBeenCalledTimes(1);
    });
  });
});
