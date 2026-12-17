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
    // The request ID leads the message, as tagged loggers print it: "[<id>] message".
    const text = entry.requestId ? `[${entry.requestId}] ${entry.message}` : entry.message;
    const message = entry.meta ? `${text} ${JSON.stringify(entry.meta)}` : text;
    // ConsoleLogger takes a trailing string as the context and prints any other trailing
    // argument, undefined included, as one more message: a missing context goes in as ''.
    const context = entry.context ?? '';
    // Only ConsoleLogger's error channel prints a stack, so the others show it under the message.
    const withStack = entry.stack ? `${message}\n${entry.stack}` : message;

    switch (entry.level) {
      case LogLevel.FATAL:
        this.logger.fatal(withStack, context);
        break;
      case LogLevel.ERROR:
        this.logger.error(message, entry.stack, context);
        break;
      case LogLevel.WARN:
        this.logger.warn(withStack, context);
        break;
      case LogLevel.DEBUG:
        this.logger.debug(withStack, context);
        break;
      case LogLevel.VERBOSE:
        this.logger.verbose(withStack, context);
        break;
      default:
        this.logger.log(withStack, context);
    }
  }
}
