import { ConsoleLogger, Injectable } from '@nestjs/common';

import { LogTransport } from '../../domain/ports/log-transport.port';
import { LogEntry } from '../../domain/value-objects/log-entry.interface';
import { LogLevel } from '../../domain/value-objects/log-level.enum';

/**
 * The default transport — writes through Nest's own ConsoleLogger so output keeps the
 * familiar format. Deployed environments typically add a structured transport
 * alongside this one (an APM vendor, a cloud logging sink) as a second adapter.
 */
@Injectable()
export class ConsoleTransport implements LogTransport {
  private readonly logger = new ConsoleLogger();

  send(entry: LogEntry): void {
    const message = entry.meta ? `${entry.message} ${JSON.stringify(entry.meta)}` : entry.message;
    // ConsoleLogger takes a trailing string as the context and prints any other trailing
    // argument, undefined included, as one more message: a missing context goes in as ''.
    const context = entry.context ?? '';

    switch (entry.level) {
      case LogLevel.ERROR:
        this.logger.error(message, entry.stack, context);
        break;
      case LogLevel.WARN:
        this.logger.warn(message, context);
        break;
      case LogLevel.DEBUG:
        this.logger.debug(message, context);
        break;
      case LogLevel.VERBOSE:
        this.logger.verbose(message, context);
        break;
      default:
        this.logger.log(message, context);
    }
  }
}
