import { inspect } from 'node:util';

import { Inject, Injectable, LoggerService } from '@nestjs/common';

import { AppLogger } from '../domain/ports/app-logger.port';
import { LOG_TRANSPORTS, LogTransport } from '../domain/ports/log-transport.port';
import { LogEntry } from '../domain/value-objects/log-entry.interface';
import { LogLevel } from '../domain/value-objects/log-level.enum';

@Injectable()
export class AppLoggerService implements AppLogger, LoggerService {
  constructor(@Inject(LOG_TRANSPORTS) private readonly transports: LogTransport[]) {}

  log(message: string, context?: string, meta?: Record<string, unknown>): void {
    this.emit(LogLevel.LOG, message, context, meta);
  }

  error(message: unknown, stack?: string, context?: string, meta?: Record<string, unknown>): void {
    if (message instanceof Error) {
      this.emit(LogLevel.ERROR, message.message, context, meta, stack ?? message.stack);
      return;
    }
    const text = typeof message === 'string' ? message : inspect(message);
    this.emit(LogLevel.ERROR, text, context, meta, stack);
  }

  warn(message: string, context?: string, meta?: Record<string, unknown>): void {
    this.emit(LogLevel.WARN, message, context, meta);
  }

  debug(message: string, context?: string, meta?: Record<string, unknown>): void {
    this.emit(LogLevel.DEBUG, message, context, meta);
  }

  verbose(message: string, context?: string, meta?: Record<string, unknown>): void {
    this.emit(LogLevel.VERBOSE, message, context, meta);
  }

  private emit(
    level: LogLevel,
    message: string,
    context?: string,
    meta?: Record<string, unknown>,
    stack?: string,
  ): void {
    const entry: LogEntry = { level, message, context, timestamp: new Date(), meta, stack };

    for (const transport of this.transports) {
      try {
        transport.send(entry);
      } catch {
        // never let a transport failure crash the app
      }
    }
  }
}
